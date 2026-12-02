import { StyleSheet, View } from 'react-native';
import { colors, fonts, radius, space } from '../lib/theme';
import { Text } from './AppText';

// A label on the left joined to its amount on the right by a thin coloured bar.
// The hint of colour says what the money is: red for still to collect, green for taken.
// Grey when there's nothing to flag (for example nothing left to collect).
const TONES = {
  collect: { text: colors.collect, bg: colors.collectBg, line: colors.collectLine, edge: colors.collect },
  earned: { text: colors.success, bg: colors.earnedBg, line: colors.earnedLine, edge: colors.success },
  neutral: { text: colors.text, bg: colors.cream, line: colors.border, edge: colors.border },
};

export default function ToneRow({ label, value, tone = 'neutral' }:
  { label: string; value: string; tone?: keyof typeof TONES }) {
  const t = TONES[tone];
  return (
    <View style={[s.row, { backgroundColor: t.bg, borderLeftColor: t.edge }]}
      accessible accessibilityLabel={`${label}: ${value}`}>
      <Text style={s.label}>{label}</Text>
      <View style={[s.bar, { backgroundColor: t.line }]} />
      <Text style={[s.value, { color: t.text }]}>{value}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: space.md,
    borderRadius: radius.md, borderLeftWidth: 4 },
  label: { fontFamily: fonts.detailMedium, fontSize: 16, color: colors.textSoft, flexShrink: 1 },
  bar: { flex: 1, minWidth: 12, height: 2, borderRadius: 1 },
  value: { fontFamily: fonts.bodyBold, fontSize: 17, textAlign: 'right' },
});
