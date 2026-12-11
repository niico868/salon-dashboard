import { Ionicons } from '@expo/vector-icons';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts, radius, shadow, space, WIDE } from '../lib/theme';
import { Text } from './AppText';

// A panel that slides up from the bottom on a phone, and opens as a centred card on a laptop.
// Everything for one job (a booking, a payment) happens inside it, so nothing sends you to another page.
//   <Sheet visible title="New booking" onClose={close} footer={<Button … />}>…</Sheet>
export default function Sheet({ visible, title, subtitle, onClose, children, footer }: {
  visible: boolean; title: string; subtitle?: string; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode;
}) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const wide = width >= WIDE;
  return (
    <Modal visible={visible} transparent animationType={wide ? 'fade' : 'slide'} onRequestClose={onClose} statusBarTranslucent>
      <View style={[s.backdrop, wide && s.backdropWide]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" accessibilityRole="button" />
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={[s.sheet, wide ? s.sheetWide : { maxHeight: height - insets.top - 24 }]}>
          {!wide && <View style={s.grab} />}
          <View style={s.head}>
            <View style={{ flex: 1 }}>
              <Text style={s.title} accessibilityRole="header">{title}</Text>
              {subtitle ? <Text style={s.subtitle}>{subtitle}</Text> : null}
            </View>
            <Pressable onPress={onClose} hitSlop={10} style={s.close} accessibilityRole="button" accessibilityLabel="Close">
              <Ionicons name="close" size={22} color={colors.textSoft} />
            </Pressable>
          </View>
          <ScrollView style={s.scroll} contentContainerStyle={s.body} keyboardShouldPersistTaps="handled" horizontal={false}
            showsHorizontalScrollIndicator={false} {...(Platform.OS === 'web' ? ({ dataSet: { sheetBody: '1' } } as object) : {})}>{children}</ScrollView>
          {footer ? <View style={[s.footer, { paddingBottom: wide ? space.lg : Math.max(insets.bottom, space.lg) }]}>{footer}</View> : null}
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

/** A small numbered label above each part of a sheet: ① Who */
export function SheetStep({ n, label, done }: { n: number; label: string; done?: boolean }) {
  return (
    <View style={s.step}>
      <View style={[s.stepNum, done && { backgroundColor: colors.success }]}>
        {done ? <Ionicons name="checkmark" size={13} color={colors.textOnPrimary} /> : <Text style={s.stepNumText}>{n}</Text>}
      </View>
      <Text style={s.stepLabel}>{label}</Text>
    </View>
  );
}

/** Tappable pill. Selected pills fill with rose. */
export function Pill({ label, on, onPress, icon, muted }: {
  label: string; on?: boolean; onPress: () => void; icon?: keyof typeof Ionicons.glyphMap; muted?: boolean;
}) {
  return (
    <Pressable onPress={onPress} style={[s.pill, on && s.pillOn, muted && !on && s.pillMuted]}
      accessibilityRole="radio" accessibilityState={{ checked: !!on }} accessibilityLabel={label}>
      {icon && <Ionicons name={icon} size={16} color={on ? colors.textOnPrimary : colors.textSoft} />}
      <Text style={[s.pillText, on && s.pillTextOn]} numberOfLines={1}>{label}</Text>
    </Pressable>
  );
}

export function PillRow({ children }: { children: React.ReactNode }) {
  return <View style={s.pills}>{children}</View>;
}

const s = StyleSheet.create({
  // Web: never let a sheet slide sideways, even when a box is focused
  scroll: Platform.OS === 'web' ? ({ overflowX: 'hidden' } as object) : {},
  backdrop: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' },
  backdropWide: { justifyContent: 'center', alignItems: 'center', padding: space.xl },
  sheet: { backgroundColor: colors.surface, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, width: '100%', ...shadow.raised },
  sheetWide: { maxWidth: 560, maxHeight: '90%', borderRadius: radius.xl },
  grab: { width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border, alignSelf: 'center', marginTop: space.sm },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md, paddingHorizontal: space.xl, paddingTop: space.lg,
    paddingBottom: space.md, borderBottomWidth: 1, borderBottomColor: colors.border },
  title: { fontFamily: fonts.heading, fontSize: 22, lineHeight: 28, color: colors.heading },
  subtitle: { fontSize: 14, color: colors.textMuted, marginTop: 2 },
  close: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.cream, alignItems: 'center', justifyContent: 'center' },
  body: { padding: space.xl, gap: space.lg },
  footer: { paddingHorizontal: space.xl, paddingTop: space.md, borderTopWidth: 1, borderTopColor: colors.border, gap: space.sm },
  step: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  stepNum: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  stepNumText: { color: colors.textOnPrimary, fontFamily: fonts.bodyBold, fontSize: 13 },
  // Question headers use the heading font, so each step reads as its own title
  stepLabel: { fontFamily: fonts.heading, fontSize: 20, lineHeight: 26, color: colors.heading },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 42, paddingHorizontal: 14, borderRadius: radius.pill,
    borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, maxWidth: '100%' },
  pillOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  pillMuted: { backgroundColor: colors.cream, borderColor: colors.cream },
  pillText: { fontFamily: fonts.bodyMedium, fontSize: 15, color: colors.text, flexShrink: 1 },
  pillTextOn: { fontFamily: fonts.bodyBold, color: colors.textOnPrimary },
});
