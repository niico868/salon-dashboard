import { Ionicons } from '@expo/vector-icons';
import { format } from 'date-fns';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Linking, Pressable, StyleSheet, View } from 'react-native';
import ActionPill from '../../components/ActionPill';
import AnswerList from '../../components/AnswerList';
import { Text } from '../../components/AppText';
import Avatar from '../../components/Avatar';
import AvatarPicker from '../../components/AvatarPicker';
import ConfirmWord from '../../components/ConfirmWord';
import Button from '../../components/Button';
import Card from '../../components/Card';
import ListRow from '../../components/ListRow';
import LoadError from '../../components/LoadError';
import Screen from '../../components/Screen';
import SectionHeader from '../../components/SectionHeader';
import { SkeletonList } from '../../components/Skeleton';
import PageHint from '../../components/PageHint';
import { VisitChips } from '../../components/StatusChip';
import { useToast } from '../../components/Toast';
import { Body, Small } from '../../components/Typography';
import { isFormAnswers, parseAnswers } from '../../lib/answers';
import { shareAppointmentInvoice, shareClientStatement } from '../../lib/invoice';
import { haptic } from '../../lib/motion';
import { TTD } from '../../lib/money';
import { waLink } from '../../lib/phone';
import { BILLABLE_TREATMENT, T } from '../../lib/statuses';
import { useLoad, useSheets } from '../../lib/sheets';
import { reloadAvatars, useClientAvatar } from '../../lib/avatars';
import { describeEntry, type ActivityEntry } from '../../lib/activity';
import { supabase } from '../../lib/supabase';
import { colors, fonts, radius, space } from '../../lib/theme';
import type { AppointmentBalance, Client, ClientMessage, Enquiry, MessageKind } from '../../lib/types';

const FORM: Record<Enquiry['source'], string> = {
  contact: 'Contact form', consultation: 'VIP consultation form', 'treatment-finder': 'Treatment finder', visit: 'Visiting Trinidad form', other: 'Website form',
};

const MESSAGE_LABEL: Record<MessageKind, string> = {
  reminder_2d: 'Reminder (2 days before)', reminder_1d: 'Reminder (day before)', moved: 'Booking moved',
  cancelled: 'Booking cancelled', aftercare: 'Aftercare',
  checkin_1w: '1-week check-in', rebook_1m: 'Rebooking offer (1 month)', rebook_2m: 'Rebooking offer (2 months)', birthday: 'Birthday wishes',
};

