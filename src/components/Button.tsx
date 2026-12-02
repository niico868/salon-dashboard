import { useState } from 'react';
import { ActivityIndicator, Animated, Easing, StyleProp, StyleSheet, Text, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import PressableScale from './PressableScale';
import { colors, fonts, radius, touch } from '../lib/theme';
import { haptic, useReducedMotion } from '../lib/motion';

type Props = {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'outline' | 'ghost' | 'danger' | 'success';
  size?: 'md' | 'lg';
  icon?: keyof typeof Ionicons.glyphMap;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  // A little flourish on tap: a band of light sweeping across, or a blush fill rising left to right
  pressEffect?: 'shine' | 'fill';
};

const EFFECT_MS = 560;
const ACT_AFTER = 180;   // long enough to see the effect start before the next screen opens

// Big, clearly labelled button. Use one primary button per screen for the main job.
export default function Button({ title, onPress, variant = 'primary', size = 'md', icon, loading, disabled, style, pressEffect }: Props) {
  const v = variants[variant];
  const reduced = useReducedMotion();
  const [fx] = useState(() => new Animated.Value(0));
  const [width, setWidth] = useState(0);

  function press() {
    haptic.tap();
    if (!pressEffect || reduced) return onPress();
    fx.setValue(0);
    Animated.timing(fx, { toValue: 1, duration: EFFECT_MS, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
    setTimeout(onPress, ACT_AFTER);
  }

  const fade = fx.interpolate({ inputRange: [0, 0.08, 0.8, 1], outputRange: [0, 1, 1, 0] });

  return (
    <PressableScale
      disabled={disabled || loading}
      onPress={press}
      onLayout={pressEffect ? (e) => setWidth(e.nativeEvent.layout.width) : undefined}
      style={[s.base, size === 'lg' && s.lg, v.box, pressEffect && s.clip, (disabled || loading) && { opacity: 0.5 }, style]}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!(disabled || loading), busy: !!loading }}
      accessibilityLabel={title}>
      {pressEffect === 'fill' ? (
        <Animated.View pointerEvents="none" style={[s.fill, {
          opacity: fade, width: fx.interpolate({ inputRange: [0, 0.65, 1], outputRange: ['0%', '100%', '100%'] }),
        }]} />
      ) : null}
      {loading ? <ActivityIndicator color={v.text.color} /> : (
        <>
          {icon && <Ionicons name={icon} size={size === 'lg' ? 22 : 19} color={v.text.color} />}
          <Text style={[s.text, size === 'lg' && s.lgText, v.text]}>{title}</Text>
        </>
      )}
      {pressEffect === 'shine' ? (
        <Animated.View pointerEvents="none" style={[s.shine, {
          opacity: fade,
          transform: [{ translateX: fx.interpolate({ inputRange: [0, 1], outputRange: [-SHINE_W * 1.5, width + SHINE_W * 0.5] }) },
            { skewX: '-20deg' }],
        }]}>
          <LinearGradient colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.55)', 'rgba(255,255,255,0)']}
            start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={StyleSheet.absoluteFill} />
        </Animated.View>
      ) : null}
    </PressableScale>
  );
}

const SHINE_W = 72;

const s = StyleSheet.create({
  base: { minHeight: touch.min + 2, borderRadius: radius.md, paddingHorizontal: 18, flexDirection: 'row',
    alignItems: 'center', justifyContent: 'center', gap: 8 },
  lg: { minHeight: 58, borderRadius: radius.lg },
  clip: { overflow: 'hidden' },
  text: { fontFamily: fonts.bodyBold, fontSize: 16, textAlign: 'center', flexShrink: 1 },
  lgText: { fontSize: 18 },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: colors.blush },
  shine: { position: 'absolute', top: -4, bottom: -4, left: 0, width: SHINE_W },
});

const variants = {
  primary: { box: { backgroundColor: colors.primary }, text: { color: colors.textOnPrimary } },
  success: { box: { backgroundColor: colors.success }, text: { color: colors.textOnPrimary } },
  outline: { box: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.primary }, text: { color: colors.primary } },
  ghost:   { box: { backgroundColor: 'transparent' }, text: { color: colors.primary } },
  danger:  { box: { backgroundColor: colors.dangerBg }, text: { color: colors.danger } },
};
