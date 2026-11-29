/**
 * Co-plan, the pure parts: who's on the plan, invites, the family chat and votes, as the screens
 * show them. No React Native here, so it's tested on its own (family.test.ts).
 */
import type { Access } from '@/store/access';
import type { CategoryId } from '@/data/vendors';
import type { FamilyMessageRow, InviteRow, JoinRequestRow, MemberRow, Notify, VoteRow } from '@/data/api';

export type { Access } from '@/store/access';
export type { Notify } from '@/data/api';
export type Side = 'bride' | 'groom';
export type Choice = 'yes' | 'unsure' | 'no';

export type Member = {
  /** Their user id. */
  id: string;
  name: string;
  /** What they are to the couple: Bride, Groom, Mum, Dad, Sister or brother, In-law, Relative, Friend or planner. */
  relation?: string;
  side?: Side;
  access: Access;
  seesMoney: boolean;
  /** Kinds of vendor they look after (Buwa: the pandit). */
  jobs: CategoryId[];
  notify: Notify;
  joinedAt: string;
};

export type Invite = {
  id: string;
  code: string;
  name: string;
  relation?: string;
  side?: Side;
  access: Access;
  seesMoney: boolean;
  phone?: string;
  expiresAt: string;
  createdBy?: string;
};

/** Someone used an invite from a different number (or none): the couple decides. */
export type JoinAsk = {
  id: string;
  userId: string;
  /** Who the invite was for. */
  name: string;
  /** The number they actually signed in with, if any. */
  phone?: string;
  at: string;
  relation?: string;
  side?: Side;
  access: Access;
  seesMoney: boolean;
};

export type FamilyMessage = {
  id: string;
  authorId?: string;
  author?: string;
  kind: 'text' | 'vendor' | 'vote' | 'activity';
  text?: string;
  vendorId?: string;
  voteId?: string;
  at: string;
};

export type Vote = {
  id: string;
  question: string;
  vendorId?: string;
  endsAt: string;
  createdBy?: string;
  createdAt: string;
  /** user id → their choice. */
  ballots: Record<string, Choice>;
};

// ---------- From the database ----------

export const toMember = (r: MemberRow): Member => ({
  id: r.user_id,
  name: r.name?.trim() || r.relation || 'Someone',
  relation: r.relation ?? undefined,
  side: r.side ?? undefined,
  access: r.access,
  seesMoney: r.access === 'couple' || r.sees_money,
  jobs: r.jobs ?? [],
  notify: r.notify,
  joinedAt: r.joined_at,
});

export const toInvite = (r: InviteRow): Invite => ({
  id: r.id,
  code: r.code,
  name: r.name,
  relation: r.relation ?? undefined,
  side: r.side ?? undefined,
  access: r.access,
  seesMoney: r.sees_money,
  phone: r.phone ?? undefined,
  expiresAt: r.expires_at,
  createdBy: r.created_by ?? undefined,
});

export const toAsk = (r: JoinRequestRow): JoinAsk => ({
  id: r.id,
  userId: r.user_id,
  name: r.name,
  phone: r.phone ?? undefined,
  at: r.created_at,
  relation: r.invite?.relation ?? undefined,
  side: r.invite?.side ?? undefined,
  access: r.invite?.access ?? 'look',
  seesMoney: r.invite?.sees_money ?? false,
});

export const toFamilyMessage = (r: FamilyMessageRow): FamilyMessage => ({
  id: r.id,
  authorId: r.author_id ?? undefined,
  author: r.author_name ?? undefined,
  kind: r.kind,
  text: r.body ?? undefined,
  vendorId: r.vendor_id ?? undefined,
  voteId: r.vote_id ?? undefined,
  at: r.created_at,
});

export const toVote = (r: VoteRow): Vote => ({
  id: r.id,
  question: r.question,
  vendorId: r.vendor_id ?? undefined,
  endsAt: r.ends_at,
  createdBy: r.created_by ?? undefined,
  createdAt: r.created_at,
  ballots: Object.fromEntries((r.family_ballots ?? []).map((b) => [b.user_id, b.choice])),
});

// ---------- Words ----------

/** Two letters for a face: "As" for Aasha, "HP" for Hari Prasad. */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return '?';
  if (words.length > 1) return (words[0][0] + words[1][0]).toUpperCase();
  const w = words[0];
  return w.charAt(0).toUpperCase() + w.charAt(1).toLowerCase();
}

