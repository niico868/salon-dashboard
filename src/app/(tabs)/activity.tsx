import { Ionicons } from '@expo/vector-icons';
import { format, isToday, isYesterday } from 'date-fns';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../../components/AppText';
import Button from '../../components/Button';
import Card from '../../components/Card';
import EmptyState from '../../components/EmptyState';
import Field from '../../components/Field';
import ListRow from '../../components/ListRow';
import PageHint from '../../components/PageHint';
import Screen from '../../components/Screen';
import Segmented from '../../components/Segmented';
import Sheet from '../../components/Sheet';
import { SkeletonList } from '../../components/Skeleton';
import { useToast } from '../../components/Toast';
import { Body, Label, Small } from '../../components/Typography';
import { changeLines, daysLeft, describeEntry, KEEP_DAYS, restorable, thingName, type ActivityEntry } from '../../lib/activity';
import { reloadAvatars } from '../../lib/avatars';
import { haptic } from '../../lib/motion';
import { useLoad, useSheets } from '../../lib/sheets';
import { supabase } from '../../lib/supabase';
import { colors, fonts, radius, space } from '../../lib/theme';

// Activity: every change anyone (or the website, or the email robot) made, newest first.
// Tap a line to see exactly what changed, field by field. "Recently deleted" keeps deleted things
// for 60 days so they can be put back. The log itself can't be edited or deleted from the app.

type Kind = 'all' | 'clients' | 'appointments' | 'payments' | 'other';
const PAGE = 100;
const ICON: Record<string, keyof typeof Ionicons.glyphMap> = {
  clients: 'person-outline', appointments: 'calendar-outline', payments: 'cash-outline', services: 'sparkles-outline',
  enquiries: 'chatbubble-outline', email_settings: 'mail-outline',
};

export default function Activity() {
  const { entry } = useLocalSearchParams<{ entry?: string }>();
  const toast = useToast();
  const { changed } = useSheets();
  const [tab, setTab] = useState<'log' | 'deleted'>('log');
  const [kind, setKind] = useState<Kind>('all');
  const [q, setQ] = useState('');
  const [rows, setRows] = useState<ActivityEntry[] | null>(null);
  const [limit, setLimit] = useState(PAGE);
  const [missing, setMissing] = useState(false);
  const [open, setOpen] = useState<ActivityEntry | null>(null);
  const [restoring, setRestoring] = useState(false);

  const load = useCallback(async () => {
    await supabase.rpc('purge_deleted'); // wipe deleted copies older than 60 days (keeps the log line)
    let query = supabase.from('activity_log').select('*').order('at', { ascending: false }).limit(limit);
    if (tab === 'deleted') query = query.eq('action', 'delete');
    const { data, error } = await query;
    if (error) { setMissing(true); setRows([]); return; }
    setMissing(false);
    setRows(data as ActivityEntry[]);
  }, [limit, tab]);
  useLoad(load);

  // Opened from a client's profile: show that line straight away
  useEffect(() => {
    if (!entry) return;
    supabase.from('activity_log').select('*').eq('id', Number(entry)).maybeSingle()
      .then(({ data }) => { if (data) setOpen(data as ActivityEntry); });
  }, [entry]);

  const shown = useMemo(() => (rows ?? []).filter((e) => {
    if (kind !== 'all') {
      if (kind === 'other' ? ['clients', 'appointments', 'payments'].includes(e.table_name) : e.table_name !== kind) return false;
    }
    if (!q.trim()) return true;
    const d = describeEntry(e);
    return `${d.title} ${d.who} ${JSON.stringify(e.new_data ?? e.old_data ?? {})}`.toLowerCase().includes(q.trim().toLowerCase());
  }), [rows, kind, q]);

  // Group by day so a long list reads like a diary
  const groups = useMemo(() => {
    const g: { day: string; items: ActivityEntry[] }[] = [];
    for (const e of shown) {
      const d = new Date(e.at);
      const day = isToday(d) ? 'Today' : isYesterday(d) ? 'Yesterday' : format(d, 'EEEE d MMMM yyyy');
      if (g[g.length - 1]?.day !== day) g.push({ day, items: [] });
      g[g.length - 1].items.push(e);
    }
    return g;
  }, [shown]);

  async function restore(e: ActivityEntry) {
    setRestoring(true);
    try {
      const { data, error } = await supabase.rpc('restore_deleted', { entry: e.id });
      if (error) return Alert.alert('Couldn\'t put it back', error.message);
      haptic.success();
      toast.show(Number(data) > 1 ? `Put back, with ${Number(data) - 1} linked item${Number(data) === 2 ? '' : 's'}` : 'Put back');
      setOpen(null);
      reloadAvatars();
      changed();
      load();
    } finally { setRestoring(false); }
  }

  if (rows === null) return <Screen><SkeletonList count={6} /></Screen>;

  return (
    <Screen onRefresh={load}>
      <PageHint page="activity" text={tab === 'log'
        ? 'Every change, who made it and when. Tap a line to see exactly what changed.'
        : `Anything deleted stays here for ${KEEP_DAYS} days. Tap it, then Put back.`} />
      <Segmented value={tab} onChange={(t) => { setTab(t); setLimit(PAGE); }}
        options={[{ value: 'log', label: 'All changes' }, { value: 'deleted', label: 'Recently deleted' }]} />

      {missing ? (
        <Card style={{ gap: space.sm }}>
          <Text style={s.cardTitle}>One step to switch this on</Text>
          <Body>The activity log starts recording once supabase/sql/activity-log.sql has been run in Supabase (SQL Editor, paste, Run).</Body>
        </Card>
      ) : (
        <>
          <Field label="Search" value={q} onChangeText={setQ} placeholder="A name, a treatment, an amount…" autoCorrect={false} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
            {([['all', 'Everything'], ['clients', 'Clients'], ['appointments', 'Bookings'], ['payments', 'Payments'], ['other', 'Services and settings']] as const)
              .map(([k, label]) => (
                <Pressable key={k} onPress={() => { haptic.tap(); setKind(k); }} style={[s.chip, kind === k && s.chipOn]}
                  accessibilityRole="button" accessibilityState={{ selected: kind === k }}>
                  <Text style={[s.chipText, kind === k && s.chipTextOn]}>{label}</Text>
                </Pressable>
              ))}
          </ScrollView>

          {shown.length === 0 && (
            <EmptyState icon={tab === 'deleted' ? 'trash-outline' : 'time-outline'}
              title={tab === 'deleted' ? 'Nothing deleted lately' : 'No changes yet'}
              message={q || kind !== 'all' ? 'Nothing matches. Try another search or filter.' : 'Changes show here as they happen.'} />
          )}

          {groups.map((g) => (
            <View key={g.day} style={{ gap: space.sm }}>
              <Label>{g.day}</Label>
              {g.items.map((e) => {
                const d = describeEntry(e);
                const can = restorable(e);
                return (
                  <ListRow key={e.id} title={d.title}
                    subtitle={`${format(new Date(e.at), 'h:mm a')} · ${d.who}${tab === 'deleted'
                      ? e.restored_at ? ' · Put back' : can ? ` · ${daysLeft(e)} days left to put back` : ' · Gone for good' : ''}`}
                    left={<View style={s.icon}><Ionicons name={ICON[e.table_name] ?? 'ellipse-outline'} size={18} color={colors.textSoft} /></View>}
                    accent={e.action === 'delete' ? colors.textMuted : undefined}
                    onPress={() => { haptic.tap(); setOpen(e); }} />
                );
              })}
            </View>
          ))}

          {rows.length >= limit && <Button title="Show older" variant="ghost" onPress={() => setLimit((l) => l + PAGE)} />}
        </>
      )}

      <Sheet visible={!!open} title={open ? describeEntry(open).title : ''}
        subtitle={open ? `${format(new Date(open.at), 'EEEE d MMMM yyyy, h:mm:ss a')} · ${describeEntry(open).who}` : undefined}
        onClose={() => { setOpen(null); if (entry) router.setParams({ entry: undefined }); }}
        footer={open && restorable(open)
          ? <Button title={`Put back this ${thingName(open.table_name).toLowerCase()}`} icon="arrow-undo" size="lg" loading={restoring} onPress={() => restore(open)} />
          : undefined}>
        {open && <Detail e={open} />}
      </Sheet>
    </Screen>
  );
}

