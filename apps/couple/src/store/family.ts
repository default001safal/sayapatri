/**
 * Co-plan on this phone: who's planning the wedding, invites waiting, people asking to join, the
 * family chat and its votes. Outside demo mode it's a cache of the database (data/sync.ts fills
 * it and keeps it live); actions write through and say why if the database refuses.
 */
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { kv } from '@/lib/storage';

import * as api from '@/data/api';
import {
  inviteMessage, toInvite, type Choice, type FamilyMessage, type Invite, type JoinAsk, type Member, type Notify, type Side, type Vote,
} from '@/data/family';
import type { CategoryId } from '@/data/vendors';
import { DEMO } from '@/lib/mode';
import { track } from '@/lib/track';
import { useAccessStore, type Access } from '@/store/access';
import { usePlanner } from '@/store/planner';

export type NewInvite = { name: string; relation?: string; side?: Side; access: Access; seesMoney: boolean; phone?: string };

/** Joining someone else's plan from onboarding: the code typed, and where it got to. */
export type Joining = { code: string; status: 'entered' | 'asked' | 'declined'; couple?: string; name?: string };

type FamilyState = {
  /** This phone's person. 'me' in demo mode. */
  myId: string;
  members: Member[];
  invites: Invite[];
  asks: JoinAsk[];
  messages: FamilyMessage[];
  votes: Vote[];
  /** When the family chat was last opened (ms), for unread. */
  readAt: number;
  /** The Home ribbon offering to bring the family in, once dismissed. */
  stripDismissed: boolean;
  joining?: Joining;

  hydrate: (patch: Partial<FamilyData>) => void;
  setJoining: (j: Joining | undefined) => void;
  /** Resolves with the invite (to share) or undefined if it didn't save. */
  invite: (i: NewInvite) => Promise<Invite | undefined>;
  resend: (id: string) => Promise<Invite | undefined>;
  cancelInvite: (id: string) => void;
  decide: (askId: string, approve: boolean, change?: { access: Access; seesMoney: boolean }) => Promise<boolean>;
  updateMember: (userId: string, patch: Partial<Pick<Member, 'access' | 'seesMoney' | 'side' | 'name' | 'jobs'>>) => void;
  removeMember: (userId: string) => Promise<boolean>;
  setNotify: (notify: Notify) => void;
  send: (text: string) => void;
  shareVendor: (vendorId: string) => void;
  startVote: (question: string, vendorId: string | undefined, hours: number) => Promise<boolean>;
  castVote: (voteId: string, choice: Choice) => void;
  markRead: () => void;
  dismissStrip: () => void;
  reset: () => void;
};
type FamilyData = { [K in keyof FamilyState as FamilyState[K] extends (...a: never[]) => unknown ? never : K]: FamilyState[K] };

