import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View, type ScrollViewInstance } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { AdvancePay } from '@/components/AdvancePay';
import { AppText } from '@/components/AppText';
import { IconButton, PrimaryButton, SecondaryButton } from '@/components/buttons';
import { Tika } from '@/components/decor';
import { Icon, type IconName } from '@/components/Icon';
import { canReview, ReviewSheet, Stars } from '@/components/reviews';
import { DashedLine, OutlineCard } from '@/components/LaganCard';
import { Mark } from '@/components/Mark';
import { Sheet } from '@/components/sheet';
import { DropoutSheet } from '@/components/vendorExtras';
import { VendorPhoto } from '@/components/vendors';
import { getCategory, getVendor, type Vendor, vendorCurrency } from '@/data/vendors';
import { availabilityFor } from '@/lib/availability';
import { addDaysBs, adShort, dateLabel, fromKey, monthLabel, toKey, todayBs, toNepaliDigits, weekdayLong, weekdayShort } from '@/lib/bs-calendar';
import { formatMoney } from '@/lib/format';
import { priceFor } from '@/lib/mala';
import { goToTab } from '@/lib/navigation';
import { DEMO } from '@/lib/mode';
import { replyLater } from '@/lib/replies';
import { usePlanner, type Thread } from '@/store/planner';
import { colors, fonts, layout, radius, shadow } from '@/theme/tokens';

export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const vendor = getVendor(id);
  const thread = usePlanner((s) => (id ? s.threads[id] : undefined));
  if (!vendor || !thread) return <NoChat vendorId={vendor?.id} />;
  return <Chat vendor={vendor} thread={thread} />;
}

/** What the request covers, in a few words: "300 guests · hall + lawn". */
function requestDetail(vendor: Vendor, guests: number) {
  const extra = vendor.prices[1]?.label.replace(/ booking$/i, '').toLowerCase();
  return vendor.category === 'venue' ? `${guests} guests${extra ? ` · ${extra}` : ''}` : priceFor(vendor, guests).detail;
}

const advanceFor = (total: number) => Math.round((total * 0.1) / 5000) * 5000 || 5000;

