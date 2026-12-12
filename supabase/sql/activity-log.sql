-- CLIENT PICTURES, ACTIVITY LOG AND RECENTLY DELETED (Dec 2026)
--
-- Run once in Supabase: SQL Editor -> New query -> paste all of this -> Run. Safe to run again.
--
-- What it adds:
--   1. clients.avatar_id and clients.gender: which illustrated picture a client has (the pictures
--      themselves ship inside the app, in assets/avatars/), and Female / Male / not set.
--   2. activity_log: one line for every change to clients, appointments, payments, services,
--      website enquiries and email settings. Who did it (the logged-in account, or "Website" /
--      "Automatic" when the booking form or the email robot did it), when, and the exact
--      before and after of every field.
--   3. Recently deleted: anything deleted can be put back for 60 days (restore_deleted). After
--      60 days the deleted copy is wiped (purge_deleted), but the log line saying what was
--      deleted, by whom and when stays.

begin;

-- 1. Client pictures ------------------------------------------------------------------------------
alter table public.clients add column if not exists avatar_id text;
alter table public.clients add column if not exists gender text;
alter table public.clients drop constraint if exists clients_gender_check;
alter table public.clients add constraint clients_gender_check check (gender is null or gender in ('female', 'male'));
alter table public.clients drop constraint if exists clients_avatar_id_check;
alter table public.clients add constraint clients_avatar_id_check check (avatar_id is null or avatar_id ~ '^[a-z]{1,2}[0-9]{2}$');
comment on column public.clients.avatar_id is 'Picture id from the app''s avatar library, e.g. f07 or m02 (n00 = neutral). See src/lib/avatarLibrary.ts';
comment on column public.clients.gender is 'female, male, or null (not set: the client gets a neutral picture unless their name makes it clear)';

-- 2. The activity log ------------------------------------------------------------------------------
create table if not exists public.activity_log (
  id          bigint generated always as identity primary key,
  at          timestamptz not null default now(),
  owner_id    uuid references auth.users(id) on delete cascade,
  actor_id    uuid,                      -- the logged-in account that made the change (null = website or automatic)
  actor_email text,
  actor_kind  text not null default 'account' check (actor_kind in ('account', 'website', 'automatic')),
  table_name  text not null,
  row_id      uuid,
  action      text not null check (action in ('insert', 'update', 'delete')),
  changed     text[] not null default '{}',  -- which fields changed (updates)
  old_data    jsonb,                     -- the row before (updates and deletes)
  new_data    jsonb,                     -- the row after (inserts and updates)
  tx          bigint not null default txid_current(),  -- changes made together share this (deleting a client also deletes their visits)
  restored_at timestamptz,
  purged_at   timestamptz
);
create index if not exists activity_log_at_idx on public.activity_log (at desc);
create index if not exists activity_log_row_idx on public.activity_log (row_id);
create index if not exists activity_log_tx_idx on public.activity_log (tx);

alter table public.activity_log enable row level security;
drop policy if exists "owner reads" on public.activity_log;
create policy "owner reads" on public.activity_log for select to authenticated using (owner_id = auth.uid());
-- No insert/update/delete policies: only the trigger and the two functions below write here,
-- so nobody can quietly edit or remove a log line from the app.

create or replace function public.log_activity() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  o jsonb := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end;
  n jsonb := case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end;
  diff text[] := '{}';
  k text;
  who uuid := auth.uid();
  kind text := 'account';
begin
  if tg_op = 'UPDATE' then
    for k in select jsonb_object_keys(n) loop
      if (o -> k) is distinct from (n -> k) then diff := diff || k; end if;
    end loop;
    if array_length(diff, 1) is null then return new; end if;     -- nothing really changed
    -- The app filling in a missing picture is not worth a log line
    if diff <@ array['avatar_id'] and o ->> 'avatar_id' is null then return new; end if;
  end if;
  if who is null then
    kind := case when tg_table_name in ('enquiries') or (tg_table_name in ('clients', 'appointments') and tg_op = 'INSERT') then 'website' else 'automatic' end;
  end if;
  insert into activity_log (owner_id, actor_id, actor_email, actor_kind, table_name, row_id, action, changed, old_data, new_data)
  values (
    coalesce((n ->> 'owner_id')::uuid, (o ->> 'owner_id')::uuid),
    who,
    case when who is not null then auth.jwt() ->> 'email' end,
    kind,
    tg_table_name,
    case when tg_table_name = 'email_settings' then coalesce((n ->> 'owner_id')::uuid, (o ->> 'owner_id')::uuid)
         else coalesce((n ->> 'id')::uuid, (o ->> 'id')::uuid) end,
    lower(tg_op),
    diff,
    o,
    n
  );
  return coalesce(new, old);
