import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Animated, Platform, Pressable, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts, motion, shadow, space } from '../lib/theme';
import { useReducedMotion } from '../lib/motion';
import { Text } from './AppText';
import { Heading, Label } from './Typography';

export type BarSection = { key: string; title: string; short: string; actionLabel?: string; onAction?: () => void };

// Slides its contents in from a small offset when it first appears.
function SlideIn({ x = 0, y = 0, style, children }: { x?: number; y?: number; style?: StyleProp<ViewStyle>; children: React.ReactNode }) {
  const reduced = useReducedMotion();
  const [v] = useState(() => new Animated.Value(reduced ? 1 : 0));
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: reduced ? 0 : motion.normal, useNativeDriver: Platform.OS !== 'web' }).start();
  }, [v, reduced]);
  return (
    <Animated.View style={[style, { opacity: v, transform: [
      { translateX: v.interpolate({ inputRange: [0, 1], outputRange: [x, 0] }) },
      { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [y, 0] }) },
    ] }]}>
      {children}
    </Animated.View>
  );
}

// Home's floating bar. Once the greeting scrolls away it keeps the date at the top, the section
// you're in under it, and, on the right, short links back to the sections you've scrolled past.
export default function StickySectionBar({ visible, date, current, passed, onJump, onHeight }: {
  visible: boolean; date: string; current: BarSection | null; passed: BarSection[];
  onJump: (key: string) => void; onHeight: (h: number) => void;
}) {
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const [shown] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(shown, { toValue: visible ? 1 : 0, duration: reduced ? 0 : motion.fast,
      useNativeDriver: Platform.OS !== 'web' }).start();
  }, [visible, reduced, shown]);

  return (
    <Animated.View pointerEvents={visible ? 'box-none' : 'none'}
      onLayout={(e) => onHeight(e.nativeEvent.layout.height)}
      accessibilityElementsHidden={!visible} importantForAccessibility={visible ? 'auto' : 'no-hide-descendants'}
      style={[s.bar, { paddingTop: insets.top + space.sm, opacity: shown,
        transform: [{ translateY: shown.interpolate({ inputRange: [0, 1], outputRange: [-12, 0] }) }] }]}>
      <View style={s.inner}>
        <View style={s.left}>
          <Label>{date}</Label>
          {current ? (
            <SlideIn key={current.key} y={10}>
              <Heading numberOfLines={1}>{current.title}</Heading>
            </SlideIn>
          ) : null}
        </View>
        {current?.actionLabel && current.onAction ? (
          <Pressable onPress={current.onAction} hitSlop={12} accessibilityRole="button" style={s.action}>
            <Text style={s.actionText}>{current.actionLabel}</Text>
          </Pressable>
        ) : null}
        <View style={s.right}>
          {passed.map((p) => (
            <SlideIn key={p.key} x={-28}>
              <Pressable onPress={() => onJump(p.key)} hitSlop={{ top: 3, bottom: 3, left: 14, right: 8 }}
                accessibilityRole="button" accessibilityLabel={`Go back to ${p.title}`} style={s.jump}>
                <Ionicons name="arrow-up" size={12} color={colors.primary} />
                <Text style={s.jumpText}>{p.short}</Text>
              </Pressable>
            </SlideIn>
          ))}
        </View>
      </View>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  bar: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: 'rgba(255,252,249,0.97)',
    borderBottomWidth: 1, borderBottomColor: colors.border, paddingHorizontal: space.lg, paddingBottom: space.sm, ...shadow.card },
  inner: { width: '100%', maxWidth: 608, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: space.md },
  left: { flex: 1, minWidth: 0 },
  action: { paddingVertical: 6 },
  actionText: { color: colors.primary, fontFamily: fonts.bodyBold, fontSize: 15 },
  // Kept wide even when empty, so there's always room for the links back
  right: { minWidth: 92, alignItems: 'flex-end', gap: 2 },
  jump: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 24 },
  jumpText: { color: colors.primary, fontFamily: fonts.bodySemi, fontSize: 14 },
});
