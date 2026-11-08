import { Stack } from 'expo-router';

import { colors } from '@/theme/tokens';

/** Welcome, what you do, show us your work, then your phone. */
export default function OnboardingLayout() {
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.lokta } }} />;
}
