import { format, formatDistanceToNowStrict } from 'date-fns';
import { useCallback, useEffect, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { haptic } from '../lib/motion';
import { TTDshort } from '../lib/money';
import { T, TREATMENT, type TreatmentStatus } from '../lib/statuses';
import { supabase } from '../lib/supabase';
import { colors, fonts, radius, space } from '../lib/theme';
import type { AppointmentBalance } from '../lib/types';
import { saveVisitStatus } from '../lib/visitStatus';
import { Text } from './AppText';
import Avatar from './Avatar';
import Button from './Button';
import Sheet, { Pill, PillRow } from './Sheet';
import { useToast } from './Toast';
import { Small } from './Typography';

// "These visits have passed, but nothing was marked." Opens by itself when the app starts (and every
// 10 minutes) while any are waiting, so emails and the money figures stay right.
// One tap per visit: Done (sends aftercare), No-show, or Cancelled (asks first: the client gets an email).
export default function CatchUpSheet({ onClose, onLater, onSaved, onTakePayment }: {
  onClose: () => void; onLater: () => void; onSaved: () => void; onTakePayment: (id: string) => void;
}) {
  const toast = useToast();
  const [list, setList] = useState<AppointmentBalance[] | null>(null);
  const [marked, setMarked] = useState<Record<string, TreatmentStatus>>({});

  const load = useCallback(async () => {
    const { data } = await supabase.from('appointment_balances').select('*')
      .eq('status', T.awaiting).lt('ends_at', new Date().toISOString()).order('starts_at', { ascending: false });
    setList((data as AppointmentBalance[]) ?? []);
  }, []);
  useEffect(() => { const t = setTimeout(load, 0); return () => clearTimeout(t); }, [load]);

  async function set(a: AppointmentBalance, st: TreatmentStatus) {
    const err = await saveVisitStatus(a, st);
    if (err) return Alert.alert('Couldn\'t update', err);
    haptic.success();
    setMarked((m) => ({ ...m, [a.id]: st }));
    onSaved();
  }

  function pick(a: AppointmentBalance, st: TreatmentStatus) {
    if (st !== T.cancelled) return set(a, st);
    Alert.alert('Cancel this booking?', `${a.client_name} will get a "booking cancelled" email.`, [
      { text: 'Keep it', style: 'cancel' },
      { text: 'Cancel booking', style: 'destructive', onPress: () => set(a, T.cancelled) },
    ]);
  }

  async function undo(a: AppointmentBalance) {
    const err = await saveVisitStatus(a, T.awaiting);
    if (err) return Alert.alert('Couldn\'t undo', err);
    setMarked((m) => { const n = { ...m }; delete n[a.id]; return n; });
    onSaved();
  }

  const left = (list ?? []).filter((a) => !marked[a.id]).length;
  const all = list ?? [];

  return (
    <Sheet visible title={left > 0 ? 'Catch up on past visits' : 'All caught up'} onClose={onClose}
      subtitle={left > 0 ? `${left} visit${left === 1 ? '' : 's'} ended with nothing marked` : 'Every past visit has a status'}
      footer={left > 0
        ? <Button title="Remind me later" variant="outline" onPress={onLater} />
        : <Button title="Close" onPress={() => { toast.show('All caught up'); onClose(); }} />}>
      <Small>Mark each one so the right emails go out and your money figures stay right. Done sends aftercare.</Small>
      {all.map((a) => {
        const st = marked[a.id];
        const owes = Math.max(0, Number(a.balance));
        return (
          <View key={a.id} style={[s.item, st && s.itemDone]}>
            <View style={s.head}>
              <Avatar name={a.client_name} seed={a.client_id} size={40} />
              <View style={{ flex: 1 }}>
                <Text style={s.name}>{a.client_name}</Text>
                <Small>{a.service_name} · {format(new Date(a.starts_at), 'EEE d MMM, h:mm a')} · {formatDistanceToNowStrict(new Date(a.ends_at))} ago</Small>
              </View>
            </View>
            {st ? (
              <View style={s.doneLine}>
                <Text style={s.doneText}>Marked {TREATMENT[st].label}</Text>
                {st === T.done && owes > 0 && Number(a.price) > 0 && (
                  <Pill icon="cash-outline" label={`Take ${TTDshort(owes)}`} on onPress={() => onTakePayment(a.id)} />
                )}
                <Pill muted label="Undo" onPress={() => undo(a)} />
              </View>
            ) : (
              <PillRow>
                <Pill icon="checkmark-circle-outline" label="Done" onPress={() => pick(a, T.done)} />
                <Pill icon="person-remove-outline" label="No-show" onPress={() => pick(a, T.noShow)} />
                <Pill icon="close-circle-outline" label="Cancelled" onPress={() => pick(a, T.cancelled)} />
              </PillRow>
            )}
          </View>
        );
      })}
    </Sheet>
  );
}

const s = StyleSheet.create({
  item: { gap: space.md, padding: space.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border },
  itemDone: { backgroundColor: colors.cream, borderColor: colors.cream },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  name: { fontFamily: fonts.bodyBold, fontSize: 16 },
  doneLine: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm },
  doneText: { fontFamily: fonts.bodyBold, color: colors.success, fontSize: 15, marginRight: space.xs },
});
