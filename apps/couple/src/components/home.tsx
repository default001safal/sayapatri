// Home's building blocks: the plan card (what, when, how far along, and the one thing to do next),
// the checklist of what the ceremony needs, and the replies waiting.
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { EventIcon } from '@/components/EventIcon';
import { Icon, type IconName } from '@/components/Icon';
import type { EventKind } from '@/data/events';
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
 * Still to book: each kind of vendor the plan needs and not booked yet, with where it stands and
 * how many are free on the day, so the next tap is always a booking step. Booked ones fold into
 * one line underneath.
 */
export function Checklist({ parts, free, day }: { parts: Part[]; free?: Partial<Record<CategoryId, number>>; day?: string }) {
  const [all, setAll] = useState(false);
  const todo = parts.filter((p) => p.stage !== 'booked').sort((a, b) => Number(Boolean(b.replied)) - Number(Boolean(a.replied)));
  const done = parts.filter((p) => p.stage === 'booked');
  const shown = all ? todo : todo.slice(0, 5);
  const freeLine = (c: CategoryId) => {
    if (!day) return undefined;
    const n = free?.[c] ?? 0;
    return n ? `${n} free on ${day}` : `None free on ${day} yet`;
  };
  return (
    <View>
      <View style={styles.list}>
        {shown.map((p, i) => {
          const s = STAGE[p.stage];
          const open = () =>
            p.stage === 'asked' && p.vendor
              ? router.push({ pathname: '/chat/[id]', params: { id: p.vendor.id } })
              : router.push({ pathname: '/browse', params: { category: p.category } });
          const line = p.replied
            ? `${p.vendor?.name ?? 'They'} wrote back`
            : p.stage === 'open'
              ? (freeLine(p.category) ?? 'See who does it, and what it costs')
              : [s.word(p.vendor), freeLine(p.category)].filter(Boolean).join(' · ');
          return (
            <Pressable
              key={p.category}
              accessibilityRole="link"
              accessibilityLabel={`${getCategory(p.category).label}: ${line}`}
              onPress={open}
              style={({ pressed }) => [styles.row, i > 0 && styles.rule, pressed && { opacity: 0.75 }]}>
              <View style={[styles.well, { backgroundColor: s.well }]}>
                <Icon name={p.stage === 'open' ? (getCategory(p.category).icon as IconName) : s.icon} size={18} color={s.color} strokeWidth={1.8} />
              </View>
              <View style={styles.flex}>
                <AppText size={15} lineHeight={20} weight="semibold" numberOfLines={1}>
                  {getCategory(p.category).label}
                </AppText>
                <AppText size={13} lineHeight={17} color={p.replied ? festive.maroon : colors.muted} weight={p.replied ? 'semibold' : undefined} numberOfLines={1}>
                  {line}
                </AppText>
              </View>
              {p.stage === 'open' ? (
                <View style={styles.find}>
                  <AppText size={13} lineHeight={16} weight="bold" color={festive.maroon}>
                    Find
                  </AppText>
                </View>
              ) : (
                <Icon name="arrow-right-01" size={18} color={colors.muted} strokeWidth={2} />
              )}
            </Pressable>
          );
        })}
        {todo.length > 5 ? (
          <Pressable accessibilityRole="button" onPress={() => setAll(!all)} style={({ pressed }) => [styles.row, styles.rule, pressed && { opacity: 0.75 }]}>
            <AppText size={14} weight="semibold" color={festive.maroon} style={styles.flex}>
              {all ? 'Show fewer' : `${todo.length - 5} more to book`}
            </AppText>
            <Icon name="arrow-down-01" size={16} color={festive.maroon} strokeWidth={2} />
          </Pressable>
        ) : null}
        {!todo.length ? (
          <View style={styles.row}>
            <AppText size={14.5} weight="semibold" color={colors.green}>Everything on your list is booked.</AppText>
          </View>
        ) : null}
      </View>
      {done.length ? (
        <View style={styles.booked}>
          <Icon name="tick-02" size={15} color={colors.green} strokeWidth={2.6} />
          <AppText size={13.5} lineHeight={19} color={colors.muted} style={styles.flex}>
            {`Booked: ${done.map((p) => (p.vendor ? `${p.vendor.name} (${getCategory(p.category).short.toLowerCase()})` : getCategory(p.category).short)).join(', ')}`}
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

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
