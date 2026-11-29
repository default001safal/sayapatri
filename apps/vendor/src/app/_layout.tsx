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
import { startSession, useSession } from '@/data/sync';
import { DEMO } from '@/lib/mode';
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
      }),
    [],
  );

  useEffect(() => {
    if (loaded || error) SplashScreen.hideAsync();
  }, [loaded, error]);

  if ((!loaded && !error) || session === 'loading') return null;

  return (
    <View style={styles.page}>
      <View style={styles.app}>
        <StatusBar style="dark" />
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
            <Stack.Screen name="legal" />
          </Stack.Protected>
          <Stack.Protected guard={admin}>
            <Stack.Screen name="admin" />
          </Stack.Protected>
        </Stack>
        <ToastHost />
      </View>
    </View>
  );
}

const isWeb = Platform.OS === 'web';

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: isWeb ? colors.webBackdrop : colors.white },
  app: { flex: 1, width: '100%', maxWidth: isWeb ? layout.webMaxWidth : undefined, alignSelf: 'center', backgroundColor: colors.canvas, overflow: 'hidden' },
});
