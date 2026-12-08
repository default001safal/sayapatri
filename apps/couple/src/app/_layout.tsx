// First, so a Google sign-in's session is read from the address before the router takes it.
import '@/lib/auth';

import { Eczar_500Medium, Eczar_600SemiBold } from '@expo-google-fonts/eczar';
import { SpaceGrotesk_400Regular, SpaceGrotesk_500Medium, SpaceGrotesk_600SemiBold, SpaceGrotesk_700Bold } from '@expo-google-fonts/space-grotesk';
import { Mukta_400Regular, Mukta_500Medium, Mukta_600SemiBold, Mukta_700Bold } from '@expo-google-fonts/mukta';
import { useFonts } from 'expo-font';
import { router, Stack, usePathname } from 'expo-router';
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
import { usePlanning } from '@/lib/gate';
import { hasCome, useLaunchInfo } from '@/lib/launch';
import { usePreview } from '@/lib/preview';
import { DEMO } from '@/lib/mode';
import { usePlanner } from '@/store/planner';
import { colors, layout } from '@/theme/tokens';

SplashScreen.preventAutoHideAsync();

/** Demo builds on the web: ?opening shows the Opening soon page, for the rest of that browser tab. */
function openingPreview(): boolean {
  if (Platform.OS !== 'web' || typeof location === 'undefined') return false;
  try {
    if (location.search.includes('opening')) sessionStorage.setItem('sayapatri-opening', '1');
    return sessionStorage.getItem('sayapatri-opening') === '1';
  } catch {
    return location.search.includes('opening');
  }
}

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
  const session = useSession((s) => s.status);
  // Anyone can browse. The plan's own screens (chats, the shortlist, bookings, the family) open
  // once onboarding is done — and, for real, only while someone is signed in.
  const wide = useWide();
  const planning = usePlanning();
  const path = usePathname();
  // Before couples open, the app is the Opening soon page (plus the legal pages and help). Demo
  // builds skip it so the app can be reviewed; on the web, ?opening shows it there too.
  const launch = useLaunchInfo();
  const preview = DEMO && openingPreview();
  // The team's preview code lets this device past it.
  const unlocked = usePreview((s) => s.unlocked);
  const gated = preview || (!DEMO && !unlocked && !hasCome(launch.couplesOpen));
  // Any other address (a shared vendor link, an old bookmark) goes to the Opening page. Help and
  // the legal pages stay open: the Opening page links to them.
  const allowed = path === '/opening' || path === '/legal' || path === '/help';
  useEffect(() => {
    if (gated && !allowed) router.replace('/opening');
  }, [gated, allowed]);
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
  // bottom of five of them, and the page gets the width of a page. On a phone, and during setup,
  // nothing changes.
  const desk = wide && !gated && !path.startsWith('/onboarding');

  return (
    <View style={styles.page}>
      <View style={[styles.app, desk && styles.deskApp]}>
        <StatusBar style="dark" />
        {desk ? <WebNav /> : null}
        <View style={[styles.flex, desk && styles.deskBody]}>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.canvas } }}>
          {/* Before couples open, the effect above keeps everyone on this page (and Help and Legal). */}
          <Stack.Screen name="opening" options={{ contentStyle: { backgroundColor: colors.lokta } }} />
          {/* Everyone lands on Home and can look around; setup opens from a tap that needs a plan. */}
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="onboarding" options={{ contentStyle: { backgroundColor: colors.lokta } }} />
          <Stack.Screen name="browse" />
          <Stack.Screen name="categories" options={{ contentStyle: { backgroundColor: colors.lokta } }} />
          <Stack.Screen name="events/index" />
          <Stack.Screen name="events/[kind]" />
          <Stack.Screen name="search" options={{ animation: 'fade' }} />
          <Stack.Screen name="vendor/[id]" />
          <Stack.Screen name="gallery/[id]" options={{ animation: 'fade', contentStyle: { backgroundColor: '#14100D' } }} />
          <Stack.Screen name="story/[id]" />
          <Stack.Screen name="saait" />
          <Stack.Protected guard={planning}>
            <Stack.Screen name="invitation" />
            <Stack.Screen name="reminders" />
            <Stack.Screen name="celebrations" options={{ contentStyle: { backgroundColor: colors.lokta } }} />
            <Stack.Screen name="chat/[id]" />
            <Stack.Screen name="lagan" options={{ contentStyle: { backgroundColor: colors.lokta } }} />
            <Stack.Screen name="shortlist" />
            <Stack.Screen name="mala-history" />
            <Stack.Screen name="sent" options={{ gestureEnabled: false, contentStyle: { backgroundColor: colors.lokta } }} />
            <Stack.Screen name="booked/[id]" options={{ gestureEnabled: false, contentStyle: { backgroundColor: colors.lokta } }} />
            <Stack.Screen name="family/index" />
            <Stack.Screen name="family/notify" />
            <Stack.Screen name="settings" />
            <Stack.Screen name="paid" options={{ animation: 'none' }} />
          </Stack.Protected>
          <Stack.Screen name="help" />
          <Stack.Screen name="legal" />
        </Stack>
        </View>
        {/* While the redirect to the Opening page is on its way, nothing else shows. */}
        {gated && !allowed ? (
          <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.lokta }]} />
        ) : null}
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
