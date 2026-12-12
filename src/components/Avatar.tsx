import { Image } from 'expo-image';
import { router } from 'expo-router';
import { memo } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { avatarById, NEUTRAL_ID } from '../lib/avatarLibrary';
import { useClientAvatar } from '../lib/avatars';
import { haptic } from '../lib/motion';
import { colors } from '../lib/theme';

// A client's picture in a circle with a fine gold ring.
//   <Avatar name={c.full_name} seed={c.id} />            shows their picture
//   <Avatar name={a.client_name} seed={a.client_id} link />  and opens their profile when tapped
// The picture comes from the avatar library (src/lib/avatarLibrary.ts). Clients without one get a
// default from their gender, or from their first name when it's clear; otherwise the plain picture.

/** The plain, no-gender picture: a soft silhouette on cream. */
export function NeutralFace({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Rect width={100} height={100} rx={50} fill="#EFE6DE" />
      <Circle cx={50} cy={41} r={17} fill="#C9B8AC" />
      <Path d="M18 96 C18 74 32 64 50 64 C68 64 82 74 82 96 C72 101 28 101 18 96 Z" fill="#C9B8AC" />
    </Svg>
  );
}

/** One picture by its id, with no client attached (used by the picker). */
export const AvatarImage = memo(function AvatarImage({ id, size }: { id: string; size: number }) {
  const item = avatarById(id);
  if (!item || id === NEUTRAL_ID) return <NeutralFace size={size} />;
  return <Image key={id} source={item.source} style={{ width: size, height: size, borderRadius: size / 2 }} contentFit="cover" transition={0} />;
});

export default function Avatar({ name, seed, size = 44, ring = true, link = false }: {
  name: string; seed?: string | null; size?: number; ring?: boolean;
  /** Tapping opens this client's profile (seed must be their client id). */
  link?: boolean;
}) {
  const id = useClientAvatar(seed, name);
  const inner = size - (ring ? 5 : 0);
  const frame = { width: size, height: size, borderRadius: size / 2, borderWidth: ring ? 1 : 0, borderColor: colors.gold,
    padding: ring ? 1.5 : 0, backgroundColor: colors.surface };
  if (link && seed) {
    return (
      <Pressable onPress={() => { haptic.tap(); router.push(`/client/${seed}`); }} hitSlop={4} style={frame}
        accessibilityRole="link" accessibilityLabel={`Open ${name}'s profile`}>
        <AvatarImage id={id} size={inner} />
      </Pressable>
    );
  }
  return (
    <View accessibilityRole="image" accessibilityLabel={name} style={frame}>
      <AvatarImage id={id} size={inner} />
    </View>
  );
}
