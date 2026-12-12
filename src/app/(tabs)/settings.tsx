import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, View } from 'react-native';
import { Text } from '../../components/AppText';
import Button from '../../components/Button';
import Card from '../../components/Card';
import ChangePassword from '../../components/ChangePassword';
import Frost, { FROST } from '../../components/Frost';
import Logo from '../../components/Logo';
import PasscodePrompt from '../../components/PasscodePrompt';
import PressableScale from '../../components/PressableScale';
import Screen from '../../components/Screen';
import StatusChip, { PaymentChip, TreatmentChip } from '../../components/StatusChip';
import { useToast } from '../../components/Toast';
import { Small } from '../../components/Typography';
import { resetHints } from '../../lib/hints';
import { haptic } from '../../lib/motion';
import { PAYMENT, PAYMENT_STATUSES, TREATMENT, TREATMENT_STATUSES } from '../../lib/statuses';
import { clearPasscode } from '../../lib/passcode';
import { supabase } from '../../lib/supabase';
import { colors, fonts, radius, space } from '../../lib/theme';
import { disablePush, enablePush, getPushState, type PushState } from '../../lib/webPush';
import PageHint from '../../components/PageHint';

const ALERT_TEXT: Record<PushState, string> = {
  on: 'On for this phone. You\'ll get an alert for each new website booking or message.',
  off: 'Get an alert on this phone when someone books or sends a message on the website.',
  blocked: 'Notifications are blocked for this app. Allow them in your browser or phone settings, then come back.',
  'install-first': 'On iPhone, first add this app to your Home Screen: tap Share, then "Add to Home Screen". Open it from there and turn alerts on.',
  unsupported: 'Alerts for website bookings work in the web app installed on your phone, not here.',
  'not-configured': 'Alerts aren\'t set up yet: the VAPID key is missing from the app\'s settings.',
};

type Icon = keyof typeof Ionicons.glyphMap;

function Row({ icon, label, hint, onPress, danger, last }: { icon: Icon; label: string; hint?: string; onPress: () => void; danger?: boolean; last?: boolean }) {
  return (
    <PressableScale onPress={() => { haptic.tap(); onPress(); }} style={[s.row, last && { borderBottomWidth: 0 }]} accessibilityRole="button" accessibilityLabel={label}>
      <View style={[s.iconCircle, danger && { backgroundColor: colors.dangerBg }]}>
        <Ionicons name={icon} size={22} color={danger ? colors.danger : colors.textSoft} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[s.label, danger && { color: colors.danger }]}>{label}</Text>
        {hint ? <Small>{hint}</Small> : null}
      </View>
      {!danger && <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />}
    </PressableScale>
  );
}

