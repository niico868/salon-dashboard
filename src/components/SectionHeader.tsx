import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Animated, Platform, Pressable, StyleSheet, View } from 'react-native';
import { colors, fonts, motion, space } from '../lib/theme';
import { useReducedMotion } from '../lib/motion';
import { Heading, Small } from './Typography';
import { Text } from './AppText';

// A section title, with an optional count bubble, a one-line description under it,
// a small link on the right ("See all") and, when `onToggle` is given, a round arrow button
// that folds the section away.
export default function SectionHeader({ title, subtitle, count, actionLabel, onAction, collapsed, onToggle }: {
  title: string; subtitle?: string; count?: number; actionLabel?: string; onAction?: () => void;
  collapsed?: boolean; onToggle?: () => void;
}) {
  const reduced = useReducedMotion();
  const [turn] = useState(() => new Animated.Value(collapsed ? 0 : 1));
  useEffect(() => {
    Animated.timing(turn, { toValue: collapsed ? 0 : 1, duration: reduced ? 0 : motion.normal,
      useNativeDriver: Platform.OS !== 'web' }).start();
  }, [collapsed, reduced, turn]);

  const toggleLabel = `${collapsed ? 'Show' : 'Hide'} ${title}`;
  const heading = (
    <View style={s.titleRow}>
      <Heading accessibilityRole="header">{title}</Heading>
      {count ? <View style={s.count}><Text style={s.countText}>{count}</Text></View> : null}
    </View>
  );

  return (
    <View style={s.row}>
      <View style={s.titles}>
        {onToggle ? (
          <Pressable onPress={onToggle} hitSlop={8} accessibilityRole="button"
            accessibilityState={{ expanded: !collapsed }} accessibilityLabel={toggleLabel}>
            {heading}
          </Pressable>
        ) : heading}
        {subtitle ? <Small>{subtitle}</Small> : null}
      </View>
      {actionLabel && onAction ? (
        <Pressable onPress={onAction} hitSlop={12} accessibilityRole="button">
          <Text style={s.link}>{actionLabel}</Text>
        </Pressable>
      ) : null}
      {onToggle ? (
        <Pressable onPress={onToggle} hitSlop={6} style={s.toggle} accessibilityRole="button"
          accessibilityState={{ expanded: !collapsed }} accessibilityLabel={toggleLabel}>
          <Animated.View style={{ transform: [{ rotate: turn.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] }) }] }}>
            <Ionicons name="chevron-down" size={20} color={colors.textSoft} />
          </Animated.View>
        </Pressable>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginTop: space.md },
  titles: { flex: 1, gap: 2 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  count: { minWidth: 26, height: 26, borderRadius: 13, backgroundColor: colors.cream, alignItems: 'center',
    justifyContent: 'center', paddingHorizontal: 7 },
  countText: { color: colors.textSoft, fontFamily: fonts.bodyBold, fontSize: 14 },
  link: { color: colors.textSoft, fontFamily: fonts.bodyBold, fontSize: 16 },
  toggle: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.cream, alignItems: 'center', justifyContent: 'center' },
});
