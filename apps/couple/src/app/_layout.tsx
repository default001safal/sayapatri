// First, so a Google sign-in's session is read from the address before the router takes it.
import '@/lib/auth';

import { Eczar_500Medium, Eczar_600SemiBold } from '@expo-google-fonts/eczar';
import { SpaceGrotesk_400Regular, SpaceGrotesk_500Medium, SpaceGrotesk_600SemiBold, SpaceGrotesk_700Bold } from '@expo-google-fonts/space-grotesk';
import { Mukta_400Regular, Mukta_500Medium, Mukta_600SemiBold, Mukta_700Bold } from '@expo-google-fonts/mukta';
import { useFonts } from 'expo-font';
import { router, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { ToastHost } from '@/components/Toast';
import { WebNav } from '@/components/WebNav';
import { track } from '@/lib/track';
import { useWide } from '@/lib/web';
import { useAppUpdates } from '@/lib/updates';
import { startSession, useSession } from '@/data/sync';
import { goToTab } from '@/lib/navigation';
import { onNotificationTap } from '@/lib/push';
import { DEMO } from '@/lib/mode';
import { usePlanner } from '@/store/planner';
import { colors, layout } from '@/theme/tokens';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded, error] = useFonts({
    Eczar_500Medium,
    Eczar_600SemiBold,
    SpaceGrotesk_400Regular,
    SpaceGrotesk_500Medium,
    SpaceGrotesk_600SemiBold,
    SpaceGrotesk_700Bold,
    Mukta_400Regular,
    Mukta_500Medium,
    Mukta_600SemiBold,
    Mukta_700Bold,
  });
  const onboarded = usePlanner((s) => s.onboarded);
  const session = useSession((s) => s.status);
  // In the app once onboarding is done — and, for real, only while someone is signed in.
  const wide = useWide();
  const inApp = onboarded && (DEMO || session === 'signedIn');
  const ready = (loaded || !!error) && session !== 'loading';

  useEffect(() => startSession(), []);
  useEffect(() => track('app_open', {}, true), []);
  useAppUpdates();
  // A tapped notification opens the conversation it's about, or the inbox.
  useEffect(
    () =>
      onNotificationTap((data) => {
        const ids = usePlanner.getState().requestIds;
        const vendorId = Object.keys(ids).find((v) => ids[v] === data.request_id);
        if (vendorId) router.push({ pathname: '/chat/[id]', params: { id: vendorId } });
        else if (typeof data.vendor_id === 'string') router.push({ pathname: '/vendor/[id]', params: { id: data.vendor_id } });
        else goToTab('/inbox');
      }),
    [],
  );
  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  // On a desktop browser the nav lives down the side of every screen rather than in a bar at the
  // bottom of five of them, and the page gets the width of a page. On a phone, and while a couple
  // is still signing up, nothing changes.
  const desk = wide && inApp;

  return (
    <View style={styles.page}>
      <View style={[styles.app, desk && styles.deskApp]}>
        <StatusBar style="dark" />
        {desk ? <WebNav /> : null}
        <View style={[styles.flex, desk && styles.deskBody]}>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.canvas } }}>
          {/* New couples start at Welcome; once onboarding is done the app opens on Home. */}
          <Stack.Protected guard={!inApp}>
            <Stack.Screen name="onboarding" options={{ contentStyle: { backgroundColor: colors.lokta } }} />
          </Stack.Protected>
          <Stack.Protected guard={inApp}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="browse" />
            <Stack.Screen name="categories" options={{ contentStyle: { backgroundColor: colors.lokta } }} />
            <Stack.Screen name="events/index" />
            <Stack.Screen name="events/[kind]" />
            <Stack.Screen name="celebrations" options={{ contentStyle: { backgroundColor: colors.lokta } }} />
            <Stack.Screen name="search" options={{ animation: 'fade' }} />
            <Stack.Screen name="vendor/[id]" />
            <Stack.Screen name="gallery/[id]" options={{ animation: 'fade', contentStyle: { backgroundColor: '#14100D' } }} />
            <Stack.Screen name="chat/[id]" />
            <Stack.Screen name="lagan" options={{ contentStyle: { backgroundColor: colors.lokta } }} />
            <Stack.Screen name="shortlist" />
            <Stack.Screen name="mala-history" />
            <Stack.Screen name="story/[id]" />
            <Stack.Screen name="sent" options={{ gestureEnabled: false, contentStyle: { backgroundColor: colors.lokta } }} />
            <Stack.Screen name="booked/[id]" options={{ gestureEnabled: false, contentStyle: { backgroundColor: colors.lokta } }} />
            <Stack.Screen name="family/index" />
            <Stack.Screen name="family/notify" />
            <Stack.Screen name="settings" />
            <Stack.Screen name="help" />
            <Stack.Screen name="legal" />
            <Stack.Screen name="paid" options={{ animation: 'none' }} />
          </Stack.Protected>
        </Stack>
        </View>
        <ToastHost />
      </View>
    </View>
  );
}

const isWeb = Platform.OS === 'web';

const styles = StyleSheet.create({
  // In a desktop browser the app sits in a phone-width column.
  page: { flex: 1, backgroundColor: isWeb ? colors.webBackdrop : colors.white },
  app: {
    flex: 1,
    width: '100%',
    maxWidth: isWeb ? layout.webMaxWidth : undefined,
    alignSelf: 'center',
    backgroundColor: colors.canvas,
    overflow: 'hidden',
  },
  deskApp: { flexDirection: 'row', maxWidth: layout.webWideMaxWidth },
  deskBody: { paddingHorizontal: 24, paddingTop: 8 },
  flex: { flex: 1 },
});
