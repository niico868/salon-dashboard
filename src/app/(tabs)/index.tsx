import { Ionicons } from '@expo/vector-icons';
import { addDays, format, formatDistanceToNowStrict, isPast, isToday } from 'date-fns';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Alert, LayoutChangeEvent, Linking, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BarChart } from 'react-native-gifted-charts';
import ActionPill from '../../components/ActionPill';
import AnimatedNumber from '../../components/AnimatedNumber';
import AnswerList from '../../components/AnswerList';
import { Text } from '../../components/AppText';
import Avatar from '../../components/Avatar';
import Button from '../../components/Button';
import Card from '../../components/Card';
import EmptyState from '../../components/EmptyState';
import FadeInView from '../../components/FadeInView';
import GreetingHeader from '../../components/GreetingHeader';
import ListRow from '../../components/ListRow';
import LoadError from '../../components/LoadError';
import Screen from '../../components/Screen';
import SectionHeader from '../../components/SectionHeader';
import { SkeletonList } from '../../components/Skeleton';
import PageHint from '../../components/PageHint';
import StatusChip, { TREATMENT_COLOR, VisitChips } from '../../components/StatusChip';
import StickySectionBar, { BarSection } from '../../components/StickySectionBar';
import TimeBadge from '../../components/TimeBadge';
import { useToast } from '../../components/Toast';
import ToneRow from '../../components/ToneRow';
import { Body, Label, Small } from '../../components/Typography';
import { answersToText, parseAnswers } from '../../lib/answers';
import { BILLABLE_TREATMENT, T } from '../../lib/statuses';
import { Birthday, birthdayMessage, birthdaysWithin } from '../../lib/birthdays';
import { TTD } from '../../lib/money';
import { waLink } from '../../lib/phone';
import { rangeFor, Sales, salesBetween } from '../../lib/sales';
import { supabase } from '../../lib/supabase';
import { colors, fonts, space } from '../../lib/theme';
import type { AppointmentBalance, Client, Enquiry } from '../../lib/types';
import QuickStatusRow from '../../components/QuickStatusRow';

// Website messages are big cards. Show the newest few so today's bookings stay near the top.
const ENQUIRIES_SHOWN = 3;

// Upcoming shows the next few bookings; See all opens the calendar for the rest
const UPCOMING_SHOWN = 3;

// Home's sections, in order. `short` is the name used in the floating bar's links back.
type Key = 'attention' | 'today' | 'earnings' | 'upcoming' | 'week';
const SECTIONS: Record<Key, { title: string; short: string; subtitle: string }> = {
  attention: { title: 'Attention', short: 'Attention', subtitle: 'Website bookings and messages' },
  today: { title: 'Today', short: 'Today', subtitle: 'Bookings and appointments' },
  earnings: { title: 'Earnings', short: 'Earnings', subtitle: "What you've collected today and this week" },
  upcoming: { title: 'Upcoming', short: 'Upcoming', subtitle: 'Bookings and appointments' },
  week: { title: 'This week', short: 'This week', subtitle: 'Money collected and still to collect from each day' },
};

// Chart's left-hand amounts: 1500 reads as 1.5k so the numbers stay narrow
const shortAmount = (label: string) => {
  const n = Number(label);
  if (!Number.isFinite(n)) return label;
  return n >= 1000 ? `${Math.round(n / 100) / 10}k` : String(Math.round(n));
};

const SOURCE: Record<Enquiry['source'], string> = {
  contact: 'Contact form', consultation: 'Consultation request', 'treatment-finder': 'Treatment finder', visit: 'Visit request', other: 'Website',
};

