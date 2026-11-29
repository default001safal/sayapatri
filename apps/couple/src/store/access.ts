import { create } from 'zustand';

/**
 * What the person holding this phone can do on the wedding they're planning. Set from their row
 * in the member list (store/family.ts); everyone who starts a plan is the couple. Kept apart from
 * the family store so the planner can check it without importing the family.
 *
 *   couple  books, pays, changes the wedding and invites people
 *   book    books and pays too (for a partner or whoever handles money)
 *   plan    likes vendors, asks them, votes and messages; the couple books
 *   look    sees the plan, nothing else
 */
export type Access = 'couple' | 'book' | 'plan' | 'look';

type AccessState = {
  access: Access;
  /** Budget and payments: always for the couple, for others only if the couple switched it on. */
  seesMoney: boolean;
  /** Who to ask, in words: "Aasha and Rohan". */
  couple: string;
};

export const useAccessStore = create<AccessState>(() => ({ access: 'couple', seesMoney: true, couple: 'the couple' }));

export const canPlan = (a: Access) => a !== 'look';
export const canBook = (a: Access) => a === 'couple' || a === 'book';

/** What this phone's person can do, for screens. */
export function useAccess() {
  const { access, seesMoney, couple } = useAccessStore();
  return { access, seesMoney, couple, isCouple: access === 'couple', canPlan: canPlan(access), canBook: canBook(access) };
}

/** For actions outside React: null if allowed, else the reason, said kindly. */
export function refusal(need: 'plan' | 'book' | 'couple'): string | null {
  const { access, couple } = useAccessStore.getState();
  if (need === 'plan' && !canPlan(access)) return `You’re here to look. Ask ${couple} if you’d like to plan too.`;
  if (need === 'book' && !canBook(access)) return `${couple} book and pay. Share it in the family chat and they’ll take it from there.`;
  if (need === 'couple' && access !== 'couple') return `Only ${couple} change the wedding details.`;
  return null;
}
