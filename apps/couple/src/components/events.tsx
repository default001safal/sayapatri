import { router } from 'expo-router';
import { Image } from 'expo-image';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { PrimaryButton } from '@/components/buttons';
import { useColumnWidth } from '@/components/decor';
import { EventIcon } from '@/components/EventIcon';
import { Icon } from '@/components/Icon';
import { Sheet } from '@/components/sheet';
import { DEMO_PHOTOS, demoFocus } from '@/data/demo-photos';
import { ASTROLOGY, eventTitle, EXPLORE, getEvent, type EventKind } from '@/data/events';
import { ideasFor, type Idea } from '@/data/inspiration';
import { beginAnother, openEvent, startAnother } from '@/data/sync';
import { dateLabel } from '@/lib/bs-calendar';
import { plural } from '@/lib/format';
import { useActiveEvent, useOtherEvents } from '@/store/events';
import { usePlanner } from '@/store/planner';
import { colors, festive, layout, radius, shadow } from '@/theme/tokens';

/**
 * The ceremony being planned, as a thin ribbon under the search box: which one, its first date,
 * how far along, and a chevron that opens the rest. The only thing on Home that says where you are.
 */
export function EventRibbon({ onPress }: { onPress: () => void }) {
  const { kind, title, dates, booked, total } = useActiveEvent();
  const done = total ? Math.min(1, booked / total) : 0;
  const when = dates[0] ? dateLabel(dates[0]) : getEvent(kind).dateWord === 'lagan' ? 'No lagan dates yet' : 'No saait yet';
  const count = total ? `${booked} of ${total} vendors booked` : '';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${when}${count ? `, ${count}` : ''}. Open your plan`}
      onPress={onPress}
      style={({ pressed }) => [styles.ribbon, pressed && styles.ribbonPressed]}>
      <View style={styles.ribbonRow}>
        <View style={styles.ribbonWell}>
          <EventIcon kind={kind} size={21} color={festive.maroon} />
        </View>
        <AppText size={14.5} weight="bold" color={festive.onMaroon} numberOfLines={1} style={styles.flex}>
          {when}
          {count ? (
            <AppText size={14.5} weight="medium" color={festive.marigold}>
              {` · ${count}`}
            </AppText>
          ) : null}
        </AppText>
        <Icon name="arrow-down-01" size={15} color={festive.marigold} strokeWidth={2.4} />
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${Math.round(done * 100)}%` }]} />
      </View>
    </Pressable>
  );
}

/**
 * The plan's essentials, quietly, under "Still to book": its glyph, the day, how many kinds are
 * booked, and a thin line of progress. Tapping it opens the plan.
 */
export function PlanLine({ onPress }: { onPress: () => void }) {
  const { kind, title, dates, booked, total } = useActiveEvent();
  const done = total ? Math.min(1, booked / total) : 0;
  const when = dates[0] ? dateLabel(dates[0]) : getEvent(kind).dateWord === 'lagan' ? 'No lagan dates yet' : 'No saait yet';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${when}, ${booked} of ${total} vendors booked. Open your plan`}
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [styles.line, pressed && { opacity: 0.7 }]}>
      <View style={styles.lineRow}>
        <View style={styles.lineWell}>
          <EventIcon kind={kind} size={16} color={festive.maroon} />
        </View>
        <AppText size={13.5} lineHeight={18} weight="bold" color={festive.maroon} numberOfLines={1} style={styles.flex}>
          {when}
          <AppText size={13.5} lineHeight={18} weight="medium" color={colors.muted}>
            {total ? ` · ${booked} of ${total} vendors booked` : ''}
          </AppText>
        </AppText>
        <Icon name="arrow-down-01" size={14} color={festive.maroon} strokeWidth={2.4} />
      </View>
      <View style={styles.lineTrack}>
        <View style={[styles.lineFill, { width: `${Math.max(3, Math.round(done * 100))}%` }]} />
      </View>
    </Pressable>
  );
}

/** The eight ceremonies, four across: a life in order, then what comes round again. */
export function ExploreTiles() {
  return (
    <View accessibilityLabel="Ceremonies" style={styles.grid}>
      {EXPLORE.map((id) => {
        const label = id === 'astrology' ? ASTROLOGY.label : getEvent(id as EventKind).label;
        return (
          <Pressable
            key={id}
            accessibilityRole="link"
            accessibilityLabel={label}
            onPress={() => router.push(id === 'astrology' ? { pathname: '/browse', params: { category: 'astrologer' } } : { pathname: '/events/[kind]', params: { kind: id } })}
            style={styles.tile}>
            {({ pressed }) => (
              <>
                <View style={[styles.well, pressed && styles.pressedIn]}>
                  <EventIcon kind={id} size={38} />
                </View>
                <AppText size={11.5} weight="semibold" align="center" lineHeight={15} color={festive.heading} style={styles.tileLabel}>
                  {label}
                </AppText>
              </>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

/** A poster for one idea: the picture, a tag, two lines and the way in. */
function IdeaCard({ idea, width }: { idea: Idea; width: number }) {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${idea.lines.join(' ')} Explore ideas`}
      onPress={() => router.push({ pathname: '/browse', params: { category: idea.category } })}
      style={({ pressed }) => [styles.idea, { width }, pressed && { opacity: 0.9 }]}>
      <Image source={DEMO_PHOTOS[idea.photo]} style={{ width, height: 150 }} contentFit="cover" contentPosition={demoFocus(idea.photo)} accessible={false} />
      <View style={styles.shade} />
      <View style={styles.tag}>
        <AppText size={9.5} weight="bold" color={festive.maroon} style={styles.tagText}>
          {idea.tag}
        </AppText>
      </View>
      <View style={styles.ideaText}>
        <AppText size={19} lineHeight={24} weight="bold" color={colors.white}>
          {idea.lines[0]}
        </AppText>
        <AppText size={19} lineHeight={24} weight="bold" color={colors.white}>
          {idea.lines[1]}
        </AppText>
      </View>
      <View style={styles.ideaGo}>
        <AppText size={13} weight="semibold" color={colors.white}>
          Explore ideas
        </AppText>
        <Icon name="arrow-right-01" size={14} color={colors.white} strokeWidth={2.2} />
      </View>
    </Pressable>
  );
}

