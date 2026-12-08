import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Chip, PrimaryButton } from '@/components/buttons';
import { EventIcon } from '@/components/EventIcon';
import { Icon, type IconName } from '@/components/Icon';
import { Sheet } from '@/components/sheet';
import { CATEGORY_EVENTS, datesWord, eventTitle, getEvent } from '@/data/events';
import { beginAnother, openEvent } from '@/data/sync';
import { CATEGORIES, getCategory } from '@/data/vendors';
import { dateLabel } from '@/lib/bs-calendar';
import type { Part } from '@/lib/plan';
import { useActiveEvent, useOtherEvents } from '@/store/events';
import { usePlanner } from '@/store/planner';
import { colors, festive, radius } from '@/theme/tokens';

/** Where each kind on the plan stands, as a mark on its chip. */
const MARK: Record<Part['stage'], { icon: IconName; color: string; bg: string; word: string }> = {
  booked: { icon: 'tick-02', color: colors.green, bg: colors.greenBg, word: 'booked' },
  asked: { icon: 'bubble-chat', color: festive.maroon, bg: festive.petal, word: 'asked' },
  shortlisted: { icon: 'favourite', color: festive.maroon, bg: festive.petal, word: 'saved' },
  open: { icon: 'plus-sign', color: colors.muted, bg: colors.white, word: 'to book' },
};

/**
 * The plan, opened from the ribbon: every kind of vendor it needs and where each stands, then the
 * things you do to a plan (its date, what it needs, family, the invitation), then the other plans.
 */
