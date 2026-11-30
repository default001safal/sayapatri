/**
 * The ceremonies Sayapatri plans, and everything that changes between them: what the day is
 * called, who the plan is for, who tends to do the planning, what you need to book, and which
 * kinds of vendor turn up at all. Pure (no stores, no network), so screens and tests share it.
 *
 * A wedding has lagan dates; everything else has a saait. Otherwise the machinery is the same:
 * a date, a place, guests, vendors to ask, a family to plan with.
 */
import type { CategoryId } from '@/data/vendors';

/** A ceremony you can plan. Astrology isn't one — see EXPLORE below. */
export type EventKind = 'pasni' | 'bratabandha' | 'wedding' | 'housewarming' | 'birthday' | 'puja' | 'rites' | 'other';

export type EventSpec = {
  kind: EventKind;
  label: string;
  ne: string;
  /** One line on Explore and the picker. */
  blurb: string;
  /** "When is the saait?" — a wedding is the only one that says lagan. */
  dateWord: 'lagan' | 'saait';
  dateWordNe: string;
  /** "Whose bratabandha is it?" */
  subjectQuestion: string;
  /** The field under it: "His name". Weddings ask for two names instead. */
  subjectLabel: string;
  subjectLabelNe: string;
  subjectPlaceholder: string;
  /** Someone can plan without naming anyone (a puja, a shraddha). */
  subjectOptional?: boolean;
  /** Who's usually doing the planning. The first is the default. */
  roles: string[];
  /** Ticked on the needs step. */
  needs: CategoryId[];
  /** A sensible number to start the guest stepper at. */
  guests: number;
  /**
   * The ceremony as a word in a sentence: "a shraddha", "two shraddhas". The label is a title
   * ("Ancestral rites") and reads wrong in prose, so every sentence uses these.
   */
  noun: string;
  nouns: string;
  /** The line Mala greets you with, and the chip that describes the day to her. */
  malaLine: string;
  malaAsk: string;
  /**
   * The shape of the day, in order. Families differ; the screen says so. Each step names the kinds
   * of vendor it calls for, so opening one shows who you'd book for it; a step the family does
   * itself (the first rice, the thal) names none.
   */
  steps: { text: string; needs?: CategoryId[] }[];
};

/**
 * In the order they show on Explore: a life first — rice feeding, the thread, the marriage, the
 * new house — then the ones that come round again.
 */