/** A scrollable row of ideas that suit the ceremony being planned. */
export function InspirationRow() {
  const kind = usePlanner((s) => s.kind);
  const ideas = ideasFor(kind);
  const width = Math.min(318, useColumnWidth() - layout.gutter * 2 - 32);
  if (!ideas.length) return null;
  return (
    <>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {ideas.map((i) => (
          <IdeaCard key={i.id} idea={i} width={width} />
        ))}
      </ScrollView>
      <View style={styles.dots}>
        {ideas.slice(0, 3).map((i, n) => (
          <View key={i.id} style={[styles.dot, n === 0 && styles.dotOn]} />
        ))}
      </View>
    </>
  );
}

/** Your plans, and the way to begin another. */
export function SwitchSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const others = useOtherEvents();
  const { title, kind, dates, booked, total } = useActiveEvent();
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      ne="तपाईंका कार्यक्रम"
      title="Your plans"
      sub="Each one keeps its own dates, vendors, chats and family."
      footer={
        <PrimaryButton
          label="Start another"
          onPress={() => {
            onClose();
            beginAnother();
          }}
          style={styles.flex}
        />
      }>
      <View style={styles.card}>
        <Row
          kind={kind}
          title={title}
          when={dates[0] ? dateLabel(dates[0]) : 'No date yet'}
          booked={booked}
          total={total}
          active
          first
          onPress={onClose}
        />
        {others.map((e) => (
          <Row
            key={e.id}
            kind={e.kind}
            title={eventTitle(e)}
            when={e.dates[0] ? dateLabel(e.dates[0]) : 'No date yet'}
            booked={e.booked}
            total={Math.max(e.needs.length, e.booked)}
            onPress={async () => {
              onClose();
              await openEvent(e.id);
            }}
          />
        ))}
      </View>
      <View style={styles.note}>
        <Icon name="lock-key" size={15} color={colors.muted} strokeWidth={1.7} />
        <AppText size={13} lineHeight={18} color={colors.muted} style={styles.flex}>
          Whoever you invite joins one plan. They never see the others.
        </AppText>
      </View>
    </Sheet>
  );
}

