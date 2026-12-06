import type { IconName } from '@/components/Icon';

export type CategoryId =
  | 'venue' | 'photo' | 'makeup' | 'mehendi' | 'catering' | 'decor' | 'pandit' | 'band'
  | 'planner' | 'astrologer' | 'mandap' | 'flowers' | 'bridal_wear' | 'groom_wear' | 'jewellery'
  | 'cards' | 'video_invites' | 'gifts' | 'dj' | 'singers' | 'choreography' | 'emcee' | 'sweets'
  | 'photo_booth' | 'transport' | 'stays' | 'reels';

export type CategoryGroup = 'essentials' | 'rituals' | 'wear' | 'cards' | 'party' | 'more';
/** How a business usually prices: per plate (food), per piece (one per family: cards, gifts), or per wedding. */
export type CategoryUnit = 'plate' | 'piece' | 'event';
export type Category = { id: CategoryId; label: string; ne: string; icon: IconName; unit: CategoryUnit; group: CategoryGroup };

/** Groups, in the order the picker shows them. Same as the couple app. */
export const CATEGORY_GROUPS: { id: CategoryGroup; label: string; ne: string }[] = [
  { id: 'essentials', label: 'The essentials', ne: 'मुख्य' },
  { id: 'rituals', label: 'Rituals', ne: 'संस्कार' },
  { id: 'wear', label: 'What couples wear', ne: 'लुगा र गहना' },
  { id: 'cards', label: 'Cards and gifts', ne: 'निम्तो र कोसेली' },
  { id: 'party', label: 'The party', ne: 'रमाइलो' },
  { id: 'more', label: 'And the rest', ne: 'अरू' },
];

/** Every kind of wedding business, with its icon and Nepali name (same as the couple app). */
export const CATEGORIES: Category[] = [
  { id: 'venue', label: 'Venue', ne: 'पार्टी प्यालेस', icon: 'china-temple', unit: 'plate', group: 'essentials' },
  { id: 'photo', label: 'Photo & video', ne: 'फोटो–भिडियो', icon: 'camera-01', unit: 'event', group: 'essentials' },
  { id: 'makeup', label: 'Makeup', ne: 'मेकअप', icon: 'makeup', unit: 'event', group: 'essentials' },
  { id: 'mehendi', label: 'Mehendi', ne: 'मेहन्दी', icon: 'henna-leaf', unit: 'event', group: 'rituals' },
  { id: 'catering', label: 'Catering', ne: 'क्याटरिङ', icon: 'dish-01', unit: 'plate', group: 'essentials' },
  { id: 'decor', label: 'Decor', ne: 'डेकोरेसन', icon: 'flower', unit: 'event', group: 'essentials' },
  { id: 'pandit', label: 'Pandit', ne: 'पण्डित', icon: 'diyo', unit: 'event', group: 'rituals' },
  { id: 'band', label: 'Panche baja', ne: 'पञ्चे बाजा', icon: 'drum', unit: 'event', group: 'rituals' },
  { id: 'planner', label: 'Wedding planner', ne: 'वेडिङ प्लानर', icon: 'cat-planner', unit: 'event', group: 'essentials' },
  { id: 'astrologer', label: 'Astrologer', ne: 'ज्योतिषी', icon: 'cat-astrologer', unit: 'event', group: 'rituals' },
  { id: 'mandap', label: 'Mandap & tent', ne: 'मण्डप', icon: 'cat-mandap', unit: 'event', group: 'rituals' },
  { id: 'flowers', label: 'Flowers & garlands', ne: 'फूल र माला', icon: 'cat-flowers', unit: 'event', group: 'rituals' },
  { id: 'bridal_wear', label: 'Bridal wear', ne: 'दुलहीको लुगा', icon: 'cat-bridal', unit: 'event', group: 'wear' },
  { id: 'groom_wear', label: 'Daura & suits', ne: 'दौरा–सुरुवाल, सुट', icon: 'cat-groom', unit: 'event', group: 'wear' },
  { id: 'jewellery', label: 'Jewellery', ne: 'गहना', icon: 'cat-jewellery', unit: 'event', group: 'wear' },
  { id: 'cards', label: 'Invitation cards', ne: 'निम्तो कार्ड', icon: 'cat-cards', unit: 'piece', group: 'cards' },
  { id: 'video_invites', label: 'Video invites', ne: 'भिडियो निम्तो', icon: 'cat-video', unit: 'event', group: 'cards' },
  { id: 'gifts', label: 'Return gifts', ne: 'कोसेली', icon: 'cat-gifts', unit: 'piece', group: 'cards' },
  { id: 'dj', label: 'DJ & sound', ne: 'डीजे', icon: 'cat-dj', unit: 'event', group: 'party' },
  { id: 'singers', label: 'Live singers', ne: 'लाइभ गायक', icon: 'cat-singers', unit: 'event', group: 'party' },
  { id: 'choreography', label: 'Sangeet dance', ne: 'कोरियोग्राफी', icon: 'cat-dance', unit: 'event', group: 'party' },
  { id: 'emcee', label: 'Emcee', ne: 'एमसी', icon: 'cat-emcee', unit: 'event', group: 'party' },
  { id: 'sweets', label: 'Cake & mithai', ne: 'मिठाई', icon: 'cat-sweets', unit: 'event', group: 'party' },
  { id: 'photo_booth', label: 'Photo booth', ne: 'फोटो बुथ', icon: 'cat-booth', unit: 'event', group: 'party' },
  { id: 'transport', label: 'Wedding car & doli', ne: 'गाडी र डोली', icon: 'cat-car', unit: 'event', group: 'more' },
  { id: 'stays', label: 'Guest stays', ne: 'पाहुनाको बास', icon: 'cat-stay', unit: 'event', group: 'more' },
  { id: 'reels', label: 'Reels creator', ne: 'रिल्स', icon: 'cat-reels', unit: 'event', group: 'more' },
];

export const getCategory = (id: CategoryId) => CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[0];

/** Cities in Nepal a vendor can be based in: the same twelve couples can pick for their wedding. */
/** The ten launch cities first (lib/launch.ts), then the ones that open after. */
export const AREAS = ['Kathmandu', 'Lalitpur', 'Bhaktapur', 'Pokhara', 'Chitwan', 'Butwal', 'Biratnagar', 'Birgunj', 'Dharan', 'Janakpur', 'Nepalgunj', 'Hetauda', 'Dhangadhi'];

/** Languages a vendor can say they speak. Couples abroad look for Nepali. */
export const LANGUAGES: { id: string; label: string }[] = [
  { id: 'ne', label: 'Nepali' },
  { id: 'en', label: 'English' },
  { id: 'hi', label: 'Hindi' },
  { id: 'new', label: 'Newari' },
  { id: 'mai', label: 'Maithili' },
  { id: 'bho', label: 'Bhojpuri' },
];
