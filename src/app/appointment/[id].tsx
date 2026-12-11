import { Ionicons } from '@expo/vector-icons';
import { addMinutes, differenceInMinutes, format, isPast } from 'date-fns';
import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Linking, Share, StyleSheet, View } from 'react-native';
import ActionPill from '../../components/ActionPill';
import AnswerList from '../../components/AnswerList';
import { Text } from '../../components/AppText';
import Avatar from '../../components/Avatar';
import BookingEditor from '../../components/BookingEditor';
import Button from '../../components/Button';
import Card from '../../components/Card';
import LoadError from '../../components/LoadError';
import OverflowMenu, { type MenuItem } from '../../components/OverflowMenu';
import Screen from '../../components/Screen';
import { SkeletonList } from '../../components/Skeleton';
import PageHint from '../../components/PageHint';
import { TreatmentChip, VisitPaymentChip } from '../../components/StatusChip';
import { PaymentStatusPicker, TreatmentStatusPicker } from '../../components/StatusPicker';
import TimeSlotPicker from '../../components/TimeSlotPicker';
import { useToast } from '../../components/Toast';
import { Body, Heading, Small } from '../../components/Typography';
import { parseAnswers, type Answer } from '../../lib/answers';
import { confirmBookingTime } from '../../lib/bookingChecks';
import { outsideHoursMessage } from '../../lib/hours';
import { shareAppointmentInvoice } from '../../lib/invoice';
import { haptic } from '../../lib/motion';
import { TTD } from '../../lib/money';
import { cancelAppointmentReminder, scheduleAppointmentReminder } from '../../lib/notifications';
import { waLink } from '../../lib/phone';
import { P, T, toPaymentStatus, TREATMENT, type PaymentStatus } from '../../lib/statuses';
import { supabase } from '../../lib/supabase';
import { colors, fonts, space } from '../../lib/theme';
import type { AppointmentBalance, AppointmentStatus, Enquiry, Payment } from '../../lib/types';

const FORM: Record<Enquiry['source'], string> = {
  contact: 'contact form', consultation: 'VIP consultation', 'treatment-finder': 'treatment finder', visit: 'visiting Trinidad', other: 'website form',
};
const METHOD: Record<string, string> = { cash: 'Cash', card: 'Card', transfer: 'Bank transfer', online: 'Online link' };
const DONE_MESSAGE: Record<AppointmentStatus, string> = {
  completed: 'Marked as Done', no_show: 'Marked as No-show', cancelled: 'Booking cancelled', booked: 'Back to Awaiting',
};

