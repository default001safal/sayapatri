/**
 * Sayapatri design tokens, taken from the approved canvas.
 * Mostly white and ink, warm lokta-paper surfaces, and one accent: sindoor red.
 * Sayapatri orange appears only in the flower itself.
 */

export const colors = {
  white: '#FFFFFF',
  /** Kajal: all text. */
  ink: '#1F1A17',
  muted: '#6B5E57',
  placeholder: '#8A7D75',
  /** Lokta: Nepali handmade paper. Soft surfaces and the onboarding background. */
  lokta: '#F7F2EA',
  loktaDeep: '#EDE3D2',
  /** Sindoor: the tika, your lagan dates, and the one main action on a screen. */
  sindoor: '#A51C24',
  sindoorPressed: '#7E151B',
  marigold: '#E9A23B',
  marigoldDeep: '#D47F16',
  /** Selected calendar day and the budget hint. */
  tint: '#FCF1DC',
  /** Pote green: free. */
  green: '#1E6B4F',
  greenBg: '#E3F0E9',
  bookedBg: '#F3EFEA',
  line: '#ECE4D8',
  lineStrong: '#DDD3C6',
  lineWarm: '#E4D9C8',
  lineSoft: '#F0E8DC',
  chipBorder: '#E6DCCB',
  unselectedBg: 'rgba(255, 255, 255, 0.55)',
  unselectedBorder: '#E2D6C3',
  /** Your own message in Mala. */
  bubble: '#EFE6D8',
  /** Text on the lokta lagan card. */
  paperInk: '#2B211A',
  paperMuted: '#6E5A45',
  paperDash: '#C9B48F',
  webBackdrop: '#E9E2D8',
} as const;

/**
 * Fraunces for English headings, Figtree for English text and UI,
 * Eczar for Devanagari display (wordmark, dates, the red Nepali lines), Mukta for Nepali body text.
 */
export const fonts = {
  body: {
    regular: 'Figtree_400Regular',
    medium: 'Figtree_500Medium',
    semibold: 'Figtree_600SemiBold',
    bold: 'Figtree_700Bold',
  },
  display: {
    regular: 'Fraunces_600SemiBold',
    medium: 'Fraunces_600SemiBold',
    semibold: 'Fraunces_600SemiBold',
    bold: 'Fraunces_600SemiBold',
  },
  ne: {
    regular: 'Eczar_500Medium',
    medium: 'Eczar_500Medium',
    semibold: 'Eczar_600SemiBold',
    bold: 'Eczar_600SemiBold',
  },
  neBody: {
    regular: 'Mukta_400Regular',
    medium: 'Mukta_500Medium',
    semibold: 'Mukta_600SemiBold',
    bold: 'Mukta_700Bold',
  },
} as const;

export type FontFamily = keyof typeof fonts;
export type FontWeight = keyof typeof fonts.body;

export const radius = {
  sm: 12,
  md: 14,
  lg: 16,
  xl: 20,
  pill: 999,
} as const;

export const layout = {
  gutter: 20,
  /** Minimum touch target. */
  touch: 44,
  /** Width of the centred app column when running in a desktop browser. */
  webMaxWidth: 430,
} as const;
