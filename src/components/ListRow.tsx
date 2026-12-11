import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View, ViewStyle } from 'react-native';
import { colors, fonts, radius, shadow, space, touch } from '../lib/theme';
import { Text } from './AppText';
import Frost, { FROST } from './Frost';
import PressableScale from './PressableScale';

// One tappable line in a list: something on the left (time, avatar, icon), a title and subtitle,
// a status chip right beside the title (`status`), something on the right (an amount) and an arrow showing it opens.
type Props = {
  title: string;
  subtitle?: string;
  left?: React.ReactNode;
  status?: React.ReactNode;  // chip(s) shown right next to the title, so the status reads with the name
  right?: React.ReactNode;
  below?: React.ReactNode;
  onPress?: () => void;
  onLongPress?: () => void;  // press and hold, e.g. to change a visit's status
  accent?: string;          // coloured stripe on the left edge
  style?: ViewStyle;
  accessibilityLabel?: string;
};

export default function ListRow({ title, subtitle, left, status, right, below, onPress, onLongPress, accent, style, accessibilityLabel }: Props) {
  const body = (
    <View style={[s.row, accent ? { borderLeftWidth: 5, borderLeftColor: accent } : null, style]}>
      <Frost />
      <View style={s.line}>
        {left}
        <View style={{ flex: 1, gap: 2 }}>
          <View style={s.titleLine}>
            <Text style={s.title} numberOfLines={1}>{title}</Text>
            {status}
          </View>
          {subtitle ? <Text style={s.sub} numberOfLines={2}>{subtitle}</Text> : null}
        </View>
        {right}
        {onPress ? <Ionicons name="chevron-forward" size={20} color={colors.textMuted} /> : null}
      </View>
      {below}
    </View>
  );
  if (!onPress) return body;
  return (
    <PressableScale onPress={onPress} onLongPress={onLongPress} delayLongPress={450} accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? title}>
      {body}
    </PressableScale>
  );
}

const s = StyleSheet.create({
  row: { backgroundColor: FROST.mid, overflow: 'hidden', borderRadius: radius.lg, paddingHorizontal: space.lg, paddingVertical: space.md,
    minHeight: touch.min + 16, justifyContent: 'center', gap: space.md, borderWidth: 1, borderColor: FROST.border, ...shadow.card },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  titleLine: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.sm, rowGap: 4 },
  title: { flexShrink: 1, fontFamily: fonts.bodyBold, fontSize: 16, color: colors.text },
  sub: { fontFamily: fonts.body, fontSize: 14, color: colors.textMuted },
});
