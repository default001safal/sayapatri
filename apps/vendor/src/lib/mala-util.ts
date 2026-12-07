/** The parts of Mala for vendors that run without a server or React Native, so they can be tested. */
import { isMostlyNepali, type Lang } from '@/lib/mala-rules';
import { daysInMonth, todayBs, toKey, type DateKey } from '@/lib/bs-calendar';

/** Reply in the language the family last wrote in. */
export const replyLang = (lastCoupleText: string | undefined): Lang => (lastCoupleText && isMostlyNepali(lastCoupleText) ? 'ne' : 'en');

/** A day Mala heard as booked ("Falgun 12"), as the next such date on the calendar. Null if it doesn't exist. */
export function nextDate(month: number, day: number, today = todayBs()): DateKey | null {
  let year = today.year;
  if (month < today.month || (month === today.month && day < today.day)) year += 1;
  if (day > daysInMonth(year, month)) return null;
  return toKey({ year, month, day });
}