/** A conversation with one vendor: the request pinned on lokta, quick replies, a held date, and booking. */
function Chat({ vendor, thread }: { vendor: Vendor; thread: Thread }) {
  const insets = useSafeAreaInsets();
  const p = usePlanner();
  const hold = p.holds[vendor.id];
  const bookedOn = p.booked[vendor.id];
  const [draft, setDraft] = useState('');
  const [visit, setVisit] = useState(false);
  const [dropped, setDropped] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const reviewable = canReview(bookedOn, p.reviewed[vendor.id]);
  const scroll = useRef<ScrollViewInstance>(null);
  const label = dateLabel(thread.dateKey);
  const status = bookedOn ? 'booked' : hold ? 'held' : availabilityFor(vendor, thread.dateKey);
  const lastFromVendor = thread.messages[thread.messages.length - 1]?.from === 'vendor';
  const asked = (t: string) => thread.messages.some((m) => m.from === 'me' && m.text.startsWith(t));
  const { markRead } = p;

  useEffect(() => {
    if (thread.unread) markRead(vendor.id);
  }, [thread.unread, vendor.id, markRead]);
  useEffect(() => {
    const t = setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 80);
    return () => clearTimeout(t);
  }, [thread.messages.length, hold, bookedOn]);

  const send = (text: string) => {
    const t = text.trim();
    if (!t) return;
    p.sendMessage(vendor.id, t);
    setDraft('');
    return t;
  };

  const askHold = () => {
    send(`Yes please, hold ${label} for us.`);
    // The vendor holds it from their app; the hold arrives here when they do.
    if (!DEMO) return;
    const until = dateLabel(toKey(addDaysBs(todayBs(), 14)));
    setTimeout(() => {
      const s = usePlanner.getState();
      s.receive(vendor.id, `Done! ${label} is held for you until ${until}. Take your time.`);
      s.holdDate(vendor.id, { dateKey: thread.dateKey, until });
    }, 2000);
  };

  const askQuote = () => {
    send(`Could you send a full quote for ${thread.guests} guests on ${label}?`);
    const { amount, detail } = priceFor(vendor, thread.guests);
    replyLater(vendor.id, `Of course. ${detail}: ${formatMoney(amount, vendorCurrency(vendor))} all in. An advance of ${formatMoney(advanceFor(amount), vendorCurrency(vendor))} confirms the date; the rest is paid on the day.`);
  };

  const quick: { icon: IconName; label: string; onPress: () => void }[] = [];
  if (!hold && !bookedOn && status === 'free') quick.push({ icon: 'calendar-heart', label: `Hold ${label}`, onPress: askHold });
  if (!bookedOn && !hold?.visit && vendor.category === 'venue') quick.push({ icon: 'location-01', label: 'Book a visit', onPress: () => setVisit(true) });
  if (!bookedOn && !asked('Could you send a full quote')) quick.push({ icon: 'wallet-01', label: 'Ask for a quote', onPress: askQuote });
  if (bookedOn) quick.push({ icon: 'information-circle', label: 'They dropped out', onPress: () => setDropped(true) });

  const total = priceFor(vendor, thread.guests).amount;

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.header}>
          <IconButton icon="arrow-left-01" label="Back" size={40} iconSize={20} bordered onPress={() => (router.canGoBack() ? router.back() : goToTab('/inbox'))} style={styles.back} />
          <Pressable accessibilityRole="link" accessibilityLabel={`${vendor.name}. Open profile`} onPress={() => router.push({ pathname: '/vendor/[id]', params: { id: vendor.id } })} style={styles.who}>
            <VendorPhoto vendor={vendor} height={40} rounded={20} style={styles.avatar} />
            <View style={styles.flex}>
              <AppText size={16} weight="bold" numberOfLines={1}>
                {vendor.name}
              </AppText>
              <View style={styles.verified}>
                <Icon name="checkmark-badge-01" size={13} color={colors.green} strokeWidth={1.8} />
                <AppText size={12.5} color={colors.muted} numberOfLines={1}>
                  Verified · replies in about 2 hours
                </AppText>
              </View>
            </View>
          </Pressable>
          <IconButton
            icon="call-02"
            label="Call"
            strokeWidth={1.6}
            onPress={() => p.showToast({ text: 'Calls open once they accept. Message them here for now.', icon: 'information-circle' })}
          />
        </View>

        {hold ? null : (
          <OutlineCard size="short" style={styles.strip}>
            <View style={styles.stripRow}>
              <View>
                <AppText font="ne" weight="semibold" size={24} lineHeight={28} color={colors.paperInk}>
                  {toNepaliDigits(fromKey(thread.dateKey).day)}
                </AppText>
                <Tika size={6} style={styles.numTika} />
              </View>
              <View style={styles.flex}>
                <AppText size={14.5} weight="bold" color={colors.paperInk}>{`Request · ${label}`}</AppText>
                <AppText size={12.5} color={colors.paperMuted} numberOfLines={1}>
                  {requestDetail(vendor, thread.guests)}
                </AppText>
              </View>
              <StatusPill status={status} />
            </View>
          </OutlineCard>
        )}

        <ScrollView ref={scroll} style={styles.flex} contentContainerStyle={styles.messages} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <AppText size={12.5} align="center" color={colors.muted} style={styles.day}>
            <AppText font="neBody" size={12.5} color={colors.muted}>
              आज
            </AppText>
            {' · Today'}
          </AppText>
          {thread.messages.map((m) =>
            m.from === 'me' ? (
              <View key={m.id} style={styles.mine}>
                <View style={styles.bubbleMine}>
                  <AppText size={15} lineHeight={22}>
                    {m.text}
                  </AppText>
                </View>
                <View style={styles.metaMine}>
                  <AppText size={11.5} color={colors.muted}>
                    {m.time}
                  </AppText>
                  <Icon name="tick-02" size={12} color={colors.green} strokeWidth={2.4} />
                </View>
              </View>
            ) : (
              <View key={m.id} style={styles.theirs}>
                <View style={styles.bubbleTheirs}>
                  <AppText size={15} lineHeight={22}>
                    {m.text}
                  </AppText>
                </View>
                <AppText size={11.5} color={colors.muted} style={styles.metaTheirs}>
                  {m.time}
                </AppText>
              </View>
            ),
          )}

          {hold ? (
            <OutlineCard style={styles.held}>
              <AppText font="ne" weight="semibold" size={15} lineHeight={20} color={colors.sindoor}>
                {bookedOn ? 'बुक भयो' : 'तपाईंको लागि राखेको'}
              </AppText>
              <View style={styles.heldTop}>
                <View>
                  <AppText font="ne" weight="semibold" size={30} lineHeight={34} color={colors.paperInk}>
                    {toNepaliDigits(fromKey(hold.dateKey).day)}
                  </AppText>
                  <Tika size={6} style={styles.numTika} />
                </View>
                <View style={styles.flex}>
                  <AppText size={15} weight="bold" color={colors.paperInk}>
                    {bookedOn ? `${dateLabel(hold.dateKey)} is booked` : `${dateLabel(hold.dateKey)} is held for you`}
                  </AppText>
                  <AppText size={12.5} color={colors.paperMuted}>
                    {bookedOn ? 'A receipt is in your Inbox' : `Until ${hold.until}${hold.visit ? ` · visit ${hold.visit}` : ''}`}
                  </AppText>
                </View>
              </View>
              <View style={styles.heldRule}>
                <DashedLine length={0} />
              </View>
              <View style={styles.heldLine}>
                <AppText size={13.5} color={colors.paperInk} style={styles.flex}>
                  {vendor.category === 'venue' ? `${(vendor.prices[1]?.label ?? 'Venue').replace(/ booking$/i, '')}, ${thread.guests} guests` : getCategory(vendor.category).label}
                </AppText>
                <AppText size={14} weight="bold" color={colors.paperInk}>
                  {formatMoney(total, vendorCurrency(vendor))}
                </AppText>
              </View>
              {bookedOn ? (
                <AdvancePay vendor={vendor} requestId={p.requestIds[vendor.id]} fallbackAdvance={advanceFor(total)} />
              ) : (
                <AppText size={12.5} color={colors.paperMuted}>
                  {`Advance to confirm: ${formatMoney(advanceFor(total), vendorCurrency(vendor))} · the rest on the day`}
                </AppText>
              )}
            </OutlineCard>
          ) : null}

          {reviewable ? (
            <View style={styles.askReview}>
              <AppText size={15} weight="bold">{`How was ${vendor.name}?`}</AppText>
              <AppText size={13.5} lineHeight={19} color={colors.muted}>
                Families planning after you read these. It takes a minute.
              </AppText>
              <PrimaryButton label="Leave a review" height={46} onPress={() => setReviewing(true)} style={styles.askReviewBtn} />
            </View>
          ) : p.reviewed[vendor.id] ? (
            <View style={styles.reviewed}>
              <Stars value={p.reviewed[vendor.id]} size={13} />
              <AppText size={13} color={colors.muted}>
                Your review is on their listing
              </AppText>
            </View>
          ) : null}

          {quick.length && lastFromVendor ? (
            <View style={styles.quick}>
              {quick.map((q) => (
                <Pressable key={q.label} accessibilityRole="button" onPress={q.onPress} style={({ pressed }) => [styles.quickBtn, pressed && { backgroundColor: colors.lokta }]}>
                  <Icon name={q.icon} size={15} color={colors.sindoor} strokeWidth={1.8} />
                  <AppText size={14} weight="semibold">
                    {q.label}
                  </AppText>
                </Pressable>
              ))}
            </View>
          ) : null}
        </ScrollView>

        {hold && !bookedOn ? (
          <View style={[styles.bottom, { paddingBottom: Math.max(insets.bottom, 12) + 4 }]}>
            <SecondaryButton
              label="Not yet"
              onPress={() => p.showToast({ text: `No rush. They’ll hold ${dateLabel(hold.dateKey)} until ${hold.until}.`, icon: 'calendar-heart' })}
              style={styles.notYet}
            />
            <PrimaryButton
              label={confirming ? 'Booking…' : 'Confirm booking'}
              disabled={confirming}
              onPress={async () => {
                setConfirming(true);
                const ok = await p.confirmBooking(vendor.id);
                setConfirming(false);
                if (!ok) return;
                p.sendMessage(vendor.id, `We’d like to confirm ${dateLabel(hold.dateKey)}. Thank you!`);
                router.push({ pathname: '/booked/[id]', params: { id: vendor.id } });
              }}
              style={styles.flex}
            />
          </View>
        ) : (
          <View style={[styles.composer, { paddingBottom: Math.max(insets.bottom, 10) + 2 }]}>
            <View style={styles.inputWrap}>
              <IconButton icon="attachment-01" label="Attach a file" size={36} iconSize={18} color={colors.muted} onPress={() => p.showToast({ text: 'Attachments are coming soon.', icon: 'information-circle' })} />
              <TextInput
                value={draft}
                onChangeText={setDraft}
                placeholder="Message"
                placeholderTextColor={colors.placeholder}
                accessibilityLabel={`Message ${vendor.name}`}
                returnKeyType="send"
                onSubmitEditing={() => send(draft)}
                style={styles.input}
              />
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="Send" onPress={() => send(draft)} style={({ pressed }) => [styles.send, pressed && { backgroundColor: colors.sindoorPressed }, !draft.trim() && styles.sendIdle]}>
              <Icon name="arrow-up-02" size={22} color={colors.white} strokeWidth={2} />
            </Pressable>
          </View>
        )}
      </KeyboardAvoidingView>

      {reviewing ? <ReviewSheet vendor={vendor} onClose={() => setReviewing(false)} /> : null}
      {dropped ? <DropoutSheet vendor={vendor} requestId={usePlanner.getState().requestIds[vendor.id]} onClose={() => setDropped(false)} /> : null}
      {visit ? (
        <VisitSheet
          vendor={vendor}
          onClose={() => setVisit(false)}
          onAsk={(day, time) => {
            setVisit(false);
            const holdNote = hold ? '' : ` and hold ${label}`;
            send(`Could we visit on ${day} at ${time}${holdNote}?`);
            if (!DEMO) return;
            setTimeout(() => {
              const s = usePlanner.getState();
              const short = `${day.split(',')[0].slice(0, 3)} ${time}`;
              if (!s.holds[vendor.id]) s.holdDate(vendor.id, { dateKey: thread.dateKey, until: dateLabel(toKey(addDaysBs(todayBs(), 14))) });
              s.setVisit(vendor.id, short);
              s.receive(vendor.id, `Done! ${label} is held for you, and ${day.split(',')[0]} at ${time} works. See you then.`);
            }, 2000);
          }}
        />
      ) : null}
    </SafeAreaView>
  );
}

