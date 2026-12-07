import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { IconButton, SparkPill } from '@/components/buttons';
import { Icon } from '@/components/Icon';
import { Mark } from '@/components/Mark';
import { lockedToast, MalaIntro, MonthSheet } from '@/components/mala';
import { RequestRow } from '@/components/requests';
import { TodayExtras } from '@/components/today-extras';
import { DEMO } from '@/lib/mode';
import * as api from '@/data/api';
import { atLeast, bothCalendars, PLAN_NAME, planNow } from '@/lib/launch';
import { page, useWide, wideColumn } from '@/lib/web';
import { LoktaGroup, NeEyebrow } from '@/components/ui';
import { addMonths, fromKey, toAD, toKey, todayBs, toNepaliDigits, weekdayShort, type DateKey } from '@/lib/bs-calendar';
import { numberWord, plural } from '@/lib/format';
import { EVENT_KINDS } from '@/data/events';
import { goToTab } from '@/lib/navigation';
import { saaitDays } from '@/lib/saait';
import { coupleName, isClosed, packageFor, sayDay, useBusiness, type DayState } from '@/store/business';
import { colors, layout, radius } from '@/theme/tokens';

/** The saait days worth showing: every saait day in the months where something is happening, in order. */
function seasonDays(calendar: Record<DateKey, DayState>, asked: Record<DateKey, number>): DateKey[] {
  const now = todayBs();
  const months: { year: number; month: number }[] = [];
  for (let i = 0; i < 8; i++) months.push(addMonths(now.year, now.month, i));
  const busy = new Set(Object.keys({ ...calendar, ...asked }).map((k) => k.slice(0, 7)));
  const pick = months.filter((m) => busy.has(toKey({ ...m, day: 1 }).slice(0, 7)));
  const use = pick.length ? pick : months.slice(0, 1);
  return use.flatMap((m) => saaitDays(m.year, m.month).map((day) => toKey({ ...m, day }))).slice(0, 10);
}

