import { Platform, Share } from 'react-native';

import { dateLabel } from '@/lib/bs-calendar';
import { coupleName, type CoupleRequest } from '@/store/business';

const cell = (v: unknown) => {
  const s = v === undefined || v === null ? '' : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** Every family who asked, as a spreadsheet: theirs to keep, whatever happens to Sayapatri. */
export function requestsCsv(requests: CoupleRequest[]): string {
  const head = ['Date (BS)', 'Date', 'Family', 'Ceremony', 'Guests', 'City', 'Budget', 'Status', 'Quote (Rs)', 'Asked'];
  const rows = requests.map((r) => [
    r.dateKey, dateLabel(r.dateKey), coupleName(r.couple), r.eventLabel || 'Wedding', r.guests, r.city, r.budget, r.status, r.quote?.total ?? '', r.time,
  ]);
  return [head, ...rows].map((r) => r.map(cell).join(',')).join('\n');
}

/** A download on the web; the share sheet on a phone, so it can go to Drive, email or WhatsApp. */
export async function exportCsv(name: string, csv: string) {
  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    const url = URL.createObjectURL(new Blob([`﻿${csv}`], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${name}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    return;
  }
  await Share.share({ title: name, message: csv });
}