export default function AppointmentDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const toast = useToast();
  const [a, setA] = useState<AppointmentBalance | null>(null);
  const [pays, setPays] = useState<Payment[]>([]);
  const [loadError, setLoadError] = useState(false);
  const [newStart, setNewStart] = useState<Date | null>(null);  // the time being chosen; nothing saves until Save new time
  const [savingTime, setSavingTime] = useState(false);
  const [editing, setEditing] = useState(false);
  const [phone, setPhone] = useState<string | null>(null);
  const [form, setForm] = useState<Enquiry | null>(null); // the client's latest website form, if recent

  const load = useCallback(async () => {
    const [ar, pr] = await Promise.all([
      supabase.from('appointment_balances').select('*').eq('id', id).single(),
      supabase.from('payments').select('*').eq('appointment_id', id).order('created_at'),
    ]);
    if (ar.error || pr.error) return setLoadError(true);
    setLoadError(false);
    setA(ar.data as AppointmentBalance);
    setPays((pr.data as Payment[]) ?? []);
    const { data: client } = await supabase.from('clients').select('phone').eq('id', ar.data.client_id).maybeSingle();
    setPhone(client?.phone ?? null);
    // Their answers from a website form (VIP consultation, treatment finder...) in the 90 days before this visit
    const before = new Date(ar.data.starts_at);
    const { data: forms } = await supabase.from('enquiries').select('*').eq('client_id', ar.data.client_id)
      .gte('created_at', new Date(before.getTime() - 90 * 864e5).toISOString()).lte('created_at', before.toISOString())
      .order('created_at', { ascending: false }).limit(1);
    setForm((forms?.[0] as Enquiry) ?? null);
  }, [id]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  if (loadError) return <Screen><LoadError onRetry={load} /></Screen>;
  if (!a) return <Screen><SkeletonList count={2} /></Screen>;

  async function setStatus(status: AppointmentStatus) {
    const { error } = await supabase.from('appointments').update({ status }).eq('id', id);
    if (error) return Alert.alert('Update failed', error.message);
    if (status === T.awaiting) await scheduleAppointmentReminder(id, a!.client_name, a!.service_name, new Date(a!.starts_at));
    else await cancelAppointmentReminder(id);
    // Done and no-show are one tap, so they can be undone straight away. The aftercare email waits
    // past this window (see AFTERCARE_HOLD_MS in the client-messages function).
    if (status === T.done || status === T.noShow) {
      toast.show(DONE_MESSAGE[status], { duration: 5000, action: { label: 'Undo', onPress: () => setStatus(T.awaiting) } });
    } else toast.show(DONE_MESSAGE[status]);
    load();
  }
  async function reschedule(newStart: Date) {
    const len = differenceInMinutes(new Date(a!.ends_at), new Date(a!.starts_at));
    const { error } = await supabase.from('appointments').update({ starts_at: newStart.toISOString(),
      ends_at: addMinutes(newStart, len).toISOString() }).eq('id', id);
    if (error) return Alert.alert('Reschedule failed', error.message);
    await cancelAppointmentReminder(id);
    await scheduleAppointmentReminder(id, a!.client_name, a!.service_name, newStart);
    toast.show('Rescheduled');
    load();
  }
  async function saveNewTime() {
    if (!newStart) return;
    setSavingTime(true);
    try {
      const len = differenceInMinutes(new Date(a!.ends_at), new Date(a!.starts_at));
      if (!await confirmBookingTime(newStart, addMinutes(newStart, len), 'Move anyway', id)) return;
      await reschedule(newStart);
      setNewStart(null);
    } finally {
      setSavingTime(false);
    }
  }
  // Cancelling sends the client an email, so it asks first
  function pickStatus(status: AppointmentStatus) {
    if (status !== T.cancelled) return setStatus(status);
    haptic.warning();
    Alert.alert('Cancel this booking?', `${a!.client_name} · ${format(new Date(a!.starts_at), 'EEE d MMM, h:mm a')}\nThey will get a "booking cancelled" email.`, [
      { text: 'Keep it', style: 'cancel' },
      { text: 'Cancel booking', style: 'destructive', onPress: () => setStatus(T.cancelled) },
    ]);
  }
  async function savePaymentStatus(p: Payment, status: PaymentStatus) {
    const { error } = await supabase.from('payments')
      .update({ status, paid_at: status === P.paid ? (p.paid_at ?? new Date().toISOString()) : null }).eq('id', p.id);
    if (error) return Alert.alert('Update failed', error.message);
    toast.show(status === P.paid ? 'Payment marked as Paid' : status === P.unpaid ? 'Payment marked as Unpaid' : 'Payment cancelled');
    load();
  }
  // Taking paid money out of the books changes Sales, so it asks first
  function pickPaymentStatus(p: Payment, status: PaymentStatus) {
    if (toPaymentStatus(p.status) !== P.paid) return savePaymentStatus(p, status);
    haptic.warning();
    Alert.alert(status === P.cancelled ? 'Cancel this payment?' : 'Mark as unpaid?',
      `${TTD(Number(p.amount))} will come off Sales.`, [
        { text: 'Keep as Paid', style: 'cancel' },
        { text: 'Yes, change it', style: 'destructive', onPress: () => savePaymentStatus(p, status) },
      ]);
  }

  const start = new Date(a.starts_at), end = new Date(a.ends_at);
  const balance = Math.max(0, Number(a.balance));
  const open = a.status === T.awaiting;
  const noPrice = Number(a.price) <= 0 && a.status !== T.cancelled;
  const late = open && isPast(end);
  const menu: MenuItem[] = [
    ...(a.status !== T.cancelled ? [{ label: 'Edit booking', icon: 'create-outline' as const, onPress: () => setEditing(true) }] : []),
    ...(open ? [{ label: 'Change time', icon: 'swap-horizontal' as const, onPress: () => setNewStart(start) }] : []),
  ];
  // The tip changes with where this visit is up to
  const hint = late ? 'This visit has passed. Set it to Done (sends aftercare) or No-show below.'
    : open && balance > 0 && !noPrice ? 'When they pay, tap Take payment. After the visit, set the status to Done.'
    : noPrice ? 'Add a price first, so the money owed and Sales are right.'
    : a.status === T.done && balance > 0 ? `Done, but ${TTD(balance)} is still Unpaid. Tap Take payment when it comes in.`
    : 'The status at the bottom decides which emails the client gets.';

  return (
    <Screen>
      <Stack.Screen options={{ headerRight: menu.length > 0 ? () => <OverflowMenu items={menu} /> : undefined }} />
      <PageHint page="appointment" text={hint} />
      {editing && <BookingEditor booking={a} onClose={() => setEditing(false)} onSaved={load} />}
      <Card>
        <View style={s.head}>
          <Avatar name={a.client_name} size={52} />
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={s.name}>{a.client_name}</Text>
            <View style={s.chipLine}>
              <Body style={{ color: colors.textSoft }}>{a.service_name}</Body>
              <TreatmentChip status={a.status} late={late} small />
              {a.status !== T.cancelled && a.status !== T.noShow && <VisitPaymentChip a={a} small />}
            </View>
          </View>
        </View>
        <View style={s.when}>
          <Ionicons name="calendar-outline" size={20} color={colors.primary} />
          <Body style={{ flex: 1 }}>{format(start, 'EEEE d MMMM yyyy')}</Body>
        </View>
        <View style={s.when}>
          <Ionicons name="time-outline" size={20} color={colors.primary} />
          <Body style={{ flex: 1 }}>{format(start, 'h:mm a')} to {format(end, 'h:mm a')}</Body>
        </View>
        {!!a.notes && <BookingNotes notes={a.notes} />}
        {form && (
          <View style={{ gap: space.xs }}>
            <Small>Their {FORM[form.source]} answers · {format(new Date(form.created_at), 'd MMM')}</Small>
            <AnswerList answers={parseAnswers(form.message)} limit={5} />
          </View>
        )}
        <View style={s.actions}>
          {phone && <ActionPill label="Call" icon="call" onPress={() => Linking.openURL(`tel:${phone}`)} />}
          {phone && <ActionPill label="WhatsApp" icon="logo-whatsapp" tone="whatsapp" onPress={() => Linking.openURL(waLink(phone))} />}
          <ActionPill label="View client" icon="person" onPress={() => router.push(`/client/${a.client_id}`)} />
          {open && <ActionPill label={newStart ? 'Keep current time' : 'Change time'} icon="swap-horizontal"
            onPress={() => setNewStart(newStart ? null : start)} />}
        </View>
        {open && newStart && (
          <View style={{ gap: space.sm }}>
            <Small>Pick the new date and time, then tap Save new time.</Small>
            <TimeSlotPicker value={newStart} onChange={setNewStart} durationMin={differenceInMinutes(end, start)} excludeId={id} />
            {!!outsideHoursMessage(newStart, addMinutes(newStart, differenceInMinutes(end, start))) && (
              <Small style={s.warning}>{outsideHoursMessage(newStart, addMinutes(newStart, differenceInMinutes(end, start)))}</Small>
            )}
            <Button title="Save new time" icon="checkmark-circle" loading={savingTime}
              disabled={newStart.getTime() === start.getTime()} onPress={saveNewTime} />
          </View>
        )}
      </Card>

      <Card>
        <View style={s.moneyRow}><Heading>Payment</Heading><VisitPaymentChip a={a} /></View>
        <View style={s.moneyRow}><Body>Price</Body><Body style={s.bold}>{noPrice ? 'Not set' : TTD(Number(a.price))}</Body></View>
        <View style={s.moneyRow}><Body>Paid so far</Body><Body style={[s.bold, { color: colors.success }]}>{TTD(Number(a.paid))}</Body></View>
        <View style={[s.moneyRow, s.balanceRow]}>
          <Text style={s.balanceLabel}>Still owes</Text>
          <Text style={[s.balance, { color: noPrice ? colors.warning : balance > 0 ? colors.primary : colors.success }]}>
            {noPrice ? 'Price needed' : balance > 0 ? TTD(balance) : 'Nothing'}
          </Text>
        </View>
        {pays.length > 0 && <Small style={{ marginTop: space.sm }}>Payments</Small>}
        {pays.map((p) => (
          <View key={p.id} style={s.payment}>
            <View style={s.moneyRow}>
              <View style={{ flex: 1 }}>
                <Body style={toPaymentStatus(p.status) === P.cancelled ? s.struck : undefined}>
                  {TTD(Number(p.amount))} · {METHOD[p.method] ?? p.method}
                </Body>
                <Small>{p.paid_at ? `Paid ${format(new Date(p.paid_at), 'd MMM yyyy')}`
                  : toPaymentStatus(p.status) === P.unpaid ? 'Waiting for the client to pay' : 'Not counted in Sales'}</Small>
              </View>
              {toPaymentStatus(p.status) === P.unpaid && p.payment_url && <ActionPill label="Resend link" icon="share-outline"
                onPress={() => Share.share({ message: `Your payment link: ${p.payment_url}` })} />}
            </View>
            <PaymentStatusPicker compact value={toPaymentStatus(p.status)} onChange={(st) => pickPaymentStatus(p, st)} />
          </View>
        ))}
        {balance > 0 && a.status !== T.cancelled && (
          <Button title={`Take payment (${TTD(balance)})`} icon="cash-outline" size="lg"
            onPress={() => router.push(`/payment/new?appointmentId=${id}`)} style={{ marginTop: space.sm }} />
        )}
        {noPrice && <Button title="Add price" icon="create-outline" size="lg" onPress={() => setEditing(true)} style={{ marginTop: space.sm }} />}
        {a.status !== T.cancelled && !noPrice && (
          <Button title="Share invoice (PDF)" icon="document-text-outline" variant="outline"
            onPress={() => shareAppointmentInvoice(a.id)} />
        )}
      </Card>

      <Card>
        <Heading>Treatment status</Heading>
        <TreatmentStatusPicker value={a.status} onChange={pickStatus} />
        <Small>{TREATMENT[a.status].means} {TREATMENT[a.status].emails}</Small>
      </Card>
    </Screen>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginBottom: space.xs },
  name: { fontFamily: fonts.title, fontSize: 22, lineHeight: 28 },
  chipLine: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.sm, rowGap: 4 },
  when: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.xs },
  warning: { color: colors.warning, fontFamily: fonts.bodyBold },
  moneyRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  bold: { fontFamily: fonts.bodyBold },
  balanceRow: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: space.sm, marginTop: space.xs },
  balanceLabel: { fontFamily: fonts.bodyBold, fontSize: 18 },
  balance: { fontFamily: fonts.bodyBold, fontSize: 24 },
  payment: { gap: space.sm, paddingVertical: space.sm, borderTopWidth: 1, borderTopColor: colors.border },
  struck: { textDecorationLine: 'line-through', color: colors.textMuted },
});

// Notes on the booking. "[Website]" means the client booked online; what they typed shows as a list
function BookingNotes({ notes }: { notes: string }) {
  const web = notes.startsWith('[Website]');
  const text = notes.replace(/^\[Website\]\s*/, '');
  const answers: Answer[] = parseAnswers(text, 'Notes');
  return (
    <View style={{ gap: space.xs }}>
      <View style={s.when}>
        <Ionicons name={web ? 'globe-outline' : 'document-text-outline'} size={20} color={colors.primary} />
        <Body style={{ flex: 1 }}>{web ? 'Booked on the website' : 'Notes'}</Body>
      </View>
      {answers.length > 0 && <AnswerList answers={answers} />}
    </View>
  );
}
