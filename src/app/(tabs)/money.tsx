import { Ionicons } from '@expo/vector-icons';
import { addMonths, format, isSameDay, isSameMonth, isSameWeek, startOfMonth, subMonths } from 'date-fns';
import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { BarChart } from 'react-native-gifted-charts';
import { Text } from '../../components/AppText';
import Avatar from '../../components/Avatar';
import Card from '../../components/Card';
import EmptyState from '../../components/EmptyState';
import LoadError from '../../components/LoadError';
import PageHint from '../../components/PageHint';
import Screen from '../../components/Screen';
import { VisitPaymentChip } from '../../components/StatusChip';
import Segmented from '../../components/Segmented';
import StatCard from '../../components/StatCard';
import { Body, Heading, Small, Title } from '../../components/Typography';
import { shareAppointmentInvoice } from '../../lib/invoice';
import { TTD, TTDshort } from '../../lib/money';
import { Period, rangeFor, Sales, salesBetween, shift } from '../../lib/sales';
import { PAYMENT, visitPaymentStatus } from '../../lib/statuses';
import { colors, fonts, radius, space } from '../../lib/theme';
import { useLoad, useSheets } from '../../lib/sheets';

const METHOD: Record<string, string> = { cash: 'Cash', card: 'Card', transfer: 'Bank transfer', online: 'Online' };

