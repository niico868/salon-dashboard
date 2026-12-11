import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { AppState } from 'react-native';
import CatchUpSheet from '../components/CatchUpSheet';
import CheckoutSheet from '../components/CheckoutSheet';
import QuickBookSheet, { type QuickBookOptions } from '../components/QuickBookSheet';
import { T } from './statuses';
import { supabase } from './supabase';

// The three sheets that can open from anywhere in the app:
//   const { openBooking, openCheckout, openCatchUp, version } = useSheets();
//   openBooking({ date: '2026-12-12', time: '14:30', clientId })   the ＋ "New booking" sheet
//   openCheckout(appointmentId)                                    take payment for a visit
//   openCatchUp()                                                  visits that passed with nothing marked
// `version` goes up whenever a sheet saves something, so open pages can reload.

type Ctx = {
  openBooking: (o?: QuickBookOptions) => void;
  openCheckout: (appointmentId: string) => void;
  openCatchUp: () => void;
  version: number;
  changed: () => void;
  /** How many past visits are still Awaiting (shown as a badge and on Today). */
  catchUpCount: number;
};

const SheetsContext = createContext<Ctx>({
  openBooking: () => {}, openCheckout: () => {}, openCatchUp: () => {}, version: 0, changed: () => {}, catchUpCount: 0,
});
export const useSheets = () => useContext(SheetsContext);

const SNOOZE_KEY = 'catchup-snoozed-until';
const SNOOZE_MS = 2 * 60 * 60 * 1000;          // "Later" hides the reminder for 2 hours
const CHECK_EVERY_MS = 10 * 60 * 1000;         // look for newly finished visits every 10 minutes

export function SheetsProvider({ children }: { children: React.ReactNode }) {
  const [booking, setBooking] = useState<QuickBookOptions | null>(null);
  const [checkout, setCheckout] = useState<string | null>(null);
  const [catchUp, setCatchUp] = useState(false);
  const [version, setVersion] = useState(0);
  const [catchUpCount, setCatchUpCount] = useState(0);
  const openRef = useRef(false);
  useEffect(() => { openRef.current = !!booking || !!checkout || catchUp; }, [booking, checkout, catchUp]);

  const changed = useCallback(() => setVersion((v) => v + 1), []);

  // Prompt for visits whose time has passed with nothing marked: on opening the app, when it comes
  // back to the front, and every 10 minutes while it's open. "Later" snoozes it for 2 hours.
  const check = useCallback(async (auto: boolean) => {
    const { data, error } = await supabase.from('appointments').select('id')
      .eq('status', T.awaiting).lt('ends_at', new Date().toISOString());
    if (error) return;
    const n = data?.length ?? 0;
    setCatchUpCount(n);
    if (!auto || n === 0 || openRef.current) return;
    const until = Number(await AsyncStorage.getItem(SNOOZE_KEY).catch(() => null)) || 0;
    if (Date.now() >= until) setCatchUp(true);
  }, []);

  useEffect(() => {
    const first = setTimeout(() => check(true), 0);
    const timer = setInterval(() => check(true), CHECK_EVERY_MS);
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active') check(true); });
    return () => { clearTimeout(first); clearInterval(timer); sub.remove(); };
  }, [check]);
  useEffect(() => { const t = setTimeout(() => check(false), 0); return () => clearTimeout(t); }, [version, check]);

  const value: Ctx = {
    openBooking: (o) => setBooking(o ?? {}),
    openCheckout: (id) => setCheckout(id),
    openCatchUp: () => setCatchUp(true),
    version, changed, catchUpCount,
  };

  return (
    <SheetsContext.Provider value={value}>
      {children}
      {booking && <QuickBookSheet options={booking} onClose={() => setBooking(null)} onSaved={changed} />}
      {checkout && <CheckoutSheet appointmentId={checkout} onClose={() => setCheckout(null)} onSaved={changed} />}
      {catchUp && <CatchUpSheet onSaved={changed}
        onClose={() => setCatchUp(false)}
        onLater={() => { setCatchUp(false); AsyncStorage.setItem(SNOOZE_KEY, String(Date.now() + SNOOZE_MS)).catch(() => {}); }}
        onTakePayment={(id) => { setCatchUp(false); setCheckout(id); }} />}
    </SheetsContext.Provider>
  );
}

/**
 * Loads a page's data when it opens, and again whenever a sheet saves something
 * (a booking, a payment, a status), so every page stays current.
 */
export function useLoad(load: () => unknown) {
  const { version } = useSheets();
  useFocusEffect(useCallback(() => { void version; load(); }, [load, version]));
}
