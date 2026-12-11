import { Ionicons } from '@expo/vector-icons';
import { addDays, format, isPast, isToday } from 'date-fns';
import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Linking, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '../../components/AppText';
import Avatar from '../../components/Avatar';
import EmptyState from '../../components/EmptyState';
import LoadError from '../../components/LoadError';
import { useInboxCount } from '../../components/Navigation';
import Panel from '../../components/Panel';
import Frost, { FROST } from '../../components/Frost';
import Screen from '../../components/Screen';
import { SkeletonList } from '../../components/Skeleton';
import { useToast } from '../../components/Toast';
import { Small } from '../../components/Typography';
import VisitRow from '../../components/VisitRow';
import { Birthday, birthdayMessage, birthdaysWithin } from '../../lib/birthdays';
import { TTD, TTDshort } from '../../lib/money';
import { waLink } from '../../lib/phone';
import { rangeFor, Sales, salesBetween } from '../../lib/sales';
import { useLoad, useSheets } from '../../lib/sheets';
import { BILLABLE_TREATMENT, T } from '../../lib/statuses';
import { supabase } from '../../lib/supabase';
import { brand, colors, fonts, radius, space, WIDE } from '../../lib/theme';
import type { AppointmentBalance, Client } from '../../lib/types';

const UPCOMING_SHOWN = 4;

