// Where a plan stands, worked out from what's on the device: who's booked, who's been asked, who's
// saved, for each kind of vendor the ceremony needs. Pure, so it can be tested in node.
import type { CategoryId, Vendor } from "@/data/vendors";
import { fromKey, toAD, type DateKey } from "@/lib/bs-calendar";

/** How far along one kind of vendor is: booked, asked (a chat is open), saved, or not started. */
export type Stage = "booked" | "asked" | "shortlisted" | "open";

export type Part = {
  category: CategoryId;
  stage: Stage;
  /** The vendor that put it at this stage: the one booked, the latest asked, the first saved. */
  vendor?: Vendor;
  /** Asked, and the vendor has written back since it was last opened. */
  replied?: boolean;
};

type ThreadLike = {
  vendorId: string;
  unread: boolean;
  time: string;
  messages: { from: string }[];
};

const RANK: Record<Stage, number> = {
  booked: 3,
  asked: 2,
  shortlisted: 1,
  open: 0,
};

/** One part per kind the ceremony needs, in the order it needs them. */
export function partsOf({
  needs,
  booked,
  threads,
  shortlist,
  vendorOf,
}: {
  needs: CategoryId[];
  booked: Record<string, DateKey>;
  threads: Record<string, ThreadLike>;
  shortlist: string[];
  vendorOf: (id: string) => Vendor | undefined;
}): Part[] {
  const best = new Map<CategoryId, Part>();
  const offer = (stage: Stage, id: string, replied?: boolean) => {
    const vendor = vendorOf(id);
    if (!vendor || !needs.includes(vendor.category)) return;
    const prev = best.get(vendor.category);
    // A reply waiting outranks a quiet chat with someone else of the same kind.
    if (
      prev &&
      (RANK[prev.stage] > RANK[stage] ||
        (RANK[prev.stage] === RANK[stage] && (prev.replied || !replied)))
    )
      return;
    best.set(vendor.category, {
      category: vendor.category,
      stage,
      vendor,
      replied,
    });
  };
  for (const id of shortlist) offer("shortlisted", id);
  for (const t of Object.values(threads))
    offer(
      "asked",
      t.vendorId,
      t.unread && t.messages[t.messages.length - 1]?.from !== "me",
    );
  for (const id of Object.keys(booked)) offer("booked", id);
  return needs.map(
    (category) => best.get(category) ?? { category, stage: "open" },
  );
}

const DAY = 24 * 60 * 60 * 1000;
const midnight = (d: Date) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** Whole days from today to a Bikram Sambat date; negative once it has passed. */
export function daysUntil(key: DateKey, now: Date): number {
  return Math.round((midnight(toAD(fromKey(key))) - midnight(now)) / DAY);
}

/** "71 days to go", "Tomorrow", "Today"; nothing once the day has passed. */
export function countdown(key: DateKey, now: Date): string | undefined {
  const n = daysUntil(key, now);
  if (n < 0) return undefined;
  if (n === 0) return "Today";
  if (n === 1) return "Tomorrow";
  return `${n} days to go`;
}

/** What to do about each kind, as a verb: "Find a pandit". */
const DO: Partial<Record<CategoryId, [string, string]>> = {
  venue: ["Find a venue", "Venue"],
  catering: ["Find a caterer", "Catering"],
  pandit: ["Find a pandit", "Pandit"],
  astrologer: ["Ask for the saait", "Saait"],
  photo: ["Find a photographer", "Photos"],
  decor: ["Find a decorator", "Decor"],
  makeup: ["Find a makeup artist", "Makeup"],
  mehendi: ["Find a mehendi artist", "Mehendi"],
  band: ["Book the baja", "Baja"],
  flowers: ["Order the flowers", "Flowers"],
  sweets: ["Order the mithai", "Mithai"],
  cards: ["Send the nimto", "Nimto"],
};
export const doLabel = (c: CategoryId, short = false) =>
  DO[c]?.[short ? 1 : 0] ?? (short ? c : `Find ${c}`);

/** The one thing to do next, for the button on the plan card. */
export type Next =
  | { kind: "dates" }
  | { kind: "reply"; vendorId: string; name: string }
  | { kind: "book"; category: CategoryId }
  | { kind: "done" };

export function nextStep(parts: Part[], hasDates: boolean): Next {
  if (!hasDates) return { kind: "dates" };
  const replied = parts.find(
    (p) => p.stage === "asked" && p.replied && p.vendor,
  );
  if (replied?.vendor)
    return {
      kind: "reply",
      vendorId: replied.vendor.id,
      name: replied.vendor.name,
    };
  const open =
    parts.find((p) => p.stage === "open") ??
    parts.find((p) => p.stage === "shortlisted");
  if (open) return { kind: "book", category: open.category };
  return { kind: "done" };
}
