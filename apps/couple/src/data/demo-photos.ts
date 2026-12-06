/**
 * SAMPLE ONLY — stock photos for demo content: the sample vendors (in demo builds), the Discover
 * posters and the sample real weddings. From Unsplash, under the Unsplash License; who took each
 * one is in assets/demo/CREDITS.md. A real vendor only ever shows the photos they upload.
 */
export type DemoPhoto =
  | 'lawn' | 'hall' | 'stage' | 'courtyard' | 'lake'
  | 'couple-hands' | 'garlands' | 'ring' | 'couple-red' | 'couple-2'
  | 'mirror' | 'bride' | 'henna' | 'mandap' | 'decor-outdoor'
  | 'feast' | 'puja' | 'baja' | 'cards';

export { WEDDING_ONLY, photoSuits } from '@/data/photo-rules';

export const DEMO_PHOTOS: Record<DemoPhoto, number> = {
  lawn: require('../../assets/demo/lawn.jpg'),
  hall: require('../../assets/demo/hall.jpg'),
  stage: require('../../assets/demo/stage.jpg'),
  courtyard: require('../../assets/demo/courtyard.jpg'),
  lake: require('../../assets/demo/lake.jpg'),
  'couple-hands': require('../../assets/demo/couple-hands.jpg'),
  garlands: require('../../assets/demo/garlands.jpg'),
  ring: require('../../assets/demo/ring.jpg'),
  'couple-red': require('../../assets/demo/couple-red.jpg'),
  'couple-2': require('../../assets/demo/couple-2.jpg'),
  mirror: require('../../assets/demo/mirror.jpg'),
  bride: require('../../assets/demo/bride.jpg'),
  henna: require('../../assets/demo/henna.jpg'),
  mandap: require('../../assets/demo/mandap.jpg'),
  'decor-outdoor': require('../../assets/demo/decor-outdoor.jpg'),
  feast: require('../../assets/demo/feast.jpg'),
  puja: require('../../assets/demo/puja.jpg'),
  baja: require('../../assets/demo/baja.jpg'),
  cards: require('../../assets/demo/cards.jpg'),
};

/** Where the faces are in the portrait photos (0 is the top), so a wide crop keeps them. */
const FOCUS: Partial<Record<DemoPhoto, number>> = { mirror: 25, bride: 30, 'couple-red': 25, garlands: 25, 'couple-hands': 30 };
export const demoFocus = (k: DemoPhoto) => ({ top: `${FOCUS[k] ?? 50}%`, left: '50%' }) as const;

/** What each photo shows, for the gallery caption and screen readers. */
export const DEMO_CAPTIONS: Record<DemoPhoto, string> = {
  lawn: 'The lawn, set for the reception',
  hall: 'The hall, set for 300',
  stage: 'The stage, dressed for the ceremony',
  courtyard: 'An old courtyard in Bhaktapur',
  lake: 'The lake at sunset',
  'couple-hands': 'The couple, hand in hand',
  garlands: 'Newlyweds with their garlands',
  ring: 'The ring, during the ceremony',
  'couple-red': 'The couple, in red',
  'couple-2': 'The couple, after the lagan',
  mirror: 'The bride, before the ceremony',
  bride: 'The bridal look',
  henna: 'Mehendi on both hands',
  mandap: 'The mandap under flowers',
  'decor-outdoor': 'An outdoor ceremony, set and ready',
  feast: 'The bhoj, laid out',
  puja: 'The puja fire',
  baja: 'The baja leading the janti',
  cards: 'Invitations, ready to send',
};

/** The sample vendors' photos in demo builds: their own first, then the rest of their kind of work. */
export const VENDOR_DEMO_PHOTOS: Record<string, DemoPhoto[]> = {
  'garden-lawn': ['lawn', 'decor-outdoor', 'stage'],
  'riverside-palace': ['hall', 'stage'],
  'annapurna-hall': ['stage', 'hall'],
  'heritage-courtyard': ['courtyard'],
  'lakeside-resort': ['lake'],
  'candid-cinematic': ['couple-hands', 'garlands', 'ring', 'couple-red', 'stage'],
  'himal-films': ['garlands', 'couple-2', 'lake'],
  'frames-sujan': ['ring', 'couple-hands', 'courtyard'],
  'patan-light': ['couple-red', 'couple-2', 'puja'],
  'bridal-makeup': ['mirror', 'bride'],
  'glow-bridal': ['bride', 'mirror'],
  'henna-studio': ['henna'],
  'mandap-floral': ['mandap', 'decor-outdoor'],
  'phool-decor': ['decor-outdoor', 'mandap', 'stage'],
  'newari-feast': ['feast'],
  'vedic-pandit': ['puja'],
  'panche-baja': ['baja'],
  'lokta-press': ['cards'],
  'dhaka-ink': ['cards'],
  'ganesh-jyotish': ['puja'],
  'sayapatri-phool': ['puja', 'garlands'],
  'ason-phool': ['garlands', 'puja'],
  'pandit-ramesh': ['puja', 'courtyard'],
  'pandit-hari': ['courtyard', 'puja'],
  'himal-lens': ['lake', 'couple-2', 'stage'],
  'sabina-bridal': ['bride', 'mirror'],
  'london-mehendi': ['henna'],
  'nimto-motion': ['cards'],
  'koseli-house': ['cards'],
  'sangeet-steps': ['stage'],
};
