import { Ionicons } from '@expo/vector-icons';
import { format } from 'date-fns';
import { router } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import {
  activeFilterCount, filterAppointments, NO_FILTERS, payable, totals, type Filters, type Sort,
} from '../lib/appointmentFilters';
import { reloadAvatars } from '../lib/avatars';
import { haptic } from '../lib/motion';
import { TTD, TTDshort } from '../lib/money';
import { useLoad, useSheets } from '../lib/sheets';
import { P, PAYMENT, PAYMENT_STATUSES, T, TREATMENT, TREATMENT_STATUSES, type TreatmentStatus } from '../lib/statuses';
import { supabase } from '../lib/supabase';
import { colors, fonts, radius, space, WIDE } from '../lib/theme';
import type { AppointmentBalance } from '../lib/types';
import { saveVisitStatus } from '../lib/visitStatus';
import { Text } from './AppText';
import Avatar from './Avatar';
import Button from './Button';
import ConfirmWord from './ConfirmWord';
import EmptyState from './EmptyState';
import Field from './Field';
import LoadError from './LoadError';
import Segmented from './Segmented';
import Sheet from './Sheet';
import { SkeletonList } from './Skeleton';
import { TreatmentChip, VisitPaymentChip } from './StatusChip';
import { useToast } from './Toast';
import { Label, Small } from './Typography';

// Calendar → All: every booking in one list, filtered and sorted however Krystal needs, with
// Select for doing one thing to many at once (Mark as paid, change status, delete). Every bulk
// action asks for the safety word, and deletes can be put back from Activity for 60 days.

type Bulk = { kind: 'paid' } | { kind: 'status'; status: TreatmentStatus } | { kind: 'delete' };
type Method = 'cash' | 'card' | 'transfer';

