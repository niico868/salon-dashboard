// THE status lists for the whole dashboard. Every screen, query and chip reads them from here.
//
// Statuses drive the client emails (reminders, aftercare, moved/cancelled), future WhatsApp
// messages and the money figures, so they are fixed. The database only accepts these values
// (see supabase/sql/statuses.sql), and a test checks that the two lists stay the same.
//
// The stored word ("key") never changes, so the website booking form and the email function keep
// working. What Krystal reads ("label") can be renamed here in one place.

// ─── Treatments (one booked visit) ──────────────────────────────────────────────────────────────
export const TREATMENT_STATUSES = ['booked', 'completed', 'no_show', 'cancelled'] as const;
export type TreatmentStatus = (typeof TREATMENT_STATUSES)[number];

/** Use these names in code instead of typing the stored words. */
export const T = { awaiting: 'booked', done: 'completed', noShow: 'no_show', cancelled: 'cancelled' } as const satisfies
  Record<string, TreatmentStatus>;

export const TREATMENT: Record<TreatmentStatus, { label: string; tone: Tone; means: string; emails: string }> = {
  booked:    { label: 'Awaiting',  tone: 'brand',   means: 'Booked and still to happen.',
    emails: 'Reminders go out 2 days and 1 day before.' },
  completed: { label: 'Done',      tone: 'success', means: 'The treatment happened.',
    emails: 'Aftercare goes out, then a check-in and rebooking offers.' },
  no_show:   { label: 'No-show',   tone: 'danger',  means: 'They did not come.',
    emails: 'No emails are sent.' },
  cancelled: { label: 'Cancelled', tone: 'neutral', means: 'The visit is off.',
    emails: 'The client gets a "booking cancelled" email.' },
};

/** Still on the books: blocks the time slot and gets reminders. */
export const OPEN_TREATMENT: readonly TreatmentStatus[] = [T.awaiting];
/** Counts towards sales and money owed. */
export const BILLABLE_TREATMENT: readonly TreatmentStatus[] = [T.awaiting, T.done];

// ─── Payments (one amount paid, or a payment link sent) ─────────────────────────────────────────
export const PAYMENT_STATUSES = ['unpaid', 'paid', 'cancelled'] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const P = { unpaid: 'unpaid', paid: 'paid', cancelled: 'cancelled' } as const satisfies Record<string, PaymentStatus>;

export const PAYMENT: Record<PaymentStatus, { label: string; tone: Tone; means: string }> = {
  unpaid:    { label: 'Unpaid',    tone: 'warning', means: 'Money still to come in.' },
  paid:      { label: 'Paid',      tone: 'success', means: 'The money is in. Counts in Money.' },
  cancelled: { label: 'Cancelled', tone: 'neutral', means: 'Voided or refunded. Left out of Money.' },
};

/** Older rows (before Dec 2026) used other words. Read them safely until the SQL has been run. */
export function toPaymentStatus(s: string | null | undefined): PaymentStatus {
  if (s === 'paid') return 'paid';
  if (s === 'unpaid' || s === 'pending') return 'unpaid';
  return 'cancelled'; // cancelled, failed, refunded
}

/**
 * The payment status of a whole visit, from its price and what has been paid.
 * Partly paid visits are Unpaid (they still owe), with the amount shown next to it.
 */
export function visitPaymentStatus(a: { status: string; price: number | string; balance: number | string; paid: number | string }):
  PaymentStatus {
  if (a.status === T.cancelled || a.status === T.noShow) return Number(a.paid) > 0 ? 'paid' : 'cancelled';
  if (Number(a.price) <= 0) return 'unpaid';
  return Number(a.balance) > 0 ? 'unpaid' : 'paid';
}

export type Tone = 'brand' | 'success' | 'warning' | 'danger' | 'neutral';
