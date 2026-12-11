import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';

// Frosted cream glass: a soft cream wash that is lighter at the top-left (where light hits) and a touch warmer at the
// bottom-right, a white sheen across the top, and a bright inner edge. Drop it as the first child of any box that has
// `overflow: 'hidden'` and a border radius; it fills the box and sits behind the content.
export const FROST = {
  light: '#FCF8F4',
  mid: '#F7EFE8',
  deep: '#F1E5DB',
  edge: 'rgba(255,255,255,0.85)',
  border: '#DCC5B1',   // a clear warm outline around every card
};

export default function Frost() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <LinearGradient colors={[FROST.light, FROST.mid, FROST.deep]} locations={[0, 0.55, 1]}
        start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <LinearGradient colors={['rgba(255,255,255,0.7)', 'rgba(255,255,255,0)']} start={{ x: 0, y: 0 }} end={{ x: 0, y: 0.45 }}
        style={StyleSheet.absoluteFill} />
      <View style={s.edge} />
    </View>
  );
}

const s = StyleSheet.create({
  // A bright hairline just inside the border: the "glass" edge
  edge: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: 15, borderWidth: 1, borderColor: FROST.edge, margin: 1 },
});