end $$;

do $$
declare t text;
begin
  foreach t in array array['clients', 'appointments', 'payments', 'services', 'enquiries', 'email_settings'] loop
    execute format('drop trigger if exists log_activity on public.%I', t);
    execute format('create trigger log_activity after insert or update or delete on public.%I
                    for each row execute function public.log_activity()', t);
  end loop;
end $$;

-- 3. Recently deleted: put things back -------------------------------------------------------------
-- Restores the deleted row in log line `entry`, plus everything deleted with it (a client's visits,
-- and the links on their payments and enquiries that were cleared at the same moment).
create or replace function public.restore_deleted(entry bigint) returns integer
language plpgsql security definer set search_path = public as $$
declare
  e activity_log;
  r activity_log;
  done integer := 0;
begin
  select * into e from activity_log where id = entry and owner_id = auth.uid();
  if not found then raise exception 'Nothing to restore'; end if;
  if e.action <> 'delete' then raise exception 'That change was not a delete'; end if;
  if e.restored_at is not null then raise exception 'Already put back'; end if;
  if e.old_data is null or e.at < now() - interval '60 days' then raise exception 'Deleted more than 60 days ago, so it can no longer be put back'; end if;

  -- Parents first, so links between them work again
  for r in
    select * from activity_log
    where tx = e.tx and owner_id = auth.uid() and action = 'delete' and restored_at is null and old_data is not null
    order by array_position(array['services', 'clients', 'appointments', 'payments', 'enquiries', 'email_settings'], table_name), id
  loop
    execute format('insert into public.%I select * from jsonb_populate_record(null::public.%I, $1) on conflict do nothing',
                   r.table_name, r.table_name) using r.old_data;
    update activity_log set restored_at = now() where id = r.id;
    done := done + 1;
  end loop;

  -- Links that were cleared when the client or visit was deleted
  for r in
    select * from activity_log
    where tx = e.tx and owner_id = auth.uid() and action = 'update' and table_name in ('payments', 'enquiries', 'appointments')
  loop
    if r.table_name = 'payments' then
      update payments set client_id = (r.old_data ->> 'client_id')::uuid, appointment_id = (r.old_data ->> 'appointment_id')::uuid
      where id = r.row_id;
    elsif r.table_name = 'enquiries' then
      update enquiries set client_id = (r.old_data ->> 'client_id')::uuid where id = r.row_id;
    elsif r.table_name = 'appointments' then
      update appointments set service_id = (r.old_data ->> 'service_id')::uuid where id = r.row_id;
    end if;
  end loop;
  return done;
end $$;

-- After 60 days the deleted copy is wiped. The app calls this when the Activity page opens.
create or replace function public.purge_deleted() returns integer
language sql security definer set search_path = public as $$
  with gone as (
    update activity_log set old_data = null, purged_at = now()
    where owner_id = auth.uid() and action = 'delete' and restored_at is null and purged_at is null
      and at < now() - interval '60 days'
    returning 1)
  select count(*)::integer from gone;
$$;

revoke all on function public.restore_deleted(bigint) from public, anon;
revoke all on function public.purge_deleted() from public, anon;
grant execute on function public.restore_deleted(bigint) to authenticated;
grant execute on function public.purge_deleted() to authenticated;
revoke execute on function public.log_activity() from public, anon, authenticated;

commit;

-- Check it worked (should list 6 tables):
-- select event_object_table from information_schema.triggers where trigger_name = 'log_activity';
