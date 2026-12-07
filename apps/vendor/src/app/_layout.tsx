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
import { startSession, useSession } from '@/data/sync';
import { DEMO } from '@/lib/mode';
import { useWide } from '@/lib/web';
import { track } from '@/lib/track';
import { useAppUpdates } from '@/lib/updates';
import { onNotificationTap } from '@/lib/push';
import { useBusiness } from '@/store/business';
import { colors, layout } from '@/theme/tokens';

SplashScreen.preventAutoHideAsync();

/** Sayapatri for vendors: sign-up until onboarded, then the four tabs and the screens they open. */
export default function RootLayout() {
  const [loaded, error] = useFonts({
    SpaceGrotesk_400Regular,
    SpaceGrotesk_500Medium,
    SpaceGrotesk_600SemiBold,
    SpaceGrotesk_700Bold,
    Eczar_500Medium,
    Eczar_600SemiBold,
    Mukta_400Regular,
    Mukta_500Medium,
    Mukta_600SemiBold,
    Mukta_700Bold,
  });
  const wide = useWide();
  const onboarded = useBusiness((s) => s.onboarded);
  const session = useSession((s) => s.status);
  // Outside demo mode the app is only for a signed-in vendor whose business is saved.
  const inApp = onboarded && (DEMO || session === 'signedIn');
  // The review team signs in here too. An admin with no business of their own sees only the queue.
  const admin = useSession((s) => s.status === 'signedIn' && s.role === 'admin');
  const adminOnly = admin && !inApp;
  useEffect(() => {
    if (adminOnly) router.replace('/admin');
  }, [adminOnly]);

  useEffect(() => startSession(), []);
  useEffect(() => track('app_open', {}, true), []);
  useAppUpdates();
  // A tapped notification about a request opens it.
  useEffect(
    () =>
      onNotificationTap((data) => {
        if (typeof data.request_id === 'string') router.push({ pathname: '/request/[id]', params: { id: data.request_id } });
        else if (typeof data.review_id === 'string') router.push('/reviews');
        else if (typeof data.link_ask === 'string') router.push('/link');
        else if (data.screen === 'plan') router.push('/plan');
        else if (data.screen === 'calendar-check') router.push('/');
      }),
    [],
  );

  useEffect(() => {
    if (loaded || error) SplashScreen.hideAsync();
  }, [loaded, error]);

  if ((!loaded && !error) || session === 'loading') return null;

  // On a desktop browser the nav lives down the side of every screen, not in a bar at the bottom
  // of one of them, and the page gets the width of a page. On a phone, and while signing up,
  // nothing changes.
  const desk = wide && (inApp || adminOnly);

  return (
    <View style={styles.page}>
      <View style={[styles.app, desk && styles.deskApp]}>
        <StatusBar style="dark" />
        {desk ? <WebNav /> : null}
        <View style={[styles.flex, desk && styles.deskBody]}>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.canvas } }}>
          <Stack.Protected guard={!inApp && !adminOnly}>
            <Stack.Screen name="onboarding" options={{ contentStyle: { backgroundColor: colors.lokta } }} />
          </Stack.Protected>
          <Stack.Protected guard={inApp}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="request/[id]" />
            <Stack.Screen name="prices" />
            <Stack.Screen name="photos" />
            <Stack.Screen name="verification" options={{ contentStyle: { backgroundColor: colors.lokta } }} />
            <Stack.Screen name="preview" />
            <Stack.Screen name="ceremonies" />
            <Stack.Screen name="settings" />
            <Stack.Screen name="where" options={{ contentStyle: { backgroundColor: colors.lokta } }} />
            <Stack.Screen name="reviews" />
            <Stack.Screen name="plan" />
            <Stack.Screen name="team" />
            <Stack.Screen name="spaces" />
            <Stack.Screen name="link" />
            <Stack.Screen name="partners" />
            <Stack.Screen name="legal" />
          </Stack.Protected>
          <Stack.Protected guard={admin}>
            <Stack.Screen name="admin" />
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
  page: { flex: 1, backgroundColor: isWeb ? colors.webBackdrop : colors.white },
  app: { flex: 1, width: '100%', maxWidth: isWeb ? layout.webMaxWidth : undefined, alignSelf: 'center', backgroundColor: colors.canvas, overflow: 'hidden' },
  deskApp: { flexDirection: 'row', maxWidth: layout.webWideMaxWidth },
  deskBody: { paddingHorizontal: 24, paddingTop: 8 },
  flex: { flex: 1 },
});
