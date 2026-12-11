import { format, formatDistanceToNowStrict } from 'date-fns';
import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Linking, StyleSheet, View } from 'react-native';
import ActionPill from '../../components/ActionPill';
import AnswerList from '../../components/AnswerList';
import { Text } from '../../components/AppText';
import Avatar from '../../components/Avatar';
import Card from '../../components/Card';
import EmptyState from '../../components/EmptyState';
import LoadError from '../../components/LoadError';
import Screen from '../../components/Screen';
import Segmented from '../../components/Segmented';
import { SkeletonList } from '../../components/Skeleton';
import StatusChip from '../../components/StatusChip';
import { useToast } from '../../components/Toast';
import { Small } from '../../components/Typography';
import { answersToText, parseAnswers } from '../../lib/answers';
import { waLink } from '../../lib/phone';
import { useLoad, useSheets } from '../../lib/sheets';
import { supabase } from '../../lib/supabase';
import { colors, fonts, space } from '../../lib/theme';
import type { Enquiry } from '../../lib/types';

const SOURCE: Record<Enquiry['source'], string> = {
  contact: 'Contact form', consultation: 'Consultation request', 'treatment-finder': 'Treatment finder', visit: 'Visit request', other: 'Website',
};

// Inbox: everything people send from the website (consultation requests, contact messages,
// treatment finder answers). Reply on WhatsApp, save them as a client, then mark Handled.
export default function Inbox() {
  const toast = useToast();
  const { changed } = useSheets();
  const [show, setShow] = useState<'new' | 'done'>('new');
  const [list, setList] = useState<Enquiry[] | null>(null);
  const [loadError, setLoadError] = useState(false);

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('enquiries').select('*').eq('status', show)
      .order(show === 'new' ? 'created_at' : 'handled_at', { ascending: false }).limit(50);
    if (error) return setLoadError(true);
    setLoadError(false);
    setList((data as Enquiry[]) ?? []);
  }, [show]);
  useLoad(load);

  async function setStatus(id: string, status: 'new' | 'done') {
    const { error } = await supabase.from('enquiries')
      .update({ status, handled_at: status === 'done' ? new Date().toISOString() : null }).eq('id', id);
    if (error) return Alert.alert('Update failed', error.message);
    toast.show(status === 'done' ? 'Marked as handled' : 'Moved back to New');
    changed();
    load();
  }

  function saveAsClient(e: Enquiry) {
    router.push({ pathname: '/client/new', params: {
      name: e.name, phone: e.phone ?? '', email: e.email ?? '', enquiry: e.id,
      notes: `Website enquiry (${SOURCE[e.source]}, ${format(new Date(e.created_at), 'd MMM yyyy')})\n${answersToText(parseAnswers(e.message))}`.slice(0, 5000),
    } });
  }

  return (
    <Screen onRefresh={load}>
      <Segmented value={show} onChange={(v) => { setList(null); setShow(v); }}
        options={[{ value: 'new', label: 'New' }, { value: 'done', label: 'Handled' }]} />
      {loadError && <LoadError onRetry={load} message="Couldn't load website messages." />}
      {list === null && !loadError && <SkeletonList count={3} />}
      {list?.length === 0 && (
        <EmptyState icon="mail-open-outline" title={show === 'new' ? 'No new messages' : 'Nothing handled yet'}
          message={show === 'new' ? 'Website bookings and enquiries arrive here.' : 'Messages you mark Handled are kept here.'} />
      )}
      {(list ?? []).map((e) => (
        <Card key={e.id} style={{ gap: space.md }}>
          <View style={s.line}>
            <Avatar name={e.name} seed={e.client_id ?? e.name} />
            <View style={{ flex: 1 }}>
              <Text style={s.name}>{e.name}</Text>
              <Small>{SOURCE[e.source]} · {formatDistanceToNowStrict(new Date(e.created_at), { addSuffix: true })}</Small>
            </View>
            <StatusChip status="website" label={e.client_id ? 'Client' : 'New person'} />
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
              : <ActionPill label="Save as client" icon="person-add" onPress={() => saveAsClient(e)} />}
            {e.status === 'new'
              ? <ActionPill label="Handled" icon="checkmark" tone="success" onPress={() => setStatus(e.id, 'done')} />
              : <ActionPill label="Move back to New" icon="arrow-undo" onPress={() => setStatus(e.id, 'new')} />}
          </View>
        </Card>
      ))}
    </Screen>
  );
}

const s = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  name: { fontFamily: fonts.bodyBold, fontSize: 17, color: colors.text },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