/** Warm, readable on white: maroon, turmeric, pine, indigo, umber, brick, plum. */
const FACE_COLORS = ['#6B0F1A', '#B8620F', '#2E6B3F', '#2D4A6B', '#8A5A12', '#8E2A20', '#5E3A6E'];
export function faceColor(key: string): string {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  return FACE_COLORS[h % FACE_COLORS.length];
}

export const ACCESS_LABEL: Record<Access, string> = { couple: 'Books and pays', book: 'Books and pays', plan: 'Plans', look: 'Just looks' };

/** The three levels someone can be invited at. The couple themselves are always 'couple'. */
export const ACCESS_OPTIONS: { value: Exclude<Access, 'couple'>; title: string; sub: string }[] = [
  { value: 'plan', title: 'Plan with you', sub: 'Like vendors, vote, message. You two book.' },
  { value: 'book', title: 'Book and pay too', sub: 'For your partner or whoever handles money.' },
  { value: 'look', title: 'Just look', sub: 'See the plan, nothing else.' },
];

/** What someone can do, in a line: "Like, vote, message · no budget". */
export function canLine(access: Access, seesMoney: boolean): string {
  const does = access === 'look' ? 'See the plan' : access === 'plan' ? 'Like, vote, message' : 'Book, pay, like, vote, message';
  return access === 'couple' ? 'Everything' : `${does}${seesMoney ? ' · sees the budget' : ' · no budget'}`;
}

/** Who they are to you, for the invite. "partner" is the bride or groom you're marrying. */
export const RELATIONS = ['Mum', 'Dad', 'Sister or brother', 'In-laws', 'Relative', 'Friend or planner'] as const;
export type Relation = (typeof RELATIONS)[number] | 'Bride' | 'Groom';

/** What they're usually called at home, to fill the name in. */
export const CALLED: Partial<Record<Relation, string>> = { Mum: 'Ama', Dad: 'Buwa' };

/** In-laws are on the other side; family and friends are on yours. */
export function sideFor(relation: Relation, mine?: Side): Side | undefined {
  if (relation === 'Bride') return 'bride';
  if (relation === 'Groom') return 'groom';
  if (!mine) return undefined;
  return relation === 'In-laws' ? (mine === 'bride' ? 'groom' : 'bride') : mine;
}

export const SIDE_LABEL: Record<Side, string> = { bride: 'Bride’s side', groom: 'Groom’s side' };

/** "Mum · Bride’s side", "Groom", "Friend or planner". */
export function whoLine(m: { relation?: string; side?: Side; access?: Access }): string {
  const rel = m.relation === 'In-laws' ? 'In-law' : m.relation;
  if (rel === 'Bride' || rel === 'Groom') return rel;
  return [rel, m.side ? SIDE_LABEL[m.side] : undefined].filter(Boolean).join(' · ');
}

/** "+977 980 •• •• 77": enough to recognise a number, not enough to copy it. */
export function maskPhone(phone?: string): string {
  if (!phone) return 'No number';
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 7) return phone;
  const local = digits.slice(-10);
  const cc = digits.length > 10 ? `+${digits.slice(0, digits.length - 10)} ` : '';
  return `${cc}${local.slice(0, 3)} •• •• ${local.slice(-2)}`;
}

/** Codes read aloud in two halves: SAYA-2345. */
export const showCode = (code: string) => (code.length === 8 ? `${code.slice(0, 4)}-${code.slice(4)}` : code);
/** What someone typed or pasted, as the database stores it. */
export const cleanCode = (typed: string) => typed.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);

export const PLAY_LINK = 'https://play.google.com/store/apps/details?id=com.sayapatri.app';

/** The WhatsApp / Viber / SMS message that carries an invite. */
export function inviteMessage(o: { from: string; couple: string; to: string; code: string; days?: number }): string {
  return [
    `${o.to}, ${o.from} wants you to help plan ${o.couple}’s wedding on Sayapatri.`,
    `Get the app, tap “Joining family? Enter an invite code” and type ${showCode(o.code)}.`,
    `${PLAY_LINK}`,
    `The code works for ${o.days ?? 7} days.`,
  ].join('\n\n');
}

// ---------- Time ----------

const DAY = 86_400_000;
const sameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
const hourWords = (d: Date) => {
  const h = d.getHours();
  const m = d.getMinutes();
  const hh = h % 12 || 12;
  return `${hh}${m ? `:${String(m).padStart(2, '0')}` : ''} ${h < 12 ? 'am' : 'pm'}`;
};

