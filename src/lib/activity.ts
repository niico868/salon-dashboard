import { format } from 'date-fns';
import { TTD } from './money';
import { PAYMENT, TREATMENT, toPaymentStatus } from './statuses';

// Turning activity_log lines (supabase/sql/activity-log.sql) into plain English.
//   describeEntry(e) -> { title: 'Payment taken: TT$350 from Alicia', who: 'krystal@…' }
//   changeLines(e)   -> [{ field: 'Price', before: 'TT$300', after: 'TT$350' }, …]

export type ActivityEntry = {
  id: number; at: string; actor_id: string | null; actor_email: string | null;
  actor_kind: 'account' | 'website' | 'automatic';
  table_name: 'clients' | 'appointments' | 'payments' | 'services' | 'enquiries' | 'email_settings' | string;
  row_id: string | null; action: 'insert' | 'update' | 'delete'; changed: string[];
  old_data: Record<string, any> | null; new_data: Record<string, any> | null;
  tx: number; restored_at: string | null; purged_at: string | null;
};

export const KEEP_DAYS = 60;

const THING: Record<string, string> = {
  clients: 'Client', appointments: 'Booking', payments: 'Payment', services: 'Service',
  enquiries: 'Website message', email_settings: 'Email settings',
};
export const thingName = (t: string) => THING[t] ?? t;

const FIELD: Record<string, string> = {
  full_name: 'Name', phone: 'Phone', email: 'Email', birthday: 'Birthday', preferences: 'Preferences', notes: 'Notes',
  follow_up_date: 'Follow-up date', follow_up_note: 'Follow-up note', marketing_opt_in: 'Offers by email',
  emails_off: 'All emails off', avatar_id: 'Picture', gender: 'Gender', service_name: 'Treatment', service_id: 'Treatment link',
  price: 'Price', starts_at: 'Starts', ends_at: 'Ends', status: 'Status', completed_at: 'Marked done at',
  amount: 'Amount', method: 'Paid by', paid_at: 'Paid at', reference: 'Reference', payment_url: 'Payment link', note: 'Note',
  name: 'Name', category: 'Category', duration_min: 'Length (minutes)', active: 'On the menu', message: 'Message',
  source: 'Form', handled_at: 'Handled at', client_id: 'Client', appointment_id: 'Visit',
  paused: 'Emails paused', off_kinds: 'Emails turned off', birthday_discount: 'Birthday discount', wording: 'Email wording',
  aftercare: 'Aftercare wording', review_url: 'Google review link',
};
// Housekeeping fields nobody needs to read
const HIDDEN = new Set(['id', 'owner_id', 'created_at', 'unsubscribe_token', 'updated_at']);

export const fieldName = (k: string) => FIELD[k] ?? k.replace(/_/g, ' ');

const MONEY = new Set(['price', 'amount']);
const WHEN = new Set(['starts_at', 'ends_at', 'completed_at', 'paid_at', 'handled_at']);

export function showValue(table: string, k: string, v: any): string {
  if (v === null || v === undefined || v === '') return '(empty)';
  if (MONEY.has(k)) return TTD(Number(v));
  if (WHEN.has(k)) return format(new Date(v), 'EEE d MMM yyyy, h:mm a');
  if (k === 'birthday' || k === 'follow_up_date') return format(new Date(v + 'T12:00'), 'd MMMM yyyy');
  if (k === 'status' && table === 'appointments') return TREATMENT[v as keyof typeof TREATMENT]?.label ?? String(v);
  if (k === 'status' && table === 'payments') return PAYMENT[toPaymentStatus(v)].label;
  if (typeof v === 'boolean') return v ? 'Yes' : 'No';
  if (k === 'gender') return v === 'female' ? 'Female' : v === 'male' ? 'Male' : String(v);
  if (typeof v === 'object') return JSON.stringify(v, null, 1);
  return String(v);
}

export function whoDidIt(e: Pick<ActivityEntry, 'actor_kind' | 'actor_email'>) {
  if (e.actor_kind === 'website') return 'Website';
  if (e.actor_kind === 'automatic') return 'Automatic';
  return e.actor_email ?? 'Your account';
}

/** A one-line summary of a log line. */
export function describeEntry(e: ActivityEntry) {
  const row = e.new_data ?? e.old_data ?? {};
  const who = whoDidIt(e);
  const label = row.full_name ?? row.name ?? row.client_name ?? '';
  let title: string;
  if (e.table_name === 'appointments') {
    const when = row.starts_at ? format(new Date(row.starts_at), 'd MMM, h:mm a') : '';
    const what = `${row.service_name ?? 'Booking'}${when ? `, ${when}` : ''}`;
    if (e.action === 'insert') title = `Booked: ${what}`;
    else if (e.action === 'delete') title = `Booking deleted: ${what}`;
    else if (e.changed.includes('status')) title = `${what}: ${showValue('appointments', 'status', e.old_data?.status)} to ${showValue('appointments', 'status', e.new_data?.status)}`;
    else if (e.changed.includes('starts_at')) title = `Moved: ${row.service_name ?? 'booking'} to ${when}`;
    else title = `Booking changed: ${what}`;
  } else if (e.table_name === 'payments') {
    const amt = row.amount != null ? TTD(Number(row.amount)) : '';
    title = e.action === 'insert' ? `Payment taken: ${amt}` : e.action === 'delete' ? `Payment deleted: ${amt}` : `Payment changed: ${amt}`;
  } else {
    const thing = thingName(e.table_name);
    const verb = e.action === 'insert' ? 'added' : e.action === 'delete' ? 'deleted' : 'changed';
    title = `${thing} ${verb}${label ? `: ${label}` : ''}`;
  }
  if (e.action === 'update' && !title.includes(' to ') && e.changed.length) {
    const shown = e.changed.filter((k) => !HIDDEN.has(k)).map(fieldName);
    if (shown.length) title += ` (${shown.slice(0, 3).join(', ')}${shown.length > 3 ? '…' : ''})`;
  }
  return { title, who };
}

/** Field by field, what it was and what it became. */
export function changeLines(e: ActivityEntry) {
  const keys = e.action === 'update' ? e.changed : Object.keys((e.action === 'insert' ? e.new_data : e.old_data) ?? {});
  return keys.filter((k) => !HIDDEN.has(k)).map((k) => ({
    field: fieldName(k),
    before: e.action === 'insert' ? null : showValue(e.table_name, k, e.old_data?.[k]),
    after: e.action === 'delete' ? null : showValue(e.table_name, k, e.new_data?.[k]),
  }));
}

/** Can this deleted thing still be put back? */
export function restorable(e: ActivityEntry, now = Date.now()) {
  return e.action === 'delete' && !e.restored_at && !e.purged_at && !!e.old_data
    && now - new Date(e.at).getTime() < KEEP_DAYS * 864e5;
}

export function daysLeft(e: ActivityEntry, now = Date.now()) {
  return Math.max(0, Math.ceil(KEEP_DAYS - (now - new Date(e.at).getTime()) / 864e5));
}
