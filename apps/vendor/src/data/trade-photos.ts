import type { ImageSource } from 'expo-image';

import type { CategoryId } from '@/data/categories';

/**
 * A photo of the work itself, for a kind of business. Illustrations (see assets/trades/README.md),
 * never shown as a particular vendor's work.
 */
export const TRADE_PHOTO: Partial<Record<CategoryId, ImageSource>> = {
  pandit: require('../../assets/trades/pandit.jpg'),
  astrologer: require('../../assets/trades/pandit.jpg'),
  photo: require('../../assets/trades/pasni.jpg'),
  flowers: require('../../assets/trades/florist.jpg'),
  decor: require('../../assets/trades/florist.jpg'),
  catering: require('../../assets/trades/caterer.jpg'),
  mehendi: require('../../assets/trades/mehendi.jpg'),
  makeup: require('../../assets/trades/makeup.jpg'),
  groom_wear: require('../../assets/trades/tailor.jpg'),
  jewellery: require('../../assets/trades/goldsmith.jpg'),
  cards: require('../../assets/trades/printmaker.jpg'),
  band: require('../../assets/trades/baja.jpg'),
  dj: require('../../assets/trades/sound.jpg'),
};

/** Who the welcome screen shows, in order. */
export const WELCOME_TRADES: CategoryId[] = ['flowers', 'catering', 'pandit', 'band', 'makeup', 'jewellery', 'cards', 'groom_wear', 'dj', 'photo'];
