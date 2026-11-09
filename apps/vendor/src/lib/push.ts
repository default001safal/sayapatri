/**
 * Push notifications on the device. The database writes them (see the platform migration) and
 * the notify function sends them; here we ask permission, hand the device's token to the
 * database, and open the right conversation when one is tapped.
 */
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import { registerDevice } from '@/data/api';
import { DEMO } from '@/lib/mode';

// A notification that arrives while the app is open still shows; the toast from data/sync.ts
// covers the in-app side.
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

/**
 * Ask once there's a reason to — a wedding saved, vendors about to reply — not on first launch.
 * Quietly does nothing in demo mode, on the web, in a simulator, or before the app has an EAS
 * project id (push tokens are issued per project; see eas.json).
 */
export async function registerForPush(): Promise<void> {
  if (DEMO || Platform.OS === 'web' || !Device.isDevice) return;
  const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  if (!projectId) return;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', { name: 'Sayapatri', importance: AndroidImportance.HIGH });
  }
  const current = await Notifications.getPermissionsAsync();
  const status = current.status === 'granted' ? current.status : (await Notifications.requestPermissionsAsync()).status;
  if (status !== 'granted') return;
  const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  await registerDevice(token, Platform.OS === 'ios' ? 'ios' : 'android');
}

/** Calls `open` with the notification's data when the vendor taps one. */
export function onNotificationTap(open: (data: Record<string, unknown>) => void): () => void {
  if (Platform.OS === 'web') return () => {};
  const sub = Notifications.addNotificationResponseReceivedListener((response) =>
    open((response.notification.request.content.data ?? {}) as Record<string, unknown>),
  );
  return () => sub.remove();
}