export default function ClientProfile() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const toast = useToast();
  const [c, setC] = useState<Client | null>(null);
  const [visits, setVisits] = useState<AppointmentBalance[]>([]);
  const [loadError, setLoadError] = useState(false);
  const [messages, setMessages] = useState<ClientMessage[]>([]);
  const [forms, setForms] = useState<Enquiry[]>([]);
  const [now, setNow] = useState(0); // when the visits were loaded, to split upcoming from past
  const [picking, setPicking] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [allForms, setAllForms] = useState(false);
  const [log, setLog] = useState<ActivityEntry[]>([]);

  const load = useCallback(async () => {
    const [cr, vr] = await Promise.all([
      supabase.from('clients').select('*').eq('id', id).single(),
      supabase.from('appointment_balances').select('*').eq('client_id', id).order('starts_at', { ascending: false }),
    ]);
    if (cr.error || vr.error) return setLoadError(true);
    setLoadError(false);
    setC(cr.data as Client);
    setVisits((vr.data as AppointmentBalance[]) ?? []);
    setNow(Date.now());
    // Automatic emails sent to this client. Quietly empty until supabase/sql/client-messages.sql has been run.
    const mr = await supabase.from('client_messages').select('id, kind, channel, status, error, created_at')
      .eq('client_id', id).order('created_at', { ascending: false }).limit(10);
    setMessages(mr.error ? [] : (mr.data as ClientMessage[]));
    // Consultation history: everything they filled in on the website (VIP consultation, treatment finder...)
    const er = await supabase.from('enquiries').select('*').eq('client_id', id).order('created_at', { ascending: false });
    setForms(er.error ? [] : (er.data as Enquiry[]));
    // Changes to this client and their visits (quietly empty until supabase/sql/activity-log.sql has been run)
    const visitIds = ((vr.data as AppointmentBalance[]) ?? []).map((v) => v.id);
    const lr = await supabase.from('activity_log').select('*').in('row_id', [id, ...visitIds])
      .order('at', { ascending: false }).limit(8);
    setLog(lr.error ? [] : (lr.data as ActivityEntry[]));
  }, [id]);
  useLoad(load);
  const { openBooking } = useSheets();
  const avatarId = useClientAvatar(id, c?.full_name);

  if (loadError) return <Screen><LoadError onRetry={load} /></Screen>;
  if (!c) return <Screen><SkeletonList count={3} /></Screen>;
  const done = visits.filter((v) => v.status === T.done);
  const spent = visits.reduce((t, v) => t + Number(v.paid), 0);
  const owed = visits.filter((v) => BILLABLE_TREATMENT.includes(v.status)).reduce((t, v) => t + Math.max(0, Number(v.balance)), 0);
  const upcoming = visits.filter((v) => v.status === T.awaiting && new Date(v.starts_at).getTime() >= now).reverse();
  const past = visits.filter((v) => !upcoming.includes(v));

  // Guarded by the safety word. Kept in Activity -> Recently deleted for 60 days, so it can be put back.
  async function remove() {
    const { error } = await supabase.from('clients').delete().eq('id', id);
    if (error) return Alert.alert('Delete failed', error.message);
    setDeleting(false);
    reloadAvatars();
    toast.show('Client deleted. Put back any time in the next 60 days from Activity.');
    router.back();
  }

  return (
    <Screen onRefresh={load}>
      <PageHint page="client" text={owed > 0
        ? `${c.full_name.split(' ')[0]} owes ${TTD(owed)}. Open the Unpaid visit below to take payment.`
        : 'Everything about this client in one place. Tap a visit to change its status or take payment.'} />
      <Card style={{ alignItems: 'center', gap: space.sm }}>
        <Pressable onPress={() => { haptic.tap(); setPicking(true); }} accessibilityRole="button"
          accessibilityLabel={`Change ${c.full_name.split(' ')[0]}'s picture`} style={s.picture}>
          <Avatar name={c.full_name} seed={c.id} size={96} />
          <View style={s.pictureBadge}><Ionicons name="camera-outline" size={15} color={colors.textOnPrimary} /></View>
        </Pressable>
        <Text style={s.name}>{c.full_name}</Text>
        {c.phone ? <Body style={{ color: colors.textSoft }}>{c.phone}</Body> : null}
        {c.email ? <Small>{c.email}</Small> : null}
        <View style={s.actions}>
          {c.phone && <ActionPill label="Call" icon="call" onPress={() => Linking.openURL(`tel:${c.phone}`)} />}
          {c.phone && <ActionPill label="WhatsApp" icon="logo-whatsapp" tone="whatsapp" onPress={() => Linking.openURL(waLink(c.phone!))} />}
          <ActionPill label="Edit" icon="create-outline" onPress={() => router.push(`/client/new?id=${id}`)} />
        </View>
      </Card>

      <Button title={`Book ${c.full_name.split(' ')[0]} in`} icon="add-circle" size="lg"
        onPress={() => openBooking({ clientId: id })} />

      <View style={s.stats}>
        <Stat label="Visits" value={String(done.length)} />
        <Stat label="Spent" value={TTD(spent)} />
        <Stat label="Owes" value={TTD(owed)}  />
      </View>

      {c.follow_up_date && (
        <Card tone="soft">
          <View style={s.noteHead}>
            <Ionicons name="alarm-outline" size={20} color={colors.textSoft} />
            <Text style={s.noteTitle}>Follow up on {format(new Date(c.follow_up_date + 'T12:00'), 'EEEE d MMMM')}</Text>
          </View>
          {c.follow_up_note ? <Body>{c.follow_up_note}</Body> : null}
        </Card>
      )}
      {(c.preferences || c.notes || c.birthday) && (
        <Card>
          {c.birthday && (
            <View style={s.noteBlock}>
              <Small>Birthday</Small>
              <Body>🎂 {format(new Date(c.birthday + 'T12:00'), 'd MMMM')}</Body>
            </View>
          )}
          {c.preferences && <View style={s.noteBlock}><Small>Preferences</Small><Body>{c.preferences}</Body></View>}
          {c.notes && <View style={s.noteBlock}><Small>Notes</Small><Notes text={c.notes} /></View>}
        </Card>
      )}

      {forms.length > 0 && <SectionHeader title="Consultation history" count={forms.length}
        actionLabel={forms.length > 2 ? (allForms ? 'Show fewer' : 'Show all') : undefined} onAction={() => setAllForms((v) => !v)} />}
      {(allForms ? forms : forms.slice(0, 2)).map((e) => (
        <Card key={e.id} style={{ gap: space.sm }}>
          <Small>{FORM[e.source]} · {format(new Date(e.created_at), 'EEEE d MMM, h:mm a')}</Small>
          <AnswerList answers={parseAnswers(e.message)} limit={6} />
        </Card>
      ))}

      {upcoming.length > 0 && <SectionHeader title="Coming up" count={upcoming.length} />}
      {upcoming.map((v) => (
        <ListRow key={v.id} title={v.service_name} subtitle={format(new Date(v.starts_at), 'EEEE d MMM, h:mm a')}
          status={<VisitChips a={v} />} accent={colors.gold}
          onPress={() => router.push(`/appointment/${v.id}`)} />
      ))}

      <SectionHeader title="Appointment history" count={past.length || undefined} actionLabel={visits.length > 0 ? 'Statement' : undefined}
        onAction={() => shareClientStatement(c, visits)} />
      {past.length === 0 && <Body style={{ color: colors.textMuted }}>No past visits yet.</Body>}
      {past.map((v) => (
        <View key={v.id} style={s.visit}>
          <Pressable style={{ flex: 1, gap: 4 }} onPress={() => router.push(`/appointment/${v.id}`)} accessibilityRole="button"
            accessibilityLabel={`${v.service_name}, ${format(new Date(v.starts_at), 'EEEE d MMMM yyyy')}`}>
            <View style={s.chips}>
              <Text style={s.visitTitle}>{v.service_name} · {TTD(Number(v.price))}</Text>
              <VisitChips a={v} late={v.status === T.awaiting} />
            </View>
            <Small>{format(new Date(v.starts_at), 'EEE d MMM yyyy, h:mm a')}</Small>
          </Pressable>
          {v.status !== T.cancelled && Number(v.price) > 0 && (
            <Pressable onPress={() => shareAppointmentInvoice(v.id)} hitSlop={8} style={s.pdf}
              accessibilityRole="button" accessibilityLabel={`Invoice for ${v.service_name}, ${format(new Date(v.starts_at), 'd MMMM yyyy')}`}>
              <Ionicons name="document-text-outline" size={20} color={colors.textSoft} />
              <Text style={s.pdfText}>Invoice</Text>
            </Pressable>
          )}
        </View>
      ))}

      {messages.length > 0 && <SectionHeader title="Automatic emails" count={messages.length} />}
      {messages.map((m) => (
        <ListRow key={m.id} title={MESSAGE_LABEL[m.kind] ?? m.kind}
          subtitle={`${format(new Date(m.created_at), 'd MMM yyyy, h:mm a')} · ${m.status === 'failed' ? `Not delivered: ${m.error ?? 'error'}` : m.status === 'test' ? 'Test send' : 'Sent'}`}
          accent={m.status === 'failed' ? colors.danger : undefined} />
      ))}
      {!!c.email && (c.emails_off
        ? <Small>Unsubscribed from emails.</Small>
        : c.marketing_opt_in === false && <Small>Gets reminders and aftercare. Offers and birthday emails are off.</Small>)}

      {log.length > 0 && <SectionHeader title="Changes" actionLabel="Activity log" onAction={() => router.push('/activity')} />}
      {log.map((e) => {
        const d = describeEntry(e);
        return <ListRow key={e.id} title={d.title} subtitle={`${d.who} · ${format(new Date(e.at), 'd MMM yyyy, h:mm a')}`}
          onPress={() => router.push(`/activity?entry=${e.id}`)} />;
      })}

      <Button title="Delete client" icon="trash-outline" variant="danger" onPress={() => { haptic.warning(); setDeleting(true); }}
        style={{ marginTop: space.xl }} />

      <AvatarPicker visible={picking} clientId={c.id} current={avatarId} gender={c.gender ?? null}
        firstName={c.full_name.split(' ')[0]} onClose={() => { setPicking(false); load(); }} />
      <ConfirmWord visible={deleting} danger title={`Delete ${c.full_name}?`} action="Delete client"
        message={`This also deletes their ${visits.length} visit${visits.length === 1 ? '' : 's'}. You can put it all back from Activity → Recently deleted for 60 days.`}
        onConfirm={remove} onClose={() => setDeleting(false)} />
    </Screen>
  );
}

