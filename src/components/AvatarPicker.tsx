import { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { AVATARS, NEUTRAL_ID } from '../lib/avatarLibrary';
import { setClientAvatar } from '../lib/avatars';
import type { Gender } from '../lib/gender';
import { haptic } from '../lib/motion';
import { colors, space } from '../lib/theme';
import { AvatarImage } from './Avatar';
import Segmented from './Segmented';
import Sheet from './Sheet';
import { useToast } from './Toast';
import { Label, Small } from './Typography';

type Filter = 'all' | 'female' | 'male';

// Tap a client's picture on their profile to open this: every picture in the library, plus the plain one.
// Tap one to save it straight away. "Gender" is what the profile says; it only decides default pictures.
export default function AvatarPicker({ visible, clientId, current, gender, firstName, onClose }: {
  visible: boolean; clientId: string; current: string; gender: Gender | null; firstName: string; onClose: () => void;
}) {
  const toast = useToast();
  const [filter, setFilter] = useState<Filter>(gender ?? 'all');
  const [g, setG] = useState<Gender | 'none'>(gender ?? 'none');
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) { setWasVisible(visible); if (visible) { setFilter(gender ?? 'all'); setG(gender ?? 'none'); } }

  async function pick(id: string) {
    haptic.tap();
    try {
      await setClientAvatar(clientId, id, g === 'none' ? null : g);
      toast.show(`New picture for ${firstName}`);
      onClose();
    } catch (e: any) { Alert.alert('Couldn\'t save the picture', e.message); }
  }

  const list = AVATARS.filter((a) => filter === 'all' || a.gender === filter);
  return (
    <Sheet visible={visible} title="Choose a picture" subtitle={`For ${firstName}. Tap one to save it.`} onClose={onClose}>
      <Label>Gender on the profile</Label>
      <Segmented value={g} onChange={setG}
        options={[{ value: 'female', label: 'Female' }, { value: 'male', label: 'Male' }, { value: 'none', label: 'Not set' }]} />
      <Small>Saved with the picture. It only decides which picture new or unset clients get.</Small>
      <Label style={{ marginTop: space.md }}>Pictures</Label>
      <Segmented value={filter} onChange={setFilter}
        options={[{ value: 'all', label: 'All' }, { value: 'female', label: 'Women' }, { value: 'male', label: 'Men' }]} />
      <View style={s.grid}>
        {[NEUTRAL_ID, ...list.map((a) => a.id)].map((id) => {
          const on = id === current;
          return (
            <Pressable key={id} onPress={() => pick(id)} style={({ hovered }: any) => [s.cell, on && s.on, hovered && !on && s.hover]}
              accessibilityRole="radio" accessibilityState={{ checked: on }}
              accessibilityLabel={id === NEUTRAL_ID ? 'Plain picture' : `Picture ${id}`}>
              <AvatarImage id={id} size={64} />
            </Pressable>
          );
        })}
      </View>
    </Sheet>
  );
}

const s = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, justifyContent: 'center', paddingVertical: space.sm },
  cell: { padding: 3, borderRadius: 40, borderWidth: 2, borderColor: 'transparent' },
  on: { borderColor: colors.primary },
  hover: { borderColor: colors.border },
});