function greeting(d: Date) {
  const h = d.getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

// Today: the day's bookings, what's been taken and what's still to collect, and the few things that need Krystal.
export default function TodayPage() {
  const insets = useSafeAreaInsets();
  const wide = useWindowDimensions().width >= WIDE;
  const toast = useToast();
  const { openBooking, openCatchUp, catchUpCount } = useSheets();
  const inbox = useInboxCount();
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [today, setToday] = useState<Sales | null>(null);
  const [week, setWeek] = useState<Sales | null>(null);
  const [list, setList] = useState<AppointmentBalance[]>([]);
  const [upcoming, setUpcoming] = useState<AppointmentBalance[]>([]);
  const [followUps, setFollowUps] = useState<Client[]>([]);
  const [birthdays, setBirthdays] = useState<Birthday<Client>[]>([]);
  const [owed, setOwed] = useState({ total: 0, visits: 0 });
  const [discount, setDiscount] = useState<number | undefined>();

  const load = useCallback(async () => {
    try {
      const now = new Date();
      const d = rangeFor('day', now), w = rangeFor('week', now);
      const [t, wk, l, next, fu, bd, owing, es] = await Promise.all([
        salesBetween(d.from, d.to),
        salesBetween(w.from, w.to),
        supabase.from('appointment_balances').select('*').neq('status', T.cancelled)
          .gte('starts_at', d.from.toISOString()).lt('starts_at', d.to.toISOString()).order('starts_at'),
        supabase.from('appointment_balances').select('*').eq('status', T.awaiting)
          .gte('starts_at', d.to.toISOString()).lt('starts_at', addDays(d.to, 7).toISOString()).order('starts_at').limit(UPCOMING_SHOWN),
        supabase.from('clients').select('*').not('follow_up_date', 'is', null)
          .lte('follow_up_date', format(addDays(now, 7), 'yyyy-MM-dd')).order('follow_up_date'),
        supabase.from('clients').select('*').not('birthday', 'is', null),
        supabase.from('appointment_balances').select('balance').in('status', BILLABLE_TREATMENT)
          .gt('balance', 0).lt('starts_at', d.from.toISOString()),
        supabase.from('email_settings').select('birthday_discount').maybeSingle(),
      ]);
      const err = l.error ?? next.error ?? fu.error ?? bd.error ?? owing.error;
      if (err) throw err;
      setToday(t); setWeek(wk);
      setList((l.data as AppointmentBalance[]) ?? []);
      setUpcoming((next.data as AppointmentBalance[]) ?? []);
      setFollowUps((fu.data as Client[]) ?? []);
      setBirthdays(birthdaysWithin((bd.data as Client[]) ?? [], now));
      setOwed({ total: (owing.data ?? []).reduce((sum, a) => sum + Number(a.balance), 0), visits: owing.data?.length ?? 0 });
      setDiscount(es.data?.birthday_discount);
      setLoadError(false);
    } catch {
      setLoadError(true);
    } finally {
      setLoaded(true);
    }
  }, []);
  useLoad(load);

  async function clearFollowUp(id: string) {
    const { error } = await supabase.from('clients').update({ follow_up_date: null, follow_up_note: null }).eq('id', id);
    if (error) return Alert.alert('Update failed', error.message);
    toast.show('Follow-up done');
    load();
  }

  const now = new Date();
  const active = list.filter((a) => a.status !== T.noShow);
  const collect = today?.potential ?? 0;
  const needs = (catchUpCount > 0 ? 1 : 0) + (inbox > 0 ? 1 : 0) + (owed.visits > 0 ? 1 : 0) + followUps.length + birthdays.length;

  const header = (
    <View style={[s.header, { paddingTop: wide ? space.xl : insets.top + space.md }]}>
      <View style={{ flex: 1 }}>
        <Text style={s.date}>{format(now, 'EEEE d MMMM')}</Text>
        <Text style={s.hello} accessibilityRole="header">{greeting(now)}, {brand.ownerName}</Text>
      </View>
      {!wide && (
        <Pressable onPress={() => router.navigate('/settings')} style={s.profile} accessibilityRole="button"
          accessibilityLabel={inbox > 0 ? `Menu, ${inbox} new website messages` : 'Menu and settings'}>
          <Ionicons name="person" size={20} color={colors.textSoft} />
          {inbox > 0 && <View style={s.profileBadge}><Text style={s.profileBadgeText}>{inbox}</Text></View>}
        </Pressable>
      )}
    </View>
  );

  const stats = (
    <View style={s.stats}>
      <Stat label="Booked today" value={loaded ? String(active.length) : '–'} />
      <Stat label="Taken today" value={loaded ? TTDshort(today?.actual ?? 0) : '–'} color={(today?.actual ?? 0) > 0 ? colors.success : undefined} />
      <Stat label="Still to collect" value={loaded ? TTDshort(collect) : '–'}  />
    </View>
  );

  const catchUp = catchUpCount > 0 && (
    <Pressable onPress={openCatchUp} style={s.catch} accessibilityRole="button">
      <View style={s.catchIcon}><Ionicons name="time-outline" size={20} color={colors.warning} /></View>
      <View style={{ flex: 1 }}>
        <Text style={s.catchTitle}>{catchUpCount} visit{catchUpCount === 1 ? '' : 's'} ended with nothing marked</Text>
        <Small>Mark Done, No-show or Cancelled so emails and money stay right.</Small>
      </View>
      <Text style={s.catchBtn}>Update</Text>
    </Pressable>
  );

  const todayPanel = (
    <Panel title="Today" count={active.length} action="Calendar" onAction={() => router.navigate('/calendar')} flush>
      {!loaded ? <View style={{ padding: space.lg }}><SkeletonList count={3} /></View>
        : list.length === 0 ? (
          <EmptyState icon="sunny-outline" title="No bookings today" message="Enjoy the quiet, or book someone in."
            actionLabel="New booking" onAction={() => openBooking()} />
        ) : list.map((a, i) => <VisitRow key={a.id} a={a} onChanged={load} last={i === list.length - 1} />)}
    </Panel>
  );

  const needsPanel = (
    <Panel title="Needs you" count={needs} tone="cream">
      {needs === 0 && <Small>Nothing waiting. You&apos;re all caught up.</Small>}
      {inbox > 0 && <Need icon="mail-unread-outline" title={`${inbox} website message${inbox === 1 ? '' : 's'}`} sub="Bookings and enquiries to answer"
        onPress={() => router.navigate('/inbox')} />}
      {owed.visits > 0 && <Need icon="wallet-outline" title={`Clients owe ${TTD(owed.total)}`} sub={`From ${owed.visits} past visit${owed.visits === 1 ? '' : 's'}`}
        onPress={() => router.push('/visits?view=owed')} />}
      {followUps.map((c) => {
        const due = new Date(c.follow_up_date + 'T12:00');
        return (
          <View key={c.id} style={s.need}>
            <Avatar name={c.full_name} seed={c.id} size={36} link />
            <View style={{ flex: 1 }}>
              <Text style={s.needTitle} onPress={() => router.push(`/client/${c.id}`)} accessibilityRole="link">Follow up: {c.full_name}</Text>
              <Small>{isToday(due) ? 'Due today' : isPast(due) ? `Overdue since ${format(due, 'EEE d MMM')}` : `Due ${format(due, 'EEE d MMM')}`}{c.follow_up_note ? ` · ${c.follow_up_note}` : ''}</Small>
              <View style={s.mini}>
                {c.phone && <MiniBtn label="WhatsApp" onPress={() => Linking.openURL(waLink(c.phone!))} />}
                <MiniBtn label="Done" onPress={() => clearFollowUp(c.id)} />
              </View>
            </View>
          </View>
        );
      })}
      {birthdays.map(({ client: c, date, turning }) => (
        <View key={c.id} style={s.need}>
          <Avatar name={c.full_name} seed={c.id} size={36} link />
          <View style={{ flex: 1 }}>
            <Text style={s.needTitle} onPress={() => router.push(`/client/${c.id}`)} accessibilityRole="link">Birthday: {c.full_name}</Text>
            <Small>{isToday(date) ? 'Today' : format(date, 'EEEE d MMM')}{turning ? ` · turning ${turning}` : ''}</Small>
            {c.phone && <View style={s.mini}><MiniBtn label="Send wishes" onPress={() => Linking.openURL(waLink(c.phone!, birthdayMessage(c.full_name, discount)))} /></View>}
          </View>
        </View>
      ))}
    </Panel>
  );

  const upcomingPanel = (
    <Panel title="Coming up" action="See all" onAction={() => router.navigate('/calendar')} flush>
      {upcoming.length === 0 ? <View style={{ padding: space.lg }}><Small>Nothing booked in the next 7 days.</Small></View>
        : upcoming.map((a, i) => <VisitRow key={a.id} a={a} onChanged={load} showDay last={i === upcoming.length - 1} />)}
    </Panel>
  );

  const weekLine = week && (week.expected > 0 || week.actual > 0) && (
    <Pressable onPress={() => router.navigate('/money')} style={s.week} accessibilityRole="button">
      <View style={{ flex: 1, gap: 6 }}>
        <Text style={s.weekTitle}>This week: {TTDshort(week.actual)} taken of {TTDshort(week.expected)}</Text>
        <View style={s.track}><View style={[s.fill, { width: `${Math.min(100, (week.actual / Math.max(1, week.expected)) * 100)}%` }]} /></View>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
    </Pressable>
  );

  return (
    <Screen onRefresh={load} wide style={{ paddingTop: 0 }}>
      {header}
      {loadError && <LoadError onRetry={load} />}
      {catchUp}
      {stats}
      {wide ? (
        <View style={s.cols}>
          <View style={{ flex: 1.45, gap: space.lg }}>{todayPanel}{weekLine}</View>
          <View style={{ flex: 1, gap: space.lg }}>{needsPanel}{upcomingPanel}</View>
        </View>
      ) : (
        <>
          {todayPanel}
          {needsPanel}
          {upcomingPanel}
          {weekLine}
        </>
      )}
    </Screen>
  );
}

function Stat({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <View style={s.stat}>
      <Frost />
      <Text style={s.statLabel}>{label}</Text>
      <Text style={[s.statValue, color ? { color } : null]} numberOfLines={1}>
        {value.startsWith('TT$') ? <><Text style={[s.statCur, color ? { color } : null]}>TT$</Text>{value.slice(3)}</> : value}
      </Text>
    </View>
  );
}

function Need({ icon, title, sub, onPress }: { icon: keyof typeof Ionicons.glyphMap; title: string; sub: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={s.need} accessibilityRole="button" accessibilityLabel={title}>
      <View style={s.needIcon}><Ionicons name={icon} size={18} color={colors.textSoft} /></View>
      <View style={{ flex: 1 }}>
        <Text style={s.needTitle}>{title}</Text>
        <Small>{sub}</Small>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
    </Pressable>
  );
}

function MiniBtn({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={s.miniBtn} accessibilityRole="button" hitSlop={4}>
      <Text style={s.miniText}>{label}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'flex-end', gap: space.md, paddingBottom: space.xs },
  date: { fontSize: 14, color: colors.textMuted, fontFamily: fonts.bodyMedium, marginBottom: 2 },
  hello: { fontFamily: fonts.heading, fontSize: 28, lineHeight: 34, color: colors.heading },
  profile: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.cream, borderWidth: 1, borderColor: colors.gold,
    alignItems: 'center', justifyContent: 'center' },
  profileBadge: { position: 'absolute', top: -4, right: -4, minWidth: 20, height: 20, borderRadius: 10, backgroundColor: colors.primary,
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5, borderWidth: 2, borderColor: colors.surface },
  profileBadgeText: { color: colors.textOnPrimary, fontFamily: fonts.bodyBold, fontSize: 11 },
  stats: { flexDirection: 'row', gap: space.sm },
  stat: { flex: 1, overflow: 'hidden', borderWidth: 1, borderColor: FROST.border, backgroundColor: FROST.mid, borderRadius: radius.lg, paddingVertical: space.md, paddingHorizontal: space.md, gap: 4 },
  statLabel: { fontSize: 13, color: colors.textSoft, fontFamily: fonts.bodyMedium },
  statValue: { fontFamily: fonts.bodyBold, fontSize: 22, color: colors.text },
  statCur: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.textMuted },
  catch: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.lg,
    backgroundColor: colors.warningBg },
  catchIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  catchTitle: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.text },
  catchBtn: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.warning },
  cols: { flexDirection: 'row', gap: space.lg, alignItems: 'flex-start' },
  need: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  needIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  needTitle: { fontFamily: fonts.bodyBold, fontSize: 15 },
  mini: { flexDirection: 'row', gap: space.sm, marginTop: 6 },
  miniBtn: { borderWidth: 1, borderColor: colors.primary, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 5, backgroundColor: colors.surface },
  miniText: { color: colors.textSoft, fontFamily: fonts.bodyBold, fontSize: 13 },
  week: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border },
  weekTitle: { fontFamily: fonts.bodyBold, fontSize: 15 },
  track: { height: 6, borderRadius: 3, backgroundColor: colors.cream, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3, backgroundColor: colors.primary },
});
