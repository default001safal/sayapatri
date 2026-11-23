/**
 * Sayapatri design tokens, taken from the approved canvas.
 * Mostly white and ink, warm lokta-paper surfaces, and one accent: sindoor red.
 * Sayapatri orange appears only in the flower itself.
 */

const baseColors = {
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
  line: '#EEE6DA',
  lineStrong: '#E2D8CA',
  lineWarm: '#E4D9C8',
  lineSoft: '#F3EDE4',
  unselectedBg: '#FFFFFF',
  unselectedBorder: '#E9E0D2',
  /** Your own message in Mala. */
  bubble: '#EFE6D8',
  /** Text on the lokta lagan card. */
  paperInk: '#2B211A',
  paperMuted: '#6E5A45',
  paperDash: '#C9B48F',
  webBackdrop: '#E9E2D8',
  /** Behind cards on in-app screens: a breath warmer than white. */
  canvas: '#FAF7F2',
  /** Tonal fill for quiet controls: unselected chips, secondary buttons, icon wells. */
  fill: '#F4EEE5',
  fillPressed: '#EBE3D6',
  /** The active tab's pill and other soft sindoor backgrounds. */
  sindoorSoft: '#FBECEA',
  /** A tika on a selected sindoor chip: marigold, so it shows on the red. */
  tikaOnChip: '#E9A23B',
  /** The one main action on a screen. */
  primary: '#A51C24',
  primaryPressed: '#7E151B',
};

export const colors = baseColors;

/** The festive Home and tab bar from the approved canvas: warm marigold paper, outlined cards, deep maroon. */
export const festive = {
  bg: '#FCF3E4',
  border: '#EBD5B2',
  divider: '#F2E5CF',
  maroon: '#6B0F1A',
  marigold: '#F2A33A',
  ink: '#2A1610',
  heading: '#1F1A17',
  soft: '#4A3A31',
  onMaroon: '#FFF6E8',
  bar: '#FFF6E8',
  barMuted: '#6E5446',
  inboxDot: '#E5781F',
} as const;

/**
 * Soft shadows instead of outlines: cards lift a little off the page. One `boxShadow` string
 * works on Android, iOS and the web build.
 */
export const shadow = {
  card: { boxShadow: "0px 1px 2px rgba(58, 38, 22, 0.05), 0px 6px 18px rgba(58, 38, 22, 0.06)" },
  float: { boxShadow: "0px 2px 10px rgba(58, 38, 22, 0.10)" },
  bar: { boxShadow: "0px -1px 0px rgba(58, 38, 22, 0.05), 0px -8px 24px rgba(58, 38, 22, 0.06)" },
  primary: { boxShadow: "0px 6px 16px rgba(165, 28, 36, 0.24)" },
} as const;

/**
 * Fraunces for English headings, Figtree for English text and UI,
 * Eczar for Devanagari display (wordmark, dates, the red Nepali lines), Mukta for Nepali body text.
 */
export const fonts = {
  body: { regular: "Figtree_400Regular", medium: "Figtree_500Medium", semibold: "Figtree_600SemiBold", bold: "Figtree_700Bold" },
  display: { regular: "Fraunces_600SemiBold", medium: "Fraunces_600SemiBold", semibold: "Fraunces_600SemiBold", bold: "Fraunces_600SemiBold" },
  ne: { regular: "Eczar_500Medium", medium: "Eczar_500Medium", semibold: "Eczar_600SemiBold", bold: "Eczar_600SemiBold" },
  /** Space Grotesk: the festive Home and tab bar. */
  grotesk: { regular: "SpaceGrotesk_400Regular", medium: "SpaceGrotesk_500Medium", semibold: "SpaceGrotesk_600SemiBold", bold: "SpaceGrotesk_700Bold" },
  neBody: { regular: "Mukta_400Regular", medium: "Mukta_500Medium", semibold: "Mukta_600SemiBold", bold: "Mukta_700Bold" },
} as const;

export type FontFamily = keyof typeof fonts;
export type FontWeight = keyof typeof fonts.body;

export const radius = { sm: 14, md: 16, lg: 20, xl: 24, pill: 999, button: 999 } as const;

export const layout = {
  gutter: 20,
  /** Minimum touch target. */
  touch: 44,
  /** Width of the centred app column when running in a desktop browser. */
  webMaxWidth: 430,
} as const;
