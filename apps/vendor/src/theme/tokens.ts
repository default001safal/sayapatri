/**
 * Sayapatri design tokens, the same festive look as the couple app:
 * warm marigold paper, white outlined cards, Space Grotesk, and one accent: sindoor red.
 */

export const colors = {
  white: '#FFFFFF',
  /** Kajal: all text. */
  ink: '#1F1A17',
  muted: '#6B5E57',
  placeholder: '#8A7D75',
  /** Lokta: Nepali handmade paper. Soft surfaces and the onboarding background. */
  lokta: '#FCF3E4',
  loktaDeep: '#F2E5CF',
  /** Sindoor: the tika, your lagan dates, and the one main action on a screen. */
  sindoor: '#A51C24',
  sindoorPressed: '#7E151B',
  marigold: '#E9A23B',
  marigoldDeep: '#D47F16',
  /** Banners, hints and held days: a pale marigold wash that shows on the paper. */
  tint: '#FBE7C6',
  /** Tonal groups on the page: a shade deeper than the paper. */
  fill: '#F7E9D2',
  /** Pote green: free. */
  green: '#1E6B4F',
  greenBg: '#E3F0E9',
  bookedBg: '#F3EFEA',
  line: '#EBD5B2',
  lineStrong: '#EBD5B2',
  lineWarm: '#EBD5B2',
  lineSoft: '#F2E5CF',
  chipBorder: '#EBD5B2',
  unselectedBg: '#FFFFFF',
  unselectedBorder: '#EBD5B2',
  /** Your own message in Mala. */
  bubble: '#F7E9D2',
  /** Text inside outlined cards. */
  paperInk: '#2A1610',
  paperMuted: '#6B5E57',
  paperDash: '#EBD5B2',
  webBackdrop: '#EFE2CC',
  /** Behind every screen: warm marigold paper. */
  canvas: '#FCF3E4',
  /** A tika on a selected sindoor chip: marigold, so it shows on the red. */
  tikaOnChip: '#E9A23B',
} as const;

/** The tab bar and a few accents, as in the couple app. */
export const festive = {
  maroon: '#6B0F1A',
  marigold: '#F2A33A',
  border: '#EBD5B2',
  bar: '#FFF6E8',
  barMuted: '#6E5446',
} as const;

/**
 * Space Grotesk for all English, headings in bold.
 * Eczar for Devanagari display (wordmark, dates, the red Nepali lines), Mukta for Nepali body text.
 */
export const fonts = {
  body: {
    regular: 'SpaceGrotesk_400Regular',
    medium: 'SpaceGrotesk_500Medium',
    semibold: 'SpaceGrotesk_600SemiBold',
    bold: 'SpaceGrotesk_700Bold',
  },
  display: {
    regular: 'SpaceGrotesk_700Bold',
    medium: 'SpaceGrotesk_700Bold',
    semibold: 'SpaceGrotesk_700Bold',
    bold: 'SpaceGrotesk_700Bold',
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
  /** The whole desktop layout: nav down the side and the page beside it. */
  webWideMaxWidth: 1360,
  /** A column of text or cards stays readable; the page around it can be wider. */
  webColumn: 860,
} as const;
