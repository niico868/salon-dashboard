import { format } from 'date-fns';
import { visitPaymentStatus, type PaymentStatus, type TreatmentStatus } from './statuses';
import type { AppointmentBalance } from './types';

// Filters and sorting for the "All" bookings list on the Calendar. Kept apart from the screen so
// it can be tested: filterAppointments(list, filters) -> the visits to show, in order.

export type Sort = 'newest' | 'oldest' | 'price_high' | 'price_low';
export type Filters = {
  q: string;                         // client name (or part of it)
  treatment: string | null;          // service name, exactly
  month: string | null;              // 'yyyy-MM'
  status: TreatmentStatus | null;
  payment: PaymentStatus | null;
  min: string; max: string;          // price range, as typed
  sort: Sort;
};
export const NO_FILTERS: Filters = { q: '', treatment: null, month: null, status: null, payment: null, min: '', max: '', sort: 'newest' };

const num = (s: string) => (s.trim() === '' || !Number.isFinite(Number(s)) ? null : Number(s));

export function filterAppointments(list: AppointmentBalance[], f: Filters) {
  const q = f.q.trim().toLowerCase();
  const min = num(f.min), max = num(f.max);
  const out = list.filter((a) => {
    if (q && !`${a.client_name} ${a.service_name}`.toLowerCase().includes(q)) return false;
    if (f.treatment && a.service_name !== f.treatment) return false;
    if (f.month && format(new Date(a.starts_at), 'yyyy-MM') !== f.month) return false;
    if (f.status && a.status !== f.status) return false;
    if (f.payment && visitPaymentStatus(a) !== f.payment) return false;
    const price = Number(a.price);
    if (min !== null && price < min) return false;
    if (max !== null && price > max) return false;
    return true;
  });
  const t = (a: AppointmentBalance) => new Date(a.starts_at).getTime();
  const by: Record<Sort, (a: AppointmentBalance, b: AppointmentBalance) => number> = {
    newest: (a, b) => t(b) - t(a),
    oldest: (a, b) => t(a) - t(b),
    price_high: (a, b) => Number(b.price) - Number(a.price) || t(b) - t(a),
    price_low: (a, b) => Number(a.price) - Number(b.price) || t(b) - t(a),
  };
  return out.sort(by[f.sort]);
}

/** How many filters are switched on (sort doesn't count). */
export const activeFilterCount = (f: Filters) =>
  [f.q.trim(), f.treatment, f.month, f.status, f.payment, f.min.trim(), f.max.trim()].filter(Boolean).length;

/** Totals for what's showing. */
export function totals(list: AppointmentBalance[]) {
  return list.reduce((t, a) => ({
    value: t.value + Number(a.price),
    paid: t.paid + Number(a.paid),
    owed: t.owed + ((a.status === 'booked' || a.status === 'completed') ? Math.max(0, Number(a.balance)) : 0),
  }), { value: 0, paid: 0, owed: 0 });
}

/** Visits that "Mark as paid" would take a payment for: still owing, with a price, not cancelled or no-show. */
export const payable = (a: AppointmentBalance) =>
  (a.status === 'booked' || a.status === 'completed') && Number(a.price) > 0 && Number(a.balance) > 0;
