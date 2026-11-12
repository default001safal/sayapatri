/** A price line: label, amount in rupees, and what it's per. */
export type Price = { label: string; amount: number; unit?: string };

/** Groups digits the way Nepal and India do: 1,50,000 rather than 150,000. */
export function groupLakh(amount: number): string {
  const digits = Math.round(amount).toString();
  if (digits.length <= 3) return digits;
  const lastThree = digits.slice(-3);
  let rest = digits.slice(0, -3);
  const groups: string[] = [];
  while (rest.length > 2) {
    groups.unshift(rest.slice(-2));
    rest = rest.slice(0, -2);
  }
  if (rest) groups.unshift(rest);
  return `${groups.join(',')},${lastThree}`;
}

export const formatNpr = (amount: number) => `Rs\u00A0${groupLakh(amount)}`;

/** "From Rs 1,800 / plate" */
export function fromPrice(price: Price): string {
  return `From ${formatNpr(price.amount)}${price.unit ? ` / ${price.unit}` : ''}`;
}

/** "Rs 4,000 / person" */
export function priceValue(price: Price): string {
  return `${formatNpr(price.amount)}${price.unit ? ` / ${price.unit}` : ''}`;
}

const NUMBER_WORDS = [
  'zero',
  'one',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
  'ten',
];

export const numberWord = (n: number) => NUMBER_WORDS[n] ?? String(n);

export const plural = (n: number, one: string, many = `${one}s`) => (n === 1 ? one : many);

/** "A, B and C" */
export function joinList(items: string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

/** An invite code as they type it: "k7qm29xd" → "K7QM-29XD". */
export const formatInvite = (t: string) => {
  const c = t.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
  return c.length > 4 ? `${c.slice(0, 4)}-${c.slice(4)}` : c;
};
