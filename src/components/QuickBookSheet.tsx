import { Ionicons } from '@expo/vector-icons';
import { addMinutes, format, isSameDay, isToday } from 'date-fns';
import { useEffect, useMemo, useState } from 'react';
import { Alert, Linking, Pressable, StyleSheet, View } from 'react-native';
import { confirmBookingTime } from '../lib/bookingChecks';
import { type Busy, nextOpenSlot, openDaysFrom, outsideHoursMessage, slotIsTaken, slotsForDay } from '../lib/hours';
import { haptic } from '../lib/motion';
import { TTD, TTDshort } from '../lib/money';
import { scheduleAppointmentReminder } from '../lib/notifications';
import { phoneLooksValid } from '../lib/birthdayInput';
import { waLink } from '../lib/phone';
import { P, T } from '../lib/statuses';
import { supabase } from '../lib/supabase';
import { colors, fonts, radius, space } from '../lib/theme';
import type { Client, Payment, Service } from '../lib/types';
import { saveVisitStatus } from '../lib/visitStatus';
import { Text, TextInput } from './AppText';
import Avatar from './Avatar';
import Button from './Button';
import Field from './Field';
import Frost, { FROST } from './Frost';
import Sheet, { Pill, PillRow, SheetStep } from './Sheet';
import TimeSlotPicker from './TimeSlotPicker';
import { useToast } from './Toast';
import { Small } from './Typography';

export type QuickBookOptions = { date?: string; time?: string; clientId?: string };
type Method = 'later' | Exclude<Payment['method'], 'online'>;
const METHODS: { value: Method; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { value: 'later', label: 'Later', icon: 'time-outline' },
  { value: 'cash', label: 'Cash', icon: 'cash-outline' },
  { value: 'card', label: 'Card', icon: 'card-outline' },
  { value: 'transfer', label: 'Transfer', icon: 'business-outline' },
];
const SHOWN_SERVICES = 6;
const SHOWN_CLIENTS = 5;

