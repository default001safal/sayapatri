/**
 * SAMPLE ONLY — wedding saait (auspicious days) as a patro would list them.
 * Falgun 2083 matches the canvas; other months get a fixed sample so the calendar shows something.
 * Replace with a real patro feed before launch.
 */
const WEDDING_MONTHS = new Set([1, 2, 8, 10, 11]); // Baisakh, Jestha, Mangsir, Magh, Falgun

export function saaitDays(year: number, month: number): number[] {
  if (year === 2083 && month === 11) return [3, 9, 14, 17, 21, 24];
  if (!WEDDING_MONTHS.has(month)) return [];
  const days: number[] = [];
  let seed = year * 31 + month * 7;
  for (let d = 2; d <= 28; d += 3 + (seed % 3)) {
    seed = (seed * 16807) % 2147483647;
    if (seed % 5 < 3) days.push(d);
  }
  return days;
}
