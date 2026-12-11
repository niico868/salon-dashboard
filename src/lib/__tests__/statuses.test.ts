import { PAYMENT_STATUSES, toPaymentStatus, TREATMENT_STATUSES, visitPaymentStatus } from '../statuses';

// The status lists live in three places that must never drift apart:
// the app (statuses.ts), the database rule (statuses.sql) and the email function (rules.ts).
// Jest runs in Node; the app's types don't include Node's, hence the plain require
declare const require: (id: string) => any;
declare const __dirname: string;
const read = (f: string): string => require('fs').readFileSync(`${__dirname}/../../../${f}`, 'utf8');
const sql = read('supabase/sql/statuses.sql');
const listIn = (constraint: string) => {
  const m = sql.match(new RegExp(`${constraint}\\s+check \\(status in \\(([^)]*)\\)\\)`));
  if (!m) throw new Error(`${constraint} not found in statuses.sql`);
  return m[1].split(',').map((x: string) => x.trim().replace(/'/g, ''));
};

describe('fixed status lists', () => {
  it('treatment statuses match the database rule', () => {
    expect(listIn('appointments_status_check').sort()).toEqual([...TREATMENT_STATUSES].sort());
  });
  it('payment statuses match the database rule', () => {
    expect(listIn('payments_status_check').sort()).toEqual([...PAYMENT_STATUSES].sort());
  });
  it('the email function knows the same treatment statuses', () => {
    const rules = read('supabase/functions/client-messages/rules.ts');
    const m = rules.match(/status: ((?:'\w+'\s*\|?\s*)+);/);
    const fromRules = m![1].split('|').map((x: string) => x.trim().replace(/'/g, ''));
    expect(fromRules.sort()).toEqual([...TREATMENT_STATUSES].sort());
  });
});

describe('payment status of a visit', () => {
  const v = (status: string, price: number, paid: number) => ({ status, price, paid, balance: price - paid });
  it('is Paid when nothing is owed', () => expect(visitPaymentStatus(v('completed', 300, 300))).toBe('paid'));
  it('is Unpaid when part paid', () => expect(visitPaymentStatus(v('booked', 300, 100))).toBe('unpaid'));
  it('is Unpaid when no price is set yet', () => expect(visitPaymentStatus(v('booked', 0, 0))).toBe('unpaid'));
  it('is Cancelled for a cancelled visit with nothing paid', () => expect(visitPaymentStatus(v('cancelled', 300, 0))).toBe('cancelled'));
  it('stays Paid for a no-show that paid a deposit', () => expect(visitPaymentStatus(v('no_show', 300, 100))).toBe('paid'));
  it('reads the old words safely', () => {
    expect(toPaymentStatus('pending')).toBe('unpaid');
    expect(toPaymentStatus('refunded')).toBe('cancelled');
    expect(toPaymentStatus('failed')).toBe('cancelled');
  });
});
