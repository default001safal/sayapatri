/**
 * Asking Mala, wherever it's asked from (the Mala tab, or a suggestion in search): the Mala service
 * when there's a wedding on the server, the rules on the phone otherwise or when the service can't
 * answer. Either way the answer is a mala of real vendors free on the date.
 */
import { askMala, type MalaProgress } from '@/data/api';
import { getVendor, isVendor } from '@/data/vendors';
import { budgetNote, buildPackage, totalOf, type MalaPackage, type MalaRequest } from '@/lib/mala';
import { DEMO } from '@/lib/mode';

/** How long Mala takes to find each bead of the mala, on screen. */
export const STRING_MS = 220;

export type MalaAnswer = {
  pkg: MalaPackage;
  request: MalaRequest;
  /** What Mala said, when the service answered (the phone's rules don't talk). */
  reply?: string;
  notes?: string[];
  malaId?: string;
  /** Set when the service couldn't answer and the phone strung it instead. */
  fellBack?: string;
};

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export type { MalaProgress };

export async function stringMala(
  prompt: string,
  request: MalaRequest,
  ctx: { weddingId?: string; guests: number; history?: { role: 'user' | 'assistant'; content: string }[]; onProgress?: (p: MalaProgress) => void },
): Promise<MalaAnswer> {
  // The beads string one by one: at least this long, however fast the answer comes.
  const stringing = wait(STRING_MS * (request.categories.length + 1));
  const onPhone = (fellBack?: string): MalaAnswer => {
    const pkg = buildPackage(request, ctx.guests);
    const note = budgetNote(pkg, request);
    return { pkg, request, notes: note ? [note] : undefined, fellBack };
  };
  if (DEMO || !ctx.weddingId) {
    await stringing;
    return onPhone();
  }
  try {
    const [{ mala, mala_id }] = await Promise.all([
      askMala({ weddingId: ctx.weddingId, celebrationId: request.celebrationId, prompt, dateKey: request.dateKey, history: (ctx.history ?? []).slice(-6) }, ctx.onProgress),
      stringing,
    ]);
    const items = mala.items
      .map((it) => {
        const vendor = getVendor(it.vendor_id);
        return vendor ? { vendor, amount: it.amount, currency: it.currency ?? 'NPR', detail: it.detail, packageName: it.package_name ?? undefined } : undefined;
      })
      .filter((it): it is NonNullable<typeof it> => isVendor(it?.vendor));
    const currency = mala.currency ?? 'NPR';
    const pkg: MalaPackage = { title: mala.title, dateKey: mala.date_bs, items, total: mala.total ?? totalOf(items, currency), currency, place: request.place };
    const asked: MalaRequest = { ...request, dateKey: mala.date_bs, title: mala.title, categories: mala.items.map((it) => it.category) };
    return { pkg, request: asked, reply: mala.reply, notes: mala.notes, malaId: mala_id ?? undefined };
  } catch (err) {
    // No connection, or the service is down: the rules on the phone still find a team.
    await stringing;
    return onPhone(err instanceof Error ? err.message : 'Mala couldn’t answer just now.');
  }
}
