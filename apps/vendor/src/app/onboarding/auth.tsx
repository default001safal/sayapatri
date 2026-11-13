import { router } from 'expo-router';
import { useEffect } from 'react';

/**
 * Where Google hands back to the app after sign-in (the app's own link, /onboarding/auth). The
 * sign-in screen that opened Google finishes the job; this only keeps the link off a blank screen.
 */
export default function GoogleReturn() {
  useEffect(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, []);
  return null;
}
