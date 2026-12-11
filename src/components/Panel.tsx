import { Pressable, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { colors, fonts, radius, shadow, space } from '../lib/theme';
import { Text } from './AppText';
import Frost, { FROST } from './Frost';

// A titled section: a heading with a fine gold rule under it, an optional link on the right,
// and its rows inside a white box drawn by a hairline. `tone="cream"` for the contrasting panel.
export default function Panel({ title, count, action, onAction, children, style, tone = 'plain', flush }: {
  title: string; count?: number; action?: string; onAction?: () => void; children: React.ReactNode;
  style?: StyleProp<ViewStyle>; tone?: 'plain' | 'cream'; flush?: boolean;
}) {
  return (
    <View style={[s.panel, style]}>
      <Frost />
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
      <View style={flush ? s.list : s.body}>{children}</View>
    </View>
  );
}

const s = StyleSheet.create({
  panel: { backgroundColor: FROST.mid, borderRadius: radius.lg, borderWidth: 1, borderColor: FROST.border, overflow: 'hidden', ...shadow.card },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.lg, paddingTop: space.lg, paddingBottom: space.md },
  title: { fontFamily: fonts.heading, fontSize: 19, color: colors.heading },
  count: { minWidth: 22, height: 22, borderRadius: 11, backgroundColor: colors.cream, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  countText: { color: colors.textSoft, fontFamily: fonts.bodyBold, fontSize: 12 },
  action: { color: colors.textSoft, fontFamily: fonts.bodyBold, fontSize: 14 },
  rule: { height: StyleSheet.hairlineWidth, backgroundColor: colors.gold, opacity: 0.55, marginHorizontal: space.lg },
  body: { padding: space.lg, gap: space.md },
  // Rows inside a section are their own small white cards, with a gap between each
  list: { padding: space.md, gap: space.sm },
});
