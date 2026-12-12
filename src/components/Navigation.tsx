import { Ionicons } from '@expo/vector-icons';
import { router, usePathname } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { haptic } from '../lib/motion';
import { useSheets } from '../lib/sheets';
import { supabase } from '../lib/supabase';
import { brand, colors, fonts, radius, shadow, space } from '../lib/theme';
import { Text } from './AppText';

type Icon = keyof typeof Ionicons.glyphMap;
type Item = { href: string; label: string; icon: Icon; on: Icon; badge?: 'inbox' | 'catchup' };

// The pages, in order. The phone shows the first four (with ＋ in the middle); the laptop shows them all.
export const PAGES: Item[] = [
  { href: '/', label: 'Today', icon: 'sunny-outline', on: 'sunny', badge: 'catchup' },
  { href: '/calendar', label: 'Calendar', icon: 'calendar-clear-outline', on: 'calendar-clear' },
  { href: '/clients', label: 'Clients', icon: 'people-outline', on: 'people' },
  { href: '/money', label: 'Money', icon: 'wallet-outline', on: 'wallet' },
  { href: '/inbox', label: 'Inbox', icon: 'mail-unread-outline', on: 'mail-unread', badge: 'inbox' },
  { href: '/services', label: 'Services', icon: 'sparkles-outline', on: 'sparkles' },
  { href: '/marketing', label: 'Marketing', icon: 'megaphone-outline', on: 'megaphone' },
  { href: '/activity', label: 'Activity', icon: 'time-outline', on: 'time' },
  { href: '/settings', label: 'Settings', icon: 'settings-outline', on: 'settings' },
];

// Which page a deeper screen belongs to, so its tab stays lit (a client's profile → Clients)
function current(path: string) {
  if (path === '/' || path === '/index') return '/';
  if (path.startsWith('/client')) return '/clients';
  if (path.startsWith('/appointment') || path.startsWith('/visits')) return '/calendar';
  const hit = PAGES.find((p) => p.href !== '/' && path.startsWith(p.href));
  return hit?.href ?? '/';
}

/** New website messages waiting in the Inbox. */
export function useInboxCount() {
  const { version } = useSheets();
  const [n, setN] = useState(0);
  const path = usePathname();
  useEffect(() => {
    supabase.from('enquiries').select('id').eq('status', 'new').then(({ data, error }) => setN(error ? 0 : data?.length ?? 0));
  }, [version, path]);
  return n;
}

function go(href: string) {
  haptic.tap();
  router.navigate(href as never);
}

/** Laptop: the menu down the left side, with New booking at the top. */
export function Sidebar() {
  const path = current(usePathname());
  const { openBooking, catchUpCount } = useSheets();
  const inbox = useInboxCount();
  return (
    <View style={s.side}>
      <View style={s.brandRow}>
        <Image source={require('../../assets/images/logo-mark.png')} style={s.mark} resizeMode="contain" accessibilityIgnoresInvertColors />
        <View>
          <Text style={s.brand}>{brand.name}</Text>
          <Text style={s.brandSub}>Spa dashboard</Text>
        </View>
      </View>
      <View style={s.rule} />
      <Pressable onPress={() => { haptic.tap(); openBooking(); }} style={({ hovered }: any) => [s.newBtn, hovered && { backgroundColor: colors.primaryDeep }]}
        accessibilityRole="button" accessibilityLabel="New booking">
        <Ionicons name="add" size={20} color={colors.textOnPrimary} />
        <Text style={s.newText}>New booking</Text>
      </Pressable>
      <View style={{ gap: 2, flex: 1 }}>
        {PAGES.map((p, i) => {
          const on = path === p.href;
          const count = p.badge === 'inbox' ? inbox : p.badge === 'catchup' ? catchUpCount : 0;
          return (
            <View key={p.href}>
              {i === PAGES.length - 1 && <View style={{ height: space.lg }} />}
              <Pressable onPress={() => go(p.href)} style={({ hovered }: any) => [s.item, on && s.itemOn, hovered && !on && s.itemHover]}
                accessibilityRole="link" accessibilityState={{ selected: on }} accessibilityLabel={p.label}>
                {on && <View style={s.goldTick} />}
                <Ionicons name={on ? p.on : p.icon} size={20} color={on ? colors.primary : colors.textSoft} />
                <Text style={[s.itemText, on && s.itemTextOn]}>{p.label}</Text>
                {count > 0 && <View style={s.badge}><Text style={s.badgeText}>{count}</Text></View>}
              </Pressable>
            </View>
          );
        })}
      </View>
      <Text style={s.foot}>Signed in as {brand.ownerName}</Text>
    </View>
  );
}

