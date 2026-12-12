import { useSyncExternalStore } from 'react';
import { AVATARS, NEUTRAL_ID, avatarById } from './avatarLibrary';
import { guessGender, type Gender } from './gender';
import { supabase } from './supabase';

// Which picture each client has, kept in memory so every screen (Today, Calendar, Money, a visit)
// shows the same face without each one asking the database. Loaded once, refreshed after changes.
//
//   const id = useClientAvatar(clientId, name)   -> 'f07', 'm02' or 'n00' (neutral)
//   await setClientAvatar(clientId, 'f07')
//   await reloadAvatars()

type Entry = { avatar_id: string | null; gender: Gender | null; full_name: string };
let table: Record<string, Entry> = {};
let ready = false;
let loading: Promise<void> | null = null;
let columns = true; // false until supabase/sql/activity-log.sql has been run
const listeners = new Set<() => void>();
const emit = () => { table = { ...table }; listeners.forEach((f) => f()); };

/** Same client, same number, every time (FNV-1a of their id). */
export function hashId(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/**
 * The picture a client gets when nobody has chosen one: from their gender if it's set, otherwise a
 * careful guess from their first name. Unsure means the neutral picture. Never genders anyone by chance.
 */
export function defaultAvatar(seed: string, gender: Gender | null | undefined, name: string | null | undefined) {
  const g = gender ?? guessGender(name);
  if (!g) return NEUTRAL_ID;
  const pool = AVATARS.filter((a) => a.gender === g);
  return pool[hashId(seed || name || '?') % pool.length].id;
}

export function resolveAvatar(seed: string | null | undefined, name: string | null | undefined, from: Record<string, Entry> = table) {
  const e = seed ? from[seed] : undefined;
  if (e?.avatar_id && (e.avatar_id === NEUTRAL_ID || avatarById(e.avatar_id))) return e.avatar_id;
  return defaultAvatar(seed ?? '', e?.gender, e?.full_name ?? name);
}

export function reloadAvatars() {
  loading = (async () => {
    const r = await supabase.from('clients').select('id, full_name, avatar_id, gender');
    if (r.error) {
      // Before the SQL has been run the columns don't exist yet: fall back to names only
      columns = false;
      const r2 = await supabase.from('clients').select('id, full_name');
      if (r2.error) return;
      table = Object.fromEntries((r2.data ?? []).map((c: any) => [c.id, { avatar_id: null, gender: null, full_name: c.full_name }]));
    } else {
      columns = true;
      table = Object.fromEntries((r.data ?? []).map((c: any) => [c.id, { avatar_id: c.avatar_id, gender: c.gender, full_name: c.full_name }]));
      // Give every client without a picture their default one, once, so it never shifts later
      // (for example when more pictures are added to the library).
      const missing = (r.data ?? []).filter((c: any) => !c.avatar_id);
      for (const c of missing) table[c.id].avatar_id = defaultAvatar(c.id, c.gender, c.full_name);
      ready = true;
      emit();
      await Promise.all(missing.map((c: any) =>
        supabase.from('clients').update({ avatar_id: table[c.id].avatar_id }).eq('id', c.id).is('avatar_id', null)));
      return;
    }
    ready = true;
    emit();
  })();
  return loading;
}

function ensure() { if (!ready && !loading) reloadAvatars(); }

export async function setClientAvatar(clientId: string, avatarId: string, gender?: Gender | null) {
  if (!columns) throw new Error('Run supabase/sql/activity-log.sql in Supabase first, then pictures can be saved.');
  const patch: Record<string, unknown> = { avatar_id: avatarId };
  if (gender !== undefined) patch.gender = gender;
  const { error } = await supabase.from('clients').update(patch).eq('id', clientId);
  if (error) throw new Error(error.message);
  table[clientId] = { ...(table[clientId] ?? { full_name: '', gender: null }), avatar_id: avatarId,
    ...(gender !== undefined ? { gender } : {}) } as Entry;
  emit();
}

export const avatarColumnsReady = () => columns;

const subscribe = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
const getTable = () => table;

export function useClientAvatar(seed: string | null | undefined, name: string | null | undefined) {
  ensure();
  // Read the picture from the snapshot React hands back (not the module variable), so the React
  // Compiler's memoising sees the change and the picture updates once the list has loaded.
  const snap = useSyncExternalStore(subscribe, getTable, getTable);
  return resolveAvatar(seed, name, snap);
}

/** Whether this seed is a known client (so tapping the picture can open their profile). */
export const isClient = (seed: string | null | undefined) => !!seed && !!table[seed];