// Field by field: what it was, and what it became
function Detail({ e }: { e: ActivityEntry }) {
  const lines = changeLines(e);
  return (
    <View style={{ gap: space.sm }}>
      <Small>{thingName(e.table_name)} · {e.action === 'insert' ? 'Added' : e.action === 'delete' ? 'Deleted' : 'Changed'}
        {e.restored_at ? ` · Put back ${format(new Date(e.restored_at), 'd MMM, h:mm a')}` : ''}
        {e.purged_at ? ' · The deleted copy was wiped after 60 days' : ''}</Small>
      {lines.length === 0 && <Body>No details kept for this change.</Body>}
      {lines.map((l) => (
        <View key={l.field} style={s.change}>
          <Text style={s.field}>{l.field}</Text>
          {l.before !== null && <View style={s.valRow}><Text style={s.tag}>{e.action === 'delete' ? 'Was' : 'Before'}</Text><Text style={[s.val, e.action === 'update' && s.old]} selectable>{l.before}</Text></View>}
          {l.after !== null && <View style={s.valRow}><Text style={s.tag}>{e.action === 'insert' ? 'Set to' : 'After'}</Text><Text style={s.val} selectable>{l.after}</Text></View>}
        </View>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  cardTitle: { fontFamily: fonts.heading, fontSize: 20, color: colors.heading },
  chips: { gap: space.sm, paddingVertical: 2 },
  chip: { paddingHorizontal: 14, minHeight: 38, justifyContent: 'center', borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.textSoft },
  chipTextOn: { color: colors.textOnPrimary },
  icon: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.cream, alignItems: 'center', justifyContent: 'center' },
  change: { backgroundColor: colors.cream, borderRadius: radius.md, padding: space.md, gap: 4 },
  field: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.text },
  valRow: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' },
  tag: { width: 56, fontSize: 13, color: colors.textMuted, paddingTop: 1 },
  val: { flex: 1, fontSize: 15, color: colors.text },
  old: { color: colors.textMuted, textDecorationLine: 'line-through' },
});
