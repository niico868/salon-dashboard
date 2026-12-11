import { Ionicons } from '@expo/vector-icons';
import { format } from 'date-fns';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, Share, StyleSheet, View } from 'react-native';
import { haptic } from '../lib/motion';
import { TTD, TTDshort } from '../lib/money';
import { P, T } from '../lib/statuses';
import { supabase } from '../lib/supabase';
import { colors, fonts, radius, space } from '../lib/theme';
import type { AppointmentBalance, Payment } from '../lib/types';
import { saveVisitStatus } from '../lib/visitStatus';
import { Text, TextInput } from './AppText';
import Avatar from './Avatar';
import Button from './Button';
import Field from './Field';
import Sheet, { Pill, PillRow, SheetStep } from './Sheet';
import { useToast } from './Toast';
import { Small } from './Typography';

const METHODS: { value: Payment['method']; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { value: 'cash', label: 'Cash', icon: 'cash-outline' },
  { value: 'card', label: 'Card', icon: 'card-outline' },
  { value: 'transfer', label: 'Transfer', icon: 'business-outline' },
  { value: 'online', label: 'Payment link', icon: 'link-outline' },
];

// Take payment for a visit in one sheet: the amount is filled in, pick how they paid, tap Take.
// When the visit is happening now (or has passed) and is still Awaiting, it then asks what to mark it.
export default function CheckoutSheet({ appointmentId, onClose, onSaved }: {
  appointmentId: string; onClose: () => void; onSaved: () => void;
}) {
  const toast = useToast();
  const [a, setA] = useState<AppointmentBalance | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<Payment['method']>('cash');
  const [link, setLink] = useState('');
  const [reference, setReference] = useState('');
  const [more, setMore] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [ask, setAsk] = useState<number | null>(null);   // amount just taken, while asking for the status

  const load = useCallback(() => {
    supabase.from('appointment_balances').select('*').eq('id', appointmentId).single().then(({ data, error: e }) => {
      if (e) return setLoadError(true);
      setLoadError(false);
      setA(data as AppointmentBalance);
    });
  }, [appointmentId]);
  useEffect(load, [load]);

  const balance = Math.max(0, Number(a?.balance ?? 0));
  const value = amount ? Number(amount) : balance;
  const online = method === 'online';

  async function take() {
    if (!a) return;
    setError('');
    if (!(value > 0)) return setError('Type the amount, for example 350.');
    if (online && !link.trim()) return setError('Paste the payment link from your payment app.');
    setSaving(true);
    try {
      const { error: e } = await supabase.from('payments').insert({
        appointment_id: a.id, client_id: a.client_id, amount: value, method,
        status: online ? P.unpaid : P.paid,          // a link stays Unpaid until the client pays it
        paid_at: online ? null : new Date().toISOString(),
        reference: reference.trim() || null, payment_url: online ? link.trim() : null,
      });
      if (e) return setError(`Couldn't save the payment: ${e.message}`);
      haptic.success();
      onSaved();
      if (online) {
        await Share.share({ message: `Hi ${a.client_name.split(' ')[0]}, here's your payment link for ${TTD(value)}: ${link.trim()}` });
        toast.show('Payment link saved as Unpaid');
        return onClose();
      }
      if (a.status === T.awaiting && new Date(a.starts_at).getTime() <= Date.now() + 15 * 60_000) return setAsk(value);
      toast.show(`${TTDshort(value)} taken from ${a.client_name.split(' ')[0]}`);
      onClose();
    } finally {
      setSaving(false);
    }
  }

  async function mark(done: boolean) {
    if (!a || ask == null) return;
    if (done) {
      const err = await saveVisitStatus(a, T.done);
      if (err) return Alert.alert('Couldn\'t mark it Done', err);
      onSaved();
      toast.show(`${a.client_name.split(' ')[0]}: Done. Aftercare is on its way`);
    } else toast.show(`${TTDshort(ask)} taken`);
    onClose();
  }

  if (ask != null && a) {
    return (
      <Sheet visible title="Payment taken" subtitle={`${a.client_name} · ${a.service_name}`} onClose={() => mark(false)}
        footer={<View style={s.row}>
          <Button title="Done" icon="checkmark-circle" variant="success" onPress={() => mark(true)} style={{ flex: 1 }} />
          <Button title="Keep Awaiting" variant="outline" onPress={() => mark(false)} style={{ flex: 1 }} />
        </View>}>
        <View style={s.paidBox}>
          <Ionicons name="checkmark-circle" size={40} color={colors.success} />
          <Text style={s.paidAmount}>{TTD(ask)}</Text>
          <Small>Saved as Paid</Small>
        </View>
        <Text style={s.q}>What should this visit be marked?</Text>
        <Small>Done means the treatment happened, and the client gets their aftercare email.</Small>
      </Sheet>
    );
  }

  return (
    <Sheet visible title="Take payment" onClose={onClose}
      subtitle={a ? `${a.client_name} · ${a.service_name} · ${format(new Date(a.starts_at), 'EEE d MMM')}` : undefined}
      footer={<>
        {!!error && <Text style={s.error} accessibilityRole="alert">{error}</Text>}
        <Button size="lg" icon={online ? 'share-outline' : 'checkmark-circle'} loading={saving} disabled={!a} onPress={take}
          title={online ? 'Save and send link' : value > 0 ? `Take ${TTDshort(value)}` : 'Take payment'} />
      </>}>
      {loadError && <Text style={s.error}>Couldn&apos;t load this visit. Close and try again.</Text>}
      {a && (
        <>
          <View style={s.who}>
            <Avatar name={a.client_name} seed={a.client_id} size={44} />
            <View style={{ flex: 1 }}>
              <Text style={s.name}>{a.client_name}</Text>
              <Small>Price {TTD(Number(a.price))} · paid so far {TTD(Number(a.paid))}</Small>
            </View>
          </View>
          <View style={s.amountBox}>
            <Text style={s.cur}>TT$</Text>
            <TextInput style={s.amount} keyboardType="decimal-pad" value={amount} onChangeText={setAmount}
              placeholder={String(balance)} placeholderTextColor={colors.text} accessibilityLabel="Amount in TT dollars" selectTextOnFocus />
          </View>
          {value > 0 && value < balance && <Small style={{ textAlign: 'center' }}>Part payment: {TTD(balance - value)} will still be owed.</Small>}
          <View style={{ gap: space.md }}>
            <SheetStep n={1} label="How did they pay?" />
            <PillRow>
              {METHODS.map((m) => <Pill key={m.value} icon={m.icon} label={m.label} on={method === m.value}
                onPress={() => { haptic.tap(); setMethod(m.value); }} />)}
            </PillRow>
          </View>
          {online && <Field label="Payment link" placeholder="Paste the link here" autoCapitalize="none" value={link} onChangeText={setLink}
            hint="It stays Unpaid until you mark it Paid on the visit." />}
          {!online && (more ? (
            <Field label="Receipt or bank reference (optional)" placeholder="e.g. Ref 48213" value={reference} onChangeText={setReference} />
          ) : (
            <Pressable onPress={() => setMore(true)} accessibilityRole="button" style={s.addRef}>
              <Ionicons name="add" size={18} color={colors.primary} /><Text style={s.link}>Add a receipt or reference</Text>
            </Pressable>
          ))}
        </>
      )}
    </Sheet>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.sm },
  who: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  name: { fontFamily: fonts.bodyBold, fontSize: 17 },
  amountBox: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, backgroundColor: colors.cream,
    borderRadius: radius.lg, paddingVertical: space.md, paddingHorizontal: space.lg },
  cur: { fontFamily: fonts.bodyBold, fontSize: 20, color: colors.textMuted },
  amount: { flex: 1, fontFamily: fonts.bodyBold, fontSize: 36, color: colors.text, textAlign: 'center', minWidth: 120 },
  addRef: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start' },
  link: { color: colors.primary, fontFamily: fonts.bodyBold, fontSize: 15 },
  error: { color: colors.danger, fontFamily: fonts.bodyBold, fontSize: 14, textAlign: 'center' },
  paidBox: { alignItems: 'center', gap: 4, paddingVertical: space.md, backgroundColor: colors.successBg, borderRadius: radius.lg },
  paidAmount: { fontFamily: fonts.bodyBold, fontSize: 28, color: colors.success },
  q: { fontFamily: fonts.heading, fontSize: 19, color: colors.text },
});