// The ＋ sheet: book a client in, and take their payment, without leaving the page.
// Who → What → When → Pay → one button that says exactly what will happen.
export default function QuickBookSheet({ options, onClose, onSaved }: {
  options: QuickBookOptions; onClose: () => void; onSaved: () => void;
}) {
  const toast = useToast();
  const [clients, setClients] = useState<Client[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [recent, setRecent] = useState<{ client_id: string; service_name: string }[]>([]);
  const [busy, setBusy] = useState<Busy[]>([]);

  const [q, setQ] = useState('');
  const [client, setClient] = useState<Client | null>(null);
  const [newName, setNewName] = useState<string | null>(null);   // set when adding someone new
  const [newPhone, setNewPhone] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [typing, setTyping] = useState(false);   // the new-client form is open
  const [service, setService] = useState<Service | null>(null);
  const [allServices, setAllServices] = useState(false);
  const [price, setPrice] = useState('');
  const [start, setStart] = useState<Date | null>(() => fromOptions(options));
  const [otherDay, setOtherDay] = useState(!!options.date && !isToday(new Date(options.date + 'T12:00')));
  const [method, setMethod] = useState<Method>('later');
  const [amount, setAmount] = useState('');
  const [notes, setNotes] = useState('');
  const [showNotes, setShowNotes] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  // After a paid walk-in: ask what the visit should be marked (Krystal's choice each time)
  // After a future booking: a confirmation with a ready-made WhatsApp message
  const [booked, setBooked] = useState<{ name: string; phone: string | null; service: string; when: Date } | null>(null);
  const [ask, setAsk] = useState<{ id: string; client_name: string; service_name: string; starts_at: string; paid: number } | null>(null);

  useEffect(() => {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    Promise.all([
      supabase.from('clients').select('*').order('full_name'),
      supabase.from('services').select('*').eq('active', true).order('category').order('name'),
      supabase.from('appointments').select('client_id, service_name').order('created_at', { ascending: false }).limit(60),
      supabase.from('appointments').select('starts_at, ends_at').eq('status', T.awaiting)
        .gte('ends_at', today.toISOString()).lt('starts_at', addMinutes(today, 24 * 60).toISOString()),
    ]).then(([cl, sv, rc, bz]) => {
      if (cl.error || sv.error) return setError('Couldn\'t load clients and services. Check the connection and try again.');
      const list = (cl.data as Client[]) ?? [];
      setClients(list);
      setServices((sv.data as Service[]) ?? []);
      setRecent(rc.data ?? []);
      setBusy((bz.data ?? []).map((b) => ({ start: new Date(b.starts_at), end: new Date(b.ends_at) })));
      if (options.clientId) {
        setClient(list.find((c) => c.id === options.clientId) ?? null);
        const usual = (rc.data ?? []).find((r) => r.client_id === options.clientId)?.service_name.toLowerCase();
        const svs = (sv.data as Service[]) ?? [];
        if (usual) setService((cur) => cur ?? svs.find((x) => x.name.toLowerCase() === usual) ?? null);
      }
    });
  }, [options.clientId]);

  // Recent clients and most-booked services, newest first
  const recentClients = useMemo(() => {
    const ids = [...new Set(recent.map((r) => r.client_id))];
    return ids.map((id) => clients.find((c) => c.id === id)).filter(Boolean).slice(0, SHOWN_CLIENTS) as Client[];
  }, [recent, clients]);
  const popular = useMemo(() => {
    const count: Record<string, number> = {};
    for (const r of recent) count[r.service_name.toLowerCase()] = (count[r.service_name.toLowerCase()] ?? 0) + 1;
    return [...services].sort((a, b) => (count[b.name.toLowerCase()] ?? 0) - (count[a.name.toLowerCase()] ?? 0)).slice(0, SHOWN_SERVICES);
  }, [recent, services]);

  const term = q.trim().toLowerCase();
  const digits = term.replace(/\D/g, '');
  const matches = term ? clients.filter((c) => c.full_name.toLowerCase().includes(term)
    || (digits.length >= 3 && (c.phone ?? '').replace(/\D/g, '').includes(digits))).slice(0, SHOWN_CLIENTS) : [];
  const exact = clients.some((c) => c.full_name.trim().toLowerCase() === term);

  const duration = service?.duration_min ?? 60;
  const value = price ? Number(price) : Number(service?.price ?? 0);
  const paying = method !== 'later';
  const payValue = amount ? Number(amount) : value;

  // "Now" for a walk-in, then the next free times today (or the next open day)
  const now = new Date();
  const nowSlot = new Date(Math.floor(now.getTime() / (5 * 60_000)) * 5 * 60_000);
  const quickDay = openDaysFrom(now, 1)[0];
  const quickTimes = slotsForDay(quickDay, duration)
    .filter((t) => t.getTime() > now.getTime() && !slotIsTaken(t, duration, busy)).slice(0, 4);

  const who = client?.full_name ?? (newName?.trim() || null);
  const whenLabel = start ? (isToday(start) ? format(start, 'h:mm a') : format(start, 'EEE d MMM, h:mm a')) : '';
  const ready = !!who && !!service && !!start;
  const title = !ready ? 'Book' : paying && payValue > 0 ? `Book and take ${TTDshort(payValue)}` : 'Book';

  function pickClient(c: Client) {
    haptic.tap(); setClient(c); setNewName(null); setTyping(false); setQ('');
    // Pre-pick what they usually have (their most recent booking), so a regular is two taps from booked
    const usual = recent.find((r) => r.client_id === c.id)?.service_name.toLowerCase();
    if (!service && usual) setService(services.find((sv) => sv.name.toLowerCase() === usual) ?? null);
  }
  function addNew() { haptic.tap(); setNewName(q.trim()); setClient(null); setTyping(true); setQ(''); }
  function pickService(sv: Service) { haptic.tap(); setService(sv); setPrice(''); setAmount(''); setAllServices(false); }

  async function save() {
    setError('');
    if (!who) return setError('Pick who the booking is for.');
    if (!service) return setError('Pick a service.');
    if (!start) return setError('Pick a time.');
    if (newName && newEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail.trim())) return setError('Check the email, e.g. keisha@gmail.com, or leave it empty.');
    if (newName && newPhone && !phoneLooksValid(newPhone)) return setError('Check the phone number: at least 7 digits, e.g. 868 555 1234.');
    if (price && !(Number(price) >= 0)) return setError('The price must be a number, e.g. 450.');
    if (paying && !(payValue > 0)) return setError('Type how much they paid, or choose Later.');
    setSaving(true);
    try {
      const end = addMinutes(start, service.duration_min);
      if (!await confirmBookingTime(start, end, 'Book anyway')) return;
      let clientId = client?.id;
      if (!clientId) {
        const { data, error: e } = await supabase.from('clients')
          .insert({ full_name: newName!.trim(), phone: newPhone.trim() || null, email: newEmail.trim() || null }).select('id').single();
        if (e) return setError(`Couldn't save the new client: ${e.message}`);
        clientId = data.id as string;
      }
      const { data: appt, error: e2 } = await supabase.from('appointments').insert({
        client_id: clientId, service_id: service.id, service_name: service.name, price: value,
        starts_at: start.toISOString(), ends_at: end.toISOString(), notes: notes.trim() || null,
      }).select().single();
      if (e2) return setError(`Couldn't save the booking: ${e2.message}`);
      if (start.getTime() > Date.now()) await scheduleAppointmentReminder(appt.id, who, service.name, start);
      if (paying) {
        const { error: e3 } = await supabase.from('payments').insert({
          appointment_id: appt.id, client_id: clientId, amount: payValue, method, status: P.paid, paid_at: new Date().toISOString(),
        });
        if (e3) {
          onSaved();
          Alert.alert('Booked, but the payment didn\'t save', `${e3.message}\n\nOpen the booking and tap Take payment.`);
          return onClose();
        }
      }
      haptic.success();
      onSaved();
      // Paid for a visit that is happening now (or already happened): ask what to mark it
      if (paying && start.getTime() <= Date.now() + 15 * 60_000) {
        return setAsk({ id: appt.id, client_name: who, service_name: service.name, starts_at: appt.starts_at, paid: payValue });
      }
      if (start.getTime() > Date.now() + 15 * 60_000) {
        return setBooked({ name: who, phone: client ? client.phone : newPhone.trim() || null, service: service.name, when: start });
      }
      toast.show(paying ? `Booked and ${TTDshort(payValue)} taken` : `${who.split(' ')[0]} booked for ${whenLabel}`);
      onClose();
    } finally {
      setSaving(false);
    }
  }

  async function mark(done: boolean) {
    if (!ask) return;
    if (done) {
      const err = await saveVisitStatus(ask, T.done);
      if (err) return Alert.alert('Couldn\'t mark it Done', err);
      onSaved();
      toast.show(`${ask.client_name.split(' ')[0]}: Done. Aftercare is on its way`);
    } else toast.show(`Booked and ${TTDshort(ask.paid)} taken`);
    onClose();
  }

  if (booked) {
    const first = booked.name.split(' ')[0];
    const msg = `Hi ${first}, you're booked for ${booked.service} on ${format(booked.when, 'EEEE d MMMM')} at ${format(booked.when, 'h:mm a')} `
      + `at Melt Aways Spa, #240 Eastern Main Rd, El Dorado. See you then! 💕`;
    return (
      <Sheet visible title="Booked" subtitle={`${booked.name} · ${booked.service}`} onClose={onClose}
        footer={<View style={{ gap: space.sm }}>
          {booked.phone && <Button title={`Send ${first} a WhatsApp confirmation`} icon="logo-whatsapp" size="lg"
            onPress={() => { Linking.openURL(waLink(booked.phone!, msg)); onClose(); }} />}
          <Button title="Done" variant="outline" onPress={onClose} />
        </View>}>
        <View style={s.bookedBox}>
          <Ionicons name="calendar-clear-outline" size={34} color={colors.textSoft} />
          <Text style={s.bookedDay}>{format(booked.when, 'EEEE d MMMM')}</Text>
          <Text style={s.bookedTime}>{format(booked.when, 'h:mm a')}</Text>
          <Small style={{ textAlign: 'center' }}>Reminders go out by email 2 days and 1 day before, if they have an email saved.</Small>
        </View>
        {booked.phone && <View style={s.preview}><Small style={{ fontStyle: 'italic' }}>{msg}</Small></View>}
      </Sheet>
    );
  }

  if (ask) {
    return (
      <Sheet visible title="Payment taken" subtitle={`${ask.client_name} · ${ask.service_name}`} onClose={() => mark(false)}
        footer={<View style={s.askBtns}>
          <Button title="Done" icon="checkmark-circle" variant="success" onPress={() => mark(true)} style={{ flex: 1 }} />
          <Button title="Keep Awaiting" variant="outline" onPress={() => mark(false)} style={{ flex: 1 }} />
        </View>}>
        <View style={s.paidBox}>
          <Ionicons name="checkmark-circle" size={40} color={colors.success} />
          <Text style={s.paidAmount}>{TTD(ask.paid)}</Text>
          <Small>Saved as Paid</Small>
        </View>
        <Text style={s.askQ}>What should this visit be marked?</Text>
        <Small>Done means the treatment happened, and the client gets their aftercare email. Keep it Awaiting if they haven&apos;t had it yet.</Small>
      </Sheet>
    );
  }

  return (
    <Sheet visible title="New booking" onClose={onClose}
      subtitle={ready ? `${who} · ${service!.name} · ${whenLabel}` : 'Who, what, when, and pay now if you like'}
      footer={<>
        {!!error && <Text style={s.error} accessibilityRole="alert">{error}</Text>}
        <Button title={title} icon="checkmark-circle" size="lg" loading={saving} disabled={!ready} onPress={save} />
      </>}>

      {/* 1. Who */}
      <View style={s.part}>
        <Frost />
        <SheetStep n={1} label="Who is it for?" done={!!who} />
        {typing && !client ? (
          <View style={s.newForm}>
            <View style={s.newHead}>
              <View style={s.addIcon}><Ionicons name="person-add" size={16} color={colors.textSoft} /></View>
              <Text style={[s.resultName, { flex: 1 }]}>New client</Text>
              <Pressable onPress={() => { setTyping(false); setNewName(null); }} hitSlop={10} accessibilityRole="button">
                <Text style={s.link}>Pick existing</Text>
              </Pressable>
            </View>
            <Field label="Full name" value={newName ?? ''} onChangeText={setNewName} placeholder="e.g. Keisha Mohammed" autoCapitalize="words" />
            <Field label="Phone (WhatsApp)" keyboardType="phone-pad" value={newPhone} onChangeText={setNewPhone} placeholder="e.g. 868 555 1234" />
            <Field label="Email (optional, for reminders)" keyboardType="email-address" autoCapitalize="none" value={newEmail}
              onChangeText={setNewEmail} placeholder="e.g. keisha@gmail.com" hint="Birthday and notes can be added later on their profile." />
          </View>
        ) : who ? (
          <View style={s.picked}>
            <Avatar name={who} seed={client?.id} size={40} />
            <View style={{ flex: 1 }}>
              <Text style={s.pickedName}>{who}</Text>
              <Small>{client ? client.phone ?? 'No phone saved' : 'New client'}</Small>
            </View>
            {!options.clientId && <Pressable onPress={() => { setClient(null); setNewName(null); setTyping(false); }} hitSlop={10} accessibilityRole="button">
              <Text style={s.link}>Change</Text>
            </Pressable>}
          </View>
        ) : (
          <>
            <View style={s.search}>
              <Ionicons name="search" size={18} color={colors.textMuted} />
              <TextInput style={s.searchInput} placeholder="Name or phone" value={q} onChangeText={setQ}
                placeholderTextColor={colors.placeholder} accessibilityLabel="Find a client" autoFocus={false} />
            </View>
            {term ? (
              <View style={s.results}>
                {matches.map((c) => (
                  <Pressable key={c.id} style={s.result} onPress={() => pickClient(c)} accessibilityRole="button">
                    <Avatar name={c.full_name} seed={c.id} size={34} ring={false} />
                    <View style={{ flex: 1 }}>
                      <Text style={s.resultName}>{c.full_name}</Text>
                      {c.phone ? <Small>{c.phone}</Small> : null}
                    </View>
                  </Pressable>
                ))}
                {!exact && (
                  <Pressable style={s.result} onPress={addNew} accessibilityRole="button">
                    <View style={s.addIcon}><Ionicons name="person-add" size={16} color={colors.textSoft} /></View>
                    <Text style={[s.resultName, { color: colors.textSoft }]}>Add “{q.trim()}” as a new client</Text>
                  </Pressable>
                )}
              </View>
            ) : (
              <PillRow>
                <Pill label="+ New client" onPress={() => { haptic.tap(); setTyping(true); setNewName(''); }} />
                {recentClients.map((c) => <Pill key={c.id} label={c.full_name.split(' ').slice(0, 2).map((w, i) => i ? w[0] + '.' : w).join(' ')}
                  onPress={() => pickClient(c)} />)}
              </PillRow>
            )}
          </>
        )}
      </View>

      {/* 2. What */}
      <View style={s.part}>
        <Frost />
        <SheetStep n={2} label="Which treatment?" done={!!service} />
        <PillRow>
          {(allServices ? services : popular).map((sv) => (
            <Pill key={sv.id} on={service?.id === sv.id} onPress={() => pickService(sv)}
              label={Number(sv.price) > 0 ? `${sv.name} · ${TTDshort(Number(sv.price))}` : sv.name} />
          ))}
          {services.length > SHOWN_SERVICES && (
            <Pill muted label={allServices ? 'Fewer' : `All ${services.length} services`} onPress={() => setAllServices(!allServices)} />
          )}
          {service && !allServices && !popular.some((p) => p.id === service.id) && (
            <Pill on label={service.name} onPress={() => {}} />
          )}
        </PillRow>
        {service && (
          <View style={s.priceRow}>
            <Small style={{ flex: 1 }}>{service.duration_min} min · price</Small>
            <View style={s.priceBox}>
              <Text style={s.cur}>TT$</Text>
              <TextInput style={s.priceInput} keyboardType="decimal-pad" value={price} onChangeText={(t) => { setPrice(t); setAmount(''); }}
                placeholder={String(Number(service.price))} placeholderTextColor={colors.text} accessibilityLabel="Price" />
            </View>
          </View>
        )}
      </View>

      {/* 3. When */}
      <View style={s.part}>
        <Frost />
        <SheetStep n={3} label="When?" done={!!start} />
        {!otherDay ? (
          <PillRow>
            {isToday(quickDay) && <Pill icon="flash-outline" label="Now" on={!!start && start.getTime() === nowSlot.getTime()}
              onPress={() => { haptic.tap(); setStart(nowSlot); }} />}
            {quickTimes.map((t) => (
              <Pill key={t.toISOString()} label={isToday(t) ? format(t, 'h:mm a') : format(t, 'EEE h:mm a')}
                on={!!start && start.getTime() === t.getTime()} onPress={() => { haptic.tap(); setStart(t); }} />
            ))}
            {start && !quickTimes.some((t) => t.getTime() === start.getTime()) && start.getTime() !== nowSlot.getTime() && (
              <Pill on label={isToday(start) ? format(start, 'h:mm a') : format(start, 'EEE d MMM, h:mm a')} onPress={() => setOtherDay(true)} />
            )}
            <Pill muted icon="calendar-outline" label="Other day" onPress={() => { setOtherDay(true); if (!start) setStart(nextOpenSlot(addMinutes(now, 24 * 60))); }} />
          </PillRow>
        ) : (
          <View style={{ gap: space.sm }}>
            <TimeSlotPicker value={start ?? nextOpenSlot(now)} onChange={setStart} durationMin={duration} avoidTaken />
            <Pressable onPress={() => setOtherDay(false)} accessibilityRole="button"><Text style={s.link}>Back to today&apos;s times</Text></Pressable>
          </View>
        )}
        {start && !!outsideHoursMessage(start, addMinutes(start, duration)) && (
          <Small style={s.warn}>{outsideHoursMessage(start, addMinutes(start, duration))}</Small>
        )}
      </View>

      {/* 4. Pay */}
      <View style={s.part}>
        <Frost />
        <SheetStep n={4} label="Paying now?" done={paying} />
        <PillRow>
          {METHODS.map((m) => <Pill key={m.value} icon={m.icon} label={m.label} on={method === m.value}
            onPress={() => { haptic.tap(); setMethod(m.value); }} />)}
        </PillRow>
        {paying && (
          <View style={s.priceRow}>
            <Small style={{ flex: 1 }}>Amount paid{value > 0 && payValue < value ? ` · ${TTD(value - payValue)} will still be owed` : ''}</Small>
            <View style={s.priceBox}>
              <Text style={s.cur}>TT$</Text>
              <TextInput style={s.priceInput} keyboardType="decimal-pad" value={amount} onChangeText={setAmount}
                placeholder={String(value)} placeholderTextColor={colors.text} accessibilityLabel="Amount paid" />
            </View>
          </View>
        )}
      </View>

      {showNotes ? (
        <Field label="Notes (optional)" value={notes} onChangeText={setNotes} multiline placeholder="e.g. Prefers the left room" />
      ) : (
        <Pressable onPress={() => setShowNotes(true)} accessibilityRole="button" style={s.addNote}>
          <Ionicons name="add" size={18} color={colors.textSoft} /><Text style={s.link}>Add a note</Text>
        </Pressable>
      )}
    </Sheet>
  );
}

