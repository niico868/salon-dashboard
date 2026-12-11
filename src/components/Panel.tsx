import { Pressable, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { colors, fonts, radius, space } from '../lib/theme';
import { Text } from './AppText';

// A titled section: a heading with a fine gold rule under it, an optional link on the right,
// and its rows inside a white box drawn by a hairline. `tone="cream"` for the contrasting panel.
export default function Panel({ title, count, action, onAction, children, style, tone = 'plain', flush }: {
  title: string; count?: number; action?: string; onAction?: () => void; children: React.ReactNode;
  style?: StyleProp<ViewStyle>; tone?: 'plain' | 'cream'; flush?: boolean;
}) {
  return (
    <View style={[s.panel, tone === 'cream' && s.cream, style]}>
      <View style={s.head}>
        <Text style={s.title} accessibilityRole="header">{title}</Text>
        {count != null && count > 0 && <View style={s.count}><Text style={s.countText}>{count}</Text></View>}
        <View style={{ flex: 1 }} />
        {action && onAction && (
          <Pressable onPress={onAction} hitSlop={10} accessibilityRole="button">
            <Text style={s.action}>{action}</Text>
          </Pressable>
        )}
      </View>
      <View style={s.rule} />
      <View style={flush ? null : s.body}>{children}</View>
    </View>
  );
}

const s = StyleSheet.create({
  panel: { backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  cream: { backgroundColor: colors.cream, borderColor: colors.cream },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.lg, paddingTop: space.lg, paddingBottom: space.md },
  title: { fontFamily: fonts.heading, fontSize: 19, color: colors.text },
  count: { minWidth: 22, height: 22, borderRadius: 11, backgroundColor: colors.blush, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  countText: { color: colors.primary, fontFamily: fonts.bodyBold, fontSize: 12 },
  action: { color: colors.primary, fontFamily: fonts.bodyBold, fontSize: 14 },
  rule: { height: StyleSheet.hairlineWidth, backgroundColor: colors.gold, opacity: 0.55, marginHorizontal: space.lg },
  body: { padding: space.lg, gap: space.md },
});
