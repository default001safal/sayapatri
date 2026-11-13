import * as Updates from 'expo-updates';
import { useEffect, useRef } from 'react';

import { useBusiness } from '@/store/business';

/**
 * The installed app keeps itself current: each time it opens it checks for a newer version
 * (published from GitHub on every change to main) and downloads it in the background. When one
 * is ready, it offers a restart rather than waiting for the next launch. Does nothing on the web
 * or in development, where expo-updates is off.
 */
export function useAppUpdates() {
  const showToast = useBusiness((s) => s.showToast);
  const { isUpdatePending } = Updates.useUpdates();
  const told = useRef(false);
  useEffect(() => {
    if (!Updates.isEnabled || !isUpdatePending || told.current) return;
    told.current = true;
    showToast({
      text: 'A new version is ready.',
      icon: 'sparkles',
      action: { label: 'Restart', onPress: () => void Updates.reloadAsync().catch(() => undefined) },
    });
  }, [isUpdatePending, showToast]);
}
