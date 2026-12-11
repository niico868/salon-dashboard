import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { MONTHS } from '../lib/birthdayInput';
import { haptic } from '../lib/motion';
import { colors, fonts, radius, space } from '../lib/theme';
import { Text, TextInput } from './AppText';

const FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS_IN = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

export type Birthday = { day: string; month: number | null; year: string };

/**
 * One line that says the birthday. Tap it: pick the month, then the day (only real days for that month show).
 * The year is optional and tucked behind a small link.
 */
export default function BirthdayPicker({ value, onChange, error }: { value: Birthday; onChange: (b: Birthday) => void; error?: string }) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<'month' | 'day'>('month');
  const [showYear, setShowYear] = useState(!!value.year);
  const set = value.month && value.day;
  const label = set ? `${Number(value.day)} ${FULL[value.month! - 1]}${value.year ? ` ${value.year}` : ''}` : 'Add birthday';

  return (
    <View style={{ gap: space.sm }}>
      <Pressable style={[s.row, open && s.rowOpen]} accessibilityRole="button" accessibilityLabel={`Birthday: ${set ? label : 'not set'}`}
        onPress={() => { haptic.tap(); setStep(value.month ? 'day' : 'month'); setOpen(!open); }}>
        <Ionicons name="gift-outline" size={20} color={colors.textSoft} />
        <Text style={s.rowLabel}>Birthday</Text>
        <Text style={[s.rowValue, !set && { color: colors.textMuted }]}>{label}</Text>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.textMuted} />
      </Pressable>

      {open && (
        <View style={s.panel}>
          {step === 'month' ? (
            <>
              <Text style={s.ask}>Which month?</Text>
              <View style={s.grid}>
                {MONTHS.map((m, i) => {
                  const on = value.month === i + 1;
                  return (
                    <Pressable key={m} style={[s.cell, s.monthCell, on && s.on]} accessibilityRole="radio" accessibilityState={{ checked: on }}
                      accessibilityLabel={FULL[i]}
                      onPress={() => {
                        haptic.tap();
                        const max = DAYS_IN[i];
                        onChange({ ...value, month: i + 1, day: Number(value.day) > max ? '' : value.day });
                        setStep('day');
                      }}>
                      <Text style={[s.cellText, on && s.onText]}>{m}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </>
          ) : (
            <>
              <View style={s.dayHead}>
                <Pressable onPress={() => setStep('month')} hitSlop={8} style={s.back} accessibilityRole="button" accessibilityLabel="Change month">
                  <Ionicons name="chevron-back" size={16} color={colors.textSoft} />
                  <Text style={s.backText}>{FULL[(value.month ?? 1) - 1]}</Text>
                </Pressable>
                <Text style={s.ask}>Which day?</Text>
              </View>
              <View style={s.grid}>
                {Array.from({ length: DAYS_IN[(value.month ?? 1) - 1] }, (_, i) => String(i + 1)).map((d) => {
                  const on = Number(value.day) === Number(d);
                  return (
                    <Pressable key={d} style={[s.cell, s.dayCell, on && s.on]} accessibilityRole="radio" accessibilityState={{ checked: on }}
                      onPress={() => { haptic.tap(); onChange({ ...value, day: d }); setOpen(false); }}>
                      <Text style={[s.cellText, on && s.onText]}>{d}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </>
          )}
          <View style={s.foot}>
            {showYear ? (
              <View style={s.yearBox}>
                <Text style={s.yearLabel}>Year</Text>
                <TextInput style={s.yearInput} keyboardType="number-pad" maxLength={4} placeholder="optional" value={value.year}
                  onChangeText={(year) => onChange({ ...value, year })} accessibilityLabel="Birth year (optional)" />
              </View>
            ) : (
              <Pressable onPress={() => setShowYear(true)} hitSlop={8} accessibilityRole="button">
                <Text style={s.link}>+ Add year</Text>
              </Pressable>
            )}
            {(value.month || value.day) ? (
              <Pressable onPress={() => { onChange({ day: '', month: null, year: '' }); setStep('month'); }} hitSlop={8} accessibilityRole="button">
                <Text style={[s.link, { color: colors.textMuted }]}>Clear</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      )}
      {!!error && <Text style={s.error}>{error}</Text>}
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 52, paddingHorizontal: space.md,
    borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  rowOpen: { borderColor: colors.primary },
  rowLabel: { fontFamily: fonts.bodyBold, fontSize: 16, color: colors.text },
  rowValue: { flex: 1, textAlign: 'right', fontFamily: fonts.bodyBold, fontSize: 16, color: colors.textSoft },
  panel: { gap: space.sm, padding: space.md, borderRadius: radius.md, backgroundColor: colors.cream },
  ask: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.textMuted },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  cell: { alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm, backgroundColor: colors.surface,
    borderWidth: 1, borderColor: colors.border },
  monthCell: { width: '23%', flexGrow: 1, minHeight: 44 },
  dayCell: { width: '12.5%', flexGrow: 1, minHeight: 40 },
  on: { backgroundColor: colors.primary, borderColor: colors.primary },
  cellText: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.text },
  onText: { color: colors.textOnPrimary },
  dayHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  back: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  backText: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.textSoft },
  foot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 36 },
  yearBox: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  yearLabel: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.textMuted },
  yearInput: { width: 96, borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, paddingHorizontal: 10, paddingVertical: 6,
    backgroundColor: colors.surface },
  link: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.textSoft },
  error: { color: colors.danger, fontFamily: fonts.bodyBold, fontSize: 14 },
});