export function PlanSheet({ visible, onClose, parts, usesLagan, onInvite }: { visible: boolean; onClose: () => void; parts: Part[]; usesLagan: boolean; onInvite: () => void }) {
  const { kind, title, dates, booked, total } = useActiveEvent();
  const others = useOtherEvents();
  const [editing, setEditing] = useState(false);
  const go = (to: () => void) => {
    onClose();
    to();
  };
  const when = dates[0] ? dateLabel(dates[0]) : 'No date yet';
  const close = () => {
    setEditing(false);
    onClose();
  };

  if (editing) return <NeedsEditor visible={visible} onDone={() => setEditing(false)} onClose={close} />;

  return (
    <Sheet
      visible={visible}
      onClose={close}
      ne="तपाईंको कार्यक्रम"
      title={`${title} · ${when}`}
      sub={total ? `${booked} of ${total} vendors booked` : 'Pick what you need to start booking'}
      footer={<PrimaryButton label="Start another ceremony" onPress={() => go(beginAnother)} style={styles.flex} />}>
      <View style={styles.kinds}>
        {parts.map((p) => {
          const m = MARK[p.stage];
          const open = () =>
            go(() =>
              p.stage === 'booked' && p.vendor
                ? router.push({ pathname: '/booked/[id]', params: { id: p.vendor.id } })
                : p.stage === 'asked' && p.vendor
                  ? router.push({ pathname: '/chat/[id]', params: { id: p.vendor.id } })
                  : router.push({ pathname: '/browse', params: { category: p.category } }),
            );
          return (
            <Pressable
              key={p.category}
              accessibilityRole="link"
              accessibilityLabel={`${getCategory(p.category).label}, ${m.word}`}
              onPress={open}
              style={({ pressed }) => [styles.kind, { backgroundColor: m.bg }, pressed && { opacity: 0.8 }]}>
              <Icon name={p.stage === 'open' ? (getCategory(p.category).icon as IconName) : m.icon} size={16} color={m.color} strokeWidth={p.stage === 'booked' ? 2.6 : 1.8} />
              <AppText size={13.5} weight="semibold" numberOfLines={1}>
                {getCategory(p.category).short}
              </AppText>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.actions}>
        <Action icon="calendar-heart" label={dates.length ? `Change your ${datesWord(kind)}` : `Add your ${datesWord(kind)}`} onPress={() => go(() => router.push(usesLagan ? '/lagan' : '/celebrations'))} first />
        <Action
          icon="edit-02"
          label="Edit what you need"
          sub={`${total} kinds of vendor`}
          onPress={() => {
            // Nothing chosen yet means the ceremony's usual list: start editing from that, not from empty.
            const p = usePlanner.getState();
            if (!p.needs.length) p.update({ needs: getEvent(kind).needs });
            setEditing(true);
          }}
        />
        <Action icon="user-group" label="Invite family" sub="They plan with you; you choose what they can do" onPress={() => go(onInvite)} />
        <Action icon="mail-open-01" label="Make the invitation" sub="A page for guests, with RSVPs" onPress={() => go(() => router.push('/invitation'))} />
      </View>

      {others.length ? (
        <>
          <AppText size={13} weight="semibold" color={colors.muted} style={styles.label}>
            Your other plans
          </AppText>
          <View style={styles.actions}>
            {others.map((e, i) => (
              <Pressable key={e.id} accessibilityRole="button" onPress={() => go(() => void openEvent(e.id))} style={({ pressed }) => [styles.action, i > 0 && styles.rule, pressed && { opacity: 0.8 }]}>
                <View style={styles.well}>
                  <EventIcon kind={e.kind} size={20} />
                </View>
                <View style={styles.flex}>
                  <AppText size={15} weight="semibold" numberOfLines={1}>{eventTitle(e)}</AppText>
                  <AppText size={12.5} color={colors.muted}>{`${e.dates[0] ? dateLabel(e.dates[0]) : 'No date yet'} · ${e.booked} of ${Math.max(e.needs.length, e.booked)} booked`}</AppText>
                </View>
                <Icon name="arrow-right-01" size={16} color={colors.muted} strokeWidth={2} />
              </Pressable>
            ))}
          </View>
        </>
      ) : (
        <AppText size={12.5} lineHeight={17} color={colors.muted} style={styles.label}>
          {`Planning a ${getEvent(kind).noun} and something else too? Each ceremony gets its own plan, dates and family.`}
        </AppText>
      )}
    </Sheet>
  );
}

function Action({ icon, label, sub, onPress, first }: { icon: IconName; label: string; sub?: string; onPress: () => void; first?: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.action, !first && styles.rule, pressed && { opacity: 0.8 }]}>
      <View style={styles.well}>
        <Icon name={icon} size={19} color={festive.maroon} strokeWidth={1.8} />
      </View>
      <View style={styles.flex}>
        <AppText size={15} weight="semibold">{label}</AppText>
        {sub ? <AppText size={12.5} color={colors.muted}>{sub}</AppText> : null}
      </View>
      <Icon name="arrow-right-01" size={16} color={colors.muted} strokeWidth={2} />
    </Pressable>
  );
}

/** What the plan needs, changed in place: the count on the ribbon follows. */
function NeedsEditor({ visible, onDone, onClose }: { visible: boolean; onDone: () => void; onClose: () => void }) {
  const kind = usePlanner((s) => s.kind);
  const needs = usePlanner((s) => s.needs);
  const toggle = usePlanner((s) => s.toggleNeed);
  const fits = CATEGORIES.filter((c) => CATEGORY_EVENTS[c.id]?.includes(kind) ?? true);
  return (
    <Sheet visible={visible} onClose={onClose} ne="के-के चाहिन्छ?" title="What you need" sub={`For your ${getEvent(kind).noun}. Booked ones stay on.`}
      footer={<PrimaryButton label={`Done · ${needs.length} kinds`} onPress={onDone} style={styles.flex} />}>
      <View style={styles.chips}>
        {fits.map((c) => (
          <Chip key={c.id} label={c.label} selected={needs.includes(c.id)} onPress={() => toggle(c.id)} height={38} size={14} />
        ))}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  kinds: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  kind: { minHeight: 38, paddingHorizontal: 12, borderRadius: 19, borderWidth: 1, borderColor: colors.line, flexDirection: 'row', alignItems: 'center', gap: 6 },
  actions: { marginTop: 16, borderRadius: radius.md, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, overflow: 'hidden' },
  action: { minHeight: 58, paddingHorizontal: 14, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 12 },
  rule: { borderTopWidth: 1, borderTopColor: colors.lineSoft },
  well: { width: 36, height: 36, borderRadius: 12, backgroundColor: festive.petal, alignItems: 'center', justifyContent: 'center' },
  label: { marginTop: 16 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