export default function MoneyTab() {
  const [period, setPeriod] = useState<Period>('week');
  const [anchor, setAnchor] = useState(new Date());
  const [data, setData] = useState<Sales | null>(null);
  const [months, setMonths] = useState<{ label: string; value: number }[]>([]);
  const [loadError, setLoadError] = useState(false);
  const [show, setShow] = useState<'owed' | 'paid' | 'all'>('owed');
  const { from, to } = rangeFor(period, anchor);

  const load = useCallback(() => {
    const now = new Date();
    const starts = Array.from({ length: 6 }, (_, i) => startOfMonth(subMonths(now, 5 - i)));
    return Promise.all([salesBetween(from, to), Promise.all(starts.map((m) => salesBetween(m, addMonths(m, 1))))])
      .then(([d, totals]) => {
        setData(d); setLoadError(false);
        setMonths(starts.map((m, i) => ({ label: format(m, 'MMM'), value: totals[i].actual })));
      })
      .catch(() => { setData(null); setLoadError(true); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [period, anchor]);
  useLoad(load);
  const { openCheckout } = useSheets();

  const now = new Date();
  const isCurrent = period === 'day' ? isSameDay(from, now)
    : period === 'week' ? isSameWeek(from, now, { weekStartsOn: 1 }) : isSameMonth(from, now);
  const label = period === 'day' ? (isCurrent ? 'Today' : format(from, 'EEEE d MMM yyyy'))
    : period === 'week' ? (isCurrent ? 'This week' : `Week of ${format(from, 'd MMM')}`)
    : (isCurrent ? 'This month' : format(from, 'MMMM yyyy'));

  const bars = (data?.days ?? []).map((d, i, all) => ({
    stacks: [{ value: d.actual, color: colors.chartReceived }, { value: d.potential, color: colors.chartDue }],
    // Label every day for a week, every 5th day for a month
    label: all.length <= 7 ? format(d.date, 'EEEEE') : i % 5 === 0 ? format(d.date, 'd') : '',
  }));

  const top = Object.entries(data?.byService ?? {}).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const methods = Object.entries(data?.byMethod ?? {});
  const list = (data?.list ?? []).filter((a) => show === 'all' || visitPaymentStatus(a) === 'unpaid');
  const received = data?.received ?? [];
  const unpaidCount = (data?.list ?? []).filter((a) => visitPaymentStatus(a) === 'unpaid').length;

  return (
    <Screen onRefresh={load}>
      <PageHint page="sales" text={unpaidCount > 0
        ? `${unpaidCount} visit${unpaidCount === 1 ? ' still owes' : 's still owe'} money in this ${period}. They're in "To collect" below, with a Take button.`
        : 'Paid is money in. Unpaid is still to collect. Only Paid payments count as money taken.'} />
      <Segmented value={period} onChange={(p) => { setPeriod(p); setAnchor(new Date()); }}
        options={[{ value: 'day', label: 'Day' }, { value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }]} />
      <View style={s.nav}>
        <Pressable onPress={() => setAnchor(shift(period, anchor, -1))} style={s.arrow}
          accessibilityRole="button" accessibilityLabel={`Previous ${period}`}>
          <Ionicons name="chevron-back" size={26} color={colors.textSoft} />
        </Pressable>
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Title style={s.period}>{label}</Title>
          {!isCurrent && (
            <Pressable onPress={() => setAnchor(new Date())} hitSlop={10} accessibilityRole="button">
              <Text style={s.back}>Back to {period === 'day' ? 'today' : `this ${period}`}</Text>
            </Pressable>
          )}
        </View>
        <Pressable onPress={() => setAnchor(shift(period, anchor, 1))} style={s.arrow}
          accessibilityRole="button" accessibilityLabel={`Next ${period}`}>
          <Ionicons name="chevron-forward" size={26} color={colors.textSoft} />
        </Pressable>
      </View>

      {loadError ? <LoadError onRetry={load} /> : (
        <>
          <View style={s.grid}>
            <StatCard label={`${PAYMENT.paid.label} (money in)`} icon="checkmark-circle" amount={data?.actual ?? 0} format={TTD} color={(data?.actual ?? 0) > 0 ? colors.success : colors.text} index={0} />
            <StatCard label={`${PAYMENT.unpaid.label} (to collect)`} icon="time" amount={data?.potential ?? 0} format={TTD} index={1} />
            <StatCard label="Total expected" amount={data?.expected ?? 0} format={TTD} index={2} hint="Paid + Unpaid" />
            <StatCard label="Bookings" value={String(data?.bookings ?? 0)} index={3} />
          </View>

          {period !== 'day' && ((data?.expected ?? 0) > 0 || (data?.actual ?? 0) > 0) && (
            <Card>
              <Heading>Day by day</Heading>
              <BarChart stackData={bars} barWidth={period === 'week' ? 24 : 6} spacing={period === 'week' ? 16 : 4}
                noOfSections={4} yAxisThickness={0} xAxisThickness={0} height={180} rulesColor={colors.border}
                yAxisTextStyle={{ color: colors.textMuted, fontSize: 12, fontFamily: fonts.body }}
                xAxisLabelTextStyle={{ color: colors.textMuted, fontSize: 13, fontFamily: fonts.bodyBold }} />
              <View style={s.legend}>
                <View style={s.legendItem}><View style={[s.dot, { backgroundColor: colors.chartReceived }]} /><Small>{PAYMENT.paid.label}</Small></View>
                <View style={s.legendItem}><View style={[s.dot, { backgroundColor: colors.chartDue }]} /><Small>{PAYMENT.unpaid.label}</Small></View>
              </View>
            </Card>
          )}

          <Card>
            <Heading>How clients paid</Heading>
            {methods.length === 0 && <Small>No payments taken yet.</Small>}
            {methods.map(([m, v]) => (
              <View key={m} style={s.line}><Body>{METHOD[m] ?? m}</Body><Body style={s.amount}>{TTD(v)}</Body></View>
            ))}
          </Card>

          <Card>
            <Heading>Most popular services</Heading>
            {top.length === 0 && <Small>No bookings yet.</Small>}
            {top.map(([name, v], i) => (
              <View key={name} style={s.line}>
                <Body style={{ flex: 1 }} numberOfLines={1}>{i + 1}. {name}</Body><Body style={s.amount}>{TTD(v)}</Body>
              </View>
            ))}
          </Card>

          <Card>
            <Heading>Money list</Heading>
            <Small>To collect = still owed on visits in this {period}. Paid in = every payment taken, so it adds up to the Paid figure above.</Small>
            <Segmented value={show} onChange={setShow} options={[
              { value: 'owed', label: `To collect · ${TTDshort(data?.potential ?? 0)}` },
              { value: 'paid', label: `Paid in · ${TTDshort(data?.actual ?? 0)}` },
              { value: 'all', label: 'All visits' }]} />
            {show === 'paid' ? (
              received.length === 0
                ? <EmptyState icon="wallet-outline" title="No payments taken yet" message={`Payments you take in this ${period} show here.`} />
                : received.map((p) => (
                  <Pressable key={p.id} style={s.inv} disabled={!p.appointment_id}
                    onPress={() => p.appointment_id && router.push(`/appointment/${p.appointment_id}`)} accessibilityRole="button"
                    accessibilityLabel={`${p.client_name}, ${TTD(Number(p.amount))} by ${METHOD[p.method] ?? p.method}`}>
                    {p.client_id ? <Avatar name={p.client_name ?? 'Client'} seed={p.client_id} size={36} link />
                      : <View style={s.paidDot}><Ionicons name="checkmark" size={16} color={colors.success} /></View>}
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={s.invName}>{p.client_name}</Text>
                      <Small>{format(new Date(p.paid_at), 'EEE d MMM, h:mm a')} · {METHOD[p.method] ?? p.method}</Small>
                    </View>
                    <Text style={s.paidAmt}>+{TTD(Number(p.amount))}</Text>
                  </Pressable>
                ))
            ) : list.length === 0 ? (
              <EmptyState icon="checkmark-done-outline" title={show === 'owed' ? 'Nothing to collect' : 'No visits in this period'}
                message={show === 'owed' ? 'Every visit in this period is paid in full.' : undefined} />
            ) : list.map((a) => {
              const owes = Math.max(0, Number(a.balance));
              const paid = Number(a.paid);
              return (
                <View key={a.id} style={s.inv}>
                  <Avatar name={a.client_name} seed={a.client_id} size={36} link />
                  <Pressable style={{ flex: 1, gap: 4 }} onPress={() => router.push(`/appointment/${a.id}`)} accessibilityRole="button"
                    accessibilityLabel={`${a.client_name}, ${format(new Date(a.starts_at), 'EEEE d MMMM')}, ${a.service_name}`}>
                    <View style={s.nameLine}>
                      <Text style={s.invName}>{a.client_name}</Text>
                      <VisitPaymentChip a={a} small />
                    </View>
                    <Small>{format(new Date(a.starts_at), 'EEE d MMM')} · {a.service_name}</Small>
                    {Number(a.price) > 0 && paid > 0 && owes > 0 && (
                      <View style={s.bar} accessibilityLabel={`${TTD(paid)} of ${TTD(Number(a.price))} paid`}>
                        <View style={[s.barFill, { width: `${Math.min(100, (paid / Number(a.price)) * 100)}%` }]} />
                      </View>
                    )}
                    {Number(a.price) > 0 && paid > 0 && owes > 0 && <Small>{TTD(paid)} paid of {TTD(Number(a.price))}</Small>}
                  </Pressable>
                  {owes > 0 && Number(a.price) > 0 && a.status !== 'cancelled' && a.status !== 'no_show' && (
                    <Pressable onPress={() => openCheckout(a.id)} hitSlop={8} style={s.take}
                      accessibilityRole="button" accessibilityLabel={`Take payment from ${a.client_name}`}>
                      <Text style={s.takeText}>Take {TTDshort(owes)}</Text>
                    </Pressable>
                  )}
                  {Number(a.price) > 0 && owes === 0 && (
                    <Pressable onPress={() => shareAppointmentInvoice(a.id)} hitSlop={8} style={s.pdf}
                      accessibilityRole="button" accessibilityLabel={`Invoice for ${a.client_name}`}>
                      <Ionicons name="document-text-outline" size={20} color={colors.textSoft} />
                      <Text style={s.pdfText}>Invoice</Text>
                    </Pressable>
                  )}
                </View>
              );
            })}
          </Card>

          {months.some((m) => m.value > 0) && <Card>
            <Heading>Last 6 months</Heading>
            <Small>Money taken each month</Small>
            <BarChart data={months.map((m) => ({ value: m.value, label: m.label, frontColor: colors.chartReceived }))}
              barWidth={26} spacing={16} height={150} noOfSections={3} yAxisThickness={0} xAxisThickness={0}
              rulesColor={colors.border} barBorderTopLeftRadius={6} barBorderTopRightRadius={6} isAnimated animationDuration={300}
              yAxisTextStyle={{ color: colors.textMuted, fontSize: 12, fontFamily: fonts.body }}
              xAxisLabelTextStyle={{ color: colors.textMuted, fontSize: 13, fontFamily: fonts.bodyBold }} />
          </Card>}
        </>
      )}
    </Screen>
  );
}

const s = StyleSheet.create({
  nav: { flexDirection: 'row', alignItems: 'center' },
  arrow: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.cream },
  period: { fontSize: 24, lineHeight: 30, textAlign: 'center' },
  back: { color: colors.textSoft, fontFamily: fonts.bodyBold, fontSize: 14, marginTop: 2 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  line: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space.md, paddingVertical: 4 },
  amount: { fontFamily: fonts.bodyBold },
  legend: { flexDirection: 'row', justifyContent: 'center', gap: space.xl },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 12, height: 12, borderRadius: 3 },
  inv: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, borderTopWidth: 1, borderTopColor: colors.border },
  nameLine: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.sm, rowGap: 4 },
  invName: { fontFamily: fonts.bodyBold, fontSize: 17 },
  pdf: { alignItems: 'center', gap: 2, padding: 8, borderRadius: radius.md, backgroundColor: colors.cream, minWidth: 64 },
  take: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: radius.md, backgroundColor: colors.primary },
  takeText: { color: '#fff', fontFamily: fonts.bodyBold, fontSize: 14 },
  paidDot: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.successBg, alignItems: 'center', justifyContent: 'center' },
  paidAmt: { fontFamily: fonts.bodyBold, fontSize: 16, color: colors.success },
  bar: { height: 5, borderRadius: 3, backgroundColor: colors.border, overflow: 'hidden', marginTop: 2, maxWidth: 220 },
  barFill: { height: 5, backgroundColor: colors.gold },
  pdfText: { color: colors.textSoft, fontFamily: fonts.bodyBold, fontSize: 13 },
});
