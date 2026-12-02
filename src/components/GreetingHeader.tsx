import { useEffect, useState } from 'react';
import { Animated, Image, Platform, StyleSheet, View } from 'react-native';
import { format } from 'date-fns';
import { brand, colors, space, type } from '../lib/theme';
import { useReducedMotion } from '../lib/motion';
import { Body, Greeting, Label } from './Typography';
import FadeInView from './FadeInView';

const partOfDay = (h: number) => (h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening');

// Three ways the greeting catches the light. They take turns in a random order while
// the top of Home is on screen, and stop when Krystal scrolls down or has Reduce Motion on.
//   gold:  a champagne glint sweeps left to right
//   rose:  a rose-pink glint sweeps right to left
//   pearl: a slow pearly sweep with a soft glow around the letters
const EFFECTS = ['gold', 'rose', 'pearl'] as const;
type Effect = (typeof EFFECTS)[number];
const EVERY_MS = 5200;

function useShine(active: boolean): Effect | 'off' {
  const reduced = useReducedMotion();
  const [effect, setEffect] = useState<Effect | 'off'>('off');
  useEffect(() => {
    if (!active || reduced) { setEffect('off'); return; }
    let last: Effect | null = null;
    const next = () => {
      const pool = EFFECTS.filter((e) => e !== last);
      last = pool[Math.floor(Math.random() * pool.length)];
      setEffect(last);
    };
    const first = setTimeout(next, 700);
    const loop = setInterval(next, EVERY_MS);
    return () => { clearTimeout(first); clearInterval(loop); };
  }, [active, reduced]);
  return effect;
}

// On the web the light moves through the letters themselves (a gradient clipped to the text).
// The resting colour at both ends of each sweep is the usual gold, so the text never fades.
const GOLD = colors.gold;
const CSS = `
@keyframes ma-sweep-ltr { from { background-position: 100% 0 } to { background-position: 0% 0 } }
@keyframes ma-sweep-rtl { from { background-position: 0% 0 } to { background-position: 100% 0 } }
@keyframes ma-glow { 0%, 100% { filter: drop-shadow(0 0 0 rgba(214,165,90,0)) } 50% { filter: drop-shadow(0 0 8px rgba(214,165,90,.55)) } }
[data-shine="gold"], [data-shine="rose"], [data-shine="pearl"] {
  -webkit-background-clip: text !important; background-clip: text !important;
  -webkit-text-fill-color: transparent; color: transparent !important;
  background-size: 300% 100% !important; background-repeat: no-repeat !important;
  padding: 0 .25em; margin: 0 -.25em;
}
[data-shine="gold"] { background-image: linear-gradient(100deg, ${GOLD} 0%, ${GOLD} 42%, #F5DCA0 50%, ${GOLD} 58%, ${GOLD} 100%);
  animation: ma-sweep-ltr 2.4s ease-in-out both; }
[data-shine="rose"] { background-image: linear-gradient(100deg, ${GOLD} 0%, ${GOLD} 40%, #C4646C 46%, #F2C4C7 50%, #C4646C 54%, ${GOLD} 60%, ${GOLD} 100%);
  animation: ma-sweep-rtl 2.8s ease-in-out both; }
[data-shine="pearl"] { background-image: linear-gradient(100deg, ${GOLD} 0%, ${GOLD} 36%, #FFF4E0 50%, ${GOLD} 64%, ${GOLD} 100%);
  animation: ma-sweep-ltr 3.2s cubic-bezier(.4,0,.2,1) both, ma-glow 3.2s ease-in-out both; }
`;

function ensureCss() {
  if (Platform.OS !== 'web' || typeof document === 'undefined' || document.getElementById('ma-shine')) return;
  const el = document.createElement('style');
  el.id = 'ma-shine';
  el.textContent = CSS;
  document.head.appendChild(el);
}

// On phones the letters can't hold a gradient, so a soft glow in the same three colours
// swells and fades around them instead.
const GLOW: Record<Effect, string> = { gold: 'rgba(214,165,90,0.9)', rose: 'rgba(196,100,108,0.75)', pearl: 'rgba(255,238,210,1)' };

// Top of the Home screen: logo mark, "Good morning, Krystal", the date and a one-line summary.
export default function GreetingHeader({ summary, shine = false }: { summary?: string; shine?: boolean }) {
  const now = new Date();
  const text = `${partOfDay(now.getHours())}, ${brand.ownerName}`;
  const effect = useShine(shine);
  const [glow] = useState(() => new Animated.Value(0));

  useEffect(() => { ensureCss(); }, []);
  useEffect(() => {
    if (Platform.OS === 'web' || effect === 'off') return;
    glow.setValue(0);
    Animated.sequence([
      Animated.timing(glow, { toValue: 1, duration: 1100, useNativeDriver: true }),
      Animated.timing(glow, { toValue: 0, duration: 1500, useNativeDriver: true }),
    ]).start();
  }, [effect, glow]);

  return (
    <FadeInView style={s.wrap}>
      <View style={{ flex: 1, gap: 2 }}>
        <View>
          <Greeting accessibilityRole="header" {...({ dataSet: { shine: effect } } as object)}>{text}</Greeting>
          {Platform.OS !== 'web' && effect !== 'off' ? (
            <Animated.Text pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
              style={[type.greeting, StyleSheet.absoluteFill, { opacity: glow, textShadowColor: GLOW[effect],
                textShadowRadius: 14, textShadowOffset: { width: 0, height: 0 } }]}>
              {text}
            </Animated.Text>
          ) : null}
        </View>
        <Label>{format(now, 'EEEE d MMMM')}</Label>
        {summary ? <Body style={{ marginTop: space.xs }}>{summary}</Body> : null}
      </View>
      <View style={s.markCircle}>
        <Image source={require('../../assets/images/logo-mark.png')} style={s.mark} resizeMode="contain"
          accessibilityLabel={`${brand.name} logo`} />
      </View>
    </FadeInView>
  );
}

const s = StyleSheet.create({
  wrap: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingTop: space.sm },
  markCircle: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.blush, alignItems: 'center', justifyContent: 'center' },
  mark: { width: 26, height: 44 },
});