function StatusPill({ status }: { status: 'free' | 'booked' | 'pending' | 'held' }) {
  const map = {
    free: { label: 'Free', bg: colors.greenBg, fg: colors.green, icon: 'tick-02' as IconName },
    held: { label: 'Held', bg: colors.tint, fg: colors.marigoldDeep, icon: 'calendar-heart' as IconName },
    booked: { label: 'Booked', bg: colors.green, fg: colors.white, icon: 'tick-02' as IconName },
    pending: { label: 'Waiting', bg: colors.bookedBg, fg: colors.muted, icon: 'clock-01' as IconName },
  }[status];
  return (
    <View style={[styles.pill, { backgroundColor: map.bg }]}>
      <Icon name={map.icon} size={12} color={map.fg} strokeWidth={2.4} />
      <AppText size={12.5} lineHeight={16} weight="bold" color={map.fg}>
        {map.label}
      </AppText>
    </View>
  );
}

const TIMES = ['10:00', '11:00', '12:00', '2:00', '3:00', '4:00'];

/** Pick a day and a time to see the venue. SAMPLE ONLY: the full day and taken slot stand in for the venue's real calendar. */
function VisitSheet({ vendor, onClose, onAsk }: { vendor: Vendor; onClose: () => void; onAsk: (day: string, time: string) => void }) {
  const days = Array.from({ length: 5 }, (_, i) => addDaysBs(todayBs(), i + 1));
  const [day, setDay] = useState(3);
  const [time, setTime] = useState('11:00');
  const d = days[day];
  const dayText = `${weekdayLong(toKey(d))}, ${dateLabel(toKey(d))}`;
  return (
    <Sheet visible onClose={onClose} ne="हेर्न जाने" title="Book a visit" footer={<PrimaryButton label={`Ask for ${dayText} · ${time}`} onPress={() => onAsk(dayText, time)} style={styles.flex} />}>
      <View style={styles.visitVendor}>
        <VendorPhoto vendor={vendor} height={44} rounded={12} style={styles.thumb} />
        <View style={styles.flex}>
          <AppText size={15} weight="bold">
            {vendor.name}
          </AppText>
          <AppText size={12.5} color={colors.muted}>
            {vendor.place ?? vendor.area}
          </AppText>
        </View>
      </View>
      <AppText size={14} weight="semibold" style={styles.sheetLabel}>
        {`Day · ${monthLabel(d.year, d.month)}`}
      </AppText>
      <View accessibilityRole="radiogroup" style={styles.days}>
        {days.map((x, i) => {
          const key = toKey(x);
          const full = i === 1;
          const on = i === day;
          return (
            <Pressable
              key={key}
              accessibilityRole="radio"
              aria-checked={on} aria-disabled={full}
              accessibilityLabel={`${weekdayLong(key)}, ${dateLabel(key)}${full ? ', full' : ''}`}
              disabled={full}
              onPress={() => setDay(i)}
              style={[styles.dayTile, on && styles.tileOn, full && styles.tileFull]}>
              <AppText size={11.5} color={colors.muted}>
                {weekdayShort(key)}
              </AppText>
              <View>
                <AppText font="ne" weight="semibold" size={19} lineHeight={23} color={full ? colors.muted : colors.ink}>
                  {toNepaliDigits(x.day)}
                </AppText>
                {on ? <Tika size={5} style={styles.dayTika} /> : null}
              </View>
              <AppText size={11.5} color={colors.muted}>
                {adShort(key)}
              </AppText>
            </Pressable>
          );
        })}
      </View>
      <AppText size={14} weight="semibold" style={styles.sheetLabel}>
        Time
      </AppText>
      <View accessibilityRole="radiogroup" style={styles.times}>
        {TIMES.map((t) => {
          const taken = t === '12:00';
          const on = t === time;
          return (
            <Pressable
              key={t}
              accessibilityRole="radio"
              aria-checked={on} aria-disabled={taken}
              disabled={taken}
              onPress={() => setTime(t)}
              style={[styles.time, on && styles.tileOn, taken && styles.tileFull]}>
              {on ? <Tika size={5} /> : null}
              <AppText size={14.5} weight={on ? 'bold' : 'medium'} color={taken ? colors.muted : colors.ink} style={taken && styles.struck}>
                {t}
              </AppText>
            </Pressable>
          );
        })}
      </View>
      <View style={styles.note}>
        <Icon name="clock-01" size={14} color={colors.muted} strokeWidth={1.7} />
        <AppText size={12.5} color={colors.muted}>
          The vendor confirms in chat. You can bring family.
        </AppText>
      </View>
    </Sheet>
  );
}