const Stat = ({ label, value, color }: { label: string; value: string; color?: string }) => (
  <View style={s.stat}>
    <Small>{label}</Small>
    <Text style={[s.statValue, color ? { color } : null]} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
  </View>
);

const s = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.sm, rowGap: 4 },
  picture: { position: 'relative' },
  pictureBadge: { position: 'absolute', right: 0, bottom: 2, width: 28, height: 28, borderRadius: 14, backgroundColor: colors.primary,
    alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.surface },
  name: { fontFamily: fonts.title, fontSize: 26, lineHeight: 32, textAlign: 'center' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, justifyContent: 'center', marginTop: space.xs },
  stats: { flexDirection: 'row', gap: space.sm },
  stat: { flex: 1, backgroundColor: colors.surface, borderRadius: radius.lg, padding: space.md, gap: 2, borderWidth: 1, borderColor: colors.border },
  statValue: { fontFamily: fonts.bodyBold, fontSize: 17 },
  noteHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  noteTitle: { fontFamily: fonts.bodyBold, fontSize: 17, color: colors.text, flex: 1 },
  noteBlock: { gap: 2 },
  visit: { flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.surface, borderRadius: radius.lg,
    padding: space.lg, borderWidth: 1, borderColor: colors.border },
  visitTitle: { fontFamily: fonts.bodyBold, fontSize: 17 },
  pdf: { alignItems: 'center', gap: 2, padding: 8, borderRadius: radius.md, backgroundColor: colors.cream, minWidth: 64 },
  pdfText: { color: colors.textSoft, fontFamily: fonts.bodyBold, fontSize: 13 },
});

// Notes saved from a website form show as a label / answer list; anything else as written
function Notes({ text }: { text: string }) {
  const lines = text.split('\n');
  const answers = parseAnswers(lines.slice(1).join('\n'));
  if (lines[0].startsWith('Website enquiry') && isFormAnswers(answers)) {
    return <View style={{ gap: space.xs }}><Body>{lines[0]}</Body><AnswerList answers={answers} /></View>;
  }
  return <Body>{text}</Body>;
}
