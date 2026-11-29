/**
 * The ceremonies a vendor can work. The couple app has the full model; this is the short version
 * the vendor app needs: the names, and what each kind of business is assumed to do until the
 * vendor says otherwise.
 */
import type { CategoryId } from '@/data/categories';

export type EventKind = 'pasni' | 'bratabandha' | 'wedding' | 'housewarming' | 'birthday' | 'puja' | 'rites' | 'other';

/** In the order couples see them: a life first, then what comes round again. */
export const EVENT_KINDS: { kind: EventKind; label: string; ne: string }[] = [
  { kind: 'pasni', label: 'Pasni', ne: 'पास्नी' },
  { kind: 'bratabandha', label: 'Bratabandha', ne: 'ब्रतबन्ध' },
  { kind: 'wedding', label: 'Wedding', ne: 'बिहे' },
  { kind: 'housewarming', label: 'Housewarming', ne: 'गृहप्रवेश' },
  { kind: 'birthday', label: 'Birthday', ne: 'जन्मदिन' },
  { kind: 'puja', label: 'Puja', ne: 'पूजा' },
  { kind: 'rites', label: 'Ancestral rites', ne: 'श्राद्ध' },
  { kind: 'other', label: 'Something else', ne: 'अरू' },
];

/** What we assume a business does, from the kind of business it is. The vendor can change it. */
export const CATEGORY_EVENTS: Partial<Record<CategoryId, EventKind[]>> = {
  venue: ['pasni', 'bratabandha', 'wedding', 'housewarming', 'birthday', 'puja', 'other'],
  photo: ['pasni', 'bratabandha', 'wedding', 'housewarming', 'birthday', 'other'],
  makeup: ['pasni', 'bratabandha', 'wedding', 'birthday', 'other'],
  mehendi: ['wedding', 'other'],
  catering: ['pasni', 'bratabandha', 'wedding', 'housewarming', 'birthday', 'puja', 'rites', 'other'],
  decor: ['pasni', 'bratabandha', 'wedding', 'housewarming', 'birthday', 'other'],
  pandit: ['pasni', 'bratabandha', 'wedding', 'housewarming', 'puja', 'rites', 'other'],
  band: ['pasni', 'bratabandha', 'wedding', 'housewarming', 'other'],
  planner: ['wedding', 'birthday', 'other'],
  astrologer: ['pasni', 'bratabandha', 'wedding', 'housewarming', 'birthday', 'puja', 'rites', 'other'],
  mandap: ['wedding'],
  flowers: ['pasni', 'bratabandha', 'wedding', 'housewarming', 'birthday', 'puja', 'rites', 'other'],
  bridal_wear: ['wedding'],
  groom_wear: ['wedding'],
  jewellery: ['wedding'],
  cards: ['pasni', 'bratabandha', 'wedding', 'housewarming', 'birthday', 'other'],
  video_invites: ['pasni', 'bratabandha', 'wedding', 'birthday', 'other'],
  gifts: ['pasni', 'bratabandha', 'wedding', 'housewarming', 'birthday', 'other'],
  dj: ['wedding', 'birthday', 'other'],
  singers: ['wedding', 'birthday', 'other'],
  choreography: ['wedding', 'other'],
  emcee: ['wedding', 'birthday', 'other'],
  sweets: ['pasni', 'bratabandha', 'wedding', 'housewarming', 'birthday', 'puja', 'other'],
  photo_booth: ['wedding', 'birthday', 'other'],
  transport: ['wedding', 'other'],
  stays: ['wedding', 'other'],
  reels: ['wedding', 'birthday', 'other'],
};

/** What to tick when a vendor hasn't said yet. */
export const defaultEvents = (category: CategoryId): EventKind[] =>
  CATEGORY_EVENTS[category] ?? EVENT_KINDS.map((e) => e.kind);
