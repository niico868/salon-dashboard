import type { Session } from '@supabase/supabase-js';
import * as Notifications from 'expo-notifications';
import { router, Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, AppState, Platform, useWindowDimensions, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { setupNotifications, syncReminders } from '../lib/notifications';
import { supabase } from '../lib/supabase';
import { Sidebar } from '../components/Navigation';
import { ToastProvider } from '../components/Toast';
import { SheetsProvider } from '../lib/sheets';
import { useBrandFonts } from '../lib/fonts';
import { C, F, WIDE } from '../lib/theme';
import '../lib/web-alert';


export default function RootLayout() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const fontsReady = useBrandFonts();
  const wide = useWindowDimensions().width >= WIDE;

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true); });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session || Platform.OS === 'web') return;
    setupNotifications()
      .then((ok) => { if (ok) return syncReminders(); })
      .catch((e) => console.warn('Reminders not set up:', e?.message));

    // Re-sync whenever the app comes back to the front
    const appSub = AppState.addEventListener('change', (st) => {
      if (st === 'active') syncReminders().catch(() => {});
    });

    // Tapping a notification opens its screen
    const open = (r: Notifications.NotificationResponse | null) => {
      const url = r?.notification.request.content.data?.url as string | undefined;
      if (url) router.push(url as any);
    };
    Notifications.getLastNotificationResponseAsync().then(open);   // app was closed
    const tapSub = Notifications.addNotificationResponseReceivedListener(open);  // app was open

    return () => { appSub.remove(); tapSub.remove(); };
  }, [session]);

  // A font that fails to download should not lock Krystal out — fall back to system fonts
  if (!ready || !fontsReady) return (
    <View style={{ flex: 1, justifyContent: 'center', backgroundColor: C.bg }}><ActivityIndicator color={C.primary} /></View>
  );

  const stack = (
    <Stack screenOptions={{
      headerStyle: { backgroundColor: C.bg },
      headerTintColor: C.primary,
      headerTitleStyle: { fontFamily: F.title, color: C.heading, fontSize: 20 },
      headerShadowVisible: false,
      contentStyle: { backgroundColor: C.bg },
    }}>
      <Stack.Protected guard={!!session}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="client/[id]" options={{ title: 'Client' }} />
        <Stack.Screen name="client/new" options={{ title: 'Client details' }} />
        <Stack.Screen name="appointment/[id]" options={{ title: 'Booking' }} />
        <Stack.Screen name="visits" options={{ title: 'Visits' }} />
      </Stack.Protected>
      <Stack.Protected guard={!session}>
        <Stack.Screen name="login" options={{ headerShown: false }} />
      </Stack.Protected>
    </Stack>
  );

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
    <ToastProvider>
      {session ? (
        <SheetsProvider>
          {wide ? <View style={{ flex: 1, flexDirection: 'row' }}><Sidebar /><View style={{ flex: 1 }}>{stack}</View></View> : stack}
        </SheetsProvider>
      ) : stack}
    </ToastProvider>
    </GestureHandlerRootView>
  );
}