function NoChat({ vendorId }: { vendorId?: string }) {
  return (
    <SafeAreaView style={[styles.screen, styles.noChat]}>
      <Mark size={52} />
      <AppText font="ne" weight="semibold" size={15} color={colors.sindoor}>
        अहिलेसम्म केही छैन
      </AppText>
      <AppText font="display" size={21} lineHeight={26} align="center">
        No messages yet
      </AppText>
      <AppText size={14.5} lineHeight={21} align="center" color={colors.muted}>
        Send a request from their profile and the conversation starts here.
      </AppText>
      {vendorId ? (
        <PrimaryButton label="Open their profile" height={50} onPress={() => router.replace({ pathname: '/vendor/[id]', params: { id: vendorId } })} style={styles.noChatCta} />
      ) : null}
      <SecondaryButton label="Back to Inbox" onPress={() => goToTab('/inbox')} style={styles.noChatCta} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: colors.canvas },
  header: { minHeight: 64, paddingLeft: 14, paddingRight: 8, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.white, borderBottomWidth: 1, borderBottomColor: colors.lineSoft },
  back: {},
  who: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: { width: 40 },
  verified: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  strip: { marginTop: 8, marginHorizontal: 14, paddingTop: 12, paddingBottom: 12 },
  stripRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  numTika: { position: 'absolute', top: 2, right: -8 },
  pill: { height: 26, paddingHorizontal: 9, borderRadius: 13, flexDirection: 'row', alignItems: 'center', gap: 4 },
  messages: { paddingHorizontal: 16, paddingBottom: 16 },
  day: { marginTop: 14, marginBottom: 4 },
  mine: { marginTop: 12, alignSelf: 'flex-end', maxWidth: '82%', alignItems: 'flex-end' },
  bubbleMine: { paddingVertical: 11, paddingHorizontal: 14, borderRadius: 18, borderBottomRightRadius: 4, backgroundColor: colors.bubble },
  metaMine: { marginTop: 3, flexDirection: 'row', alignItems: 'center', gap: 3 },
  theirs: { marginTop: 12, alignSelf: 'flex-start', maxWidth: '82%' },
  bubbleTheirs: { paddingVertical: 11, paddingHorizontal: 14, borderRadius: 18, borderBottomLeftRadius: 4, backgroundColor: colors.white, ...shadow.card },
  metaTheirs: { marginTop: 3 },
  held: { marginTop: 16 },
  heldTop: { marginTop: 10, flexDirection: 'row', alignItems: 'center', gap: 14 },
  heldRule: { marginVertical: 12 },
  heldLine: { flexDirection: 'row', alignItems: 'center' },
  quick: { marginTop: 14, flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  quickBtn: { height: 40, paddingHorizontal: 14, borderRadius: 20, backgroundColor: colors.sindoorSoft, flexDirection: 'row', alignItems: 'center', gap: 6 },
  bottom: { paddingHorizontal: layout.gutter, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.line, flexDirection: 'row', gap: 10 },
  notYet: { paddingHorizontal: 18 },
  composer: { paddingHorizontal: 14, paddingTop: 10, backgroundColor: colors.white, flexDirection: 'row', alignItems: 'center', gap: 8, ...shadow.bar },
  inputWrap: { flex: 1, height: 48, paddingLeft: 6, paddingRight: 14, borderRadius: 24, backgroundColor: colors.fill, flexDirection: 'row', alignItems: 'center' },
  input: { flex: 1, height: 46, color: colors.ink, fontFamily: fonts.body.regular, fontSize: 16, outlineWidth: 0 },
  send: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.sindoor, alignItems: 'center', justifyContent: 'center' },
  sendIdle: { opacity: 0.55 },
  visitVendor: { padding: 10, borderRadius: radius.md, backgroundColor: colors.white, flexDirection: 'row', alignItems: 'center', gap: 12 },
  thumb: { width: 44 },
  sheetLabel: { marginTop: 18, marginBottom: 8 },
  days: { flexDirection: 'row', gap: 6 },
  dayTile: {
    flex: 1,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: colors.unselectedBorder,
    borderRadius: radius.md,
    backgroundColor: colors.unselectedBg,
    alignItems: 'center',
    gap: 1,
  },
  tileOn: { borderWidth: 1.5, borderColor: colors.sindoor, backgroundColor: colors.white },
  tileFull: { backgroundColor: colors.loktaDeep, borderColor: colors.loktaDeep },
  dayTika: { position: 'absolute', top: 2, right: -7 },
  times: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  time: {
    flexBasis: '30%',
    flexGrow: 1,
    height: 44,
    borderWidth: 1,
    borderColor: colors.unselectedBorder,
    borderRadius: 22,
    backgroundColor: colors.unselectedBg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  struck: { textDecorationLine: 'line-through' },
  note: { marginTop: 12, flexDirection: 'row', alignItems: 'center', gap: 6 },
  noChat: { alignItems: 'center', justifyContent: 'center', gap: 8, padding: 28 },
  noChatCta: { alignSelf: 'stretch', marginTop: 6 },
  askReview: { marginTop: 14, padding: 16, borderRadius: radius.lg, backgroundColor: colors.tint, gap: 4 },
  askReviewBtn: { marginTop: 10 },
  reviewed: { marginTop: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
});
