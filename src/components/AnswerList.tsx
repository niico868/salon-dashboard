import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { Answer } from '../lib/answers';
import { colors, fonts, space } from '../lib/theme';
import { Text } from './AppText';

// A website form's answers as a simple two-column list: the question in bold on the left,
// the answer on the right. With `limit`, the rest hide behind "Show all answers".
export default function AnswerList({ answers, limit }: { answers: Answer[]; limit?: number }) {
  const [all, setAll] = useState(false);
  const shown = limit && !all ? answers.slice(0, limit) : answers;
  const hidden = answers.length - shown.length;
  if (!answers.length) return null;
  return (
    <View style={s.box}>
      {shown.map((a, i) => (
        <View key={`${a.label}-${i}`} style={[s.row, i > 0 && s.line]}>
          <Text style={s.label}>{a.label}:</Text>
          <Text style={s.value} selectable>{a.value}</Text>
        </View>
      ))}
      {(hidden > 0 || all) && limit && answers.length > limit ? (
        <Pressable onPress={() => setAll(!all)} hitSlop={8} style={[s.row, s.line]} accessibilityRole="button">
          <Text style={s.more}>{all ? 'Show fewer' : `Show all ${answers.length} answers`}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  box: { backgroundColor: colors.cream, borderRadius: 10, overflow: 'hidden' },
  row: { flexDirection: 'row', gap: space.sm, paddingVertical: 9, paddingHorizontal: 12 },
  line: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  label: { width: '40%', fontFamily: fonts.bodyBold, fontSize: 15, lineHeight: 21, color: colors.text },
  value: { flex: 1, fontFamily: fonts.body, fontSize: 15, lineHeight: 21, color: colors.text },
  more: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.textSoft },
});