function fromOptions(o: QuickBookOptions): Date | null {
  if (!o.date && !o.time) return null;
  const [h, m] = /^\d{1,2}:\d{2}$/.test(o.time ?? '') ? o.time!.split(':').map(Number) : [10, 0];
  const d = o.date ? new Date(o.date + 'T00:00') : new Date();
  d.setHours(h, m, 0, 0);
  if (!o.time && isSameDay(d, new Date())) return null;   // "book this day" for today: let her pick from today's times
  return d;
}

const s = StyleSheet.create({
  // Each question sits on its own frosted cream card
  part: { gap: space.md, padding: space.lg, borderRadius: radius.lg, borderWidth: 1, borderColor: FROST.border,
    backgroundColor: FROST.mid, overflow: 'hidden' },
  picked: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.md, backgroundColor: colors.cream },
  pickedName: { fontFamily: fonts.bodyBold, fontSize: 16 },
  link: { color: colors.textSoft, fontFamily: fonts.bodyBold, fontSize: 15 },
  search: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md,
    paddingHorizontal: 12, minHeight: 46, backgroundColor: colors.surface },
  searchInput: { flex: 1, fontSize: 16, paddingVertical: 10 },
  results: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, overflow: 'hidden' },
  result: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.md, paddingVertical: 10,
    borderBottomWidth: 1, borderBottomColor: colors.border, minHeight: 52 },
  resultName: { fontFamily: fonts.bodyBold, fontSize: 15 },
  addIcon: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.cream, alignItems: 'center', justifyContent: 'center' },
  newForm: { gap: space.sm, padding: space.md, borderRadius: radius.md, backgroundColor: colors.cream },
  newHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  bookedBox: { alignItems: 'center', gap: 4, paddingVertical: space.lg, backgroundColor: colors.cream, borderRadius: radius.lg },
  bookedDay: { fontFamily: fonts.heading, fontSize: 24, color: colors.heading },
  bookedTime: { fontFamily: fonts.bodyBold, fontSize: 18, color: colors.text },
  preview: { padding: space.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, borderStyle: 'dashed' },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  priceBox: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: colors.border, borderRadius: radius.md,
    paddingHorizontal: 10, minHeight: 42, width: 130 },
  cur: { color: colors.textMuted, fontFamily: fonts.bodyBold, fontSize: 14 },
  priceInput: { flex: 1, minWidth: 0, width: '100%', outlineWidth: 0, fontFamily: fonts.bodyBold, fontSize: 16, paddingVertical: 8, paddingLeft: 4, textAlign: 'right' },
  warn: { color: colors.warning, fontFamily: fonts.bodyBold },
  error: { color: colors.danger, fontFamily: fonts.bodyBold, fontSize: 14, textAlign: 'center' },
  addNote: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', paddingVertical: 4 },
  askBtns: { flexDirection: 'row', gap: space.sm },
  paidBox: { alignItems: 'center', gap: 4, paddingVertical: space.md, backgroundColor: colors.successBg, borderRadius: radius.lg },
  paidAmount: { fontFamily: fonts.bodyBold, fontSize: 28, color: colors.success },
  askQ: { fontFamily: fonts.heading, fontSize: 19, color: colors.heading },
});