export default function Settings() {
  const toast = useToast();
  const [changing, setChanging] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [push, setPush] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);

  useFocusEffect(useCallback(() => {
    getPushState().then(setPush).catch(() => setPush('unsupported'));
  }, []));

  async function togglePush() {
    setBusy(true);
    try {
      if (push === 'on') { await disablePush(); setPush('off'); toast.show('Alerts turned off'); }
      else {
        const next = await enablePush();
        setPush(next);
        if (next === 'on') toast.show('Alerts turned on');
      }
    } catch (e: any) {
      Alert.alert('Couldn\'t change alerts', e?.message ?? 'Please try again.');
    } finally { setBusy(false); }
  }

  const canToggle = push === 'on' || push === 'off';

  return (
    <Screen>
      <PageHint page="more" text="Your inbox, services, marketing emails, booking alerts and your login all live here." />
      <Text style={s.group}>Your salon</Text>
      <View style={s.list}>
        <Frost />
        <Row icon="chatbubbles-outline" label="Inbox" hint="Website messages and enquiries" onPress={() => router.push('/inbox')} />
        <Row icon="pricetags-outline" label="Services and prices" hint="See or change what you offer" onPress={() => router.push('/services')} />
        <Row icon="mail-outline" label="Marketing" hint="Offers, reminders, aftercare emails" onPress={() => router.push('/marketing')} />
        <Row icon="time-outline" label="Activity" hint="Every change, who made it, and Recently deleted" onPress={() => router.push('/activity')} last />
      </View>
      <Text style={s.group}>App</Text>

      <Card>
        <View style={s.alertHead}>
          <View style={s.iconCircle}><Ionicons name="notifications-outline" size={22} color={colors.textSoft} /></View>
          <Text style={[s.label, { flex: 1 }]}>New booking alerts</Text>
          {push === null ? <ActivityIndicator color={colors.textSoft} />
            : <StatusChip status={push === 'on' ? 'on' : 'off'} />}
        </View>
        {push && <Small>{ALERT_TEXT[push]}</Small>}
        {canToggle && (
          <Button title={push === 'on' ? 'Turn alerts off' : 'Turn alerts on'} loading={busy}
            variant={push === 'on' ? 'outline' : 'primary'} icon={push === 'on' ? 'notifications-off-outline' : 'notifications'}
            onPress={togglePush} />
        )}
      </Card>

      <Card>
        <Text style={s.label}>What the statuses mean</Text>
        {TREATMENT_STATUSES.map((t) => (
          <View key={t} style={s.legendRow}><TreatmentChip status={t} /><Small style={{ flex: 1 }}>{TREATMENT[t].means} {TREATMENT[t].emails}</Small></View>
        ))}
        {PAYMENT_STATUSES.map((p) => (
          <View key={p} style={s.legendRow}><PaymentChip status={p} /><Small style={{ flex: 1 }}>{PAYMENT[p].means}</Small></View>
        ))}
      </Card>

      <View style={s.list}>
        <Frost />
      <Row icon="bulb-outline" label="Show page tips again" hint="Bring back the short tip at the top of each page"
        onPress={async () => { await resetHints(); toast.show('Page tips are back on every page'); }} />
      <Row icon="key-outline" label="Change passcode" hint="The code that protects your prices" onPress={() => setChanging(true)} />
      <Row icon="lock-closed-outline" label="Change password" hint="The password you log in with" onPress={() => setChangingPassword(true)} />
      <Row icon="log-out-outline" label="Log out" danger last onPress={() => Alert.alert('Log out?', 'You will need your email and password to get back in.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Log out', style: 'destructive', onPress: async () => {
          await disablePush().catch(() => {});   // stop this phone getting the owner's alerts
          await clearPasscode();
          await supabase.auth.signOut();
        } },
      ])} />
      </View>

      <View style={s.footer}>
        <Logo width={140} />
        <Small>Melt Aways Spa Dashboard</Small>
      </View>

      <ChangePassword visible={changingPassword} onCancel={() => setChangingPassword(false)}
        onDone={() => { setChangingPassword(false); toast.show('Password changed. Use the new one next time you log in.'); }} />

      <PasscodePrompt visible={changing} onCancel={() => setChanging(false)}
        onSuccess={async () => {
          setChanging(false);
          await clearPasscode();
          Alert.alert('Passcode cleared', 'You will create a new one next time it is needed.');
        }} />
    </Screen>
  );
}

const s = StyleSheet.create({
  list: { backgroundColor: FROST.mid, borderRadius: radius.lg, borderWidth: 1, borderColor: FROST.border, overflow: 'hidden' },
  group: { fontFamily: fonts.bodyBold, fontSize: 12, letterSpacing: 1.2, textTransform: 'uppercase', color: colors.textMuted, marginTop: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md,
    minHeight: 64, borderBottomWidth: 1, borderBottomColor: FROST.border },
  iconCircle: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  label: { fontFamily: fonts.bodyBold, fontSize: 16 },
  alertHead: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  footer: { alignItems: 'center', gap: space.xs, marginTop: space.xl, opacity: 0.85 },
});
