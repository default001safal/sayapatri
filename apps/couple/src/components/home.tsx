// Home's building blocks: the plan card (what, when, how far along, and the one thing to do next),
// the checklist of what the ceremony needs, and the replies waiting.
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, LinearTransition, SlideOutLeft } from 'react-native-reanimated';

import { AppText } from '@/components/AppText';
import { EventIcon } from '@/components/EventIcon';
import { Icon, type IconName } from '@/components/Icon';
import type { EventKind } from '@/data/events';
import { VendorPhoto } from '@/components/vendors';
import { getCategory, type CategoryId, type Vendor } from '@/data/vendors';
import { goToTab } from '@/lib/navigation';
import { doLabel, type Next, type Part, type Stage } from '@/lib/plan';
import { colors, festive, shadow } from '@/theme/tokens';

/** Where the plan card's button goes, and what it says. */
function ctaFor(next: Next, dateWord: string): { label: string; go: () => void } {
  switch (next.kind) {
    case 'dates':
      return { label: `Add your ${dateWord}`, go: () => router.push('/lagan') };
    case 'reply':
      return {
        label: `Reply to ${next.name}`,
        go: () =>
          router.push({
            pathname: '/chat/[id]',
            params: { id: next.vendorId },
          }),
      };
    case 'book':
      return {
        label: doLabel(next.category),
        go: () =>
          router.push({
            pathname: '/browse',
            params: { category: next.category },
          }),
      };
    default:
      return { label: 'See your bookings', go: () => goToTab('/inbox') };
  }
}

/** The plan at a glance: the ceremony, when and where, the countdown, progress, and what's next. */
export function PlanCard({
  kind,
  title,
  facts,
  countdown,
  parts,
  next,
  dateWord,
  onSwitch,
}: {
  kind: EventKind;
  title: string;
  facts: string[];
  countdown?: string;
  parts: Part[];
  next: Next;
  dateWord: string;
  onSwitch: () => void;
}) {
  const booked = parts.filter((p) => p.stage === 'booked').length;
  const share = parts.length ? booked / parts.length : 0;
  const cta = ctaFor(next, dateWord);
  return (
    <View style={styles.plan}>
      <View style={styles.planTop}>
        <View style={styles.planIcon}>
          <EventIcon kind={kind} size={30} />
        </View>
        <View style={styles.flex}>
          <AppText size={19} lineHeight={24} weight="bold" color={festive.heading} numberOfLines={1} accessibilityRole="header">
            {title}
          </AppText>
          <AppText size={13.5} lineHeight={18} color={colors.muted} numberOfLines={2}>
            {facts.filter(Boolean).join(' · ')}
          </AppText>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Switch or add a ceremony" onPress={onSwitch} hitSlop={10} style={({ pressed }) => [styles.switch, pressed && { opacity: 0.7 }]}>
          <Icon name="exchange-01" size={18} color={festive.maroon} strokeWidth={1.8} />
        </Pressable>
      </View>
      <View style={styles.planMid}>
        {countdown ? (
          <AppText size={15} lineHeight={20} weight="bold" color={festive.maroon}>
            {countdown}
          </AppText>
        ) : null}
        <AppText size={13.5} lineHeight={20} color={colors.muted} style={styles.flex}>
          {parts.length ? `${booked} of ${parts.length} booked` : 'Nothing to book yet'}
        </AppText>
      </View>
      <View style={styles.bar} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: parts.length, now: booked }}>
        <View style={[styles.barFill, { width: `${Math.round(share * 100)}%` }]} />
      </View>
      <Pressable accessibilityRole="button" onPress={cta.go} style={({ pressed }) => [styles.next, pressed && { opacity: 0.88 }]}>
        <AppText size={11} lineHeight={14} weight="bold" color="rgba(255,255,255,0.78)" style={styles.caps}>
          NEXT
        </AppText>
        <AppText size={15} lineHeight={20} weight="bold" color={colors.white} numberOfLines={1} style={styles.flex}>
          {cta.label}
        </AppText>
        <Icon name="arrow-right-01" size={18} color={colors.white} strokeWidth={2.2} />
      </Pressable>
    </View>
  );
}

const STAGE: Record<Stage, { icon: IconName; color: string; well: string; word: (v?: Vendor) => string }> = {
  booked: {
    icon: 'tick-02',
    color: colors.green,
    well: colors.greenBg,
    word: (v) => (v ? `Booked · ${v.name}` : 'Booked'),
  },
  asked: {
    icon: 'bubble-chat',
    color: festive.maroon,
    well: festive.petal,
    word: (v) => (v ? `Asked ${v.name}` : 'Asked'),
  },
  shortlisted: {
    icon: 'favourite',
    color: colors.sindoor,
    well: festive.petal,
    word: (v) => (v ? `Saved ${v.name}` : 'Saved'),
  },
  open: {
    icon: 'plus-sign',
    color: colors.muted,
    well: colors.canvas,
    word: () => 'Not started',
  },
};

