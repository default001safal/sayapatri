import type { Price } from '@/data/vendors';
import { money } from '@/data/world';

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

/** Any amount in its currency: "Rs 5,40,000", "$1,200". */
export const formatMoney = (amount: number, currency = 'NPR') => money(amount, currency);

const unitWord = (unit?: string) => (unit === 'piece' ? 'piece' : unit);

/** "From Rs 1,800 / plate" */
export function fromPrice(price: Price, currency = 'NPR'): string {
  return `From ${money(price.amount, currency)}${price.unit ? ` / ${unitWord(price.unit)}` : ''}`;
}

/** "Rs 4,000 / person", "$60 / person" */
export function priceValue(price: Price, currency = 'NPR'): string {
  return `${money(price.amount, currency)}${price.unit ? ` / ${unitWord(price.unit)}` : ''}`;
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
