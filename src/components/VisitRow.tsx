import { Ionicons } from '@expo/vector-icons';
import { format, isPast } from 'date-fns';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { useState } from 'react';
import { TTDshort } from '../lib/money';
import { useSheets } from '../lib/sheets';
import { T } from '../lib/statuses';
import { colors, fonts, radius, space } from '../lib/theme';
import type { AppointmentBalance } from '../lib/types';
import { Text } from './AppText';
import Avatar from './Avatar';
import PressableScale from './PressableScale';
import QuickStatusRow from './QuickStatusRow';
import { TreatmentChip, VisitPaymentChip } from './StatusChip';

// One visit in a list: time, the client's character, name and treatment, its statuses, and a
// "Take TT$…" button when money is still owed. Tap to open; swipe left or press and hold to change status.
export default function VisitRow({ a, onChanged, showDay, last }: {
  a: AppointmentBalance; onChanged: () => void; showDay?: boolean; last?: boolean;
}) {
  const { openCheckout } = useSheets();
  const start = new Date(a.starts_at);
  const late = a.status === T.awaiting && isPast(new Date(a.ends_at));
  const owes = Math.max(0, Number(a.balance));
  // Only offer "Take" once the visit is on (or within 30 min of starting), so tomorrow's list isn't a wall of buttons.
  const [now] = useState(() => Date.now());
  const started = start.getTime() - 30 * 60_000 <= now;
  const canTake = owes > 0 && Number(a.price) > 0 && (a.status === T.done || (a.status === T.awaiting && started));
  const web = a.notes?.startsWith('[Website]');
  return (
    <QuickStatusRow a={a} onChanged={onChanged}>
      <PressableScale onPress={() => router.push(`/appointment/${a.id}`)} style={s.row}
        accessibilityRole="button" accessibilityLabel={`${format(start, 'h:mm a')}, ${a.client_name}, ${a.service_name}`}>
        <View style={s.time}>
          {showDay && <Text style={s.day}>{format(start, 'EEE d')}</Text>}
          <Text style={s.clock}>{format(start, 'h:mm')}</Text>
          <Text style={s.ampm}>{format(start, 'a')}</Text>
        </View>
        <Avatar name={a.client_name} seed={a.client_id} size={40} link />
        <View style={{ flex: 1, gap: 3 }}>
          <View style={s.nameLine}>
            <Pressable onPress={() => router.push(`/client/${a.client_id}`)} hitSlop={4} style={{ flexShrink: 1 }}
              accessibilityRole="link" accessibilityLabel={`Open ${a.client_name}'s profile`}>
              <Text style={s.name} numberOfLines={1}>{a.client_name}</Text>
            </Pressable>
            {web && <Ionicons name="globe-outline" size={14} color={colors.textMuted} accessibilityLabel="Booked online" />}
          </View>
          <Text style={s.service} numberOfLines={1}>{a.service_name}</Text>
          <View style={s.chips}>
            <TreatmentChip status={a.status} late={late} small />
            {(a.status === T.awaiting || a.status === T.done) && <VisitPaymentChip a={a} small />}
            {canTake && (
              <Pressable onPress={() => openCheckout(a.id)} style={({ hovered }: any) => [s.take, hovered && { backgroundColor: colors.primaryDeep }]}
                accessibilityRole="button" accessibilityLabel={`Take ${TTDshort(owes)} from ${a.client_name}`} hitSlop={6}>
                <Text style={s.takeText}>Take {TTDshort(owes)}</Text>
              </Pressable>
            )}
          </View>
        </View>
      </PressableScale>
    </QuickStatusRow>
  );
}

const s = StyleSheet.create({
  // Each visit is its own small white card on the cream section, so the eye reads one booking at a time
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, paddingHorizontal: space.md,
    backgroundColor: colors.surface, minHeight: 72, borderRadius: radius.md, borderWidth: 1, borderColor: '#F0E6DE' },
  time: { width: 52, alignItems: 'flex-start' },
  day: { fontSize: 11, color: colors.textMuted, fontFamily: fonts.bodyBold },
  clock: { fontFamily: fonts.bodyBold, fontSize: 16, color: colors.text },
  ampm: { fontSize: 12, color: colors.textMuted },
  nameLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { fontFamily: fonts.bodyBold, fontSize: 16, flexShrink: 1 },
  service: { fontSize: 14, color: colors.textSoft },
  chips: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginTop: 2 },
  take: { backgroundColor: colors.primary, borderRadius: radius.pill, paddingHorizontal: 14, minHeight: 34, justifyContent: 'center', marginLeft: 'auto' },
  takeText: { color: colors.textOnPrimary, fontFamily: fonts.bodyBold, fontSize: 14 },
});
