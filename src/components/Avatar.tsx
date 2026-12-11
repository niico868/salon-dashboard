import { memo } from 'react';
import { View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, Path, Rect } from 'react-native-svg';
import { colors } from '../lib/theme';

// An illustrated character for each client, in place of a photo.
// The same client always gets the same character: it's picked from their id (or name), so it never
// changes between screens or visits. 8 hair styles × 6 skin tones × 6 hair colours × 7 outfits ×
// 6 backgrounds gives thousands of combinations, so clients rarely look alike.

const BG = ['#F6E0DD', '#F3E8DC', '#E2EADF', '#E9E1EE', '#DFE8EE', '#F6E6D6'];
const SKIN = ['#F6D9C6', '#EDC4A4', '#D9A27C', '#BB7B52', '#8F5636', '#603821'];
const HAIR = ['#1E1512', '#3A2418', '#5B3A22', '#86552F', '#B98B55', '#2E1C16'];
const TOP = ['#C76B70', '#7E4A6B', '#3F7A78', '#C9A15E', '#41507A', '#8FA58A', '#E3B8B7'];
const STYLES = 8;

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/** Which character a client gets. Exported so tests can check it never changes. */
export function characterFor(seed: string) {
  const h = hash(seed || '?');
  return {
    bg: BG[h % BG.length],
    skin: SKIN[(h >>> 3) % SKIN.length],
    hair: HAIR[(h >>> 6) % HAIR.length],
    top: TOP[(h >>> 9) % TOP.length],
    style: (h >>> 12) % STYLES,
  };
}

// Hair drawn behind the head (long hair, afro, bun)
function HairBack({ style, color }: { style: number; color: string }) {
  switch (style) {
    case 1: return <Circle cx={50} cy={40} r={29} fill={color} />;                                    // afro
    case 2: return <Circle cx={50} cy={17} r={10} fill={color} />;                                    // top bun
    case 3: return <Path d="M27 40 C27 18 73 18 73 40 L75 80 C65 86 35 86 25 80 Z" fill={color} />; // long straight
    case 4: return (                                                                                   // braids / locs
      <G>
        <Path d="M28 40 C28 18 72 18 72 40 L74 84 L26 84 Z" fill={color} />
        {[32, 40, 48, 56, 64].map((x) => <Rect key={x} x={x} y={52} width={3} height={32} rx={1.5} fill="#000" opacity={0.12} />)}
      </G>
    );
    case 5: return (                                                                                   // curly bob
      <G>
        {[[30, 36], [36, 26], [46, 21], [56, 21], [65, 26], [70, 36], [29, 48], [71, 48], [31, 59], [69, 59]].map(([x, y]) =>
          <Circle key={`${x}-${y}`} cx={x} cy={y} r={9} fill={color} />)}
      </G>
    );
    default: return null;
  }
}

// Hair drawn over the top of the head (fringe, crop, parting)
function HairFront({ style, color }: { style: number; color: string }) {
  switch (style) {
    case 0: return <Path d="M33 40 C32 22 68 22 67 40 C62 32 40 30 33 40 Z" fill={color} />;           // short crop
    case 1: return <Path d="M33 36 C38 26 62 26 67 36 C60 33 40 33 33 36 Z" fill={color} />;           // afro hairline
    case 2: return <Path d="M33 40 C33 24 67 24 67 40 C60 31 40 31 33 40 Z" fill={color} />;           // smooth into bun
    case 3: return <Path d="M33 42 C31 23 69 23 67 42 C60 30 46 30 40 38 C37 40 35 41 33 42 Z" fill={color} />; // side fringe
    case 4: return <Path d="M33 40 C33 24 67 24 67 40 C60 31 40 31 33 40 Z" fill={color} />;
    case 5: return <Path d="M34 38 C36 28 64 28 66 38 C58 34 42 34 34 38 Z" fill={color} />;
    case 6: return <Path d="M33.5 38 C34 25 66 25 66.5 38 C60 33 40 33 33.5 38 Z" fill={color} opacity={0.85} />; // close fade
    default: return <Path d="M32 42 C30 22 70 20 68 40 C64 30 52 27 44 33 C40 36 35 38 32 42 Z" fill={color} />; // wavy part
  }
}

function Character({ seed, size }: { seed: string; size: number }) {
  const c = characterFor(seed);
  const id = `av${hash(seed) % 100000}`;
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Defs><ClipPath id={id}><Circle cx={50} cy={50} r={50} /></ClipPath></Defs>
      <G clipPath={`url(#${id})`}>
        <Rect width={100} height={100} fill={c.bg} />
        <HairBack style={c.style} color={c.hair} />
        <Path d="M16 104 C16 80 31 71 50 71 C69 71 84 80 84 104 Z" fill={c.top} />
        <Path d="M42 71 C44 77 56 77 58 71 Z" fill="#000" opacity={0.1} />
        <Rect x={44} y={56} width={12} height={16} rx={5} fill={c.skin} />
        <Rect x={44} y={58} width={12} height={5} fill="#000" opacity={0.08} />
        <Ellipse cx={50} cy={44} rx={17} ry={19.5} fill={c.skin} />
        <Ellipse cx={33.5} cy={46} rx={2.6} ry={4} fill={c.skin} />
        <Ellipse cx={66.5} cy={46} rx={2.6} ry={4} fill={c.skin} />
        <HairFront style={c.style} color={c.hair} />
        <Ellipse cx={43.5} cy={46} rx={1.9} ry={2.3} fill="#2A1C18" />
        <Ellipse cx={56.5} cy={46} rx={1.9} ry={2.3} fill="#2A1C18" />
        <Path d="M40.5 41.2 Q43.5 39.6 46.5 41" stroke="#2A1C18" strokeWidth={1.2} fill="none" strokeLinecap="round" opacity={0.7} />
        <Path d="M53.5 41 Q56.5 39.6 59.5 41.2" stroke="#2A1C18" strokeWidth={1.2} fill="none" strokeLinecap="round" opacity={0.7} />
        <Circle cx={40} cy={52} r={3} fill="#E58C8C" opacity={0.25} />
        <Circle cx={60} cy={52} r={3} fill="#E58C8C" opacity={0.25} />
        <Path d="M45.5 54.5 Q50 58 54.5 54.5" stroke="#8A3B3B" strokeWidth={1.6} fill="none" strokeLinecap="round" />
      </G>
    </Svg>
  );
}

const Memo = memo(Character);

/**
 * A client's character in a circle with a fine gold ring.
 *   <Avatar name={c.full_name} seed={c.id} />
 * `seed` is best (the client's id); without it the name is used.
 */
export default function Avatar({ name, seed, size = 44, ring = true }: { name: string; seed?: string | null; size?: number; ring?: boolean }) {
  return (
    <View accessibilityRole="image" accessibilityLabel={name}
      style={{ width: size, height: size, borderRadius: size / 2, borderWidth: ring ? 1 : 0, borderColor: colors.gold,
        padding: ring ? 1.5 : 0, backgroundColor: colors.surface }}>
      <Memo seed={seed || name} size={size - (ring ? 5 : 0)} />
    </View>
  );
}
