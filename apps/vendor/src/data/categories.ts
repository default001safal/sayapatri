import type { IconName } from '@/components/Icon';

export type CategoryId = 'venue' | 'photo' | 'makeup' | 'mehendi' | 'catering' | 'decor' | 'pandit' | 'band';

/** The eight kinds of wedding business, with their icons and Nepali names (same as the couple app). */
export const CATEGORIES: { id: CategoryId; label: string; ne: string; icon: IconName; unit: 'plate' | 'day' | 'event' }[] = [
  { id: 'venue', label: 'Venue', ne: 'विवाह स्थल', icon: 'china-temple', unit: 'plate' },
  { id: 'photo', label: 'Photo & video', ne: 'फोटो र भिडियो', icon: 'camera-01', unit: 'day' },
  { id: 'makeup', label: 'Makeup', ne: 'मेकअप', icon: 'makeup', unit: 'event' },
  { id: 'mehendi', label: 'Mehendi', ne: 'मेहन्दी', icon: 'henna-leaf', unit: 'event' },
  { id: 'catering', label: 'Catering', ne: 'खानपान', icon: 'dish-01', unit: 'plate' },
  { id: 'decor', label: 'Decor', ne: 'सजावट', icon: 'flower', unit: 'event' },
  { id: 'pandit', label: 'Pandit', ne: 'पण्डित', icon: 'diyo', unit: 'event' },
  { id: 'band', label: 'Panche baja', ne: 'पञ्चे बाजा', icon: 'drum', unit: 'event' },
];

export const getCategory = (id: CategoryId) => CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[0];

export const AREAS = ['Kathmandu', 'Lalitpur', 'Bhaktapur', 'Pokhara', 'Chitwan', 'Butwal', 'Biratnagar', 'Dharan'];
