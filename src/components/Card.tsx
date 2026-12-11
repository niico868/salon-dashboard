import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { colors, radius, shadow, space } from '../lib/theme';
import Frost, { FROST } from './Frost';

// Every section sits on its own frosted cream card against the white page, with space between cards.
// `tone="white"` is a plain white card (for things placed on a cream panel); `tone="soft"` is light rose for highlights.
export default function Card({ children, style, tone = 'frost' }:
  { children: React.ReactNode; style?: StyleProp<ViewStyle>; tone?: 'frost' | 'plain' | 'white' | 'soft' | 'cream' }) {
  const frost = tone === 'frost' || tone === 'plain' || tone === 'cream';
  return (
    <View style={[s.card, frost && s.frost, tone === 'white' && s.white, tone === 'soft' && s.soft, style]}>
      {frost && <Frost />}
      {children}
    </View>
  );
}

const s = StyleSheet.create({
  card: { borderRadius: radius.lg, padding: space.lg, gap: space.sm, overflow: 'hidden', borderWidth: 1 },
  frost: { backgroundColor: FROST.mid, borderColor: FROST.border, ...shadow.card },
  white: { backgroundColor: colors.surface, borderColor: colors.border },
  soft: { backgroundColor: colors.cream, borderColor: colors.cream },
});