export default function Dashboard() {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const [loaded, setLoaded] = useState(false);
  const [today, setToday] = useState<Sales | null>(null);
  const [week, setWeek] = useState<Sales | null>(null);
  const [todayList, setTodayList] = useState<AppointmentBalance[]>([]);
  const [upcoming, setUpcoming] = useState<AppointmentBalance[]>([]);
  const [followUps, setFollowUps] = useState<Client[]>([]);
  const [birthdays, setBirthdays] = useState<Birthday<Client>[]>([]);
  const [loadError, setLoadError] = useState(false);
  const [openVisits, setOpenVisits] = useState(0);   // past visits still marked as booked
  const [owed, setOwed] = useState({ total: 0, visits: 0 });   // money owed for past visits
  // null = couldn't load (e.g. the enquiries table isn't set up yet); the rest of Home still shows
  const [enquiries, setEnquiries] = useState<Enquiry[] | null>(null);
  const [birthdayDiscount, setBirthdayDiscount] = useState<number | undefined>(); // undefined = the usual discount
  const [allEnquiries, setAllEnquiries] = useState(false);
  // Every Home section can be folded away with its round arrow button
  const [collapsed, setCollapsed] = useState<Record<Key, boolean>>(
    { attention: false, today: false, earnings: false, upcoming: false, week: false });

  // Scroll tracking for the floating bar: where each section starts, and which one is at the top
  const scrollRef = useRef<ScrollView>(null);
  const sectionTop = useRef<Partial<Record<Key, number>>>({});
  const greetingBottom = useRef(160);
  const barHeight = useRef(96);
  const scrollY = useRef(0);
  const [view, setView] = useState<{ bar: boolean; current: Key | null; atTop: boolean }>({ bar: false, current: null, atTop: true });

  const load = useCallback(async () => {
    try {
      const now = new Date();
      const d = rangeFor('day', now), w = rangeFor('week', now);

      const [t, wk, list, next, fu, bd, open, owing] = await Promise.all([
        salesBetween(d.from, d.to),
        salesBetween(w.from, w.to),
        supabase.from('appointment_balances').select('*').neq('status', T.cancelled)
          .gte('starts_at', d.from.toISOString()).lt('starts_at', d.to.toISOString()).order('starts_at'),
        supabase.from('appointment_balances').select('*').eq('status', T.awaiting)
          .gte('starts_at', d.to.toISOString()).lt('starts_at', addDays(d.to, 7).toISOString()).order('starts_at').limit(UPCOMING_SHOWN),
        supabase.from('clients').select('*').not('follow_up_date', 'is', null)
          .lte('follow_up_date', format(addDays(now, 7), 'yyyy-MM-dd')).order('follow_up_date'),
        supabase.from('clients').select('*').not('birthday', 'is', null),
        supabase.from('appointment_balances').select('id').eq('status', T.awaiting).lt('ends_at', now.toISOString()),
        supabase.from('appointment_balances').select('balance').in('status', BILLABLE_TREATMENT)
          .gt('balance', 0).lt('starts_at', now.toISOString()),
      ]);
      const queryError = list.error ?? next.error ?? fu.error ?? bd.error ?? open.error ?? owing.error;
      if (queryError) throw queryError;
      setToday(t); setWeek(wk);
      setTodayList((list.data as AppointmentBalance[]) ?? []);
      setUpcoming((next.data as AppointmentBalance[]) ?? []);
      setFollowUps((fu.data as Client[]) ?? []);
      setBirthdays(birthdaysWithin((bd.data as Client[]) ?? [], now));
      setOpenVisits(open.data?.length ?? 0);
      setOwed({ total: (owing.data ?? []).reduce((sum, a) => sum + Number(a.balance), 0), visits: owing.data?.length ?? 0 });
      setLoadError(false);
    } catch {
      setLoadError(true);
    } finally {
      setLoaded(true);
    }
  }, []);

  const loadEnquiries = useCallback(async () => {
    const { data, error } = await supabase.from('enquiries').select('*').eq('status', 'new')
      .order('created_at', { ascending: false }).limit(20);
    setEnquiries(error ? null : (data as Enquiry[]));
  }, []);

  const loadDiscount = useCallback(async () => {
    const { data } = await supabase.from('email_settings').select('birthday_discount').maybeSingle();
    setBirthdayDiscount(data?.birthday_discount);
  }, []);

  useFocusEffect(useCallback(() => { load(); loadEnquiries(); loadDiscount(); }, [load, loadEnquiries, loadDiscount]));
  const refresh = () => Promise.all([load(), loadEnquiries(), loadDiscount()]);

  async function enquiryDone(id: string) {
    const { error } = await supabase.from('enquiries').update({ status: 'done', handled_at: new Date().toISOString() }).eq('id', id);
    if (error) return Alert.alert('Update failed', error.message);
    toast.show('Message marked as handled');
    loadEnquiries();
  }

  function addAsClient(e: Enquiry) {
    router.push({ pathname: '/client/new', params: {
      name: e.name, phone: e.phone ?? '', email: e.email ?? '', enquiry: e.id,
      // One answer per line, so the client's notes read like the form did
      notes: `Website enquiry (${SOURCE[e.source]}, ${format(new Date(e.created_at), 'd MMM yyyy')})\n${answersToText(parseAnswers(e.message))}`.slice(0, 5000),
    } });
  }

  async function clearFollowUp(id: string) {
    const { error } = await supabase.from('clients').update({ follow_up_date: null, follow_up_note: null }).eq('id', id);
    if (error) return Alert.alert('Update failed', error.message);
    toast.show('Follow-up done');
    load();
  }

  // Each day's bar: money collected at the bottom (red), what's still to collect stacked on top (pink)
  const weekBars = (week?.days ?? []).map((d) => ({
    label: format(d.date, 'EEE'),
    stacks: [
      { value: d.actual, color: colors.chartReceived },
      { value: d.potential, color: colors.chartDue, marginBottom: d.actual > 0 && d.potential > 0 ? 2 : 0 },
    ],
  }));

  const stillToCollect = today?.potential ?? 0;
  const activeToday = todayList.filter((a) => a.status !== T.noShow);
  const needPrice = activeToday.filter((a) => Number(a.price) <= 0).length;
  const summary = !loaded ? undefined
    : activeToday.length === 0 ? 'No bookings today.'
    : `${activeToday.length} booking${activeToday.length === 1 ? '' : 's'} today` +
      (stillToCollect > 0 ? ` · ${TTD(stillToCollect)} still to collect` : '') +
      (needPrice > 0 ? ` · ${needPrice} need${needPrice === 1 ? 's' : ''} a price` : '') +
      (stillToCollect <= 0 && needPrice === 0 ? ' · all paid' : '');
  const attention = (enquiries?.length ?? 0) + followUps.length + birthdays.length + (openVisits > 0 ? 1 : 0) + (owed.visits > 0 ? 1 : 0);
  const hasWeekData = (week?.expected ?? 0) > 0 || (week?.actual ?? 0) > 0;

  const order: Key[] = [...(attention > 0 ? ['attention' as const] : []), 'today', 'earnings', 'upcoming',
    ...(hasWeekData ? ['week' as const] : [])];
  const ACTIONS: Partial<Record<Key, { actionLabel: string; onAction: () => void }>> = {
    today: { actionLabel: 'Open calendar', onAction: () => router.push('/calendar') },
    upcoming: { actionLabel: 'See all', onAction: () => router.push('/calendar') },
    week: { actionLabel: 'Sales details', onAction: () => router.push('/sales') },
  };
  const barSection = (k: Key): BarSection => ({ key: k, ...SECTIONS[k], ...ACTIONS[k] });

  // Works out from the scroll position whether the floating bar shows and which section is current
  function track(y: number) {
    scrollY.current = y;
    let current: Key | null = null;
    for (const k of order) {
      const top = sectionTop.current[k];
      if (top != null && top <= y + barHeight.current + 12) current = k;
    }
    const bar = y > greetingBottom.current - 40;
    const atTop = y < greetingBottom.current;
    setView((v) => (v.bar === bar && v.current === current && v.atTop === atTop ? v : { bar, current, atTop }));
  }

  const section = (k: Key) => ({
    style: s.section,
    onLayout: (e: LayoutChangeEvent) => { sectionTop.current[k] = e.nativeEvent.layout.y; track(scrollY.current); },
  });

  function jump(key: string) {
    const k = key as Key;
    setCollapsed((c) => (c[k] ? { ...c, [k]: false } : c));
    const top = sectionTop.current[k];
    if (top == null) return;
    scrollRef.current?.scrollTo({ y: Math.max(0, top - barHeight.current), animated: true });
  }

  const toggle = (k: Key) => setCollapsed((c) => ({ ...c, [k]: !c[k] }));
  // Props each section header shares: its title, description and fold button
  const head = (k: Key) => ({ title: SECTIONS[k].title, subtitle: SECTIONS[k].subtitle,
    collapsed: collapsed[k], onToggle: () => toggle(k) });
  const currentIndex = view.current ? order.indexOf(view.current) : -1;
  const bar = loaded && !loadError ? (
    <StickySectionBar visible={view.bar} date={format(new Date(), 'EEEE d MMMM')}
      current={view.current ? barSection(view.current) : null}
      passed={currentIndex > 0 ? order.slice(0, currentIndex).map(barSection) : []}
      onJump={jump} onHeight={(h) => { barHeight.current = h; }} />
  ) : null;

  return (
    <Screen onRefresh={refresh} style={{ paddingTop: insets.top + space.md }} scrollRef={scrollRef}
      onScroll={(e) => track(e.nativeEvent.contentOffset.y)} overlay={bar}>
      <View onLayout={(e) => { greetingBottom.current = e.nativeEvent.layout.y + e.nativeEvent.layout.height; }}>
        <GreetingHeader summary={summary} shine={view.atTop} />
      </View>
      <PageHint page="home" text={
        openVisits > 0 ? `${openVisits} past visit${openVisits === 1 ? ' is' : 's are'} still Awaiting. Close them out under Attention so emails and Sales stay right.`
        : (enquiries?.length ?? 0) > 0 ? 'New website messages are under Attention. Reply, then tap Handled.'
        : 'Start here each day: today\'s bookings, money still Unpaid and anything that needs you.'} />

      <View style={s.quick}>
        <Button title="New booking" icon="add-circle" size="lg" style={{ flex: 1, paddingHorizontal: 10 }}
          pressEffect="shine" onPress={() => router.push('/appointment/new')} />
        <Button title="Add client" icon="person-add" size="lg" variant="outline" style={{ flex: 1, paddingHorizontal: 10 }}
          pressEffect="fill" onPress={() => router.push('/client/new')} />
      </View>

      {loadError && <LoadError onRetry={load} />}
      {!loaded && <SkeletonList count={3} />}

      {loaded && !loadError && (
        <>
          {attention > 0 && (
          <View {...section('attention')}>
          <SectionHeader {...head('attention')} count={attention} />
          {!collapsed.attention && (
          <>

          {openVisits > 0 && (
            <ListRow title={`${openVisits} past visit${openVisits === 1 ? '' : 's'} to close out`} subtitle="Still Awaiting. Set each one to Done or No-show"
              left={<View style={s.cake}><Ionicons name="checkbox-outline" size={22} color={colors.primary} /></View>}
              onPress={() => router.push('/visits?view=open')} />
          )}
          {owed.visits > 0 && (
            <ListRow title={`Clients owe ${TTD(owed.total)}`} subtitle={`From ${owed.visits} past visit${owed.visits === 1 ? '' : 's'}`}
              left={<View style={[s.cake, { backgroundColor: colors.collectBg }]}><Ionicons name="wallet-outline" size={22} color={colors.collect} /></View>}
              accent={colors.collect} onPress={() => router.push('/visits?view=owed')} />
          )}

          {(allEnquiries ? enquiries ?? [] : (enquiries ?? []).slice(0, ENQUIRIES_SHOWN)).map((e) => (
            <Card key={e.id} style={s.enquiry}>
              <View style={s.line}>
                <Avatar name={e.name} />
                <View style={{ flex: 1 }}>
                  <Text style={s.name}>{e.name}</Text>
                  <Small>{SOURCE[e.source]} · {formatDistanceToNowStrict(new Date(e.created_at), { addSuffix: true })}</Small>
                </View>
                <StatusChip status="website" label={e.client_id ? 'Client' : 'New'} />
              </View>
              <AnswerList answers={parseAnswers(e.message)} limit={5} />
              <View style={s.actions}>
                {e.phone ? (
                  <ActionPill label="WhatsApp" icon="logo-whatsapp" tone="whatsapp"
                    onPress={() => Linking.openURL(waLink(e.phone!, `Hi ${e.name.split(' ')[0]}, thank you for reaching out to Melt Aways! `))} />
                ) : e.email ? (
                  <ActionPill label="Email" icon="mail" tone="plain"
                    onPress={() => Linking.openURL(`mailto:${e.email}?subject=${encodeURIComponent('Your Melt Aways enquiry')}`)} />
                ) : null}
                {e.client_id
                  ? <ActionPill label="View client" icon="person" onPress={() => router.push(`/client/${e.client_id}`)} />
                  : <ActionPill label="Save as client" icon="person-add" onPress={() => addAsClient(e)} />}
                <ActionPill label="Handled" icon="checkmark" tone="success" onPress={() => enquiryDone(e.id)} />
              </View>
            </Card>
          ))}

          {(enquiries?.length ?? 0) > ENQUIRIES_SHOWN && (
            <Button variant="outline" icon={allEnquiries ? 'chevron-up' : 'chevron-down'}
              title={allEnquiries ? 'Show fewer messages' : `Show ${enquiries!.length - ENQUIRIES_SHOWN} more website message${enquiries!.length - ENQUIRIES_SHOWN === 1 ? '' : 's'}`}
              onPress={() => setAllEnquiries(!allEnquiries)} />
          )}

          {followUps.map((c) => {
            const due = new Date(c.follow_up_date + 'T12:00');
            const overdue = isPast(due) && !isToday(due);
            return (
              <Card key={c.id}>
                <View style={s.line}>
                  <Avatar name={c.full_name} />
                  <View style={{ flex: 1 }}>
                    <Text style={s.name}>Follow up with {c.full_name}</Text>
                    <Small>{isToday(due) ? 'Due today' : `Due ${format(due, 'EEE d MMM')}`}</Small>
                  </View>
                  {overdue && <StatusChip status="overdue" />}
                </View>
                {!!c.follow_up_note && <Body>{c.follow_up_note}</Body>}
                <View style={s.actions}>
                  {c.phone && <ActionPill label="WhatsApp" icon="logo-whatsapp" tone="whatsapp"
                    onPress={() => Linking.openURL(waLink(c.phone!))} />}
                  <ActionPill label="View client" icon="person" onPress={() => router.push(`/client/${c.id}`)} />
                  <ActionPill label="Done" icon="checkmark" tone="success" onPress={() => clearFollowUp(c.id)} />
                </View>
              </Card>
            );
          })}

          {birthdays.map(({ client: c, date, turning }) => (
            <Card key={c.id}>
              <View style={s.line}>
                <View style={s.cake}><Text style={{ fontSize: 22 }}>🎂</Text></View>
                <View style={{ flex: 1 }}>
                  <Text style={s.name}>{c.full_name}&apos;s birthday</Text>
                  <Small style={isToday(date) ? { color: colors.primary, fontFamily: fonts.bodyBold } : undefined}>
                    {isToday(date) ? 'Today!' : format(date, 'EEEE d MMMM')}{turning ? ` · turning ${turning}` : ''}
                  </Small>
                </View>
              </View>
              <View style={s.actions}>
                {c.phone && <ActionPill label="Send wishes" icon="logo-whatsapp" tone="whatsapp"
                  onPress={() => Linking.openURL(waLink(c.phone!, birthdayMessage(c.full_name, birthdayDiscount)))} />}
                <ActionPill label="View client" icon="person" onPress={() => router.push(`/client/${c.id}`)} />
              </View>
            </Card>
          ))}
          </>
          )}
          </View>
          )}

          <View {...section('today')}>
          <SectionHeader {...head('today')} count={activeToday.length}
            actionLabel="Open calendar" onAction={() => router.push('/calendar')} />
          {collapsed.today ? null : todayList.length === 0 ? (
            <Card style={{ padding: 0 }}>
              <EmptyState icon="sunny-outline" title="No bookings today" message="Enjoy the quiet, or add a booking."
                actionLabel="Book an appointment" onAction={() => router.push('/appointment/new')} />
            </Card>
          ) : todayList.map((a, i) => (
            <FadeInView key={a.id} index={i}>
              <QuickStatusRow a={a} onChanged={load}>
                <ListRow title={a.client_name}
                  subtitle={a.service_name}
                  left={<TimeBadge date={new Date(a.starts_at)} />}
                  status={<VisitChips a={a} late={a.status === T.awaiting && isPast(new Date(a.ends_at))} />}
                  accent={a.status === T.awaiting ? undefined : TREATMENT_COLOR[a.status]}
                  onPress={() => router.push(`/appointment/${a.id}`)} />
              </QuickStatusRow>
            </FadeInView>
          ))}

          </View>

          <View {...section('earnings')}>
          <SectionHeader {...head('earnings')} />
          {!collapsed.earnings && (
          <Card style={s.hero}>
            <Label>Taken today</Label>
            <AnimatedNumber value={today?.actual ?? 0} format={TTD} style={[s.heroValue, (today?.actual ?? 0) > 0 && { color: colors.success }]} />
            <View style={s.heroRows}>
              <ToneRow label="Still to collect today" value={TTD(stillToCollect)} tone={stillToCollect > 0 ? 'collect' : 'neutral'} />
              <ToneRow label="Taken this week" value={`${TTD(week?.actual ?? 0)} of ${TTD(week?.expected ?? 0)}`}
                tone={(week?.actual ?? 0) > 0 ? 'earned' : 'neutral'} />
            </View>
          </Card>
          )}
          </View>

          <View {...section('upcoming')}>
          <SectionHeader {...head('upcoming')} actionLabel="See all" onAction={() => router.push('/calendar')} />
          {collapsed.upcoming ? null : upcoming.length === 0
            ? <Body style={{ color: colors.textMuted }}>Nothing booked for the next 7 days.</Body>
            : upcoming.map((a) => (
              <ListRow key={a.id} title={a.client_name} subtitle={`${format(new Date(a.starts_at), 'EEEE d MMM')} · ${a.service_name}`}
                status={<VisitChips a={a} />}
                left={<TimeBadge date={new Date(a.starts_at)} showDay />}
                onPress={() => router.push(`/appointment/${a.id}`)} />
            ))}
          </View>

          {hasWeekData && (
          <View {...section('week')}>
          <SectionHeader {...head('week')} actionLabel="Sales details" onAction={() => router.push('/sales')} />
          {!collapsed.week && (
          <Card>
            <Small>{week?.bookings ?? 0} booking{week?.bookings === 1 ? '' : 's'} this week</Small>
            <Text style={s.axis}>Amount (TT$)</Text>
            <BarChart stackData={weekBars} barWidth={24} spacing={16} height={150} noOfSections={3}
              yAxisThickness={0} xAxisThickness={0} rulesColor={colors.border} formatYLabel={shortAmount}
              yAxisTextStyle={{ color: colors.textMuted, fontSize: 12, fontFamily: fonts.body }}
              xAxisLabelTextStyle={{ color: colors.textMuted, fontSize: 13, fontFamily: fonts.bodyBold }} />
            <Text style={[s.axis, { textAlign: 'center' }]}>Day</Text>
            <View style={s.legend}>
              <View style={s.legendItem}><View style={[s.dot, { backgroundColor: colors.chartReceived }]} /><Small>Collected</Small></View>
              <View style={s.legendItem}><View style={[s.dot, { backgroundColor: colors.chartDue }]} /><Small>Still to collect</Small></View>
            </View>
          </Card>
          )}
          </View>
          )}
        </>
      )}
    </Screen>
  );
}

const s = StyleSheet.create({
  quick: { flexDirection: 'row', gap: space.md, marginTop: space.sm },
  hero: { padding: space.xl, gap: space.xs },
  heroValue: { fontSize: 40, lineHeight: 48, marginBottom: space.sm },
  heroRows: { gap: space.sm },
  section: { gap: space.md, marginTop: space.sm },
  axis: { fontFamily: fonts.bodyBold, fontSize: 12, color: colors.textMuted },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  name: { fontFamily: fonts.detailSemi, fontSize: 17 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.xs },
  enquiry: { borderLeftWidth: 5, borderLeftColor: colors.rose },
  cake: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.blush, alignItems: 'center', justifyContent: 'center' },
  legend: { flexDirection: 'row', justifyContent: 'center', gap: space.xl },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 12, height: 12, borderRadius: 3 },
});
