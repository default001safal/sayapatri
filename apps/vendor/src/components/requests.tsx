import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Icon, type IconName } from '@/components/Icon';
import { kindLabel, type CelebrationKind } from '@/data/world';
import { coupleName, sayDay, useBusiness, usesAD, type CoupleRequest, type DayState, type RequestStatus } from '@/store/business';
import { colors } from '@/theme/tokens';

/**
 * The initials in one marigold-tint circle: "P B" for a couple, one letter for every other
 * ceremony, where there's a single name on the plan.
 */
export function CoupleAvatar({ couple, size = 40 }: { couple: [string, string]; size?: number }) {
  const font = Math.round(size * 0.36);
  return (
    <View accessible={false} style={[styles.avatar, { width: size, height: size, borderRadius: size / 2 }]}>
      <AppText font="display" size={font} lineHeight={font + 4} color={colors.marigoldDeep}>
        {couple[0]?.[0]?.toUpperCase() ?? '·'}
      </AppText>
      {couple[1] ? (
        <AppText font="display" size={font} lineHeight={font + 4} color={colors.sindoor}>
          {couple[1][0].toUpperCase()}
        </AppText>
      ) : null}
    </View>
  );
}

const STATUS: Record<RequestStatus, { label: string; bg: string; fg: string; icon?: IconName }> = {
  new: { label: 'New', bg: colors.sindoor, fg: colors.white },
  replied: { label: 'Replied', bg: colors.lokta, fg: colors.muted },
  quoted: { label: 'Waiting', bg: colors.bookedBg, fg: colors.muted, icon: 'clock-01' },
  held: { label: 'Held', bg: colors.tint, fg: colors.marigoldDeep, icon: 'calendar-heart' },
  booked: { label: 'Booked', bg: colors.green, fg: colors.white, icon: 'tick-02' },
  declined: { label: 'Declined', bg: colors.bookedBg, fg: colors.muted },
  cancelled: { label: 'Cancelled', bg: colors.bookedBg, fg: colors.muted },
};

export function StatusPill({ status }: { status: RequestStatus }) {
  const s = STATUS[status];
  return <Pill {...s} />;
}

const DAY: Record<DayState, { label: string; bg: string; fg: string; icon?: IconName }> = {
  free: { label: 'Free', bg: colors.greenBg, fg: colors.green, icon: 'tick-02' },
  held: { label: 'Held', bg: colors.tint, fg: colors.marigoldDeep, icon: 'calendar-heart' },
  booked: { label: 'Booked', bg: colors.sindoor, fg: colors.white, icon: 'tick-02' },
  closed: { label: 'Closed', bg: colors.bookedBg, fg: colors.muted, icon: 'calendar-remove-01' },
};

export function DayPill({ state }: { state: DayState }) {
  return <Pill {...DAY[state]} />;
}

function Pill({ label, bg, fg, icon }: { label: string; bg: string; fg: string; icon?: IconName }) {
  return (
    <View style={[styles.pill, { backgroundColor: bg }]}>
      {icon ? <Icon name={icon} size={12} color={fg} strokeWidth={2.2} /> : null}
      <AppText size={12.5} lineHeight={16} weight="bold" color={fg}>
        {label}
      </AppText>
    </View>
  );
}

/** One family's request in a list: who, the ceremony, the date and guests, the last message. */
export function RequestRow({ r, first, showDate = true, packageName, onOpen, selected }: { r: CoupleRequest; first?: boolean; showDate?: boolean; packageName?: string; onOpen?: (id: string) => void; selected?: boolean }) {
  const last = r.messages[r.messages.length - 1];
  const country = useBusiness((s) => s.country);
  const c = r.celebration;
  const what = c && c.kind !== 'wedding' ? `${kindLabel(c.kind as CelebrationKind)} in ${c.city}` : null;
  const meta = [showDate ? sayDay(r.dateKey, usesAD(country, r)) : null, r.eventLabel, what, `${r.guests} guests`, packageName ? `${packageName} package` : null, r.source ? `via ${r.source}` : r.livesIn ? `planning from ${r.livesIn}` : r.budget]
    .filter(Boolean)
    .join(' · ');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${coupleName(r.couple)}, ${meta}, ${STATUS[r.status].label}${r.unread ? ', unread' : ''}`}
      aria-selected={selected}
      onPress={() => (onOpen ? onOpen(r.id) : router.push({ pathname: '/request/[id]', params: { id: r.id } }))}
      style={({ pressed }) => [styles.row, !first && styles.rule, selected && styles.selected, pressed && { opacity: 0.7 }]}>
      <CoupleAvatar couple={r.couple} />
      <View style={styles.flex}>
        <View style={styles.top}>
          <AppText size={15} weight={r.unread ? 'bold' : 'semibold'} style={styles.flex} numberOfLines={1}>
            {coupleName(r.couple)}
          </AppText>
          <StatusPill status={r.status} />
        </View>
        <AppText size={12.5} color={colors.muted} numberOfLines={1}>
          {meta}
        </AppText>
        {last ? (
          <AppText size={13.5} color={r.unread ? colors.ink : colors.muted} numberOfLines={1}>
            {last.from === 'me' ? `You: ${last.text}` : last.text}
          </AppText>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // The one open in the pane beside the list.
  selected: { backgroundColor: colors.lokta },
  flex: { flex: 1, minWidth: 0 },
  avatar: { backgroundColor: colors.tint, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 1 },
  pill: { height: 24, paddingHorizontal: 8, borderRadius: 12, flexDirection: 'row', alignItems: 'center', gap: 4 },
  row: { minHeight: 66, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 12 },
  rule: { borderTopWidth: 1, borderTopColor: colors.lineSoft },
  top: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