export const EVENTS: EventSpec[] = [
  {
    kind: 'pasni', label: 'Pasni', ne: 'पास्नी',
    blurb: 'Rice feeding: the saait, a small hall, photos.',
    dateWord: 'saait', dateWordNe: 'साइत',
    subjectQuestion: 'Whose pasni is it?', subjectLabel: 'Baby’s name', subjectLabelNe: 'नाम', subjectPlaceholder: 'Aarohi',
    roles: ['Mother', 'Father', 'Mama', 'Kaka', 'Relative', 'Friend or planner'],
    needs: ['pandit', 'catering', 'venue', 'photo', 'decor', 'sweets'],
    guests: 80,
    noun: 'pasni', nouns: 'pasnis',
    malaLine: 'A first rice worth remembering', malaAsk: 'A pasni at home',
    steps: [
      { text: 'The pandit gives the saait', needs: ['pandit', 'astrologer'] },
      { text: 'A puja, at home or a small hall', needs: ['venue', 'pandit', 'flowers'] },
      { text: 'The first rice, fed by the eldest' },
      { text: 'The thal: the baby picks from a tray' },
      { text: 'Photos, then the bhoj', needs: ['photo', 'catering', 'sweets'] },
    ],
  },
  {
    kind: 'bratabandha', label: 'Bratabandha', ne: 'ब्रतबन्ध',
    blurb: 'The saait, the pandit, mama’s part, the feast.',
    dateWord: 'saait', dateWordNe: 'साइत',
    subjectQuestion: 'Whose bratabandha is it?', subjectLabel: 'His name', subjectLabelNe: 'नाम', subjectPlaceholder: 'Aarav',
    roles: ['Mother', 'Father', 'Mama', 'Kaka', 'Relative', 'Friend or planner'],
    needs: ['pandit', 'catering', 'venue', 'photo', 'decor', 'sweets', 'band'],
    guests: 120,
    noun: 'bratabandha', nouns: 'bratabandhas',
    malaLine: 'His first big day, done properly', malaAsk: 'A bratabandha at a hall',
    steps: [
      { text: 'The pandit gives the saait', needs: ['pandit', 'astrologer'] },
      { text: 'Chhewar: the head is shaved', needs: ['pandit', 'photo'] },
      { text: 'The janai goes on, and the mantra is taught', needs: ['pandit'] },
      { text: 'Mama’s part, and the bhiksha round', needs: ['photo', 'gifts'] },
      { text: 'The bhoj', needs: ['catering', 'venue', 'sweets'] },
    ],
  },
  {
    kind: 'wedding', label: 'Wedding', ne: 'बिहे',
    blurb: 'Lagan dates, the janti, the bhoj — the whole thing.',
    dateWord: 'lagan', dateWordNe: 'लगन',
    subjectQuestion: 'Whose wedding are we planning?', subjectLabel: 'Name', subjectLabelNe: 'नाम', subjectPlaceholder: 'Aasha',
    roles: ['Bride', 'Groom', 'Parent', 'Sibling', 'Other relative', 'Friend or planner'],
    needs: ['venue', 'photo', 'makeup', 'mehendi', 'catering', 'decor', 'pandit', 'band'],
    guests: 300,
    noun: 'wedding', nouns: 'weddings',
    malaLine: 'A perfect beginning to your forever', malaAsk: 'A garden wedding',
    steps: [
      { text: 'The pandit gives the lagan dates', needs: ['pandit', 'astrologer'] },
      { text: 'Mehendi and haldi, the days before', needs: ['mehendi', 'makeup', 'decor'] },
      { text: 'The janti goes to the bride’s', needs: ['band', 'transport'] },
      { text: 'Swayamvar, kanyadaan, sindoor', needs: ['mandap', 'pandit', 'flowers', 'photo'] },
      { text: 'The bhoj, then bidaai', needs: ['catering', 'venue', 'sweets'] },
    ],
  },
  {
    kind: 'housewarming', label: 'Housewarming', ne: 'गृहप्रवेश',
    blurb: 'Griha pravesh: the puja, the feast, the guests.',
    dateWord: 'saait', dateWordNe: 'साइत',
    subjectQuestion: 'Whose new home?', subjectLabel: 'Family name', subjectLabelNe: 'थर', subjectPlaceholder: 'Shrestha',
    subjectOptional: true,
    roles: ['Mine', 'Parent', 'Son or daughter', 'Relative', 'Friend or planner'],
    needs: ['pandit', 'catering', 'decor', 'photo', 'flowers', 'sweets'],
    guests: 100,
    noun: 'housewarming', nouns: 'housewarmings',
    malaLine: 'A new home, warmed the right way', malaAsk: 'A griha pravesh puja',
    steps: [
      { text: 'The pandit gives the saait', needs: ['pandit', 'astrologer'] },
      { text: 'The kalash is carried in, right foot first', needs: ['pandit', 'flowers'] },
      { text: 'Havan and the puja', needs: ['pandit', 'flowers'] },
      { text: 'The bhoj, for family and neighbours', needs: ['catering', 'venue', 'sweets'] },
    ],
  },
  {
    kind: 'birthday', label: 'Birthday', ne: 'जन्मदिन',
    blurb: 'Cake, decor, a venue, someone to shoot it.',
    dateWord: 'saait', dateWordNe: 'दिन',
    subjectQuestion: 'Whose birthday is it?', subjectLabel: 'Their name', subjectLabelNe: 'नाम', subjectPlaceholder: 'Aarohi',
    roles: ['Parent', 'Sibling', 'Partner', 'Friend', 'It’s mine'],
    needs: ['venue', 'catering', 'decor', 'photo', 'sweets', 'dj'],
    guests: 50,
    noun: 'birthday', nouns: 'birthdays',
    malaLine: 'A birthday they’ll talk about', malaAsk: 'A birthday at a café',
    steps: [
      { text: 'Pick the day and the place', needs: ['venue'] },
      { text: 'Decor, and the cake', needs: ['decor', 'sweets'] },
      { text: 'Someone to take the photos', needs: ['photo'] },
      { text: 'The food', needs: ['catering'] },
    ],
  },
  {
    kind: 'puja', label: 'Puja', ne: 'पूजा',
    blurb: 'Satya Narayan, griha shanti, rudri — pandit and samagri.',
    dateWord: 'saait', dateWordNe: 'साइत',
    subjectQuestion: 'What’s the puja for?', subjectLabel: 'Which puja', subjectLabelNe: 'कुन पूजा', subjectPlaceholder: 'Satya Narayan',
    subjectOptional: true,
    roles: ['Mine', 'Parent', 'Son or daughter', 'Relative', 'Friend or planner'],
    needs: ['pandit', 'catering', 'flowers', 'decor', 'sweets'],
    guests: 40,
    noun: 'puja', nouns: 'pujas',
    malaLine: 'A puja done properly, start to finish', malaAsk: 'A puja at home',
    steps: [
      { text: 'The pandit gives the saait and the samagri list', needs: ['pandit', 'astrologer'] },
      { text: 'The samagri is gathered', needs: ['flowers'] },
      { text: 'The puja', needs: ['pandit', 'flowers', 'venue'] },
      { text: 'Prasad, and food if people stay', needs: ['catering', 'sweets'] },
    ],
  },
  {
    kind: 'rites', label: 'Ancestral rites', ne: 'श्राद्ध',
    blurb: 'Shraddha and barkhi: pandit, samagri, a quiet place.',
    dateWord: 'saait', dateWordNe: 'तिथि',
    subjectQuestion: 'In whose memory?', subjectLabel: 'Their name', subjectLabelNe: 'नाम', subjectPlaceholder: 'Leave it blank if you’d rather',
    subjectOptional: true,
    roles: ['Son or daughter', 'Grandchild', 'Relative', 'Friend'],
    needs: ['pandit', 'catering', 'flowers'],
    guests: 30,
    noun: 'shraddha', nouns: 'shraddhas',
    malaLine: 'Done with care, the way it should be', malaAsk: 'A shraddha with a pandit',
    steps: [
      { text: 'The tithi, from the patro or the pandit', needs: ['pandit', 'astrologer'] },
      { text: 'The pandit, and the samagri', needs: ['pandit', 'flowers'] },
      { text: 'The rites, at home or by the river', needs: ['pandit', 'venue'] },
      { text: 'The bhoj, for the family', needs: ['catering'] },
    ],
  },
  {
    kind: 'other', label: 'Something else', ne: 'अरू केही',
    blurb: 'A chhewar, a reception, an anniversary — name it yourself.',
    dateWord: 'saait', dateWordNe: 'साइत',
    subjectQuestion: 'What are you planning?', subjectLabel: 'Call it what you like', subjectLabelNe: 'नाम', subjectPlaceholder: 'Chhewar',
    roles: ['Mine', 'Parent', 'Son or daughter', 'Relative', 'Friend or planner'],
    needs: ['pandit', 'catering', 'venue', 'photo', 'decor'],
    guests: 80,
    noun: 'ceremony', nouns: 'ceremonies',
    malaLine: 'A day worth getting right', malaAsk: 'The whole day, done simply',
    steps: [
      { text: 'Fix the day', needs: ['astrologer'] },
      { text: 'Book the place', needs: ['venue'] },
      { text: 'Book who you need', needs: ['photo', 'decor'] },
      { text: 'The food', needs: ['catering'] },
    ],
  },
];

