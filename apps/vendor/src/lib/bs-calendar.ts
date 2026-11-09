/**
 * Bikram Sambat (BS) calendar helpers.
 *
 * Nepali weddings are planned in BS — pandits give lagan dates like "Falgun 14, 2083" —
 * so the whole app stores dates in BS and only converts to the Gregorian (AD) calendar for labels.
 * Month lengths change from year to year, so they come from the nepali-date-converter tables
 * (BS 2000–2090) rather than being calculated.
 */
import NepaliDate from 'nepali-date-converter';

export const BS_MONTHS = [
  'Baisakh',
  'Jestha',
  'Asar',
  'Shrawan',
  'Bhadra',
  'Ashwin',
  'Kartik',
  'Mangsir',
  'Poush',
  'Magh',
  'Falgun',
  'Chaitra',
] as const;

export const WEEKDAYS_MIN = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'] as const;
export const WEEKDAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
export const WEEKDAYS_LONG = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

const AD_MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

/** A Bikram Sambat date. `month` runs 1–12 (1 = Baisakh). */
export type BsDate = { year: number; month: number; day: number };

/** A BS date as `YYYY-MM-DD`. Zero-padded, so plain string sorting is date order. */
export type DateKey = string;

export const BS_YEAR_RANGE = { min: 2000, max: 2090 } as const;

const pad = (n: number) => String(n).padStart(2, '0');

export function toKey({ year, month, day }: BsDate): DateKey {
  return `${year}-${pad(month)}-${pad(day)}`;
}

export function fromKey(key: DateKey): BsDate {
  const [year, month, day] = key.split('-').map(Number);
  return { year, month, day };
}

const monthLengths = new Map<string, number>();

/**
 * BS months are 29–32 days and vary by year. The library's table is exported differently by its
 * ESM and CommonJS builds, so instead of reading it we ask the library for the last valid day.
 */
export function daysInMonth(year: number, month: number): number {
  const id = `${year}-${month}`;
  const cached = monthLengths.get(id);
  if (cached) return cached;
  let length = 29;
  for (let day = 32; day >= 29; day--) {
    try {
      const d = new NepaliDate(year, month - 1, day);
      if (d.getYear() === year && d.getMonth() === month - 1 && d.getDate() === day) {
        length = day;
        break;
      }
    } catch {
      // Not a valid day in this month; try the one before.
    }
  }
  monthLengths.set(id, length);
  return length;
}

function toNepaliDate({ year, month, day }: BsDate) {
  return new NepaliDate(year, month - 1, day);
}

/** 0 = Sunday … 6 = Saturday. */
export function weekdayOf(date: BsDate): number {
  return toNepaliDate(date).getDay();
}

export function toAD(date: BsDate): Date {
  return toNepaliDate(date).toJsDate();
}

export function todayBs(): BsDate {
  const now = new NepaliDate();
  return { year: now.getYear(), month: now.getMonth() + 1, day: now.getDate() };
}

