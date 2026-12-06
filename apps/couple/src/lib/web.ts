import { Platform, useWindowDimensions } from 'react-native';

import { layout } from '@/theme/tokens';

/**
 * A browser window wide enough to stop pretending to be a phone. Below this the app is the app;
 * at or above it the vendor gets a desktop layout — nav down the side, the page across the width.
 *
 * 1000 is where a sidebar and a readable column both fit without squeezing either.
 */
export const WIDE = 1000;

export const isWeb = Platform.OS === 'web';

/**
 * True when this is a desktop browser window. Static export renders every screen in Node first,
 * where there is no window; it reports a phone there and the browser corrects it on the first
 * paint, so the small layout is always what a cold page falls back to.
 */
export function useWide() {
  const { width } = useWindowDimensions();
  return isWeb && width >= WIDE;
}

/** Two columns' worth of room: for a screen that puts a list beside what it opens. */
export function useVeryWide() {
  const { width } = useWindowDimensions();
  return isWeb && width >= 1240;
}

/**
 * Keeps a page's content to a readable column however wide the window is. Harmless on a phone,
 * where the screen is narrower than the column anyway, so screens can apply it unconditionally.
 */
export const page = { width: '100%', maxWidth: layout.webColumn, alignSelf: 'center' } as const;

/** For a screen that puts two columns side by side: wider than a column of text wants to be. */
export const wideColumn = { width: '100%', maxWidth: 1120, alignSelf: 'center' } as const;
