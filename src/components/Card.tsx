import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { colors, radius, shadow, space } from '../lib/theme';

// White card drawn by a fine hairline. `tone="cream"` is the cream panel that sits against the white page;
// `tone="soft"` is a light rose card for highlights.
export default function Card({ children, style, tone = 'plain' }:
  { children: React.ReactNode; style?: StyleProp<ViewStyle>; tone?: 'plain' | 'soft' | 'cream' }) {
  return <View style={[s.card, tone === 'soft' && s.soft, tone === 'cream' && s.cream, style]}>{children}</View>;
}

const s = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: space.lg, gap: space.sm,
    borderWidth: 1, borderColor: colors.border, ...shadow.card },
  soft: { backgroundColor: colors.blush, borderColor: colors.blush, shadowOpacity: 0, elevation: 0 },
  cream: { backgroundColor: colors.cream, borderColor: colors.cream, shadowOpacity: 0, elevation: 0 },
});
