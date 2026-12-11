import AsyncStorage from '@react-native-async-storage/async-storage';

// Page tips: one or two lines at the top of a page saying what matters most there.
// Each page counts its own visits on this phone. A tip shows in full for the first few visits,
// then folds into a small "Tip" button. "Got it" folds it straight away.
// Settings -> "Show page tips again" brings every tip back.

const KEY = 'mea.hints.v1';
export const SHOW_FULL_VISITS = 6;          // full tip for this many visits, then it folds away
const SAME_VISIT_MS = 20 * 60_000;           // coming back within 20 minutes is the same visit

export type HintState = { visits: number; last: number; folded: boolean };
type Store = Record<string, HintState>;

let cache: Store | null = null;
const listeners = new Set<() => void>();

async function read(): Promise<Store> {
  if (cache) return cache;
  try { cache = JSON.parse((await AsyncStorage.getItem(KEY)) ?? '{}') as Store; } catch { cache = {}; }
  return cache;
}
async function write(next: Store) {
  cache = next;
  listeners.forEach((f) => f());
  await AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
}

/** Pure rule, kept apart so it can be tested: count a visit unless it is the same sitting. */
export function countVisit(prev: HintState | undefined, now: number): HintState {
  const p = prev ?? { visits: 0, last: 0, folded: false };
  if (prev && prev.visits > 0 && now - prev.last < SAME_VISIT_MS) return { ...p, last: now };
  const visits = p.visits + 1;
  return { visits, last: now, folded: p.folded || visits > SHOW_FULL_VISITS };
}

export async function recordVisit(page: string): Promise<HintState> {
  const s = await read();
  const next = countVisit(s[page], Date.now());
  await write({ ...s, [page]: next });
  return next;
}

export async function setFolded(page: string, folded: boolean) {
  const s = await read();
  const p = s[page] ?? { visits: 0, last: Date.now(), folded };
  await write({ ...s, [page]: { ...p, folded } });
}

export async function resetHints() {
  await write({});
}

export async function getHint(page: string): Promise<HintState | undefined> {
  return (await read())[page];
}

export function onHintsChange(f: () => void) {
  listeners.add(f);
  return () => { listeners.delete(f); };
}
