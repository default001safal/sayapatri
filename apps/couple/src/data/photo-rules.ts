/**
 * Which stock photographs can stand for which ceremony. Kept apart from the photos themselves so
 * it can be tested without loading any images.
 */
import type { DemoPhoto } from '@/data/demo-photos';

/**
 * The photographs that show a wedding and nothing else: a bride in red or at the mirror, a
 * garlanded couple, the mandap, mehendi hands, the ring, and the outdoor arch with its rows of
 * chairs. Offering one of these to a family planning a pasni or a shraddha would be a small lie,
 * so anything that picks a picture for a ceremony skips them. Everything else carries no wedding of
 * its own — the baja players in the street, the Bhaktapur courtyard, the fire puja, the feast, the
 * lake, the lawn, the hall, the marigold strings.
 */
export const WEDDING_ONLY: DemoPhoto[] = ['bride', 'couple-2', 'couple-hands', 'couple-red', 'decor-outdoor', 'garlands', 'henna', 'mandap', 'mirror', 'ring'];

/** True when this photograph can stand for the ceremony being planned. */
export const photoSuits = (photo: DemoPhoto, kind: string) => kind === 'wedding' || !WEDDING_ONLY.includes(photo);
