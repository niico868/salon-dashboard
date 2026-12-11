import { StyleSheet, Text, View } from 'react-native';
import { TTD } from '../lib/money';
import { BILLABLE_TREATMENT, PAYMENT, T, toPaymentStatus, TREATMENT, visitPaymentStatus, type PaymentStatus, type Tone, type TreatmentStatus } from '../lib/statuses';
import { colors, fonts, radius } from '../lib/theme';

// Small coloured pills with fixed meanings, used on lists, the calendar and appointment screens.
// Treatment and payment words come from src/lib/statuses.ts, so every screen says the same thing.
//   <TreatmentChip status="booked" />          -> Awaiting
//   <PaymentChip status="unpaid" />            -> Unpaid
//   <VisitPaymentChip a={visit} />             -> Paid / Unpaid · TT$200.00 / Cancelled
//   <StatusChip status="website" label="New" /> for anything else

const TONE: Record<Tone, { fg: string; bg: string }> = {
  brand:   { fg: colors.textSoft, bg: colors.cream },
  success: { fg: colors.success, bg: colors.successBg },
  warning: { fg: colors.warning, bg: colors.warningBg },
  danger:  { fg: colors.danger,  bg: colors.dangerBg },
  neutral: { fg: colors.neutral, bg: colors.neutralBg },
};

/** The colour for a treatment status, for calendar dots and the line down the side of a row. */
export const TREATMENT_COLOR: Record<TreatmentStatus, string> = {
  booked: colors.primary, completed: colors.success, no_show: colors.neutral, cancelled: colors.neutral,
};

// Other chips that are not treatment or payment statuses
export type ChipStatus = 'overdue' | 'due' | 'website' | 'on' | 'off' | 'hidden';
const OTHER: Record<ChipStatus, { label: string; tone: Tone }> = {
  overdue: { label: 'Overdue', tone: 'danger' },
  due:     { label: 'Due',     tone: 'warning' },
  website: { label: 'Website', tone: 'brand' },
  on:      { label: 'On',      tone: 'success' },
  off:     { label: 'Off',     tone: 'neutral' },
  hidden:  { label: 'Hidden',  tone: 'neutral' },
};

export function Chip({ label, tone, small }: { label: string; tone: Tone; small?: boolean }) {
  const t = TONE[tone];
  return (
    <View style={[s.chip, small && s.chipSmall, { backgroundColor: t.bg }]}>
      <Text style={[s.text, small && s.textSmall, { color: t.fg }]}>{label}</Text>
    </View>
  );
}

export default function StatusChip({ status, label }: { status: ChipStatus; label?: string }) {
  const o = OTHER[status];
  return <Chip label={label ?? o.label} tone={o.tone} />;
}

/** Awaiting / Done / No-show / Cancelled. `late` marks an Awaiting visit whose time has passed. */
export function TreatmentChip({ status, late, small }: { status: TreatmentStatus; late?: boolean; small?: boolean }) {
  const t = TREATMENT[status] ?? TREATMENT.booked;
  return <Chip label={t.label} tone={late && status === T.awaiting ? 'warning' : t.tone} small={small} />;
}

export function PaymentChip({ status, label, small }: { status: PaymentStatus | string; label?: string; small?: boolean }) {
  const p = PAYMENT[toPaymentStatus(status)];
  return <Chip label={label ?? p.label} tone={p.tone} small={small} />;
}

/** The payment status of a whole visit. Unpaid visits show what is still owed. */
type VisitMoney = { status: string; price: number | string; balance: number | string; paid: number | string };
export function VisitPaymentChip({ a, small }: { a: VisitMoney; small?: boolean }) {
  const st = visitPaymentStatus(a);
  if (st !== 'unpaid') return <PaymentChip status={st} small={small} />;
  const extra = Number(a.price) <= 0 ? 'no price'
    : Number(a.paid) > 0 ? `${TTD(Number(a.balance))} left` : TTD(Number(a.balance));
  return <PaymentChip status="unpaid" label={`${PAYMENT.unpaid.label} · ${extra}`} small={small} />;
}

/** Both statuses of a visit, side by side, to sit next to the client's name in a list. */
export function VisitChips({ a, late }: { a: VisitMoney & { status: TreatmentStatus }; late?: boolean }) {
  return (
    <>
      <TreatmentChip status={a.status} late={late} small />
      {BILLABLE_TREATMENT.includes(a.status) && <VisitPaymentChip a={a} small />}
    </>
  );
}

const s = StyleSheet.create({
  chip: { alignSelf: 'flex-start', borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 5 },
  text: { fontFamily: fonts.bodyBold, fontSize: 14 },
  chipSmall: { paddingHorizontal: 9, paddingVertical: 3 },
  textSmall: { fontSize: 13 },
});