export default function TodayScreen() {
  const b = useBusiness();
  const fresh = b.requests.filter((r) => r.status === 'new');
  const asked = useMemo(() => {
    const m: Record<DateKey, number> = {};
    b.requests.forEach((r) => {
      if (!isClosed(r.status) && r.status !== 'booked') m[r.dateKey] = (m[r.dateKey] ?? 0) + 1;
    });
    return m;
  }, [b.requests]);
  const season = useMemo(() => seasonDays(b.calendar, asked), [b.calendar, asked]);
  const booked = b.requests.filter((r) => r.status === 'booked').length;
  const v = b.verification;
  // What Sayapatri brought them in the last 30 days. DEMO ONLY: sample numbers.
  const [stats, setStats] = useState<api.VendorStats | null>(DEMO ? { views: 412, saves: 38, requests: 9, replied: 8, booked: 2 } : null);
  useEffect(() => {
    if (DEMO || !b.vendorId) return;
    api.myStats(30).then(setStats, () => undefined);
  }, [b.vendorId]);
  const founding = b.foundingNo !== undefined && atLeast(planNow(b.plan, b.planUntil), 'premium');
  const [month, setMonth] = useState(false);

  // The sidebar already names the business and says where verification stands, so on a desktop
  // this row would be saying it twice.
  const wide = useWide();

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <ScrollView contentContainerStyle={[styles.content, wide ? wideColumn : page]} showsVerticalScrollIndicator={false}>
        {wide ? null : (
        <View style={styles.header}>
          <Mark size={30} />
          <View style={styles.flex}>
            <AppText size={15} weight="bold" numberOfLines={1}>
              {b.name}
            </AppText>
            {v.status === 'approved' ? (
              <View style={styles.badge}>
                <Icon name="checkmark-badge-01" size={13} color={colors.green} strokeWidth={1.8} />
                <AppText size={12.5} weight="semibold" color={colors.green}>{`Verified ${v.badge ?? ''}`}</AppText>
              </View>
            ) : (
              <AppText size={12.5} weight="semibold" color={v.status === 'submitted' ? colors.muted : colors.sindoor}>
                {v.status === 'submitted' ? 'In review · about two working days' : v.status === 'needs_more' ? 'We need a little more from you' : 'Not verified yet'}
              </AppText>
            )}
          </View>
          <IconButton icon="notification-01" label="Notification settings" onPress={() => router.push('/settings')} style={styles.edge} />
        </View>
        )}

        <NeEyebrow size={17}>{`नमस्ते, ${b.owner}`}</NeEyebrow>
        <AppText font="display" size={28} lineHeight={34} accessibilityRole="header">
          {fresh.length
            ? `${numberWord(fresh.length).replace(/^./, (c) => c.toUpperCase())} ${plural(fresh.length, 'couple')} ${fresh.length === 1 ? 'wants' : 'want'} your date`
            : b.asks.length
              ? 'Families have been asking for you'
              : 'You’re all caught up'}
        </AppText>

        <View style={wide ? styles.cols : undefined}>
          <View style={wide ? styles.main : undefined}>
        {founding ? (
          <Pressable accessibilityRole="button" onPress={() => router.push('/plan')} style={({ pressed }) => [styles.founding, pressed && { opacity: 0.88 }]}>
            <Mark size={34} />
            <View style={styles.flex}>
              <AppText size={14.5} weight="bold" color={colors.white}>
                {`Founding vendor #${b.foundingNo}`}
              </AppText>
              <AppText size={13} lineHeight={18} color="rgba(255,255,255,0.86)">
                {`${PLAN_NAME[planNow(b.plan, b.planUntil)]}, free until ${bothCalendars(b.planUntil ?? '2027-07-17')}`}
              </AppText>
            </View>
            <Icon name="arrow-right-01" size={18} color={colors.white} strokeWidth={2} />
          </Pressable>
        ) : null}
        {b.vendorId || DEMO ? <TodayExtras /> : null}
        {!b.about.trim() || !b.packages.length ? (
          <View style={styles.mala}>
            <MalaIntro compact />
          </View>
        ) : null}
        {v.status !== 'approved' ? (
          <Pressable accessibilityRole="button" onPress={() => router.push('/verification')} style={({ pressed }) => [styles.verify, pressed && { opacity: 0.85 }]}>
            <Icon name={v.status === 'submitted' ? 'clock-01' : 'checkmark-badge-01'} size={20} color={colors.marigoldDeep} strokeWidth={1.8} />
            <View style={styles.flex}>
              <AppText size={14.5} weight="bold">
                {v.status === 'submitted' ? 'Your listing is in review' : b.live ? 'You’re up, without the badge' : 'Couples can’t find you yet'}
              </AppText>
              <AppText size={13} lineHeight={18} color={colors.muted}>
                {v.status === 'submitted'
                  ? 'We check your photos, pages and past work. You can still reply to requests.'
                  : b.live
                    ? 'Families can find you already. Finish verification and the green badge goes on your listing.'
                    : 'Finish verification and your listing goes live.'}
              </AppText>
            </View>
            <Icon name="arrow-right-01" size={16} color={colors.muted} strokeWidth={2} />
          </Pressable>
        ) : null}

        {b.asks.length ? (
          // Families who asked for this business while nobody had claimed the listing. They were
          // waiting before the vendor ever signed in, so they come before anything else.
          <LoktaGroup
            numeral={toNepaliDigits(b.asks.length)}
            title={`${plural(b.asks.length, 'family', 'families')} asked for you`}
            sub={b.asks.length === 1 ? 'They asked before you joined' : 'They asked before you joined. Oldest first.'}
            style={styles.group}>
            {b.asks.map((ask, i) => (
              <View key={ask.id} style={[styles.askRow, i > 0 && styles.askRule]}>
                <View style={styles.flex}>
                  <AppText size={15} weight="bold">
                    {`${EVENT_KINDS.find((e) => e.kind === ask.kind)?.label ?? 'Ceremony'}${ask.city ? ` in ${ask.city}` : ''}`}
                  </AppText>
                  <AppText size={13.5} lineHeight={19} color={colors.muted}>
                    {[ask.dateKey ? sayDay(ask.dateKey, b.country !== 'NP') : 'Date not fixed yet', ask.guests ? `${ask.guests} guests` : null].filter(Boolean).join(' · ')}
                  </AppText>
                  {ask.note ? (
                    <AppText size={13.5} lineHeight={19} style={styles.askNote}>
                      {`“${ask.note}”`}
                    </AppText>
                  ) : null}
                </View>
              </View>
            ))}
            <AppText size={13} lineHeight={19} color={colors.muted} style={styles.askFoot}>
              Put your prices and free days up and they’ll be able to write to you.
            </AppText>
          </LoktaGroup>
        ) : null}

        {fresh.length ? (
          <LoktaGroup
            numeral={toNepaliDigits(fresh.length)}
            title="New requests"
            sub="Reply within 2 hours to keep your badge"
            right={<IconButton icon="arrow-right-01" label="All requests" background={colors.white} size={40} iconSize={18} strokeWidth={2} onPress={() => goToTab('/requests')} />}
            style={styles.group}>
            {fresh.map((r, i) => (
              <RequestRow key={r.id} r={r} first={i === 0} packageName={r.packageId ? packageFor(b.packages, r.packageId)?.name : undefined} />
            ))}
          </LoktaGroup>
        ) : b.asks.length ? null : (
          <View style={[styles.group, styles.empty]}>
            <AppText size={14.5} lineHeight={21} color={colors.muted} align="center">
              No new requests. Keep your calendar up to date and couples will find the dates you’re free.
            </AppText>
          </View>
        )}

          </View>
          <View style={wide ? styles.side : undefined}>
        <View style={styles.section}>
          <AppText size={16} weight="bold">
            This saait season
          </AppText>
          <Pressable accessibilityRole="link" onPress={() => goToTab('/calendar')} hitSlop={10}>
            <AppText size={13.5} weight="semibold">
              Calendar ›
            </AppText>
          </Pressable>
        </View>
        <ScrollView
          horizontal={!wide}
          scrollEnabled={!wide}
          showsHorizontalScrollIndicator={false}
          style={wide ? styles.stripWide : styles.strip}
          contentContainerStyle={wide ? styles.stripWrap : styles.stripContent}>
          {season.map((key) => {
            const state = b.calendar[key] ?? 'free';
            const who = b.requests.find((r) => r.dateKey === key && (r.status === 'booked' || r.status === 'held'));
            const n = asked[key] ?? 0;
            const dark = state === 'booked';
            return (
              <Pressable
                key={key}
                accessibilityRole="button"
                accessibilityLabel={`${sayDay(key, b.country !== 'NP')}, ${state}`}
                onPress={() => router.push({ pathname: '/calendar', params: { day: key } })}
                style={[styles.day, wide && styles.dayWide, state === 'booked' && styles.dayBooked, state === 'held' && styles.dayHeld, state === 'closed' && styles.dayClosed]}>
                <View style={styles.dayTop}>
                  <AppText font={b.country !== 'NP' ? 'display' : 'ne'} weight="semibold" size={26} lineHeight={30} color={dark ? colors.white : colors.ink}>
                    {b.country !== 'NP' ? String(toAD(fromKey(key)).getDate()) : toNepaliDigits(fromKey(key).day)}
                  </AppText>
                  <AppText size={11.5} color={dark ? 'rgba(255,255,255,0.8)' : colors.muted}>
                    {b.country !== 'NP' ? `${weekdayShort(key)}, ${sayDay(key, true).split(' ')[0]}` : weekdayShort(key)}
                  </AppText>
                </View>
                <AppText size={12.5} weight="bold" color={dark ? colors.white : colors.ink}>
                  {state === 'booked' ? 'Booked' : state === 'held' ? 'Held' : state === 'closed' ? 'Closed' : 'Free'}
                </AppText>
                <AppText size={12} lineHeight={16} color={dark ? 'rgba(255,255,255,0.85)' : colors.muted} numberOfLines={2}>
                  {who ? coupleName(who.couple) : n ? `${n} ${plural(n, 'request')}` : 'No requests yet'}
                </AppText>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={styles.section}>
          <AppText size={16} weight="bold">
            What Sayapatri brought you
          </AppText>
          <AppText size={13} color={colors.muted}>
            The last 30 days
          </AppText>
        </View>
        <View style={[styles.stats, wide && styles.statsWide]}>
          {stats ? (
            <>
              <Stat big={String(stats.views)} label="Couples saw you" />
              <Stat big={String(stats.saves)} label={plural(stats.saves, 'Save')} />
              <Stat big={String(stats.requests)} label={plural(stats.requests, 'Request')} />
              <Stat big={String(stats.booked)} label={plural(stats.booked, 'Booking')} />
            </>
          ) : (
            <>
              <Stat big={String(b.requests.length)} label={plural(b.requests.length, 'Request')} />
              <Stat big={String(fresh.length)} label="Waiting on you" />
              <Stat big={String(booked)} label={plural(booked, 'Booking')} />
            </>
          )}
        </View>
        <View style={styles.malaMonth}>
          <SparkPill label="Explain my month with Mala" onPress={() => (atLeast(planNow(b.plan, b.planUntil), 'premium') ? setMonth(true) : lockedToast('premium'))} />
        </View>
        {month ? <MonthSheet stats={stats} onClose={() => setMonth(false)} /> : null}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Stat({ big, label }: { big: string; label: string }) {
  return (
    <View style={styles.stat}>
      <AppText font="display" size={22} lineHeight={27}>
        {big}
      </AppText>
      <AppText size={12.5} color={colors.muted}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  mala: { marginTop: 16 },
  malaMonth: { marginTop: 10, flexDirection: 'row' },
  founding: { marginTop: 16, minHeight: 64, paddingHorizontal: 14, paddingVertical: 12, borderRadius: radius.lg, backgroundColor: colors.sindoor, flexDirection: 'row', alignItems: 'center', gap: 12 },
  askRow: { flexDirection: 'row', gap: 12, paddingVertical: 13, paddingHorizontal: 14 },
  askRule: { borderTopWidth: 1, borderTopColor: colors.lineSoft },
  askNote: { marginTop: 4 },
  askFoot: { paddingHorizontal: 14, paddingTop: 12, paddingBottom: 13, borderTopWidth: 1, borderTopColor: colors.lineSoft },
  flex: { flex: 1, minWidth: 0 },
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { paddingHorizontal: layout.gutter, paddingBottom: 32 },
  header: { minHeight: 56, marginTop: 4, marginBottom: 6, flexDirection: 'row', alignItems: 'center', gap: 10 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  edge: { marginRight: -10 },
  verify: { marginTop: 16, padding: 14, borderRadius: radius.lg, backgroundColor: colors.tint, flexDirection: 'row', alignItems: 'center', gap: 12 },
  group: { marginTop: 16 },
  empty: { padding: 20, borderRadius: radius.xl, backgroundColor: colors.fill },
  section: { marginTop: 26, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  // Side by side once there is room: what needs answering on the left, the season and the week's
  // numbers on the right, where they can be glanced at instead of scrolled to.
  cols: { flexDirection: 'row', gap: 28, alignItems: 'flex-start' },
  main: { flex: 1, minWidth: 0 },
  side: { width: 320 },
  strip: { marginTop: 10, marginHorizontal: -layout.gutter },
  stripWide: { marginTop: 10 },
  stripWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  stripContent: { paddingHorizontal: layout.gutter, gap: 8 },
  dayWide: { width: 152 },
  statsWide: { flexDirection: 'column' },
  day: { width: 112, padding: 12, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white, gap: 4 },
  dayBooked: { backgroundColor: colors.sindoor, borderColor: colors.sindoor },
  dayHeld: { backgroundColor: colors.tint, borderColor: colors.marigold },
  dayClosed: { backgroundColor: colors.bookedBg, borderColor: colors.bookedBg },
  dayTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  stats: { marginTop: 10, padding: 8, borderRadius: 18, backgroundColor: colors.fill, flexDirection: 'row', gap: 8 },
  stat: { flex: 1, padding: 12, borderRadius: radius.md, backgroundColor: colors.white, gap: 2 },
});