export default function AllAppointments() {
  const toast = useToast();
  const { changed } = useSheets();
  const wide = useWindowDimensions().width >= WIDE;
  const [all, setAll] = useState<AppointmentBalance[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [f, setF] = useState<Filters>(NO_FILTERS);
  const [showFilters, setShowFilters] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [bulk, setBulk] = useState<Bulk | null>(null);
  const [statusChoice, setStatusChoice] = useState(false);
  const [method, setMethod] = useState<Method>('cash');

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('appointment_balances').select('*').order('starts_at', { ascending: false }).limit(2000);
    if (error) return setLoadError(true);
    setLoadError(false);
    setAll((data as AppointmentBalance[]) ?? []);
  }, []);
  useLoad(load);

  const list = useMemo(() => filterAppointments(all ?? [], f), [all, f]);
  const sum = totals(list);
  const treatments = useMemo(() => [...new Set((all ?? []).map((a) => a.service_name))].sort(), [all]);
  const months = useMemo(() => [...new Set((all ?? []).map((a) => format(new Date(a.starts_at), 'yyyy-MM')))].sort().reverse(), [all]);
  const chosen = list.filter((a) => picked.has(a.id));
  const set = <K extends keyof Filters>(k: K) => (v: Filters[K]) => setF((cur) => ({ ...cur, [k]: v }));
  const nFilters = activeFilterCount(f);

  function toggle(id: string) {
    haptic.tap();
    setPicked((p) => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  }
  function stopSelecting() { setSelecting(false); setPicked(new Set()); }

  async function run() {
    if (!bulk) return;
    let failed = 0;
    if (bulk.kind === 'delete') {
      // One request, so they're deleted together and "Put back" in Activity brings them back together
      const { error } = await supabase.from('appointments').delete().in('id', chosen.map((a) => a.id));
      if (error) return Alert.alert('Delete failed', error.message);
      toast.show(`${chosen.length} booking${chosen.length === 1 ? '' : 's'} deleted. Put back from Activity within 60 days.`);
    } else if (bulk.kind === 'paid') {
      const rows = chosen.filter(payable).map((a) => ({
        appointment_id: a.id, client_id: a.client_id, amount: Math.max(0, Number(a.balance)), method,
        status: P.paid, paid_at: new Date().toISOString(), note: 'Marked as paid in bulk',
      }));
      if (rows.length) {
        const { error } = await supabase.from('payments').insert(rows);
        if (error) return Alert.alert('Couldn\'t mark them paid', error.message);
      }
      toast.show(`${rows.length} marked as paid (${TTDshort(rows.reduce((t, r) => t + r.amount, 0))})`);
    } else {
      for (const a of chosen) {
        if (a.status === bulk.status) continue;
        if (await saveVisitStatus(a, bulk.status)) failed++;
      }
      toast.show(failed ? `${chosen.length - failed} changed, ${failed} failed` : `${chosen.length} set to ${TREATMENT[bulk.status].label}`);
    }
    haptic.success();
    setBulk(null);
    stopSelecting();
    changed();
    reloadAvatars();
    load();
  }

  if (loadError) return <LoadError onRetry={load} />;
  if (!all) return <SkeletonList count={6} />;

  const payNow = chosen.filter(payable);
  const confirm = bulk && (bulk.kind === 'delete' ? {
    title: `Delete ${chosen.length} booking${chosen.length === 1 ? '' : 's'}?`, action: `Delete ${chosen.length}`,
    message: 'Payments already taken for them stay in Money. You can put the bookings back from Activity → Recently deleted for 60 days.',
  } : bulk.kind === 'paid' ? {
    title: `Mark ${payNow.length} as paid?`, action: `Take ${TTD(payNow.reduce((t, a) => t + Math.max(0, Number(a.balance)), 0))}`,
    message: payNow.length < chosen.length
      ? `${chosen.length - payNow.length} of the ones you picked already have nothing owing (or are cancelled), so they're left as they are.` : undefined,
  } : {
    title: `Set ${chosen.length} to ${TREATMENT[bulk.status].label}?`, action: `Set to ${TREATMENT[bulk.status].label}`,
    message: `${TREATMENT[bulk.status].means} ${TREATMENT[bulk.status].emails}`,
  });

  return (
    <View style={{ gap: space.md }}>
      {/* Search, filters and sort */}
      <View style={s.searchRow}>
        <View style={{ flex: 1 }}>
          <Field label="Client or treatment" value={f.q} onChangeText={set('q')} placeholder="Search" autoCorrect={false} />
        </View>
        <Pressable onPress={() => { haptic.tap(); setShowFilters((v) => !v); }} style={[s.filterBtn, (showFilters || nFilters > 0) && s.filterBtnOn]}
          accessibilityRole="button" accessibilityLabel={`Filters${nFilters ? `, ${nFilters} on` : ''}`}>
          <Ionicons name="options-outline" size={20} color={showFilters || nFilters > 0 ? colors.textOnPrimary : colors.textSoft} />
          <Text style={[s.filterText, (showFilters || nFilters > 0) && { color: colors.textOnPrimary }]}>Filters{nFilters ? ` (${nFilters})` : ''}</Text>
        </Pressable>
      </View>

      {showFilters && (
        <View style={s.filters}>
          <Label>Sort</Label>
          <ChipRow value={f.sort} onChange={(v) => set('sort')(v as Sort)} options={[
            ['newest', 'Newest first'], ['oldest', 'Oldest first'], ['price_high', 'Price: high to low'], ['price_low', 'Price: low to high']]} />
          <Label>Treatment</Label>
          <ChipRow value={f.treatment} onChange={set('treatment')} options={[[null, 'All'], ...treatments.map((t) => [t, t] as [string, string])]} />
          <Label>Month</Label>
          <ChipRow value={f.month} onChange={set('month')}
            options={[[null, 'All'], ...months.map((m) => [m, format(new Date(m + '-15'), 'MMM yyyy')] as [string, string])]} />
          <Label>Treatment status</Label>
          <ChipRow value={f.status} onChange={(v) => set('status')(v as TreatmentStatus | null)}
            options={[[null, 'All'], ...TREATMENT_STATUSES.map((t) => [t, TREATMENT[t].label] as [string, string])]} />
          <Label>Payment</Label>
          <ChipRow value={f.payment} onChange={(v) => set('payment')(v as any)}
            options={[[null, 'All'], ...PAYMENT_STATUSES.map((p) => [p, PAYMENT[p].label] as [string, string])]} />
          <Label>Price (TT$)</Label>
          <View style={s.priceRow}>
            <View style={{ flex: 1 }}><Field label="From" keyboardType="decimal-pad" value={f.min} onChangeText={set('min')} placeholder="0" /></View>
            <View style={{ flex: 1 }}><Field label="To" keyboardType="decimal-pad" value={f.max} onChangeText={set('max')} placeholder="Any" /></View>
          </View>
          {nFilters > 0 && <Button title="Clear filters" variant="ghost" onPress={() => setF({ ...NO_FILTERS, sort: f.sort })} />}
        </View>
      )}

      {/* What's showing, and Select */}
      <View style={s.summary}>
        <View style={{ flex: 1 }}>
          <Text style={s.count}>{list.length} booking{list.length === 1 ? '' : 's'}</Text>
          <Small>Worth {TTD(sum.value)} · Paid {TTD(sum.paid)}{sum.owed > 0 ? ` · To collect ${TTD(sum.owed)}` : ''}</Small>
        </View>
        {list.length > 0 && (
          <Pressable onPress={() => { haptic.tap(); if (selecting) { stopSelecting(); } else { setSelecting(true); } }}
            style={[s.selectBtn, selecting && s.filterBtnOn]} accessibilityRole="button">
            <Text style={[s.filterText, selecting && { color: colors.textOnPrimary }]}>{selecting ? 'Done' : 'Select'}</Text>
          </Pressable>
        )}
      </View>
      {selecting && (
        <View style={s.selectAll}>
          <Pressable onPress={() => setPicked(picked.size === list.length ? new Set() : new Set(list.map((a) => a.id)))} hitSlop={8}
            accessibilityRole="checkbox" accessibilityState={{ checked: picked.size === list.length }} style={s.selectAllInner}>
            <Ionicons name={picked.size === list.length ? 'checkbox' : 'square-outline'} size={22} color={colors.primary} />
            <Text style={s.filterText}>{picked.size === list.length ? 'Unselect all' : `Select all ${list.length}`}</Text>
          </Pressable>
          <Small>{picked.size} picked</Small>
        </View>
      )}

      {/* Bulk actions bar */}
      {selecting && picked.size > 0 && (
        <View style={s.bar}>
          <Button title="Mark as paid" icon="cash-outline" onPress={() => setBulk({ kind: 'paid' })} style={{ flex: 1 }} />
          <Button title="Status" icon="swap-horizontal" variant="outline" onPress={() => setStatusChoice(true)} style={{ flex: 1 }} />
          <Button title="Delete" icon="trash-outline" variant="danger" onPress={() => setBulk({ kind: 'delete' })} style={{ flex: 1 }} />
        </View>
      )}

      {list.length === 0 && <EmptyState icon="search-outline" title="No bookings match" message="Try fewer filters or another search." />}
      {list.map((a) => {
        const on = picked.has(a.id);
        return (
          <Pressable key={a.id} onPress={() => (selecting ? toggle(a.id) : router.push(`/appointment/${a.id}`))}
            onLongPress={() => { if (!selecting) { setSelecting(true); toggle(a.id); } }}
            style={({ hovered }: any) => [s.row, on && s.rowOn, hovered && !on && { borderColor: colors.border }]}
            accessibilityRole={selecting ? 'checkbox' : 'button'} accessibilityState={selecting ? { checked: on } : undefined}
            accessibilityLabel={`${a.client_name}, ${a.service_name}, ${format(new Date(a.starts_at), 'EEEE d MMMM yyyy h:mm a')}`}>
            {selecting && <Ionicons name={on ? 'checkbox' : 'square-outline'} size={24} color={on ? colors.primary : colors.textMuted} />}
            <View style={s.date}>
              <Text style={s.dateDay}>{format(new Date(a.starts_at), 'd')}</Text>
              <Text style={s.dateMon}>{format(new Date(a.starts_at), 'MMM yy')}</Text>
            </View>
            <Avatar name={a.client_name} seed={a.client_id} size={38} link={!selecting} />
            <View style={{ flex: 1, gap: 3 }}>
              <Pressable disabled={selecting} onPress={() => router.push(`/client/${a.client_id}`)} hitSlop={4} style={{ alignSelf: 'flex-start' }}
                accessibilityRole="link" accessibilityLabel={`Open ${a.client_name}'s profile`}>
                <Text style={s.name} numberOfLines={1}>{a.client_name}</Text>
              </Pressable>
              <Text style={s.service} numberOfLines={1}>{a.service_name} · {format(new Date(a.starts_at), 'EEE h:mm a')}</Text>
              <View style={s.chips}>
                <TreatmentChip status={a.status} small />
                {(a.status === T.awaiting || a.status === T.done) && <VisitPaymentChip a={a} small />}
              </View>
            </View>
            {wide && <Text style={s.price}>{Number(a.price) > 0 ? TTD(Number(a.price)) : ''}</Text>}
          </Pressable>
        );
      })}

      <Sheet visible={statusChoice} title={`Change ${picked.size} booking${picked.size === 1 ? '' : 's'} to…`}
        subtitle="Pick the new status. Next you type the safety word." onClose={() => setStatusChoice(false)}>
        {TREATMENT_STATUSES.map((st) => (
          <Pressable key={st} onPress={() => { haptic.tap(); setStatusChoice(false); setBulk({ kind: 'status', status: st }); }}
            style={({ hovered }: any) => [s.statusOpt, hovered && { borderColor: colors.primary }]} accessibilityRole="button">
            <TreatmentChip status={st} />
            <Small style={{ flex: 1 }}>{TREATMENT[st].means} {TREATMENT[st].emails}</Small>
          </Pressable>
        ))}
      </Sheet>

      {confirm && (
        <ConfirmWord visible title={confirm.title} action={confirm.action} danger={bulk!.kind === 'delete'} message={confirm.message}
          lines={chosen.map((a) => `${format(new Date(a.starts_at), 'd MMM yyyy')} · ${a.client_name} · ${a.service_name}`)}
          onConfirm={run} onClose={() => setBulk(null)}>
          {bulk!.kind === 'paid' && (
            <View style={{ gap: space.sm }}>
              <Label>Paid by</Label>
              <Segmented value={method} onChange={setMethod}
                options={[{ value: 'cash', label: 'Cash' }, { value: 'card', label: 'Card' }, { value: 'transfer', label: 'Transfer' }]} />
            </View>
          )}
        </ConfirmWord>
      )}
    </View>
  );
}

