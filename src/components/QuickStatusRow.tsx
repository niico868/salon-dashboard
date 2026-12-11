import { Ionicons } from '@expo/vector-icons';
import { format } from 'date-fns';
import { cloneElement, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import ReanimatedSwipeable, { type SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';
import { haptic } from '../lib/motion';
import { T, TREATMENT } from '../lib/statuses';
import { colors, fonts, radius, shadow, space } from '../lib/theme';
import type { AppointmentBalance } from '../lib/types';
import { useVisitStatus } from '../lib/useVisitStatus';
import { Text } from './AppText';
import { TreatmentStatusPicker } from './StatusPicker';
import { Small } from './Typography';

// Wrap a visit's list row to change its status without opening it:
//  - swipe the row left: Done and No-show buttons appear (for visits still Awaiting)
//  - press and hold the row: a small sheet with all four statuses
export default function QuickStatusRow({ a, onChanged, children }: { a: AppointmentBalance; onChanged: () => void; children: React.ReactElement<{ onLongPress?: () => void }> }) {
  const swipe = useRef<SwipeableMethods>(null);
  const [sheet, setSheet] = useState(false);
  const { pick } = useVisitStatus(onChanged);
  const open = a.status === T.awaiting;

  const actions = () => (
    <View style={s.actions}>
      <Action label={TREATMENT.completed.label} icon="checkmark-circle" color={colors.success}
        onPress={() => { swipe.current?.close(); pick(a, T.done); }} />
      <Action label={TREATMENT.no_show.label} icon="person-remove" color={colors.neutral}
        onPress={() => { swipe.current?.close(); pick(a, T.noShow); }} />
    </View>
  );

  const row = cloneElement(children, { onLongPress: () => { haptic.tap(); setSheet(true); } });

  return (
    <>
      {open ? (
        <ReanimatedSwipeable ref={swipe} renderRightActions={actions} rightThreshold={40} friction={1.5} overshootRight={false}
          onSwipeableWillOpen={() => haptic.tap()}>
          {row}
        </ReanimatedSwipeable>
      ) : row}
      <Modal visible={sheet} transparent animationType="fade" onRequestClose={() => setSheet(false)}>
        <Pressable style={s.backdrop} onPress={() => setSheet(false)} accessibilityLabel="Close">
          <Pressable style={s.sheet} onPress={() => {}}>
            <Text style={s.who}>{a.client_name}</Text>
            <Small>{a.service_name} · {format(new Date(a.starts_at), 'EEE d MMM, h:mm a')}</Small>
            <TreatmentStatusPicker value={a.status} onChange={(st) => { setSheet(false); pick(a, st); }} />
            <Small>{TREATMENT[a.status].emails}</Small>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

function Action({ label, icon, color, onPress }: { label: string; icon: keyof typeof Ionicons.glyphMap; color: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[s.action, { backgroundColor: color }]} accessibilityRole="button" accessibilityLabel={`Set to ${label}`}>
      <Ionicons name={icon} size={22} color={colors.textOnPrimary} />
      <Text style={s.actionText}>{label}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  actions: { flexDirection: 'row', gap: space.xs, paddingLeft: space.sm },
  action: { width: 84, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center', gap: 2 },
  actionText: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.textOnPrimary },
  backdrop: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end', alignItems: 'center' },
  sheet: { width: '100%', maxWidth: 640, backgroundColor: colors.surface, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl,
    padding: space.lg, paddingBottom: space.xxl, gap: space.md, ...shadow.raised },
  who: { fontFamily: fonts.title, fontSize: 20, color: colors.text },
});
