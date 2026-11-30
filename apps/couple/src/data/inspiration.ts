/**
 * The "A little inspiration" cards on Home: a picture, two short lines, and somewhere to go.
 * Editorial, not vendor work — the photographs are the sample stock in assets/demo, under the
 * Unsplash licence, and are never shown as any vendor's own pictures.
 *
 * Each card says which ceremonies it suits, so a shraddha is never offered a cake.
 */
import type { EventKind } from '@/data/events';
import { photoSuits, type DemoPhoto } from '@/data/demo-photos';
import type { CategoryId } from '@/data/vendors';

export type Idea = {
  id: string;
  /** The small pill: AT HOME, BHOJ, OUTDOORS. */
  tag: string;
  /** Two lines, so the card reads like a poster. */
  lines: [string, string];
  photo: DemoPhoto;
  /** What tapping it opens. */
  category: CategoryId;
  /** Which ceremonies it belongs to; left out, it suits them all. */
  events?: EventKind[];
};

export const IDEAS: Idea[] = [
  {
    id: 'at-home', tag: 'AT HOME', lines: ['Small gathering.', 'Full of meaning.'],
    photo: 'puja', category: 'pandit',
  },
  {
    id: 'bhoj', tag: 'BHOJ', lines: ['Newari spread,', 'no fuss.'],
    photo: 'feast', category: 'catering',
  },
  {
    id: 'courtyard', tag: 'OUTDOORS', lines: ['A courtyard,', 'strung with marigold.'],
    photo: 'courtyard', category: 'decor',
    events: ['pasni', 'bratabandha', 'wedding', 'housewarming', 'birthday', 'other'],
  },
  {
    id: 'mandap', tag: 'THE MANDAP', lines: ['Flowers overhead,', 'all day.'],
    photo: 'mandap', category: 'mandap', events: ['wedding'],
  },
  {
    id: 'baja', tag: 'THE JANTI', lines: ['Panche baja,', 'the whole street knows.'],
    photo: 'baja', category: 'band',
    events: ['pasni', 'bratabandha', 'wedding', 'housewarming', 'other'],
  },
  {
    id: 'cards', tag: 'NIMTO', lines: ['Lokta paper,', 'pressed by hand.'],
    photo: 'cards', category: 'cards',
    events: ['pasni', 'bratabandha', 'wedding', 'housewarming', 'birthday', 'puja', 'other'],
  },
  {
    id: 'mehendi', tag: 'MEHENDI', lines: ['Both hands,', 'the night before.'],
    photo: 'henna', category: 'mehendi', events: ['wedding', 'other'],
  },
  {
    id: 'portraits', tag: 'PORTRAITS', lines: ['One photographer,', 'the whole day.'],
    photo: 'couple-hands', category: 'photo',
    events: ['wedding'],
  },
  {
    id: 'portraits-any', tag: 'PORTRAITS', lines: ['One photographer,', 'the whole day.'],
    photo: 'mirror', category: 'photo',
    events: ['pasni', 'bratabandha', 'housewarming', 'birthday', 'puja', 'other'],
  },
];

/** The ideas worth showing for the ceremony being planned, best fit first. */
export function ideasFor(kind: EventKind | undefined, limit = 5): Idea[] {
  // The card has to suit the ceremony, and so does its photograph: no garlanded couple on a pasni.
  const fits = IDEAS.filter((i) => (!kind || !i.events || i.events.includes(kind)) && (!kind || photoSuits(i.photo, kind)));
  // Ones written for this ceremony alone come first; the general ones fill the row.
  const special = fits.filter((i) => i.events && i.events.length <= 3);
  const rest = fits.filter((i) => !special.includes(i));
  return [...special, ...rest].slice(0, limit);
}