/** Phone: four tabs at the bottom with a round ＋ in the middle. */
export function BottomBar() {
  const insets = useSafeAreaInsets();
  const path = current(usePathname());
  const { openBooking, catchUpCount } = useSheets();
  const tabs = PAGES.slice(0, 4);
  const cell = (p: Item) => {
    const on = path === p.href;
    const count = p.badge === 'catchup' ? catchUpCount : 0;
    return (
      <Pressable key={p.href} onPress={() => go(p.href)} style={s.tab} accessibilityRole="tab" accessibilityState={{ selected: on }}
        accessibilityLabel={p.label}>
        <View>
          <Ionicons name={on ? p.on : p.icon} size={24} color={on ? colors.primary : colors.textMuted} />
          {count > 0 && <View style={s.dot} />}
        </View>
        <Text style={[s.tabText, on && s.tabTextOn]}>{p.label}</Text>
      </Pressable>
    );
  };
  return (
    <View style={[s.bar, { paddingBottom: Math.max(insets.bottom, 8) }]} accessibilityRole="tablist">
      {cell(tabs[0])}
      {cell(tabs[1])}
      <View style={s.tab}>
        <Pressable onPress={() => { haptic.tap(); openBooking(); }} style={s.plus} accessibilityRole="button" accessibilityLabel="New booking">
          <Ionicons name="add" size={30} color={colors.textOnPrimary} />
        </Pressable>
      </View>
      {cell(tabs[2])}
      {cell(tabs[3])}
    </View>
  );
}

const s = StyleSheet.create({
  side: { width: 248, backgroundColor: colors.cream, paddingHorizontal: space.md, paddingTop: space.xl, paddingBottom: space.lg, gap: space.md,
    borderRightWidth: 1, borderRightColor: colors.border },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.sm },
  mark: { width: 34, height: 34 },
  brand: { fontFamily: fonts.heading, fontSize: 20, color: colors.heading, lineHeight: 24 },
  brandSub: { fontSize: 12, color: colors.textMuted, letterSpacing: 0.3 },
  rule: { height: StyleSheet.hairlineWidth, backgroundColor: colors.gold, marginHorizontal: space.sm, opacity: 0.7 },
  newBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: colors.primary,
    borderRadius: radius.md, minHeight: 46, marginBottom: space.sm },
  newText: { color: colors.textOnPrimary, fontFamily: fonts.bodyBold, fontSize: 15 },
  item: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.md, minHeight: 44, borderRadius: radius.md },
  itemOn: { backgroundColor: colors.surface },
  itemHover: { backgroundColor: 'rgba(255,255,255,0.6)' },
  goldTick: { position: 'absolute', left: 0, top: 12, bottom: 12, width: 2, borderRadius: 1, backgroundColor: colors.gold },
  itemText: { fontFamily: fonts.bodyMedium, fontSize: 15, color: colors.textSoft, flex: 1 },
  itemTextOn: { fontFamily: fonts.bodyBold, color: colors.primary },
  badge: { minWidth: 22, height: 22, borderRadius: 11, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  badgeText: { color: colors.textOnPrimary, fontFamily: fonts.bodyBold, fontSize: 12 },
  foot: { fontSize: 12, color: colors.textMuted, paddingHorizontal: space.sm },
  bar: { flexDirection: 'row', backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 8 },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 3, minHeight: 50 },
  tabText: { fontSize: 12, fontFamily: fonts.bodyMedium, color: colors.textMuted },
  tabTextOn: { fontFamily: fonts.bodyBold, color: colors.primary },
  plus: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center',
    marginTop: -26, borderWidth: 4, borderColor: colors.surface, ...shadow.raised },
  dot: { position: 'absolute', top: -2, right: -4, width: 9, height: 9, borderRadius: 5, backgroundColor: colors.primary,
    borderWidth: 1.5, borderColor: colors.surface },
});
