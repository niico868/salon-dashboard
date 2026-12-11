import { Ionicons } from '@expo/vector-icons';
import { router, Tabs } from 'expo-router';
import { Pressable, useWindowDimensions } from 'react-native';
import { BottomBar } from '../../components/Navigation';
import { colors, fonts, WIDE } from '../../lib/theme';

// The main pages. On a phone: Today · Calendar · ＋ · Clients · Money along the bottom, and Inbox,
// Services, Marketing and Settings open from the profile button on Today. On a laptop the left
// sidebar (in the app's root layout) lists every page, so the bottom bar is hidden.
export default function TabLayout() {
  const wide = useWindowDimensions().width >= WIDE;
  const back = (to: string) => function Back() { return (
    <Pressable onPress={() => router.navigate(to as never)} hitSlop={12} style={{ paddingHorizontal: 16 }}
      accessibilityRole="button" accessibilityLabel="Back">
      <Ionicons name="chevron-back" size={26} color={colors.textSoft} />
    </Pressable>
  ); };
  const sub = (title: string, to: string) => ({ title, headerLeft: wide ? undefined : back(to) });
  return (
    <Tabs tabBar={() => (wide ? null : <BottomBar />)} screenOptions={{
      headerTitleAlign: wide ? 'left' : 'center',
      headerStyle: { backgroundColor: colors.background, borderBottomWidth: 1, borderBottomColor: colors.border },
      headerTitleStyle: { fontFamily: fonts.heading, color: colors.heading, fontSize: wide ? 26 : 20 },
      headerShadowVisible: false,
      sceneStyle: { backgroundColor: colors.background },
    }}>
      <Tabs.Screen name="index" options={{ title: 'Today', headerShown: false }} />
      <Tabs.Screen name="calendar" options={{ title: 'Calendar' }} />
      <Tabs.Screen name="clients" options={{ title: 'Clients' }} />
      <Tabs.Screen name="money" options={{ title: 'Money' }} />
      <Tabs.Screen name="inbox" options={sub('Inbox', '/')} />
      <Tabs.Screen name="services" options={sub('Services', '/settings')} />
      <Tabs.Screen name="marketing" options={sub('Marketing', '/settings')} />
      <Tabs.Screen name="activity" options={sub('Activity', '/settings')} />
      <Tabs.Screen name="settings" options={sub('Settings', '/')} />
    </Tabs>
  );
}
