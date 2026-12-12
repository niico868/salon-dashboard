import { guessGender } from '../gender';
import { filterAppointments, NO_FILTERS, payable, totals } from '../appointmentFilters';
import { changeLines, describeEntry, restorable, type ActivityEntry } from '../activity';
import { safetyWordOk } from '../safetyWord';
import type { AppointmentBalance } from '../types';

// Jest runs in Node; the app's types don't include Node's, hence the plain require
declare const require: (id: string) => any;
declare const __dirname: string;
const fs = require('fs');
const ROOT = `${__dirname}/../../..`;

jest.mock('../supabase', () => ({ supabase: {} }));
jest.mock('../avatarLibrary', () => {
  const ids = [...Array.from({ length: 22 }, (_, i) => `f${String(i + 1).padStart(2, '0')}`),
    ...Array.from({ length: 6 }, (_, i) => `m${String(i + 1).padStart(2, '0')}`)];
  return { AVATARS: ids.map((id) => ({ id, gender: id[0] === 'f' ? 'female' : 'male', source: 1 })), NEUTRAL_ID: 'n00',
    avatarById: () => undefined };
});

describe('avatar library', () => {
  const dir = `${ROOT}/assets/avatars`;
  const lib = fs.readFileSync(`${ROOT}/src/lib/avatarLibrary.ts`, 'utf8') as string;
  const sql = fs.readFileSync(`${ROOT}/supabase/sql/activity-log.sql`, 'utf8') as string;
  const files: string[] = fs.readdirSync(dir).filter((f: string) => f.endsWith('.webp'));
  it('lists every picture once, and every listed picture exists', () => {
    const listed = [...lib.matchAll(/id: '([a-z]\d\d)'/g)].map((m) => m[1]);
    expect(new Set(listed).size).toBe(listed.length);
    expect(listed.sort()).toEqual(files.map((f) => f.replace('.webp', '')).sort());
  });
  it('ids pass the database rule', () => {
    const rule = new RegExp(sql.match(/avatar_id ~ '([^']+)'/)![1]);
    for (const f of files) expect(rule.test(f.replace('.webp', ''))).toBe(true);
    expect(rule.test('n00')).toBe(true);
  });
});

describe('guessGender', () => {
  it('knows common names', () => {
    expect(guessGender('Alicia Ramdeen')).toBe('female');
    expect(guessGender('Krystal')).toBe('female');
    expect(guessGender('Bruce Wayne')).toBe('male');
    expect(guessGender('Kerdesha Lewis')).toBe('female');
  });
  it('stays neutral when unsure', () => {
    for (const n of ['Neikoli', 'Bin', 'test', 'Enquiry', '25/11', '', 'Jordan2x']) {
      expect(['male', null]).toContain(guessGender(n)); // Jordan is listed male; the rest must be null
    }
    expect(guessGender('Neikoli')).toBeNull();
    expect(guessGender('sdfcsdf')).toBeNull();
  });
});

describe('defaultAvatar', () => {
  const { defaultAvatar } = jest.requireActual('../avatars') as typeof import('../avatars');
  it('matches gender, is stable, and is neutral when unsure', () => {
    expect(defaultAvatar('abc', 'female', 'X')).toMatch(/^f\d\d$/);
    expect(defaultAvatar('abc', null, 'Bruce')).toMatch(/^m\d\d$/);
    expect(defaultAvatar('abc', null, 'Neikoli')).toBe('n00');
    expect(defaultAvatar('abc', 'female', 'X')).toBe(defaultAvatar('abc', 'female', 'Y'));
  });
});

const v = (o: Partial<AppointmentBalance>): AppointmentBalance => ({
  id: Math.random().toString(), client_id: 'c', service_id: null, service_name: 'Facial', price: 300,
  starts_at: '2026-12-10T14:00:00Z', ends_at: '2026-12-10T15:00:00Z', status: 'completed', notes: null,
  client_name: 'Alicia', paid: 0, balance: 300, ...o,
});

describe('All bookings filters', () => {
  const list = [
    v({ id: 'a', starts_at: '2026-11-02T14:00:00Z', price: 200, balance: 200 }),
    v({ id: 'b', starts_at: '2026-12-05T14:00:00Z', price: 500, paid: 500, balance: 0, service_name: 'Sculpt', client_name: 'Bruce' }),
    v({ id: 'c', starts_at: '2026-12-09T14:00:00Z', price: 350, status: 'cancelled' }),
  ];
  it('sorts newest and oldest first', () => {
    expect(filterAppointments(list, NO_FILTERS).map((a) => a.id)).toEqual(['c', 'b', 'a']);
    expect(filterAppointments(list, { ...NO_FILTERS, sort: 'oldest' }).map((a) => a.id)).toEqual(['a', 'b', 'c']);
    expect(filterAppointments(list, { ...NO_FILTERS, sort: 'price_high' }).map((a) => a.id)).toEqual(['b', 'c', 'a']);
  });
  it('filters by treatment, month, client, price and payment', () => {
    expect(filterAppointments(list, { ...NO_FILTERS, treatment: 'Sculpt' }).map((a) => a.id)).toEqual(['b']);
    expect(filterAppointments(list, { ...NO_FILTERS, month: '2026-11' }).map((a) => a.id)).toEqual(['a']);
    expect(filterAppointments(list, { ...NO_FILTERS, q: 'bru' }).map((a) => a.id)).toEqual(['b']);
    expect(filterAppointments(list, { ...NO_FILTERS, min: '300', max: '400' }).map((a) => a.id)).toEqual(['c']);
    expect(filterAppointments(list, { ...NO_FILTERS, payment: 'paid' }).map((a) => a.id)).toEqual(['b']);
  });
  it('only takes payment for visits that owe', () => {
    expect(list.filter(payable).map((a) => a.id)).toEqual(['a']);
    expect(totals(list).owed).toBe(200);
  });
});

describe('activity log text', () => {
  const base: ActivityEntry = { id: 1, at: new Date().toISOString(), actor_id: 'u', actor_email: 'k@x.com', actor_kind: 'account',
    table_name: 'appointments', row_id: 'r', action: 'update', changed: ['price'], old_data: { price: 300, service_name: 'Facial', starts_at: '2026-12-10T14:00:00Z' },
    new_data: { price: 350, service_name: 'Facial', starts_at: '2026-12-10T14:00:00Z' }, tx: 1, restored_at: null, purged_at: null };
  it('says who and what', () => {
    expect(describeEntry(base).who).toBe('k@x.com');
    expect(describeEntry({ ...base, actor_kind: 'website', actor_email: null }).who).toBe('Website');
    expect(changeLines(base)).toEqual([{ field: 'Price', before: 'TT$300', after: 'TT$350' }].map((l) => ({ ...l,
      before: expect.stringContaining('300'), after: expect.stringContaining('350') })));
  });
  it('deleted things can be put back for 60 days only', () => {
    const del = { ...base, action: 'delete' as const, new_data: null };
    expect(restorable(del)).toBe(true);
    expect(restorable({ ...del, at: new Date(Date.now() - 61 * 864e5).toISOString() })).toBe(false);
    expect(restorable({ ...del, restored_at: new Date().toISOString() })).toBe(false);
  });
});

describe('safety word', () => {
  it('must be typed in capitals', () => {
    expect(safetyWordOk('MELT AWAYS')).toBe(true);
    expect(safetyWordOk(' MELT  AWAYS ')).toBe(true);
    expect(safetyWordOk('melt aways')).toBe(false);
  });
});