const toast = (text: string) => usePlanner.getState().showToast({ text, icon: 'information-circle' });
const fail = (err: unknown) => toast(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
const now = () => new Date().toISOString();
const later = (ms: number) => new Date(Date.now() + ms).toISOString();
let nextId = 1;
const localId = (p: string) => `${p}-${Date.now()}-${nextId++}`;

/** Demo mode: the couple's own row. Everyone who starts a plan is on it as the couple. */
function demoMe(): Member {
  const p = usePlanner.getState();
  const groom = p.role === 'Groom';
  return {
    id: 'me', name: (groom ? p.groomName : p.brideName) || 'You', relation: p.role, side: groom ? 'groom' : p.role === 'Bride' ? 'bride' : undefined,
    access: 'couple', seesMoney: true, jobs: [], notify: 'all', joinedAt: '2026-11-01T09:00:00Z',
  };
}

const BLANK: FamilyData = { myId: DEMO ? 'me' : '', members: [], invites: [], asks: [], messages: [], votes: [], readAt: 0, stripDismissed: false, joining: undefined };

export const useFamily = create<FamilyState>()(
  persist(
    (set, get) => {
      const weddingId = () => usePlanner.getState().weddingId;
      /** Write to the database; on failure undo and say why. */
      const remote = (write: () => Promise<unknown>, undo?: () => void) => {
        if (DEMO) return;
        write().catch((err) => {
          undo?.();
          fail(err);
        });
      };
      const meName = () => get().members.find((m) => m.id === get().myId)?.name ?? 'You';

      return {
        ...BLANK,

        hydrate: (patch) => set(patch),
        setJoining: (joining) => set({ joining }),

        invite: async (i) => {
          if (DEMO) {
            const inv: Invite = { id: localId('inv'), code: 'SAYA' + String(2345 + get().invites.length), name: i.name, relation: i.relation, side: i.side, access: i.access, seesMoney: i.seesMoney || i.access === 'couple', phone: i.phone, expiresAt: later(7 * 86_400_000), createdBy: get().myId };
            set((s) => ({ invites: [inv, ...s.invites] }));
            simulateDemoJoin(inv);
            return inv;
          }
          const w = weddingId();
          if (!w) return void toast('Save your plan first, then invite people.');
          try {
            const inv = toInvite(await api.createInvite(w, i));
            set((s) => ({ invites: [inv, ...s.invites.filter((x) => x.id !== inv.id)] }));
            track('invite_sent', { access: i.access, money: i.seesMoney, phone: Boolean(i.phone) });
            return inv;
          } catch (err) {
            fail(err);
            return undefined;
          }
        },
        resend: async (id) => {
          const before = get().invites.find((x) => x.id === id);
          if (!before) return undefined;
          if (DEMO) {
            const inv = { ...before, expiresAt: later(7 * 86_400_000) };
            set((s) => ({ invites: s.invites.map((x) => (x.id === id ? inv : x)) }));
            return inv;
          }
          try {
            const inv = toInvite(await api.resendInvite(id));
            set((s) => ({ invites: s.invites.map((x) => (x.id === id ? inv : x)) }));
            return inv;
          } catch (err) {
            fail(err);
            return undefined;
          }
        },
        cancelInvite: (id) => {
          const before = get().invites;
          set({ invites: before.filter((x) => x.id !== id) });
          remote(() => api.cancelInvite(id), () => set({ invites: before }));
        },
        decide: async (askId, approve, change) => {
          const ask = get().asks.find((a) => a.id === askId);
          if (!ask) return false;
          if (!DEMO) {
            try {
              await api.decideJoin(askId, approve);
              const w = weddingId();
              if (approve && change && w && (change.access !== ask.access || change.seesMoney !== ask.seesMoney)) {
                await api.updateMember(w, ask.userId, { access: change.access, seesMoney: change.seesMoney });
              }
            } catch (err) {
              fail(err);
              return false;
            }
          }
          set((s) => ({
            asks: s.asks.filter((a) => a.id !== askId),
            members: approve
              ? [...s.members, { id: ask.userId, name: ask.name, relation: ask.relation, side: ask.side, access: change?.access ?? ask.access, seesMoney: change?.seesMoney ?? ask.seesMoney, jobs: [], notify: 'all', joinedAt: now() }]
              : s.members,
            messages: approve && DEMO ? [...s.messages, { id: localId('act'), kind: 'activity', text: `${ask.name} joined`, at: now() }] : s.messages,
          }));
          return true;
        },
        updateMember: (userId, patch) => {
          const before = get().members;
          set({ members: before.map((m) => (m.id === userId ? { ...m, ...patch, seesMoney: m.access === 'couple' ? true : patch.seesMoney ?? m.seesMoney } : m)) });
          const w = weddingId();
          if (w) remote(() => api.updateMember(w, userId, patch), () => set({ members: before }));
        },
        removeMember: async (userId) => {
          const m = get().members.find((x) => x.id === userId);
          if (!m) return false;
          if (!DEMO) {
            const w = weddingId();
            try {
              if (!w) throw new Error('This plan isn’t saved yet.');
              await (userId === get().myId ? api.leaveWedding(w) : api.removeMember(w, userId));
            } catch (err) {
              fail(err);
              return false;
            }
          }
          set((s) => ({
            members: s.members.filter((x) => x.id !== userId),
            messages: DEMO ? [...s.messages, { id: localId('act'), kind: 'activity', text: `${m.name} ${userId === s.myId ? 'left the plan' : 'was removed from the plan'}`, at: now() }] : s.messages,
          }));
          return true;
        },
        setNotify: (notify) => {
          const before = get().members;
          const myId = get().myId;
          set({ members: before.map((m) => (m.id === myId ? { ...m, notify } : m)) });
          const w = weddingId();
          if (w) remote(() => api.setMyNotify(w, notify), () => set({ members: before }));
        },
        send: (text) => {
          const t = text.trim();
          if (!t) return;
          const msg: FamilyMessage = { id: localId('fm'), authorId: get().myId, author: meName(), kind: 'text', text: t, at: now() };
          set((s) => ({ messages: [...s.messages, msg], readAt: Date.now() }));
          const w = weddingId();
          if (w) {
            remote(
              async () => {
                const row = await api.sendFamily(w, { text: t });
                set((s) => ({ messages: s.messages.map((m) => (m.id === msg.id ? { ...m, id: row.id, at: row.created_at } : m)) }));
              },
              () => set((s) => ({ messages: s.messages.filter((m) => m.id !== msg.id) })),
            );
          }
        },
        shareVendor: (vendorId) => {
          const msg: FamilyMessage = { id: localId('fm'), authorId: get().myId, author: meName(), kind: 'vendor', vendorId, at: now() };
          set((s) => ({ messages: [...s.messages, msg], readAt: Date.now() }));
          const w = weddingId();
          if (w) {
            remote(
              async () => {
                const row = await api.sendFamily(w, { vendorId });
                set((s) => ({ messages: s.messages.map((m) => (m.id === msg.id ? { ...m, id: row.id, at: row.created_at } : m)) }));
              },
              () => set((s) => ({ messages: s.messages.filter((m) => m.id !== msg.id) })),
            );
          }
        },
        startVote: async (question, vendorId, hours) => {
          const q = question.trim();
          if (!q) return false;
          if (useAccessStore.getState().access === 'look') {
            toast(`You’re here to look. Ask ${useAccessStore.getState().couple} if you’d like to plan too.`);
            return false;
          }
          if (DEMO) {
            const id = localId('vote');
            set((s) => ({
              votes: [...s.votes, { id, question: q, vendorId, endsAt: later(hours * 3_600_000), createdBy: s.myId, createdAt: now(), ballots: {} }],
              messages: [...s.messages, { id: localId('fm'), authorId: s.myId, author: meName(), kind: 'vote', text: q, vendorId, voteId: id, at: now() }],
              readAt: Date.now(),
            }));
            return true;
          }
          const w = weddingId();
          if (!w) return false;
          try {
            await api.startVote(w, q, vendorId, hours);
            track('vote_started');
            return true;
          } catch (err) {
            fail(err);
            return false;
          }
        },
        castVote: (voteId, choice) => {
          const before = get().votes;
          const myId = get().myId;
          set({ votes: before.map((v) => (v.id === voteId ? { ...v, ballots: { ...v.ballots, [myId]: choice } } : v)) });
          remote(() => api.castVote(voteId, choice), () => set({ votes: before }));
        },
        markRead: () => set({ readAt: Date.now() }),
        dismissStrip: () => set({ stripDismissed: true }),
        reset: () => set({ ...BLANK }),
      };
    },
    {
      name: 'sayapatri-family',
      version: 1,
      storage: createJSONStorage(kv),
    },
  ),
);

/** This phone's person on the plan. In demo mode, before anything's loaded, the couple's own row. */
export function useMe(): Member | undefined {
  const me = useFamily((s) => s.members.find((m) => m.id === s.myId));
  return me ?? (DEMO ? demoMe() : undefined);
}

/** Everyone on the plan, with this person's own row in demo mode even before anyone joins. */
export function useMembers(): Member[] {
  const members = useFamily((s) => s.members);
  const myId = useFamily((s) => s.myId);
  if (DEMO && !members.some((m) => m.id === myId)) return [demoMe(), ...members];
  return members;
}

/** Keep the access store in step with this person's row (and who to ask, for "ask Aasha and Rohan"). */
export function syncAccess() {
  const { members, myId } = useFamily.getState();
  const p = usePlanner.getState();
  const me = members.find((m) => m.id === myId);
  // Who to ask: the names on a wedding, otherwise whoever is running this plan, and "the family"
  // when we don't know yet. Nobody planning a pasni wants to be told to ask "the couple".
  const names = p.kind === 'wedding' ? [p.brideName, p.groomName].map((n) => n.trim()).filter(Boolean) : [];
  const owners = members.filter((m) => m.access === 'couple').map((m) => m.name.trim()).filter(Boolean);
  const who = names.length ? names.join(' and ') : owners.length ? owners.slice(0, 2).join(' and ') : p.kind === 'wedding' ? 'the couple' : 'the family';
  useAccessStore.setState({
    access: me?.access ?? 'couple',
    seesMoney: me ? me.access === 'couple' || me.seesMoney : true,
    couple: who,
  });
}
useFamily.subscribe((s, prev) => {
  if (s.members !== prev.members || s.myId !== prev.myId) syncAccess();
});
usePlanner.subscribe((s, prev) => {
  if (s.brideName !== prev.brideName || s.groomName !== prev.groomName) syncAccess();
});

/** The name to greet this person by: their own, once they're on someone's plan. */
export function useMyName(fallback: string): string {
  const me = useMe();
  const access = useAccessStore((s) => s.access);
  return access !== 'couple' && me?.name ? me.name : fallback;
}

/** Share text for an invite, from this person to them. */
export function messageFor(inv: Invite): string {
  const p = usePlanner.getState();
  const from = useFamily.getState().members.find((m) => m.id === useFamily.getState().myId)?.name || p.brideName || p.groomName || 'We';
  const couple = [p.brideName, p.groomName].filter(Boolean).join(' & ') || 'our';
  return inviteMessage({ from, couple, to: inv.name, code: inv.code, days: Math.max(1, Math.ceil((new Date(inv.expiresAt).getTime() - Date.now()) / 86_400_000)) });
}

// ---------- Demo ----------

/** Demo mode: whoever was invited joins a moment later (or, with no number given, asks to). */
function simulateDemoJoin(inv: Invite) {
  setTimeout(() => {
    const s = useFamily.getState();
    if (!s.invites.some((x) => x.id === inv.id)) return;
    const id = `demo-${inv.name.toLowerCase().replace(/\W+/g, '-')}-${nextId++}`;
    if (!inv.phone) {
      useFamily.setState({
        invites: s.invites.filter((x) => x.id !== inv.id),
        asks: [...s.asks, { id: localId('ask'), userId: id, name: inv.name, phone: '+977 980 555 0177', at: now(), relation: inv.relation, side: inv.side, access: inv.access, seesMoney: inv.seesMoney }],
      });
      toast(`${inv.name}’s invite was used from a different number. Check it’s really them.`);
      return;
    }
    const members = s.members.some((m) => m.id === s.myId) ? s.members : [demoMe(), ...s.members];
    useFamily.setState({
      invites: s.invites.filter((x) => x.id !== inv.id),
      members: [...members, { id, name: inv.name, relation: inv.relation, side: inv.side, access: inv.access, seesMoney: inv.seesMoney || inv.access === 'couple', jobs: [], notify: 'all', joinedAt: now() }],
      messages: [...s.messages, { id: localId('act'), kind: 'activity', text: `${inv.name} joined`, at: now() }],
    });
    usePlanner.getState().showToast({ text: `${inv.name} joined your plan`, icon: 'user-add-01' });
  }, 2500);
}

const at = (minutesAgo: number) => new Date(Date.now() - minutesAgo * 60_000).toISOString();
const tonight = () => {
  const d = new Date();
  d.setHours(21, 0, 0, 0);
  if (d.getTime() - Date.now() < 3_600_000) d.setDate(d.getDate() + 1);
  return d.toISOString();
};

/**
 * SAMPLE ONLY — a family already planning together, for demo builds and the design canvas:
 * Aasha and Rohan, both mothers and fathers' side, a brother who looks, one invite out and one
 * person asking to join, a few messages and two votes.
 */
export function demoFamily(): FamilyData {
  const me = demoMe();
  const members: Member[] = [
    me,
    { id: 'rohan', name: usePlanner.getState().groomName || 'Rohan', relation: 'Groom', side: 'groom', access: 'couple', seesMoney: true, jobs: ['venue'], notify: 'all', joinedAt: '2026-11-02T09:00:00Z' },
    { id: 'ama', name: 'Ama', relation: 'Mum', side: 'bride', access: 'plan', seesMoney: false, jobs: ['photo', 'makeup'] as CategoryId[], notify: 'mine', joinedAt: '2026-11-03T09:00:00Z' },
    { id: 'buwa', name: 'Buwa', relation: 'Dad', side: 'bride', access: 'plan', seesMoney: false, jobs: ['pandit'] as CategoryId[], notify: 'evening', joinedAt: '2026-11-03T10:00:00Z' },
    { id: 'dai', name: 'Dai', relation: 'Sister or brother', side: 'groom', access: 'look', seesMoney: false, jobs: [], notify: 'all', joinedAt: '2026-11-04T09:00:00Z' },
  ];
  const photoVote = 'demo-vote-photo';
  const bhojVote = 'demo-vote-bhoj';
  return {
    ...BLANK,
    myId: 'me',
    members,
    invites: [{ id: 'demo-inv-phupu', code: 'PHPU7K2M', name: 'Phupu', relation: 'Relative', side: 'groom', access: 'plan', seesMoney: false, phone: '+977 984 111 2233', expiresAt: later(5 * 86_400_000 - 3_600_000), createdBy: 'rohan' }],
    asks: [{ id: 'demo-ask-sasu', userId: 'sasu', name: 'Sasu', phone: '+977 980 555 0177', at: at(40), relation: 'In-laws', side: 'groom', access: 'plan', seesMoney: false }],
    messages: [
      { id: 'dm1', kind: 'activity', text: 'Ama joined', at: at(60 * 30) },
      { id: 'dm2', kind: 'activity', text: 'Rohan held Falgun 16 with Garden lawn banquet', at: at(60 * 3) },
      { id: 'dm3', authorId: 'ama', author: 'Ama', kind: 'text', text: 'Photographer chai kun? I liked the one with Newari shots.', at: at(95) },
      { id: 'dm4', authorId: 'rohan', author: 'Rohan', kind: 'vote', text: 'Book this photographer?', vendorId: 'candid-cinematic', voteId: photoVote, at: at(80) },
      { id: 'dm5', authorId: 'buwa', author: 'Buwa', kind: 'text', text: 'Pandit ko kura ma garchu. Hari Prasad ji lai phone garchhu.', at: at(50) },
      { id: 'dm6', authorId: 'buwa', author: 'Buwa', kind: 'vote', text: 'Newari bhoj for the reception?', vendorId: 'newari-feast', voteId: bhojVote, at: at(25) },
      { id: 'dm7', authorId: 'ama', author: 'Ama', kind: 'vendor', vendorId: 'bridal-makeup', at: at(12) },
    ],
    votes: [
      { id: photoVote, question: 'Book this photographer?', vendorId: 'candid-cinematic', endsAt: tonight(), createdBy: 'rohan', createdAt: at(80), ballots: { rohan: 'yes', ama: 'yes', buwa: 'yes', dai: 'unsure' } },
      { id: bhojVote, question: 'Newari bhoj for the reception?', vendorId: 'newari-feast', endsAt: later(26 * 3_600_000), createdBy: 'buwa', createdAt: at(25), ballots: { buwa: 'yes', ama: 'yes' } },
    ],
    readAt: Date.now() - 60 * 60_000,
  };
}
