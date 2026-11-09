// Bikram Sambat date keys ('2083-11-16') and the labels people actually say ("Falgun 16").
// Kept here so the function doesn't depend on the apps.

export const BS_MONTHS = [
  'Baisakh', 'Jestha', 'Asar', 'Shrawan', 'Bhadra', 'Ashwin',
  'Kartik', 'Mangsir', 'Poush', 'Magh', 'Falgun', 'Chaitra',
];

export function label(dateBs: string): string {
  const [, month, day] = dateBs.split('-').map(Number);
  return `${BS_MONTHS[(month ?? 1) - 1] ?? ''} ${day ?? ''}`.trim();
}

/**
 * The lagan date the couple means: "Falgun 20", or a bare "the 20th". Returns undefined when
 * they didn't name one, and the caller falls back to the date already on screen.
 */
export function findDate(text: string, laganKeys: string[]): string | undefined {
  const lower = text.toLowerCase();
  for (const key of laganKeys) {
    const [, month, day] = key.split('-').map(Number);
    const name = (BS_MONTHS[(month ?? 1) - 1] ?? '').toLowerCase();
    if (name && new RegExp(`${name}\\s*${day}\\b`).test(lower)) return key;
  }
  for (const key of laganKeys) {
    const day = Number(key.split('-')[2]);
    if (new RegExp(`\\b${day}(st|nd|rd|th)?\\b`).test(lower)) return key;
  }
  return undefined;
}
