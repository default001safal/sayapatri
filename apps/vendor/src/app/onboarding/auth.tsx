import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { SecondaryButton } from '@/components/buttons';
import { Mark } from '@/components/Mark';
import { afterSignIn } from '@/lib/afterSignIn';
import { finishGoogleOnce, googleReturnUrl, isGoogleReturn, takeGoogleAfter } from '@/lib/auth';
import { colors } from '@/theme/tokens';

/**
 * Where Google hands back after sign-in.
 *
 * On a phone it's the app's own link, and the sign-in screen that opened Google finishes the job;
 * this only keeps the link off a blank screen. On the web the whole page went to Google, so sign-in
 * finishes here: the session comes out of the address, the router is moved to the bare address so
 * nothing sensitive sits in the bar, and they carry on with whatever they were doing.
 */
export default function GoogleReturn() {
  const [error, setError] = useState('');
  const [after, setAfter] = useState<Record<string, string> | undefined>();

  useEffect(() => {
    if (Platform.OS !== 'web') {
      if (router.canGoBack()) router.back();
      else router.replace('/');
      return;
    }
    const url = googleReturnUrl() ?? window.location.href;
    if (!isGoogleReturn(url)) return void router.replace('/onboarding/signin');
    // The session is in the address; move the router to the bare one so it isn't left showing.
    if (window.location.hash || window.location.search) router.replace('/onboarding/auth');
    let live = true;
    finishGoogleOnce(url).then(async (result) => {
      const next = takeGoogleAfter();
      if (!live) return;
      setAfter(next);
      if (!result.ok) return setError(result.message);
      await afterSignIn({ returning: next?.returning, claim: next?.claim, by: 'google' });
    });
    return () => {
      live = false;
    };
  }, []);

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.middle}>
        <Mark size={56} />
        <AppText font="display" size={22} lineHeight={28} align="center">
          {error ? 'That didn’t work' : 'Signing you in…'}
        </AppText>
        <AppText size={15} lineHeight={22} color={colors.muted} align="center">
          {error || 'Opening your business.'}
        </AppText>
        {error ? (
          <SecondaryButton label="Try again" onPress={() => router.replace({ pathname: '/onboarding/signin', params: after ?? {} })} style={styles.again} />
        ) : null}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.lokta },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 32 },
  again: { marginTop: 14, alignSelf: 'stretch' },
});