function Row({
  kind, title, when, booked, total, active = false, first = false, onPress,
}: {
  kind: EventKind; title: string; when: string; booked: number; total: number; active?: boolean; first?: boolean; onPress: () => void;
}) {
  const done = total ? Math.min(1, booked / total) : 0;
  return (
    <Pressable
      accessibilityRole="button"
      aria-selected={active}
      accessibilityLabel={`${title}, ${when}, ${booked} of ${total} booked`}
      onPress={onPress}
      style={({ pressed }) => [styles.rowItem, !first && styles.rowLine, active && styles.rowOn, pressed && { opacity: 0.85 }]}>
      <View style={[styles.rowWell, active && styles.rowWellOn]}>
        <EventIcon kind={kind} size={26} />
      </View>
      <View style={styles.flex}>
        <AppText size={15.5} weight="bold" numberOfLines={1}>
          {title}
        </AppText>
        <AppText size={12.5} color={colors.muted} numberOfLines={1}>
          {`${when}${total ? ` · ${booked} of ${total} booked` : ''}`}
        </AppText>
        {total ? (
          <View style={styles.rowTrack}>
            <View style={[styles.rowFill, { width: `${Math.round(done * 100)}%` }]} />
          </View>
        ) : null}
      </View>
      {active ? <Icon name="tick-02" size={18} color={colors.sindoor} strokeWidth={2.6} /> : null}
    </Pressable>
  );
}

/** Begin a ceremony: the eight tiles, then straight into onboarding for the one they picked. */
export function startEventFlow(kind: EventKind) {
  startAnother(kind);
  // Same as beginAnother: the app's screens unmount first, so the move waits a frame.
  setTimeout(() => router.replace('/onboarding/couple'), 0);
}

/** "4 of 9 booked" and the like, for anywhere that needs the words. */
export const bookedLine = (booked: number, total: number) =>
  total ? `${booked} of ${total} booked` : `${booked} ${plural(booked, 'booking')}`;

const styles = StyleSheet.create({
  line: { marginTop: 0 },
  lineRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  lineWell: { width: 26, height: 26, borderRadius: 9, backgroundColor: festive.petal, alignItems: 'center', justifyContent: 'center' },
  lineTrack: { marginTop: 8, height: 3, borderRadius: 2, backgroundColor: 'rgba(107, 15, 26, 0.10)', overflow: 'hidden' },
  lineFill: { height: 3, borderRadius: 2, backgroundColor: festive.maroon },
  flex: { flex: 1 },
  dim: { opacity: 0.85 },
  ribbon: { marginTop: 14, borderRadius: 16, backgroundColor: festive.maroon, overflow: 'hidden', ...shadow.lift },
  ribbonPressed: { transform: [{ translateY: 1 }], ...shadow.liftPressed },
  ribbonRow: { height: 46, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 10 },
  ribbonWell: { width: 30, height: 30, borderRadius: 10, backgroundColor: festive.onMaroon, alignItems: 'center', justifyContent: 'center' },
  track: { height: 3, backgroundColor: 'rgba(255,246,232,0.25)' },
  fill: { height: 3, backgroundColor: festive.marigold },
  grid: { marginTop: 14, flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 },
  tile: { width: '25%', alignItems: 'center' },
  tileLabel: { marginTop: 7, paddingHorizontal: 2 },
  well: { width: 76, height: 76, borderRadius: 22, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', ...shadow.lift },
  pressedIn: { transform: [{ translateY: 1 }], ...shadow.liftPressed },
  row: { gap: 12, paddingTop: 12, paddingBottom: 2 },
  idea: { height: 150, borderRadius: 18, overflow: 'hidden', backgroundColor: festive.maroon },
  shade: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(31,20,14,0.45)' },
  tag: { position: 'absolute', left: 14, top: 13, backgroundColor: colors.white, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4 },
  tagText: { letterSpacing: 0.8 },
  ideaText: { position: 'absolute', left: 14, top: 44 },
  ideaGo: { position: 'absolute', left: 14, bottom: 14, flexDirection: 'row', alignItems: 'center', gap: 6 },
  dots: { flexDirection: 'row', gap: 5, justifyContent: 'center', paddingTop: 10 },
  dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: festive.petal },
  dotOn: { width: 18, backgroundColor: festive.maroon },
  card: { borderRadius: radius.md, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, overflow: 'hidden' },
  rowItem: { minHeight: 68, paddingHorizontal: 14, paddingVertical: 11, flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowLine: { borderTopWidth: 1, borderTopColor: colors.lineSoft },
  rowOn: { backgroundColor: festive.petal },
  rowWell: { width: 46, height: 46, borderRadius: 15, backgroundColor: festive.petal, alignItems: 'center', justifyContent: 'center' },
  rowWellOn: { backgroundColor: colors.white },
  rowTrack: { marginTop: 6, height: 4, maxWidth: 150, borderRadius: 2, backgroundColor: colors.lineSoft, overflow: 'hidden' },
  rowFill: { height: 4, backgroundColor: festive.maroon },
  note: { marginTop: 14, flexDirection: 'row', alignItems: 'flex-start', gap: 7 },
});