function ChipRow<V extends string | null>({ value, onChange, options }: { value: V; onChange: (v: V) => void; options: [V, string][] }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chipRow}>
      {options.map(([v, label]) => {
        const on = v === value;
        return (
          <Pressable key={String(v)} onPress={() => { haptic.tap(); onChange(v); }} style={[s.chip, on && s.chipOn]}
            accessibilityRole="button" accessibilityState={{ selected: on }}>
            <Text style={[s.chipText, on && { color: colors.textOnPrimary }]} numberOfLines={1}>{label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  searchRow: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm },
  filterBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, minHeight: 48, borderRadius: radius.pill,
    borderWidth: 1, borderColor: colors.primary, backgroundColor: colors.surface, marginBottom: 2 },
  filterBtnOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  filterText: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.textSoft },
  filters: { gap: space.sm, backgroundColor: colors.cream, borderRadius: radius.lg, padding: space.md },
  chipRow: { gap: space.sm, paddingVertical: 2 },
  chip: { paddingHorizontal: 14, minHeight: 36, justifyContent: 'center', borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border,
    backgroundColor: colors.surface, maxWidth: 240 },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.textSoft },
  priceRow: { flexDirection: 'row', gap: space.sm },
  summary: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  count: { fontFamily: fonts.bodyBold, fontSize: 17, color: colors.text },
  selectBtn: { paddingHorizontal: 16, minHeight: 40, justifyContent: 'center', borderRadius: radius.pill, borderWidth: 1, borderColor: colors.primary },
  selectAll: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  selectAllInner: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, backgroundColor: colors.surface,
    borderRadius: radius.md, borderWidth: 1, borderColor: '#F0E6DE', minHeight: 72 },
  rowOn: { borderColor: colors.primary, backgroundColor: colors.cream },
  date: { width: 46, alignItems: 'center' },
  dateDay: { fontFamily: fonts.bodyBold, fontSize: 20, color: colors.text, lineHeight: 22 },
  dateMon: { fontSize: 12, color: colors.textMuted },
  name: { fontFamily: fonts.bodyBold, fontSize: 16, color: colors.text },
  service: { fontSize: 14, color: colors.textSoft },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  price: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.text },
  bar: { flexDirection: 'row', gap: space.sm },
  statusOpt: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.md,
    borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.surface },
});
