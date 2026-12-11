import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { getHint, onHintsChange, recordVisit, setFolded } from '../lib/hints';
import { haptic } from '../lib/motion';
import { colors, fonts, radius, space } from '../lib/theme';
import { Text } from './AppText';
import FadeInView from './FadeInView';

// One or two lines at the top of a page: what matters most here.
// Shows in full for the first visits, then folds into a small "Tip" button that opens it again.
//   <PageHint page="sales" text="Paid is money in. Unpaid is still to collect." />
// `text` can change with what is on screen (for example a visit that is Awaiting vs Done).
export default function PageHint({ page, text }: { page: string; text: string }) {
  const [folded, setFoldedState] = useState<boolean | null>(null);

  useFocusEffect(useCallback(() => {
    recordVisit(page).then((h) => setFoldedState(h.folded));
  }, [page]));
  // "Show page tips again" in More updates every page straight away
  useEffect(() => onHintsChange(() => { getHint(page).then((h) => setFoldedState(h?.folded ?? false)); }), [page]);

  if (folded === null || !text) return null;

  if (folded) {
    return (
      <Pressable onPress={() => { haptic.tap(); setFolded(page, false); }} hitSlop={8} style={s.pill}
        accessibilityRole="button" accessibilityLabel="Show the tip for this page">
        <Ionicons name="bulb-outline" size={15} color={colors.textSoft} />
        <Text style={s.pillText}>Tip</Text>
      </Pressable>
    );
  }

  return (
    <FadeInView>
      <View style={s.box} accessibilityRole="summary">
        <Ionicons name="bulb-outline" size={20} color={colors.gold} style={{ marginTop: 1 }} />
        <Text style={s.text}>{text}</Text>
        <Pressable onPress={() => { haptic.tap(); setFolded(page, true); }} hitSlop={10}
          accessibilityRole="button" accessibilityLabel="Got it, fold this tip away" style={s.close}>
          <Text style={s.closeText}>Got it</Text>
        </Pressable>
      </View>
    </FadeInView>
  );
}

const s = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm, backgroundColor: colors.cream, borderRadius: radius.md,
    borderLeftWidth: 3, borderLeftColor: colors.gold, paddingVertical: space.sm, paddingHorizontal: space.md },
  text: { flex: 1, fontFamily: fonts.body, fontSize: 15, lineHeight: 21, color: colors.text },
  close: { paddingHorizontal: 6, paddingVertical: 2 },
  closeText: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.textSoft },
  pill: { alignSelf: 'flex-end', flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 4,
    borderRadius: radius.pill, backgroundColor: colors.cream },
  pillText: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.textSoft },
});
