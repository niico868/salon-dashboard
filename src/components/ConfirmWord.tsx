import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { haptic } from '../lib/motion';
import { SAFETY_WORD, safetyWordOk } from '../lib/safetyWord';
import { colors, radius, space } from '../lib/theme';
import Button from './Button';
import Field from './Field';
import Sheet from './Sheet';
import { Body, Small } from './Typography';

// "Are you sure?" for big changes: type MELT AWAYS in capitals and press Enter (or the button).
//   <ConfirmWord visible title="Delete 4 visits?" lines={['…']} action="Delete 4 visits" danger
//     onConfirm={async () => { … }} onClose={() => setAsk(null)} />
export default function ConfirmWord({ visible, title, message, lines = [], action, danger, onConfirm, onClose, children }: {
  visible: boolean; title: string; message?: string; lines?: string[]; action: string; danger?: boolean; children?: React.ReactNode;
  onConfirm: () => Promise<void> | void; onClose: () => void;
}) {
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) { setWasVisible(visible); if (visible) setTyped(''); }
  const ok = safetyWordOk(typed);

  async function go() {
    if (!ok || busy) return;
    setBusy(true);
    try { haptic.warning(); await onConfirm(); } finally { setBusy(false); }
  }

  return (
    <Sheet visible={visible} title={title} onClose={onClose}
      footer={<Button title={action} icon={danger ? 'trash-outline' : 'checkmark-circle'} variant={danger ? 'danger' : 'primary'}
        size="lg" loading={busy} disabled={!ok} onPress={go} />}>
      {message ? <Body>{message}</Body> : null}
      {lines.length > 0 && (
        <View style={s.list}>
          {lines.slice(0, 8).map((l, i) => <Small key={i}>{l}</Small>)}
          {lines.length > 8 && <Small>…and {lines.length - 8} more</Small>}
        </View>
      )}
      {children}
      <Field label={`Type ${SAFETY_WORD} in capitals, then press Enter`} value={typed} onChangeText={setTyped}
        autoCapitalize="characters" autoCorrect={false} autoFocus placeholder={SAFETY_WORD}
        onSubmitEditing={go} returnKeyType="done" accessibilityLabel={`Type ${SAFETY_WORD} to confirm`} />
      <Small>This is the same safety word as editing a booking. It stops big changes happening by accident.</Small>
    </Sheet>
  );
}

const s = StyleSheet.create({
  list: { gap: 4, backgroundColor: colors.cream, borderRadius: radius.md, padding: space.md },
});
