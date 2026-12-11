import { Pressable, StyleSheet, View } from 'react-native';
import { haptic } from '../lib/motion';
import { PAYMENT, PAYMENT_STATUSES, TREATMENT, TREATMENT_STATUSES, type PaymentStatus, type Tone, type TreatmentStatus } from '../lib/statuses';
import { colors, fonts, radius, space, touch } from '../lib/theme';
import { Text } from './AppText';

// The one way to change a status: a row of buttons, the chosen one filled in its colour.
// The choices always come from the fixed lists in src/lib/statuses.ts.
//   <TreatmentStatusPicker value={a.status} onChange={setStatus} />
//   <PaymentStatusPicker value={p.status} onChange={(s) => setPaymentStatus(p, s)} compact />

const FILL: Record<Tone, string> = {
  brand: colors.primary, success: colors.success, warning: colors.warning, danger: colors.danger, neutral: colors.neutral,
};

function Picker<V extends string>({ options, value, onChange, compact, label }: {
  options: { value: V; label: string; tone: Tone }[]; value: V; onChange: (v: V) => void; compact?: boolean; label: string;
}) {
  return (
    <View style={[s.wrap, compact && s.wrapCompact]} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable key={o.value} onPress={() => { if (!on) { haptic.tap(); onChange(o.value); } }}
            style={[s.btn, compact && s.btnCompact, on && { backgroundColor: FILL[o.tone] }]}
            accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${label}: ${o.label}`}>
            <Text style={[s.text, compact && s.textCompact, on && s.textOn]} numberOfLines={1}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function TreatmentStatusPicker({ value, onChange }: { value: TreatmentStatus; onChange: (s: TreatmentStatus) => void }) {
  return <Picker label="Treatment status" value={value} onChange={onChange}
    options={TREATMENT_STATUSES.map((v) => ({ value: v, label: TREATMENT[v].label, tone: TREATMENT[v].tone }))} />;
}

export function PaymentStatusPicker({ value, onChange, compact }: { value: PaymentStatus; onChange: (s: PaymentStatus) => void; compact?: boolean }) {
  return <Picker label="Payment status" value={value} onChange={onChange} compact={compact}
    options={PAYMENT_STATUSES.map((v) => ({ value: v, label: PAYMENT[v].label, tone: PAYMENT[v].tone }))} />;
}

const s = StyleSheet.create({
  wrap: { flexDirection: 'row', backgroundColor: colors.background, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border,
    padding: 4, gap: 4 },
  wrapCompact: { alignSelf: 'stretch' },
  btn: { flex: 1, minHeight: touch.min - 4, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm, paddingHorizontal: space.xs },
  btnCompact: { minHeight: 44 },
  text: { fontFamily: fonts.bodyMedium, fontSize: 15, color: colors.textSoft },
  textCompact: { fontSize: 14 },
  textOn: { fontFamily: fonts.bodyBold, color: colors.textOnPrimary },
});
