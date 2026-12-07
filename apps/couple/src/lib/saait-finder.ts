// What the saait finder needs from the calendar and the patro, in one place.
import { saaitDays } from '@/lib/saait';

export { addMonths, BS_MONTHS, monthLabel } from '@/lib/bs-calendar';

/** How many lagan days a year's published list has: 0 until the patro is out. */
export const saaitCount = (year: number) => Array.from({ length: 12 }, (_, i) => saaitDays(year, i + 1).length).reduce((a, b) => a + b, 0);
