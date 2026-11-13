import { router } from 'expo-router';
import { useEffect } from 'react';

/**
 * Where Khalti and eSewa hand back to the app (sayapatri://paid). The chat that opened the wallet
 * checks the payment itself; this only makes sure the link never lands on a blank screen.
 */
export default function Paid() {
  useEffect(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, []);
  return null;
}