export const getEvent = (kind: EventKind): EventSpec => EVENTS.find((e) => e.kind === kind) ?? EVENTS[2];
export const EVENT_KINDS = EVENTS.map((e) => e.kind);
/** The eight tiles on Explore: the seven real ceremonies, then the jyotishi. */
export const EXPLORE: (EventKind | 'astrology')[] = ['pasni', 'bratabandha', 'wedding', 'housewarming', 'birthday', 'puja', 'rites', 'astrology'];

export const ASTROLOGY = {
  label: 'Astrology', ne: 'ज्योतिष',
  blurb: 'Find your saait, china milan, a jyotishi to ask.',
};

/** "Falgun 16" sits under "Your lagan dates" for a wedding, "Your saait" for the rest. */
export const datesTitle = (kind: EventKind) => (kind === 'wedding' ? 'Your lagan dates' : 'Your saait');
export const datesQuestion = (kind: EventKind) => (kind === 'wedding' ? 'When is the lagan?' : 'When is the saait?');
/** The words for the days themselves, mid-sentence: "your lagan dates" / "your saait". */
export const datesWord = (kind: EventKind) => (kind === 'wedding' ? 'lagan dates' : 'saait');
/** "Free on your lagan dates" / "Free on your saait". */
export const freeOnTitle = (kind: EventKind) => (kind === 'wedding' ? 'Free on your lagan dates' : 'Free on your saait');