/** "Ends tonight 9 pm", "Ends tomorrow 9 pm", "Ends Fri 9 pm", "Ended". */
export function endsLabel(endsAt: string, now = new Date()): string {
  const end = new Date(endsAt);
  if (end.getTime() <= now.getTime()) return 'Ended';
  const mins = Math.round((end.getTime() - now.getTime()) / 60_000);
  if (mins < 60) return `Ends in ${mins} min`;
  if (sameDay(end, now)) return `Ends ${end.getHours() >= 17 ? 'tonight' : 'today'} ${hourWords(end)}`;
  if (sameDay(end, new Date(now.getTime() + DAY))) return `Ends tomorrow ${hourWords(end)}`;
  return `Ends ${end.toLocaleDateString('en-US', { weekday: 'short' })} ${hourWords(end)}`;
}

/** How many hours until the next 9 pm, or 9 pm tomorrow if that's under two hours away. */
export function hoursToTonight(now = new Date()): number {
  const nine = new Date(now);
  nine.setHours(21, 0, 0, 0);
  let h = Math.ceil((nine.getTime() - now.getTime()) / 3_600_000);
  if (h < 2) h += 24;
  return h;
}

export const daysLeft = (expiresAt: string, now = new Date()) => Math.max(0, Math.ceil((new Date(expiresAt).getTime() - now.getTime()) / DAY));

/** "10:24" today, "Yesterday", or "Mon". */
export function chatTime(at: string, now = new Date()): string {
  const d = new Date(at);
  if (sameDay(d, now)) return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
  if (sameDay(d, new Date(now.getTime() - DAY))) return 'Yesterday';
  return d.toLocaleDateString('en-US', { weekday: 'short' });
}

// ---------- Votes and what's waiting ----------

export type Tally = { yes: number; unsure: number; no: number; total: number; mine?: Choice; voters: Record<Choice, string[]> };

export function tally(v: Vote, myId: string): Tally {
  const voters: Record<Choice, string[]> = { yes: [], unsure: [], no: [] };
  for (const [user, choice] of Object.entries(v.ballots)) voters[choice]?.push(user);
  return { yes: voters.yes.length, unsure: voters.unsure.length, no: voters.no.length, total: Object.keys(v.ballots).length, mine: v.ballots[myId], voters };
}

export const isOpen = (v: Vote, now = new Date()) => new Date(v.endsAt).getTime() > now.getTime();

/** Open votes this person hasn't answered. */
export const votesWaiting = (votes: Vote[], myId: string, now = new Date()) => votes.filter((v) => isOpen(v, now) && !v.ballots[myId]);

/** Messages from others since they last opened the family chat. */
export const unreadFamily = (messages: FamilyMessage[], myId: string, readAt: number) =>
  messages.filter((m) => m.authorId !== myId && m.kind !== 'activity' && new Date(m.at).getTime() > readAt).length;

/** The family on the members screen: bride's side, groom's side, then everyone else, the couple first. */
export function bySide(members: Member[]): { side?: Side; members: Member[] }[] {
  const rank = (m: Member) => (m.access === 'couple' ? 0 : 1);
  const sort = (list: Member[]) => [...list].sort((a, b) => rank(a) - rank(b) || a.joinedAt.localeCompare(b.joinedAt));
  const groups: { side?: Side; members: Member[] }[] = [
    { side: 'bride', members: sort(members.filter((m) => m.side === 'bride')) },
    { side: 'groom', members: sort(members.filter((m) => m.side === 'groom')) },
    { side: undefined, members: sort(members.filter((m) => !m.side)) },
  ];
  return groups.filter((g) => g.members.length);
}

/** One line for Home about what the family's been doing: the latest thing someone else did. */
export function latestLine(messages: FamilyMessage[], myId: string, vendorName: (id: string) => string | undefined): { who?: string; text: string } | undefined {
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    if (m.authorId === myId) continue;
    if (m.kind === 'activity' && m.text) return { text: m.text };
    if (m.kind === 'text' && m.text) return { who: m.author, text: `${m.author ?? 'Someone'}: ${m.text}` };
    if (m.kind === 'vendor' && m.vendorId) return { who: m.author, text: `${m.author ?? 'Someone'} shared ${vendorName(m.vendorId) ?? 'a vendor'}` };
    if (m.kind === 'vote') return { who: m.author, text: `${m.author ?? 'Someone'} asked: ${m.text ?? 'a vote'}` };
  }
  return undefined;
}
