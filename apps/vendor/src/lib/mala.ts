/**
 * Mala for vendors. Every task returns a draft for the vendor to check; nothing here changes the
 * listing. Setting up a page is free; reply drafts need Pro; the month explained and Instagram
 * captions need Premium. The server checks the plan too, so this is only to save a wasted call.
 */
import { DEMO } from '@/lib/mode';
import { supabase } from '@/lib/supabase';
import type { Plan } from '@/lib/launch';
import { allowed, byRules, NEEDS, type CaptionDraft, type Lang, type ReplyDraft, type ReportDraft, type SetupDraft, type Task } from '@/lib/mala-rules';

export type { CaptionDraft, Lang, ReplyDraft, ReportDraft, SetupDraft, Task };
export { nextDate, replyLang } from '@/lib/mala-util';
type Drafts = { setup: SetupDraft; reply: ReplyDraft; report: ReportDraft; caption: CaptionDraft };
export type MalaAnswer<T extends Task> = { ok: true; draft: Drafts[T]; source: 'model' | 'fallback'; runsLeft?: number } | { ok: false; locked?: Plan; error?: string };

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** "Show me an example" on the setup screen. */
export const EXAMPLES: Record<string, string> = {
  catering: 'Biha ra pasni ko catering, Bhaktapur. 100 jana bhanda mathi 1,200 per plate, Newari bhoj 1,500. Falgun 12 ra 19 booked cha.',
  photo: 'We shoot weddings, pasni and bratabandha in Kathmandu valley. Photo only Rs 45,000, photo and video Rs 85,000 with a same-day reel.',
  pandit: 'म २० वर्षदेखि बिहे, व्रतबन्ध, पास्नी र श्राद्ध गराउँदै आएको छु। पूजा सामग्री सहित दक्षिणा ११,००० देखि।',
};

/**
 * DEMO ONLY: what the model writes for the three examples, so a demo shows Mala at her best
 * without a server. Every fact comes from the example; nothing is added.
 */
const DEMO_SETUP: Record<string, SetupDraft> = {
  [EXAMPLES.catering]: {
    about_en: 'We cook for weddings and pasni in Bhaktapur, from an everyday menu to a full Newari bhoj. For 100 guests or more, the everyday menu is Rs 1,200 a plate and the Newari bhoj is Rs 1,500 a plate.',
    about_ne: 'हामी भक्तपुरमा बिहे र पास्नीको खाना बनाउँछौँ, साधारण मेनुदेखि पूरा नेवारी भोजसम्म। १०० जनाभन्दा बढीका लागि साधारण मेनु प्रति प्लेट रु १,२०० र नेवारी भोज प्रति प्लेट रु १,५०० पर्छ।',
    category: 'catering',
    events: ['wedding', 'pasni'],
    packages: [
      { name: 'Everyday menu', price: 1200, unit: 'plate', includes: [], needs_price: false },
      { name: 'Newari bhoj', price: 1500, unit: 'plate', includes: [], needs_price: false },
    ],
    booked: [{ month: 11, day: 12 }, { month: 11, day: 19 }],
    missing: ['What does each menu include?', 'How many guests can you cook for in one day?'],
  },
  [EXAMPLES.photo]: {
    about_en: 'We photograph and film weddings, pasni and bratabandha across the Kathmandu valley. Photos only are Rs 45,000. Photos and video are Rs 85,000, with a reel edited the same day.',
    about_ne: 'हामी काठमाडौँ उपत्यकाभरि बिहे, पास्नी र व्रतबन्धको फोटो र भिडियो खिच्छौँ। फोटो मात्र रु ४५,००० पर्छ। फोटो र भिडियो रु ८५,००० पर्छ, जसमा त्यही दिन बनाइएको रिल पनि आउँछ।',
    category: 'photo',
    events: ['wedding', 'pasni', 'bratabandha'],
    packages: [
      { name: 'Photos only', price: 45000, unit: 'event', includes: [], needs_price: false },
      { name: 'Photos and video', price: 85000, unit: 'event', includes: ['A same-day reel'], needs_price: false },
    ],
    booked: [],
    missing: ['How many hours do you cover on the day?', 'When do families get their photos?'],
  },
  [EXAMPLES.pandit]: {
    about_en: 'I have led weddings, bratabandha, pasni and shraddha for 20 years. Dakshina starts at Rs 11,000, with the puja samagri included.',
    about_ne: 'म २० वर्षदेखि बिहे, व्रतबन्ध, पास्नी र श्राद्ध गराउँदै आएको छु। पूजा सामग्रीसहित दक्षिणा रु ११,००० बाट सुरु हुन्छ।',
    category: 'pandit',
    events: ['wedding', 'bratabandha', 'pasni', 'rites'],
    packages: [{ name: 'Dakshina with samagri', price: 11000, unit: 'event', includes: ['Puja samagri'], needs_price: false }],
    booked: [],
    missing: ['Which areas do you travel to?', 'Do you also fix the saait for families?'],
  },
};

export async function askMala<T extends Task>(task: T, input: object, lang: Lang, plan: Plan): Promise<MalaAnswer<T>> {
  if (!allowed(task, plan)) return { ok: false, locked: NEEDS[task] };
  if (DEMO) {
    // No server in a demo build: the same rules the function falls back to, after a writer's pause.
    await wait(1100);
    const sample = task === 'setup' ? DEMO_SETUP[String((input as { text?: string }).text ?? '').trim()] : undefined;
    return { ok: true, draft: (sample ?? byRules(task, lang, input)) as Drafts[T], source: sample ? 'model' : 'fallback' };
  }
  try {
    const { data, error } = await supabase.functions.invoke('mala-vendor', { body: { task, lang, input } });
    if (error || !data) return { ok: false, error: 'Mala couldn’t answer just now. Try again in a moment.' };
    if (data.locked) return { ok: false, locked: data.locked as Plan };
    if (data.error) return { ok: false, error: String(data.error) };
    const left = typeof data.daily_limit === 'number' && typeof data.runs_today === 'number' ? Math.max(0, data.daily_limit - data.runs_today) : undefined;
    return { ok: true, draft: data.draft as Drafts[T], source: data.source, runsLeft: left };
  } catch {
    return { ok: false, error: 'Mala couldn’t answer just now. Try again in a moment.' };
  }
}
