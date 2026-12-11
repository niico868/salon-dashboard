-- FIXED STATUSES (Dec 2026)
-- Locks the treatment and payment statuses to one fixed list each, so the emails, sales figures and
-- future WhatsApp messages can always trust them. The app's copy of these lists is src/lib/statuses.ts,
-- and a test fails if the two ever differ.
--
-- Run once in Supabase: SQL Editor -> New query -> paste all of this -> Run.
-- Run it in the same sitting as you merge the matching app update. Safe to run again.
--
--   Treatments (appointments.status)            Payments (payments.status)
--   stored word  -> what Krystal sees           stored word -> what Krystal sees
--   booked       -> Awaiting                    unpaid      -> Unpaid      (was "pending")
--   completed    -> Done                        paid        -> Paid
--   no_show      -> No-show                     cancelled   -> Cancelled   (was "failed" or "refunded")
--   cancelled    -> Cancelled
--
-- The treatment words stay the same on purpose: the website booking form and the email function
-- already use them, so nothing else has to be redeployed.

begin;

-- 1. Remove the old status rules (whatever they were named) so the values can be updated.
do $$
declare r record;
begin
  for r in
    select c.conrelid::regclass as tbl, c.conname
    from pg_constraint c
    where c.contype = 'c' and c.conrelid in ('appointments'::regclass, 'payments'::regclass)
      and pg_get_constraintdef(c.oid) ilike '%status%'
  loop
    execute format('alter table %s drop constraint %I', r.tbl, r.conname);
  end loop;
end $$;

-- 2. Payments: move the old words to the new ones. Refunds keep a note so the history isn't lost.
update payments set status = 'unpaid' where status = 'pending';
update payments set note = trim(concat('Refunded. ', note)), status = 'cancelled' where status = 'refunded';
update payments set note = trim(concat('Payment failed. ', note)), status = 'cancelled' where status = 'failed';
update payments set paid_at = null where status <> 'paid';

-- 3. The fixed lists. Anything else is refused by the database.
alter table appointments alter column status set default 'booked';
alter table appointments add constraint appointments_status_check
  check (status in ('booked', 'completed', 'no_show', 'cancelled'));

alter table payments alter column status set default 'paid';
alter table payments add constraint payments_status_check
  check (status in ('unpaid', 'paid', 'cancelled'));

-- 4. Plain-English notes, shown in Supabase's table editor and in any accounting export.
comment on column appointments.status is
  'booked = Awaiting, completed = Done, no_show = No-show, cancelled = Cancelled. Fixed list: see src/lib/statuses.ts';
comment on column payments.status is
  'unpaid = Unpaid, paid = Paid (counts in sales), cancelled = Cancelled (voided or refunded). Fixed list: see src/lib/statuses.ts';

commit;

-- 5. Check: every row should now show one of the words above.
select 'appointments' as tbl, status, count(*) from appointments group by status
union all
select 'payments', status, count(*) from payments group by status
order by 1, 2;
