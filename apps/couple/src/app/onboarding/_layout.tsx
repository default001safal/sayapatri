import { Stack } from 'expo-router';

import { colors } from '@/theme/tokens';

/** Welcome, six questions, sign in, then the plan. */
export default function OnboardingLayout() {
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.lokta } }} />;
}