/** What the ceremony needs, one row each: done, under way, or a Find button. */
/**
 * Still to book, as a stack of tiles: one kind of vendor on top, the next ones peeking behind.
 * Tapping the top tile sends it to the back and brings the next forward; its button goes to the
 * vendors (or the chat). Booked ones fold into one line underneath.
 */
export function Checklist({ parts, free, faces, day }: { parts: Part[]; free?: Partial<Record<CategoryId, number>>; faces?: Partial<Record<CategoryId, Vendor[]>>; day?: string }) {
  const todo = parts.filter((p) => p.stage !== 'booked').sort((a, b) => Number(Boolean(b.replied)) - Number(Boolean(a.replied)));
  const done = parts.filter((p) => p.stage === 'booked');
  const [at, setAt] = useState(0);
  // Each time a tile goes round to the back it gets a new key, so it slides out and fades back in.
  const [laps, setLaps] = useState<Record<string, number>>({});
  const n = todo.length;
  const start = n ? at % n : 0;
  const order = n ? [...todo.slice(start), ...todo.slice(0, start)] : [];
  const shown = order.slice(0, 3);
  const next = () => {
    if (n < 2) return;
    const top = order[0].category;
    setLaps((l) => ({ ...l, [top]: (l[top] ?? 0) + 1 }));
    setAt(at + 1);
  };
  // Short money: Rs 25k, Rs 1.2L.
  const short = (amount: number) => (amount >= 100000 ? `Rs ${(amount / 100000).toFixed(1).replace(/\.0$/, '')}L` : amount >= 1000 ? `Rs ${Math.round(amount / 1000)}k` : `Rs ${amount}`);
  const startsAt = (v: Vendor) => Math.min(...(v.packages?.length ? v.packages.map((x) => x.price) : [v.prices[0]?.amount ?? Infinity]));

  return (
    <View>
      {n ? (
        <View style={[styles.stack, { height: TILE_H + PEEK * (Math.min(n, 3) - 1) }]}>
          {[...shown].reverse().map((p) => {
            const depth = shown.indexOf(p);
            const s = STAGE[p.stage];
            const c = getCategory(p.category);
            const go = () =>
              p.stage === 'asked' && p.vendor
                ? router.push({ pathname: '/chat/[id]', params: { id: p.vendor.id } })
                : router.push({ pathname: '/browse', params: { category: p.category } });
            // One short status, with its glyph.
            const status = p.replied
              ? { icon: 'bubble-chat' as IconName, text: `${p.vendor?.name ?? 'They'} replied`, color: festive.maroon }
              : p.stage === 'open'
                ? { icon: 'plus-sign' as IconName, text: 'Not asked yet', color: colors.muted }
                : { icon: s.icon, text: p.vendor ? `${p.stage === 'asked' ? 'Asked' : 'Saved'} · ${p.vendor.name}` : s.word(), color: s.color };
            const line = status.text;
            const who = faces?.[p.category] ?? [];
            const k = free?.[p.category] ?? 0;
            const from = who.length ? startsAt(who[0]) : Infinity;
            const top = depth === 0;
            return (
              <Animated.View
                key={`${p.category}:${laps[p.category] ?? 0}`}
                entering={FadeIn.duration(260).delay(120)}
                exiting={SlideOutLeft.duration(260)}
                layout={LinearTransition.duration(260)}
                pointerEvents={top ? 'auto' : 'none'}
                aria-hidden={!top}
                style={[styles.tile, { top: PEEK * depth, zIndex: 10 - depth, transform: [{ scale: 1 - depth * 0.045 }] }, depth > 0 && styles.tileBack, depth > 0 && { backgroundColor: depth === 1 ? festive.petal : colors.lokta }]}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${c.label}: ${line}.${n > 1 ? ' Tap for the next one' : ''}`}
                  accessibilityElementsHidden={!top}
                  importantForAccessibility={top ? 'auto' : 'no-hide-descendants'}
                  onPress={next}
                  style={[styles.tileInner, !top && styles.tileQuiet]}>
                  <View style={styles.tileHead}>
                    <View style={[styles.tileWell, { backgroundColor: festive.petal }]}>
                      <Icon name={c.icon as IconName} size={22} color={festive.maroon} strokeWidth={1.7} />
                    </View>
                    <View style={styles.flex}>
                      <AppText size={19} lineHeight={23} weight="bold" numberOfLines={1}>
                        {c.label}
                      </AppText>
                      <View style={styles.status}>
                        <Icon name={status.icon} size={13} color={status.color} strokeWidth={2} />
                        <AppText size={13} lineHeight={17} weight={p.replied ? 'semibold' : undefined} color={status.color} numberOfLines={1} style={styles.flex}>
                          {status.text}
                        </AppText>
                      </View>
                    </View>
                    <AppText size={12.5} weight="semibold" color={colors.muted}>
                      {`${((start + depth) % n) + 1}/${n}`}
                    </AppText>
                  </View>
                  {/* Who could do it, at a glance: how many are free, where prices start, their faces. */}
                  <View style={styles.facts}>
                    {day ? (
                      <View style={[styles.fact, k ? styles.factGood : null]}>
                        <Icon name="calendar-03" size={14} color={k ? colors.green : colors.muted} strokeWidth={1.9} />
                        <AppText size={13} weight="semibold" color={k ? colors.green : colors.muted}>
                          {k ? `${k} free` : 'None free'}
                        </AppText>
                      </View>
                    ) : null}
                    {Number.isFinite(from) ? (
                      <View style={styles.fact}>
                        <Icon name="wallet-01" size={14} color={colors.ink} strokeWidth={1.9} />
                        <AppText size={13} weight="semibold">
                          {`${short(from)}+`}
                        </AppText>
                      </View>
                    ) : null}
                    {who.length ? (
                      <View style={styles.faceStack} accessible={false}>
                        {who.slice(0, 4).map((v, i) => (
                          <View key={v.id} style={[styles.face, i > 0 && styles.faceOver, { zIndex: 4 - i }]}>
                            <VendorPhoto vendor={v} height={26} rounded={13} style={styles.faceImg} />
                          </View>
                        ))}
                      </View>
                    ) : null}
                  </View>
                  <View style={styles.tileFoot}>
                    <Pressable accessibilityRole="link" onPress={go} style={({ pressed }) => [styles.tileGo, pressed && { opacity: 0.85 }]}>
                      <AppText size={14} weight="bold" color={colors.white}>
                        {p.stage === 'asked' ? (p.replied ? 'Read the reply' : 'Open the chat') : day ? 'See who’s free' : 'See who does it'}
                      </AppText>
                    </Pressable>
                    {n > 1 ? (
                      <View style={styles.tileNext}>
                        <AppText size={13.5} weight="semibold" color={festive.maroon}>
                          {`Next: ${getCategory(order[1].category).short}`}
                        </AppText>
                        <Icon name="arrow-right-01" size={15} color={festive.maroon} strokeWidth={2} />
                      </View>
                    ) : null}
                  </View>
                </Pressable>
              </Animated.View>
            );
          })}
        </View>
      ) : (
        <View style={styles.list}>
          <View style={styles.row}>
            <AppText size={14.5} weight="semibold" color={colors.green}>Everything on your list is booked.</AppText>
          </View>
        </View>
      )}
      {done.length ? (
        <View style={styles.booked}>
          <Icon name="tick-02" size={15} color={colors.green} strokeWidth={2.6} />
          <AppText size={13.5} lineHeight={19} color={colors.muted} style={styles.flex}>
            {`Booked: ${done.map((p) => getCategory(p.category).short).join(', ')}`}
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

const TILE_H = 182;
const PEEK = 14;

export type Reply = {
  vendor: Vendor;
  text: string;
  time: string;
  unread: boolean;
};

/** The latest word from each vendor, unread first. */
export function Replies({ items }: { items: Reply[] }) {
  return (
    <View style={styles.list}>
      {items.map((r, i) => (
        <Pressable
          key={r.vendor.id}
          accessibilityRole="link"
          accessibilityLabel={`${r.vendor.name}${r.unread ? ', unread' : ''}: ${r.text}`}
          onPress={() => router.push({ pathname: '/chat/[id]', params: { id: r.vendor.id } })}
          style={({ pressed }) => [styles.row, i > 0 && styles.rule, pressed && { opacity: 0.75 }]}>
          <View style={[styles.well, { backgroundColor: festive.petal }]}>
            <Icon name={getCategory(r.vendor.category).icon as IconName} size={18} color={festive.maroon} strokeWidth={1.7} />
          </View>
          <View style={styles.flex}>
            <View style={styles.replyTop}>
              <AppText size={15} lineHeight={20} weight={r.unread ? 'bold' : 'semibold'} numberOfLines={1} style={styles.flex}>
                {r.vendor.name}
              </AppText>
              <AppText size={12} lineHeight={16} color={colors.muted}>
                {r.time}
              </AppText>
            </View>
            <AppText size={13} lineHeight={17} color={r.unread ? festive.soft : colors.muted} numberOfLines={1}>
              {r.text}
            </AppText>
          </View>
          {r.unread ? <View style={styles.dot} /> : null}
        </Pressable>
      ))}
    </View>
  );
}

/** A section title with a link on the right. */
export function HomeHead({ title, sub, link, onLink }: { title: string; sub?: string; link?: string; onLink?: () => void }) {
  return (
    <View style={styles.head}>
      <View style={styles.flex}>
        <AppText size={19} lineHeight={25} weight="semibold" color={festive.heading} accessibilityRole="header">
          {title}
        </AppText>
        {sub ? (
          <AppText size={13.5} lineHeight={18} color={colors.muted}>
            {sub}
          </AppText>
        ) : null}
      </View>
      {link && onLink ? (
        <Pressable accessibilityRole="link" onPress={onLink} hitSlop={12} style={styles.link}>
          <AppText size={13.5} weight="semibold" color={festive.maroon}>
            {link}
          </AppText>
          <Icon name="arrow-right-01" size={16} color={festive.maroon} strokeWidth={2} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  facts: { marginTop: 14, marginBottom: 14, flexDirection: 'row', alignItems: 'center', gap: 8 },
  fact: { height: 30, paddingHorizontal: 10, borderRadius: 15, backgroundColor: colors.lokta, flexDirection: 'row', alignItems: 'center', gap: 6 },
  factGood: { backgroundColor: colors.greenBg },
  status: { marginTop: 2, flexDirection: 'row', alignItems: 'center', gap: 5 },
  faceStack: { marginLeft: 'auto', flexDirection: 'row' },
  face: { width: 30, height: 30, borderRadius: 15, borderWidth: 2, borderColor: colors.white, overflow: 'hidden', backgroundColor: colors.lokta },
  faceOver: { marginLeft: -10 },
  faceImg: { width: 26 },
  stack: { marginTop: 4, marginBottom: 4 },
  tile: {
    position: 'absolute', left: 0, right: 0, height: TILE_H, borderRadius: 22, backgroundColor: colors.white, borderWidth: 1, borderColor: 'rgba(107, 15, 26, 0.08)',
    boxShadow: '0px 22px 40px -18px rgba(107, 15, 26, 0.38), 0px 8px 16px -8px rgba(107, 15, 26, 0.16), 0px 1px 2px rgba(107, 15, 26, 0.08)',
  },
  tileBack: { boxShadow: '0px 10px 18px -12px rgba(107, 15, 26, 0.28)' },
  tileInner: { flex: 1, padding: 16 },
  tileQuiet: { opacity: 0 },
  tileHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  tileWell: { width: 46, height: 46, borderRadius: 15, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: 'rgba(232, 160, 32, 0.45)' },
  tileFoot: { marginTop: 'auto', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  tileGo: { minHeight: 42, paddingHorizontal: 18, borderRadius: 21, backgroundColor: festive.maroon, alignItems: 'center', justifyContent: 'center', boxShadow: '0px 6px 12px -6px rgba(107, 15, 26, 0.55)' },
  tileNext: { flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 1 },
  booked: { marginTop: 10, flexDirection: 'row', alignItems: 'flex-start', gap: 6, paddingHorizontal: 4 },
  flex: { flex: 1 },
  caps: { letterSpacing: 1.1 },
  plan: {
    borderRadius: 22,
    backgroundColor: colors.white,
    padding: 16,
    ...shadow.lift,
  },
  planTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  planIcon: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: festive.petal,
    alignItems: 'center',
    justifyContent: 'center',
  },
  switch: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: festive.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  planMid: {
    marginTop: 16,
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 10,
  },
  bar: {
    marginTop: 8,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.canvas,
    overflow: 'hidden',
  },
  barFill: { height: 6, borderRadius: 3, backgroundColor: colors.green },
  next: {
    marginTop: 16,
    minHeight: 50,
    paddingHorizontal: 16,
    borderRadius: 16,
    backgroundColor: colors.sindoor,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  list: {
    borderRadius: 20,
    backgroundColor: colors.white,
    paddingHorizontal: 14,
    ...shadow.lift,
  },
  row: {
    minHeight: 64,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  rule: { borderTopWidth: 1, borderTopColor: festive.divider },
  well: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  find: {
    height: 32,
    paddingHorizontal: 14,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: festive.maroon,
    justifyContent: 'center',
  },
  replyTop: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  dot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: colors.sindoor,
  },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  link: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingTop: 4 },
});
