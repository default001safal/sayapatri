/**
 * Sayapatri design tokens, taken from the approved canvas.
 * Warm marigold paper, white outlined cards, Space Grotesk, and one accent: sindoor red.
 * Sayapatri orange appears only in the flower itself.
 */

const baseColors = {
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
  /** Selected calendar day and the budget hint. */
  tint: '#FCF1DC',
  /** Pote green: free. */
  green: '#1E6B4F',
  greenBg: '#E3F0E9',
  bookedBg: '#F3EFEA',
  line: '#EBD5B2',
  lineStrong: '#EBD5B2',
  lineWarm: '#EBD5B2',
  lineSoft: '#F2E5CF',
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
  /** Tonal fill for quiet controls: unselected chips, secondary buttons, icon wells. */
  fill: '#F7E9D2',
  fillPressed: '#F0DDBF',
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
  /** The pale back petals of the lotus around each lagan date. */
  petal: '#FBE3B8',
  /** Star ratings: a deep marigold that still reads on white. */
  gold: '#B5650D',
  ink: '#2A1610',
  heading: '#1F1A17',
  soft: '#4A3A31',
  onMaroon: '#FFF6E8',
  bar: '#FFF6E8',
  barMuted: '#6E5446',
  inboxDot: '#E5781F',
} as const;

/**
 * Thin warm outlines instead of shadows, as on the festive canvas. A zero-blur spread shadow
 * draws the outline without changing any layout, on Android, iOS and the web build.
 */
const OUTLINE = { boxShadow: "0px 0px 0px 1.5px #EBD5B2" };
export const shadow = {
  card: OUTLINE,
  float: OUTLINE,
  bar: { boxShadow: "0px -1.5px 0px #EBD5B2" },
  /** A soft warm lift, no outline, for things on Home you tap: the Explore tiles and the Mala line. */
  lift: { boxShadow: "0px 8px 20px -6px rgba(107, 15, 26, 0.22), 0px 1px 3px rgba(107, 15, 26, 0.10)" },
  /** The same, pressed in: it settles closer to the page. */
  liftPressed: { boxShadow: "0px 3px 8px -3px rgba(107, 15, 26, 0.18), 0px 1px 2px rgba(107, 15, 26, 0.08)" },
} as const;

/**
 * Space Grotesk for all English, headings in bold.
 * Eczar for Devanagari display (wordmark, dates, the red Nepali lines), Mukta for Nepali body text.
 */
export const fonts = {
  body: { regular: "SpaceGrotesk_400Regular", medium: "SpaceGrotesk_500Medium", semibold: "SpaceGrotesk_600SemiBold", bold: "SpaceGrotesk_700Bold" },
  display: { regular: "SpaceGrotesk_700Bold", medium: "SpaceGrotesk_700Bold", semibold: "SpaceGrotesk_700Bold", bold: "SpaceGrotesk_700Bold" },
  ne: { regular: "Eczar_500Medium", medium: "Eczar_500Medium", semibold: "Eczar_600SemiBold", bold: "Eczar_600SemiBold" },
  neBody: { regular: "Mukta_400Regular", medium: "Mukta_500Medium", semibold: "Mukta_600SemiBold", bold: "Mukta_700Bold" },
} as const;

export type FontFamily = keyof typeof fonts;
export type FontWeight = keyof typeof fonts.body;

export const radius = { md: 16, lg: 20, xl: 24, pill: 999, button: 999 } as const;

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
