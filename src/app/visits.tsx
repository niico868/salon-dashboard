import { format } from 'date-fns';
import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '../components/AppText';
import EmptyState from '../components/EmptyState';
import ListRow from '../components/ListRow';
import LoadError from '../components/LoadError';
import PageHint from '../components/PageHint';
import Screen from '../components/Screen';
import { TreatmentChip, VisitPaymentChip } from '../components/StatusChip';
import { SkeletonList } from '../components/Skeleton';
import { Label } from '../components/Typography';
import { TTD } from '../lib/money';
import { BILLABLE_TREATMENT, T } from '../lib/statuses';
import { supabase } from '../lib/supabase';
import { colors, fonts } from '../lib/theme';
import type { AppointmentBalance } from '../lib/types';
import QuickStatusRow from '../components/QuickStatusRow';

// Two lists opened from Home: past visits nobody closed out, and past visits with money still owed.
export default function Visits() {
  const { view } = useLocalSearchParams<{ view?: string }>();
  const owed = view === 'owed';
  const [list, setList] = useState<AppointmentBalance[] | null>(null);
  const [loadError, setLoadError] = useState(false);

  const load = useCallback(async () => {
    const now = new Date().toISOString();
    const base = supabase.from('appointment_balances').select('*');
    const { data, error } = owed
      ? await base.in('status', BILLABLE_TREATMENT).gt('balance', 0).lt('starts_at', now).order('starts_at')
      : await base.eq('status', T.awaiting).lt('ends_at', now).order('starts_at');
    if (error) return setLoadError(true);
    setLoadError(false);
    setList((data as AppointmentBalance[]) ?? []);
  }, [owed]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const total = (list ?? []).reduce((t, a) => t + Math.max(0, Number(a.balance)), 0);

  return (
    <Screen onRefresh={load}>
      <Stack.Screen options={{ title: owed ? 'Money owed' : 'Visits to close out' }} />
      <PageHint page={owed ? 'visits-owed' : 'visits-close'} text={owed
        ? 'Every visit here is Unpaid. Open one and tap Take payment when the money comes in.'
        : 'These visits have passed but are still Awaiting. Swipe each one left to set Done or No-show.'} />
      {loadError && <LoadError onRetry={load} />}
      {list === null && !loadError && <SkeletonList count={3} />}
      {list !== null && list.length === 0 && (
        <EmptyState icon="checkmark-done-outline" title="All caught up"
          message={owed ? 'No client owes anything for a past visit.' : 'Every past visit has been closed out.'} />
      )}
      {list !== null && list.length > 0 && (owed ? (
        <View>
          <Label>Total owed</Label>
          <Text style={s.total}>{TTD(total)}</Text>
        </View>
      ) : (
        <Label>Swipe a visit left for Done or No-show, or open it.</Label>
      ))}
      {(list ?? []).map((a) => (
        <QuickStatusRow key={a.id} a={a} onChanged={load}>
          <ListRow title={a.client_name} subtitle={`${format(new Date(a.starts_at), 'EEE d MMM, h:mm a')} · ${a.service_name}`}
            status={owed ? <VisitPaymentChip a={a} small /> : <TreatmentChip status={a.status} late small />} onPress={() => router.push(`/appointment/${a.id}`)} />
        </QuickStatusRow>
      ))}
    </Screen>
  );
}

const s = StyleSheet.create({
  total: { fontFamily: fonts.bodyBold, fontSize: 34, lineHeight: 42, color: colors.text },
});