export function addMonths(year: number, month: number, delta: number) {
  const index = year * 12 + (month - 1) + delta;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

export function isMonthInRange(year: number, month: number) {
  return year >= BS_YEAR_RANGE.min && year <= BS_YEAR_RANGE.max && month >= 1 && month <= 12;
}

export const monthName = (month: number) => BS_MONTHS[month - 1];

export const monthLabel = (year: number, month: number) => `${monthName(month)} ${year}`;

/** "Feb – Mar 2027": the Gregorian months a BS month spans. */
export function adRangeLabel(year: number, month: number): string {
  const start = toAD({ year, month, day: 1 });
  const end = toAD({ year, month, day: daysInMonth(year, month) });
  const from = AD_MONTHS_SHORT[start.getMonth()];
  const to = AD_MONTHS_SHORT[end.getMonth()];
  if (start.getFullYear() !== end.getFullYear()) {
    return `${from} ${start.getFullYear()} – ${to} ${end.getFullYear()}`;
  }
  return from === to ? `${from} ${end.getFullYear()}` : `${from} – ${to} ${end.getFullYear()}`;
}

/** "Falgun 14" */
export function dateLabel(key: DateKey): string {
  const { month, day } = fromKey(key);
  return `${monthName(month)} ${day}`;
}

export const weekdayShort = (key: DateKey) => WEEKDAYS_SHORT[weekdayOf(fromKey(key))];
export const weekdayLong = (key: DateKey) => WEEKDAYS_LONG[weekdayOf(fromKey(key))];

/**
 * "Falgun 9, 14, 21", or "Magh 28 · Falgun 9" when the dates span months.
 * With more than `max` dates the rest are summarised as "+2".
 */
export function datesSummary(keys: DateKey[], max = 3): string {
  const sorted = [...keys].sort();
  const shown = sorted.slice(0, max);
  const groups: { year: number; month: number; days: number[] }[] = [];
  for (const key of shown) {
    const { year, month, day } = fromKey(key);
    const last = groups[groups.length - 1];
    if (last && last.year === year && last.month === month) {
      last.days.push(day);
    } else {
      groups.push({ year, month, days: [day] });
    }
  }
  const text = groups.map((g) => `${monthName(g.month)} ${g.days.join(', ')}`).join(' · ');
  const hidden = sorted.length - shown.length;
  return hidden > 0 ? `${text} +${hidden}` : text;
}

/** Month names as they are written in the patro. */
export const BS_MONTHS_NE = [
  'बैशाख',
  'जेठ',
  'असार',
  'साउन',
  'भदौ',
  'असोज',
  'कात्तिक',
  'मंसिर',
  'पुस',
  'माघ',
  'फागुन',
  'चैत',
] as const;

const NE_DIGITS = ['०', '१', '२', '३', '४', '५', '६', '७', '८', '९'];

/** 14 → "१४" */
export const toNepaliDigits = (n: number | string) =>
  String(n).replace(/[0-9]/g, (d) => NE_DIGITS[Number(d)]);

/** "फागुन २०८३" */
export const monthLabelNe = (year: number, month: number) =>
  `${BS_MONTHS_NE[month - 1]} ${toNepaliDigits(year)}`;

/** "Feb 21" — the Gregorian date beside a lagan date. */
export function adShort(key: DateKey): string {
  const d = toAD(fromKey(key));
  return `${AD_MONTHS_SHORT[d.getMonth()]} ${d.getDate()}`;
}

/** The small Gregorian number under a calendar day: "21", or "Mar 1" on the first of a month. */
export function adDayLabel(date: BsDate): string {
  const d = toAD(date);
  return d.getDate() === 1 ? `${AD_MONTHS_SHORT[d.getMonth()]} 1` : String(d.getDate());
}

/** True for days before today, which can't be picked. */
export function isPast(date: BsDate): boolean {
  return toKey(date) < toKey(todayBs());
}

/** "Falgun 9, 14 and 21" (or "Magh 28 and Falgun 9" across months). */
export function datesSentence(keys: DateKey[]): string {
  const groups: { month: number; days: number[] }[] = [];
  for (const key of [...keys].sort()) {
    const { month, day } = fromKey(key);
    const last = groups[groups.length - 1];
    if (last && last.month === month) last.days.push(day);
    else groups.push({ month, days: [day] });
  }
  const join = (items: string[]) =>
    items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
  if (groups.length === 1) return `${monthName(groups[0].month)} ${join(groups[0].days.map(String))}`;
  return join(groups.map((g) => `${monthName(g.month)} ${g.days.join(', ')}`));
}

/** The BS date `n` days after another (n may be negative). */
export function addDaysBs(date: BsDate, n: number): BsDate {
  const ad = toAD(date);
  ad.setDate(ad.getDate() + n);
  const d = new NepaliDate(ad);
  return { year: d.getYear(), month: d.getMonth() + 1, day: d.getDate() };
}

/** The BS date of a Gregorian one. */
export function fromAD(d: Date): BsDate {
  const n = new NepaliDate(d);
  return { year: n.getYear(), month: n.getMonth() + 1, day: n.getDate() };
}

const AD_WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const AD_MONTHS_LONG = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** "Sat, Jan 9, 2027": how a date abroad is said. */
export function adLongLabel(key: DateKey): string {
  const d = toAD(fromKey(key));
  return `${AD_WEEKDAYS[d.getDay()]}, ${AD_MONTHS_LONG[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
}
/** "Jan 9": short form for chips. */
export function adChipLabel(key: DateKey): string {
  const d = toAD(fromKey(key));
  return `${AD_MONTHS_LONG[d.getMonth()]} ${d.getDate()}`;
}