/**
 * What the plan is called, everywhere: Home's ribbon, the switcher, the family chat.
 * A couple planning their own wedding get "Our wedding"; everyone else gets the name.
 */
export function eventTitle(e: { kind: EventKind; subjectName?: string; brideName?: string; groomName?: string; role?: string; title?: string }): string {
  if (e.title?.trim()) return e.title.trim();
  const spec = getEvent(e.kind);
  if (e.kind === 'wedding') {
    const names = [e.brideName?.trim(), e.groomName?.trim()].filter(Boolean);
    if (e.role === 'Bride' || e.role === 'Groom') return 'Our wedding';
    return names.length ? `${names.join(' & ')}’s wedding` : 'The wedding';
  }
  const who = e.subjectName?.trim();
  if (e.kind === 'housewarming') return who ? `The ${who} housewarming` : 'The housewarming';
  if (e.kind === 'puja') return who ? `${who} puja` : 'The puja';
  if (e.kind === 'rites') return who ? `${who}’s shraddha` : 'The shraddha';
  if (e.kind === 'other') return who || 'The ceremony';
  return who ? `${who}’s ${spec.label.toLowerCase()}` : `The ${spec.label.toLowerCase()}`;
}

/**
 * Which ceremonies a kind of vendor turns up at. A mandap maker is a wedding alone; a pandit is
 * every one of them. This seeds a vendor's own list — they can correct it in the vendor app.
 */
export const CATEGORY_EVENTS: Record<CategoryId, EventKind[]> = {
  venue: ['pasni', 'bratabandha', 'wedding', 'housewarming', 'birthday', 'puja', 'other'],
  photo: ['pasni', 'bratabandha', 'wedding', 'housewarming', 'birthday', 'other'],
  makeup: ['pasni', 'bratabandha', 'wedding', 'birthday', 'other'],
  mehendi: ['wedding', 'other'],
  catering: ['pasni', 'bratabandha', 'wedding', 'housewarming', 'birthday', 'puja', 'rites', 'other'],
  decor: ['pasni', 'bratabandha', 'wedding', 'housewarming', 'birthday', 'other'],
  pandit: ['pasni', 'bratabandha', 'wedding', 'housewarming', 'puja', 'rites', 'other'],
  band: ['pasni', 'bratabandha', 'wedding', 'housewarming', 'other'],
  planner: ['wedding', 'birthday', 'other'],
  astrologer: ['pasni', 'bratabandha', 'wedding', 'housewarming', 'birthday', 'puja', 'rites', 'other'],
  mandap: ['wedding'],
  flowers: ['pasni', 'bratabandha', 'wedding', 'housewarming', 'birthday', 'puja', 'rites', 'other'],
  bridal_wear: ['wedding'],
  groom_wear: ['wedding'],
  jewellery: ['wedding'],
  cards: ['pasni', 'bratabandha', 'wedding', 'housewarming', 'birthday', 'other'],
  video_invites: ['pasni', 'bratabandha', 'wedding', 'birthday', 'other'],
  gifts: ['pasni', 'bratabandha', 'wedding', 'housewarming', 'birthday', 'other'],
  dj: ['wedding', 'birthday', 'other'],
  singers: ['wedding', 'birthday', 'other'],
  choreography: ['wedding', 'other'],
  emcee: ['wedding', 'birthday', 'other'],
  sweets: ['pasni', 'bratabandha', 'wedding', 'housewarming', 'birthday', 'puja', 'other'],
  photo_booth: ['wedding', 'birthday', 'other'],
  transport: ['wedding', 'other'],
  stays: ['wedding', 'other'],
  reels: ['wedding', 'birthday', 'other'],
};

/** Does this vendor work this ceremony? Anything that hasn't said serves what its category does. */
export function servesEvent(vendor: { category: CategoryId; events?: EventKind[] }, kind: EventKind | undefined): boolean {
  if (!kind) return true;
  const list = vendor.events?.length ? vendor.events : CATEGORY_EVENTS[vendor.category];
  return !list || list.includes(kind);
}

/** The categories worth showing for a ceremony, in the catalogue's own order. */
export function categoriesFor(kind: EventKind | undefined, all: CategoryId[]): CategoryId[] {
  if (!kind) return all;
  return all.filter((id) => CATEGORY_EVENTS[id]?.includes(kind));
}
