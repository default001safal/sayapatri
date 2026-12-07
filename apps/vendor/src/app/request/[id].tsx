import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View, type ScrollViewInstance } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { AdvanceStatus } from '@/components/AdvanceStatus';
import { AppText } from '@/components/AppText';
import { IconButton, PrimaryButton, SecondaryButton, SparkPill } from '@/components/buttons';
import { lockedToast } from '@/components/mala';
import { Toggle } from '@/components/controls';
import { Tika } from '@/components/decor';
import { Icon, type IconName } from '@/components/Icon';
import { Mark } from '@/components/Mark';
import { OutlineCard } from '@/components/paper';
import { CoupleAvatar, DayPill, StatusPill } from '@/components/requests';
import { Dialog, Sheet, SheetLabel } from '@/components/sheet';
import { TikaChip } from '@/components/ui';
import { addDaysBs, adLongLabel, adShort, dateLabel, fromKey, toAD, toKey, todayBs, toNepaliDigits, weekdayLong, weekdayShort } from '@/lib/bs-calendar';
import { convert, countryByCode, currencySymbol, kindLabel, money, type CelebrationKind } from '@/data/world';
import { goToTab } from '@/lib/navigation';
import { planNow } from '@/lib/launch';
import { askMala, replyLang } from '@/lib/mala';
import { coupleReplies } from '@/lib/replies';
import { budgetCeiling, budgetIn, coupleName, packageFor, packageTotal, perUnit, sayDay, timesNote, unitCount, useBusiness, usesAD, type CoupleRequest, type Quote, type QuoteLine } from '@/store/business';
import { colors, fonts, radius } from '@/theme/tokens';

export default function RequestScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <RequestPane id={id} />;
}

/**
 * One request, wherever it is shown: its own screen on a phone, or the right-hand pane of the
 * requests page on a desktop. In a pane the list is already beside it, so there is no back arrow
 * and no top inset to leave room for.
 */
export function RequestPane({ id, pane }: { id?: string; pane?: boolean }) {
  const r = useBusiness((s) => s.requests.find((x) => x.id === id));
  if (!r) return <NoRequest pane={pane} />;
  return <Request key={r.id} r={r} pane={pane} />;
}

/** One request: what they asked for, pinned on lokta, the conversation, and one-tap replies. */
function Request({ r, pane }: { r: CoupleRequest; pane?: boolean }) {
  const insets = useSafeAreaInsets();
  const b = useBusiness();
  const [draft, setDraft] = useState('');
  const [sheet, setSheet] = useState<null | 'quote' | 'visit' | 'decline' | 'booked'>(null);
  const scroll = useRef<ScrollViewInstance>(null);
  const ad = usesAD(b.country, r);
  const label = sayDay(r.dateKey, ad);
  const day = b.calendar[r.dateKey] ?? 'free';
  const where = r.celebration && r.celebration.country !== b.country ? `${r.city}, ${countryByCode(r.celebration.country).name}` : r.city;
  const takenByOther = day === 'booked' && r.status !== 'booked';
  const asked = r.packageId ? b.packages.find((p) => p.id === r.packageId) : undefined;
  const { markRead } = b;

  useEffect(() => {
    if (r.unread) markRead(r.id);
  }, [r.unread, r.id, markRead]);
  useEffect(() => {
    const t = setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 80);
    return () => clearTimeout(t);
  }, [r.messages.length, r.status]);

  // Pro and Premium: Mala drafts the next message, in the family's language, from your own packages.
  const [drafting, setDrafting] = useState(false);
  const draftWithMala = async () => {
    const day = b.calendar[r.dateKey];
    const lastFromThem = [...r.messages].reverse().find((m) => m.from === 'couple')?.text;
    setDrafting(true);
    const res = await askMala(
      'reply',
      {
        business: { name: b.name, category: b.category },
        request: {
          ceremony: r.eventLabel || 'Wedding',
          date: label,
          guests: r.guests,
          budget: r.budget,
          city: r.city,
          free: day === undefined || day === 'free' ? true : day === 'booked' || day === 'closed' ? false : undefined,
          package_id: r.packageId,
          messages: r.messages.slice(-6).map((m) => ({ from: m.from, text: m.text })),
        },
        packages: b.packages.map((p) => ({ id: p.id, name: p.name, price: p.price, unit: p.unit, includes: p.includes })),
        prices: b.prices.map((p) => ({ label: p.label, amount: p.amount, unit: p.unit })),
      },
      replyLang(lastFromThem),
      planNow(b.plan, b.planUntil),
    );
    setDrafting(false);
    if (res.ok) setDraft(res.draft.text);
    else if (res.locked) lockedToast(res.locked);
    else b.showToast({ text: res.error ?? 'Mala couldn’t answer just now.', icon: 'information-circle' });
  };

  const send = () => {
    const t = draft.trim();
    if (!t) return;
    const first = !r.messages.some((m) => m.from === 'me');
    b.reply(r.id, t);
    setDraft('');
    if (first) coupleReplies(r.id, 'Thank you, that helps! We’ll talk to family and come back to you.');
  };

  const hold = () => {
    b.hold(r.id);
    b.showToast({ text: `${label} is held for ${coupleName(r.couple)}.`, icon: 'calendar-heart' });
    coupleReplies(r.id, 'Thank you so much! Could you send us a full quote?');
  };

  const actions: { icon: IconName; label: string; onPress: () => void }[] = [];
  if (r.status === 'new' || r.status === 'replied') {
    if (!takenByOther && day !== 'held' && day !== 'closed') actions.push({ icon: 'calendar-03', label: `Yes, hold ${label}`, onPress: hold });
    if (!takenByOther) actions.push({ icon: 'invoice-01', label: 'Send a quote', onPress: () => setSheet('quote') });
    if (!r.visit && b.category === 'venue' && !takenByOther) actions.push({ icon: 'location-01', label: 'Invite to visit', onPress: () => setSheet('visit') });
    actions.push({ icon: 'calendar-remove-01', label: 'Not free', onPress: () => setSheet('decline') });
  } else if (r.status === 'held') {
    actions.push({ icon: 'invoice-01', label: 'Send a quote', onPress: () => setSheet('quote') });
    if (!r.visit && b.category === 'venue') actions.push({ icon: 'location-01', label: 'Invite to visit', onPress: () => setSheet('visit') });
    actions.push({ icon: 'tick-02', label: 'Mark booked', onPress: () => setSheet('booked') });
  } else if (r.status === 'quoted') {
    actions.push({ icon: 'tick-02', label: 'Mark booked', onPress: () => setSheet('booked') });
    actions.push({ icon: 'edit-02', label: 'Change quote', onPress: () => setSheet('quote') });
  }

  const others = b.requests.filter((x) => x.id !== r.id && x.dateKey === r.dateKey && ['new', 'replied', 'quoted', 'held'].includes(x.status));

  return (
    <SafeAreaView edges={pane ? [] : ['top']} style={styles.screen}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.header}>
          {pane ? null : <IconButton icon="arrow-left-01" label="Back" onPress={() => (router.canGoBack() ? router.back() : goToTab('/requests'))} />}
          <CoupleAvatar couple={r.couple} />
          <View style={styles.flex}>
            <AppText size={16} weight="bold" numberOfLines={1}>
              {coupleName(r.couple)}
            </AppText>
            <AppText size={12.5} color={colors.muted} numberOfLines={1}>
              {r.livesIn ? `${r.side} · planning from ${r.livesIn}` : r.side}
            </AppText>
          </View>
          <IconButton icon="call-02" label="Call" strokeWidth={1.6} onPress={() => b.showToast({ text: 'Their number shows once they confirm a booking. Message them here for now.', icon: 'information-circle' })} />
        </View>

        <ScrollView ref={scroll} style={styles.flex} contentContainerStyle={styles.messages} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <OutlineCard size="card" style={styles.strip}>
            <View style={styles.stripRow}>
              <View>
                {ad ? (
                  <AppText font="display" size={26} lineHeight={30} color={colors.paperInk}>
                    {String(toAD(fromKey(r.dateKey)).getDate())}
                  </AppText>
                ) : (
                  <AppText font="ne" weight="semibold" size={26} lineHeight={30} color={colors.paperInk}>
                    {toNepaliDigits(fromKey(r.dateKey).day)}
                  </AppText>
                )}
                <Tika size={6} style={styles.numTika} />
              </View>
              <View style={styles.flex}>
                <AppText size={14.5} weight="bold" color={colors.paperInk}>{ad ? `${adLongLabel(r.dateKey)} · ${dateLabel(r.dateKey)}` : `${label} · ${weekdayShort(r.dateKey)}, ${adShort(r.dateKey)}`}</AppText>
                <AppText size={12.5} color={colors.paperMuted}>{`Your calendar: ${takenByOther ? 'booked for someone else' : day}`}</AppText>
              </View>
              {r.status === 'new' || r.status === 'replied' ? <DayPill state={day} /> : <StatusPill status={r.status} />}
            </View>
            <View style={styles.facts}>
              <Fact icon="user-group" text={`${r.guests} guests`} />
              {r.celebration && r.celebration.kind !== 'wedding' ? <Fact icon="calendar-heart" text={`Their ${kindLabel(r.celebration.kind as CelebrationKind).toLowerCase()}`} /> : null}
              <Fact icon="wallet-01" text={budgetIn(r.budget, b.currency, true)} />
              <Fact icon="location-01" text={where} />
              <Fact icon="sparkles" text={r.source ? `Via ${r.source}` : 'Found you directly'} />
            </View>
            {asked ? (
              <View style={styles.asked}>
                <Icon name="invoice-01" size={15} color={colors.sindoor} strokeWidth={1.7} />
                <AppText size={13.5} color={colors.paperInk} style={styles.flex}>
                  <AppText size={13.5} weight="bold" color={colors.paperInk}>
                    {`${asked.name} package`}
                  </AppText>
                  {` · ${money(asked.price, b.currency)}${perUnit(asked.unit)} · ≈\u00A0${money(packageTotal(asked, r.guests), b.currency)}`}
                </AppText>
              </View>
            ) : null}
          </OutlineCard>

          <AppText size={12.5} weight="semibold" align="center" color={colors.muted} style={styles.today}>
            <AppText font="neBody" size={12.5} color={colors.muted}>
              आज
            </AppText>
            {' · Today'}
          </AppText>

          {r.messages.map((m) =>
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

          {r.status === 'booked' ? (
            <OutlineCard style={styles.booked}>
              <AppText font="ne" weight="semibold" size={15} lineHeight={20} color={colors.sindoor}>
                बुक भयो
              </AppText>
              <AppText size={15} weight="bold" color={colors.paperInk} style={styles.bookedTitle}>
                {`${label} is booked for ${coupleName(r.couple)}`}
              </AppText>
              <AppText size={13} lineHeight={18} color={colors.paperMuted}>
                {r.quote ? `${money(r.quote.total, b.currency)} · advance ${money(Math.round((r.quote.total * r.quote.advancePct) / 100), b.currency)}` : 'It shows as taken to everyone.'}
              </AppText>
              <AdvanceStatus requestId={r.id} advance={r.quote ? Math.round((r.quote.total * r.quote.advancePct) / 100) : 0} currency={b.currency} />
            </OutlineCard>
          ) : null}
          {r.status === 'declined' ? (
            <AppText size={13} align="center" color={colors.muted} style={styles.note}>
              You told them you’re not free. They can still message you.
            </AppText>
          ) : r.status === 'cancelled' ? (
            <AppText size={13} align="center" color={colors.muted} style={styles.note}>
              They’ve gone another way. The day is free again.
            </AppText>
          ) : null}

          {actions.length ? (
            <>
              <AppText size={13} weight="semibold" color={colors.muted} style={styles.oneTap}>
                Reply in one tap
              </AppText>
              <View style={styles.actions}>
                {actions.map((a) => (
                  <Pressable key={a.label} accessibilityRole="button" onPress={a.onPress} style={({ pressed }) => [styles.action, pressed && { backgroundColor: colors.lokta }]}>
                    <Icon name={a.icon} size={15} color={colors.sindoor} strokeWidth={1.8} />
                    <AppText size={14} weight="semibold">
                      {a.label}
                    </AppText>
                  </Pressable>
                ))}
              </View>
            </>
          ) : null}
        </ScrollView>

        {r.status !== 'declined' && r.status !== 'cancelled' && !draft.trim() ? (
          <View style={styles.malaRow}>
            <SparkPill label={drafting ? 'Mala is writing…' : 'Draft a reply with Mala'} onPress={drafting ? undefined : draftWithMala} />
          </View>
        ) : null}
        <View style={[styles.composer, { paddingBottom: Math.max(insets.bottom, 10) + 2 }]}>
          <View style={styles.inputWrap}>
            <IconButton icon="attachment-01" label="Attach a photo" size={36} iconSize={18} color={colors.muted} onPress={() => b.showToast({ text: 'Sending photos in chat is coming soon.', icon: 'information-circle' })} />
            <TextInput
              value={draft}
              onChangeText={setDraft}
              placeholder={`Reply to ${r.couple[0]}`}
              placeholderTextColor={colors.placeholder}
              accessibilityLabel={`Reply to ${coupleName(r.couple)}`}
              returnKeyType="send"
              onSubmitEditing={send}
              style={styles.input}
            />
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Send" onPress={send} style={({ pressed }) => [styles.send, pressed && { backgroundColor: colors.sindoorPressed }, !draft.trim() && styles.sendIdle]}>
            <Icon name="arrow-up-02" size={22} color={colors.white} strokeWidth={2} />
          </Pressable>
        </View>
      </KeyboardAvoidingView>

      {sheet === 'quote' ? <QuoteSheet r={r} onClose={() => setSheet(null)} /> : null}
      {sheet === 'visit' ? <VisitSheet r={r} onClose={() => setSheet(null)} /> : null}
      {sheet === 'decline' ? (
        <Dialog visible onClose={() => setSheet(null)} title={`Not free on ${label}?`} body={`We’ll tell ${coupleName(r.couple)} kindly, and they can look for someone else.`}>
          <PrimaryButton
            label="Yes, tell them"
            onPress={() => {
              b.decline(r.id);
              setSheet(null);
              b.showToast({ text: `${coupleName(r.couple)} know you’re not free.`, icon: 'tick-02' });
            }}
          />
          <SecondaryButton label="Keep the request" onPress={() => setSheet(null)} />
        </Dialog>
      ) : null}
      {sheet === 'booked' ? (
        <Dialog
          visible
          onClose={() => setSheet(null)}
          title={`Mark ${label} booked?`}
          body={`Only once ${coupleName(r.couple)} have paid the advance. ${label} then shows as taken to every couple${others.length ? `, and the ${others.length === 1 ? 'other couple who asked gets' : `${others.length} other couples who asked get`} a kind note.` : '.'}`}>
          <PrimaryButton
            label="Yes, it’s booked"
            onPress={() => {
              b.markBooked(r.id);
              others.forEach((x) => b.decline(x.id));
              b.reply(r.id, `Wonderful, ${label} is confirmed for you. Thank you for choosing us!`);
              setSheet(null);
              b.showToast({ text: `${label} is booked. Congratulations!`, icon: 'checkmark-badge-01' });
            }}
          />
          <SecondaryButton label="Not yet" onPress={() => setSheet(null)} />
        </Dialog>
      ) : null}
    </SafeAreaView>
  );
}

function Fact({ icon, text }: { icon: IconName; text: string }) {
  return (
    <View style={styles.fact}>
      <Icon name={icon} size={16} color={colors.sindoor} strokeWidth={1.7} />
      <AppText size={13.5} color={colors.paperInk} numberOfLines={1} style={styles.flex}>
        {text}
      </AppText>
    </View>
  );
}

const HOLD_FOR = [
  { label: '1 week', days: 7 },
  { label: '2 weeks', days: 14 },
  { label: '1 month', days: 30 },
];
const ADVANCE = [10, 20, 25];

/** A quote built from your package and extras, with the advance and how long you'll hold the date. */
function QuoteSheet({ r, onClose }: { r: CoupleRequest; onClose: () => void }) {
  const b = useBusiness();
  const [pkgId, setPkgId] = useState(r.quote?.packageId ?? packageFor(b.packages, r.packageId)?.id);
  const [extras, setExtras] = useState<string[]>([]);
  const [custom, setCustom] = useState<{ label: string; amount: string }[]>([]);
  const [advance, setAdvance] = useState(r.quote?.advancePct ?? 10);
  const [holdFor, setHoldFor] = useState(1);
  const pkg = b.packages.find((p) => p.id === pkgId);
  const ad = usesAD(b.country, r);
  const day = sayDay(r.dateKey, ad);
  const until = sayDay(toKey(addDaysBs(todayBs(), HOLD_FOR[holdFor].days)), ad);

  const lines: QuoteLine[] = [];
  if (pkg) lines.push({ label: `${pkg.name} package`, amount: packageTotal(pkg, r.guests), note: timesNote(pkg.unit, pkg.price, r.guests, b.currency) ?? 'Whole event' });
  // With no packages, the prices themselves are the quote; with packages they're optional extras.
  const priceLines = b.prices.filter((p) => !b.packages.length || extras.includes(p.id));
  priceLines.forEach((p) => lines.push({ label: p.label, amount: p.amount * unitCount(p.unit, r.guests), note: timesNote(p.unit, p.amount, r.guests, b.currency) ?? p.note }));
  custom.forEach((c) => {
    const amount = parseInt(c.amount.replace(/\D/g, ''), 10);
    if (c.label.trim() && amount) lines.push({ label: c.label.trim(), amount });
  });
  const total = lines.reduce((sum, l) => sum + l.amount, 0);
  const ceiling = budgetCeiling(r.budget);
  // The budget band is in rupees; a vendor abroad quotes in their own money.
  const within = ceiling === undefined || convert(total, b.currency, 'NPR') <= ceiling;

  const submit = () => {
    const quote: Quote = { lines, advancePct: advance, holdUntil: until, total, packageId: pkg?.id };
    b.sendQuote(r.id, quote);
    onClose();
    b.showToast({ text: `Quote sent. ${day} is held until ${until}.`, icon: 'invoice-01' });
    coupleReplies(r.id, 'Thank you! We’ll talk it over with family and confirm this week.', 3200);
  };

  return (
    <Sheet
      visible
      onClose={onClose}
      ne="रेट पठाउनुहोस्"
      title="Send a quote"
      sub={`${day} · ${r.guests} guests · ${budgetIn(r.budget, b.currency)}`}
      footer={<PrimaryButton label={`Send quote and hold ${day}`} disabled={!total} onPress={submit} style={styles.flex} />}>
      {b.packages.length ? (
        <>
          <SheetLabel>Package</SheetLabel>
          <View style={styles.chips}>
            {b.packages.map((p) => (
              <TikaChip key={p.id} label={p.id === r.packageId ? `${p.name} · asked` : p.name} on={p.id === pkgId} onPress={() => setPkgId(p.id)} />
            ))}
          </View>
        </>
      ) : null}

      <View style={styles.lines}>
        {lines.map((l, i) => (
          <View key={`${l.label}${i}`} style={[styles.line, i > 0 && styles.lineRule]}>
            <View style={styles.flex}>
              <AppText size={15} weight="semibold">
                {l.label}
              </AppText>
              {l.note ? (
                <AppText size={12.5} color={colors.muted}>
                  {l.note}
                </AppText>
              ) : null}
            </View>
            <AppText size={15} weight="bold">
              {money(l.amount, b.currency)}
            </AppText>
          </View>
        ))}
        {!lines.length ? (
          <AppText size={14} color={colors.muted} style={styles.line}>
            Add your packages or prices first.
          </AppText>
        ) : null}
      </View>

      {b.packages.length && b.prices.length ? (
        <>
          <SheetLabel>Extras</SheetLabel>
          <View style={styles.lines}>
            {b.prices.map((p, i) => (
              <View key={p.id} style={[styles.line, i > 0 && styles.lineRule]}>
                <View style={styles.flex}>
                  <AppText size={14.5} weight="semibold">
                    {p.label}
                  </AppText>
                  <AppText size={12.5} color={colors.muted}>{`${money(p.amount, b.currency)}${perUnit(p.unit)}${p.note ? ` · ${p.note}` : ''}`}</AppText>
                </View>
                <Toggle label={`Add ${p.label}`} value={extras.includes(p.id)} onChange={() => setExtras((e) => (e.includes(p.id) ? e.filter((x) => x !== p.id) : [...e, p.id]))} />
              </View>
            ))}
          </View>
        </>
      ) : null}

      {custom.map((c, i) => (
        <View key={i} style={styles.customRow}>
          <TextInput value={c.label} onChangeText={(t) => setCustom((l) => l.map((x, j) => (j === i ? { ...x, label: t } : x)))} placeholder="What, e.g. Extra hour" placeholderTextColor={colors.placeholder} accessibilityLabel="Line description" style={[styles.smallInput, styles.flex]} />
          <TextInput value={c.amount} onChangeText={(t) => setCustom((l) => l.map((x, j) => (j === i ? { ...x, amount: t } : x)))} placeholder={currencySymbol(b.currency)} keyboardType="number-pad" placeholderTextColor={colors.placeholder} accessibilityLabel={`Line amount in ${b.currency}`} style={[styles.smallInput, styles.amountInput]} />
        </View>
      ))}
      <Pressable accessibilityRole="button" onPress={() => setCustom((l) => [...l, { label: '', amount: '' }])} style={styles.addLine}>
        <Icon name="add-01" size={18} color={colors.sindoor} strokeWidth={2} />
        <AppText size={14.5} weight="semibold">
          Add a line
        </AppText>
      </Pressable>

      <View style={styles.terms}>
        <View style={styles.termRow}>
          <AppText size={14} color={colors.muted}>
            Advance
          </AppText>
          <View style={styles.chipsTight}>
            {ADVANCE.map((a) => (
              <TikaChip key={a} label={`${a}%`} on={a === advance} onPress={() => setAdvance(a)} />
            ))}
          </View>
        </View>
        <View style={styles.termRow}>
          <AppText size={14} color={colors.muted}>
            Hold the date for
          </AppText>
          <View style={styles.chipsTight}>
            {HOLD_FOR.map((h, i) => (
              <TikaChip key={h.label} label={h.label} on={i === holdFor} onPress={() => setHoldFor(i)} />
            ))}
          </View>
        </View>
        <View style={styles.total}>
          <View>
            <AppText size={14} weight="bold">
              Total
            </AppText>
            <AppText size={12.5} weight="semibold" color={within ? colors.green : colors.marigoldDeep}>
              {within ? 'Within their budget' : 'Above their budget'}
            </AppText>
          </View>
          <AppText font="display" size={24} lineHeight={29}>
            {money(total, b.currency)}
          </AppText>
        </View>
      </View>
      <View style={styles.advanceNote}>
        <Icon name="clock-01" size={15} color={colors.muted} strokeWidth={1.7} />
        <AppText size={13} color={colors.muted}>{`Advance ${money(Math.round((total * advance) / 100), b.currency)} · held until ${until}`}</AppText>
      </View>
    </Sheet>
  );
}

const TIMES = ['10:00', '11:00', '1:00', '3:00', '4:00'];

/** Invite the couple to see the place: a day this week and a time. */
function VisitSheet({ r, onClose }: { r: CoupleRequest; onClose: () => void }) {
  const b = useBusiness();
  const days = Array.from({ length: 6 }, (_, i) => addDaysBs(todayBs(), i + 1));
  const [day, setDay] = useState(2);
  const [time, setTime] = useState('11:00');
  const d = days[day];
  const key = toKey(d);
  const when = `${weekdayLong(key)}, ${sayDay(key, b.country !== 'NP')} at ${time}`;
  return (
    <Sheet
      visible
      onClose={onClose}
      ne="हेर्न आउनुहोस्"
      title="Invite to visit"
      sub={`${coupleName(r.couple)} can bring family`}
      footer={
        <PrimaryButton
          label={`Invite for ${weekdayShort(key)} ${time}`}
          onPress={() => {
            const at = toAD(d);
            const [h, m] = time.split(':').map(Number);
            at.setHours(h, m, 0, 0);
            b.inviteVisit(r.id, when, `${weekdayShort(key)} ${time}`, at.toISOString());
            onClose();
            b.showToast({ text: `Invited for ${weekdayShort(key)} at ${time}.`, icon: 'location-01' });
            coupleReplies(r.id, `${weekdayLong(key)} at ${time} works for us. See you then!`);
          }}
          style={styles.flex}
        />
      }>
      <SheetLabel>Day</SheetLabel>
      <View accessibilityRole="radiogroup" style={styles.days}>
        {days.map((x, i) => {
          const k = toKey(x);
          const on = i === day;
          return (
            <Pressable key={k} accessibilityRole="radio" aria-checked={on} accessibilityLabel={`${weekdayLong(k)}, ${dateLabel(k)}`} onPress={() => setDay(i)} style={[styles.dayTile, on && styles.tileOn]}>
              <AppText size={11.5} color={colors.muted}>
                {weekdayShort(k)}
              </AppText>
              <AppText font="ne" weight="semibold" size={19} lineHeight={23}>
                {toNepaliDigits(x.day)}
              </AppText>
              <AppText size={11} color={colors.muted}>
                {adShort(k)}
              </AppText>
            </Pressable>
          );
        })}
      </View>
      <SheetLabel>Time</SheetLabel>
      <View style={styles.chips}>
        {TIMES.map((t) => (
          <TikaChip key={t} label={t} on={t === time} onPress={() => setTime(t)} />
        ))}
      </View>
    </Sheet>
  );
}

function NoRequest({ pane }: { pane?: boolean }) {
  // In the pane this is the resting state before anything is picked, not an error.
  return (
    <SafeAreaView style={[styles.screen, styles.none]}>
      <Mark size={52} muted={pane} />
      <AppText font="display" size={21} lineHeight={26} align="center">
        {pane ? 'Pick a request' : 'This request isn’t here'}
      </AppText>
      <AppText size={14.5} lineHeight={21} align="center" color={colors.muted}>
        {pane ? 'Choose a family on the left and the whole conversation opens here.' : 'The couple may have cancelled it.'}
      </AppText>
      {pane ? null : <SecondaryButton label="Back to requests" onPress={() => goToTab('/requests')} style={styles.noneCta} />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  screen: { flex: 1, backgroundColor: colors.canvas },
  header: { minHeight: 60, paddingLeft: 10, paddingRight: 8, flexDirection: 'row', alignItems: 'center', gap: 8, borderBottomWidth: 1, borderBottomColor: colors.lineSoft },
  messages: { paddingHorizontal: 16, paddingBottom: 18 },
  strip: { marginTop: 14, marginHorizontal: -2 },
  stripRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  numTika: { position: 'absolute', top: 2, right: -8 },
  facts: { marginTop: 12, flexDirection: 'row', flexWrap: 'wrap', rowGap: 6 },
  fact: { width: '50%', paddingRight: 8, flexDirection: 'row', alignItems: 'center', gap: 8 },
  asked: { marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.paperDash, borderStyle: 'dashed', flexDirection: 'row', alignItems: 'center', gap: 8 },
  today: { marginTop: 16, marginBottom: 2 },
  mine: { marginTop: 12, alignSelf: 'flex-end', maxWidth: '82%', alignItems: 'flex-end' },
  bubbleMine: { paddingVertical: 11, paddingHorizontal: 14, borderRadius: 18, borderBottomRightRadius: 4, backgroundColor: colors.bubble },
  metaMine: { marginTop: 3, flexDirection: 'row', alignItems: 'center', gap: 3 },
  theirs: { marginTop: 12, alignSelf: 'flex-start', maxWidth: '82%' },
  bubbleTheirs: { paddingVertical: 11, paddingHorizontal: 14, borderRadius: 18, borderBottomLeftRadius: 4, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white },
  metaTheirs: { marginTop: 3 },
  booked: { marginTop: 16 },
  bookedTitle: { marginTop: 6 },
  note: { marginTop: 14 },
  oneTap: { marginTop: 18 },
  actions: { marginTop: 8, flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  action: { height: 40, paddingHorizontal: 13, borderRadius: 20, borderWidth: 1, borderColor: colors.chipBorder, backgroundColor: colors.white, flexDirection: 'row', alignItems: 'center', gap: 6 },
  malaRow: { paddingHorizontal: 14, paddingTop: 8, flexDirection: 'row' },
  composer: { paddingHorizontal: 14, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.line, flexDirection: 'row', alignItems: 'center', gap: 8 },
  inputWrap: { flex: 1, height: 48, paddingLeft: 6, paddingRight: 14, borderRadius: 24, borderWidth: 1, borderColor: colors.lineStrong, flexDirection: 'row', alignItems: 'center' },
  input: { flex: 1, height: 46, color: colors.ink, fontFamily: fonts.body.regular, fontSize: 16, outlineWidth: 0 },
  send: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.sindoor, alignItems: 'center', justifyContent: 'center' },
  sendIdle: { opacity: 0.55 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chipsTight: { flexDirection: 'row', gap: 6 },
  lines: { marginTop: 12, paddingHorizontal: 14, borderRadius: radius.lg, backgroundColor: colors.white },
  line: { minHeight: 54, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 10 },
  lineRule: { borderTopWidth: 1, borderTopColor: colors.lineSoft },
  customRow: { marginTop: 8, flexDirection: 'row', gap: 8 },
  smallInput: { height: 46, paddingHorizontal: 12, borderWidth: 1, borderColor: colors.lineStrong, borderRadius: radius.md, backgroundColor: colors.white, color: colors.ink, fontFamily: fonts.body.regular, fontSize: 15, outlineWidth: 0 },
  amountInput: { width: 120 },
  addLine: { height: 44, flexDirection: 'row', alignItems: 'center', gap: 6 },
  terms: { padding: 14, borderRadius: radius.lg, backgroundColor: colors.white, gap: 12 },
  termRow: { gap: 8 },
  total: { paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.paperDash, borderStyle: 'dashed', flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  advanceNote: { marginTop: 10, flexDirection: 'row', alignItems: 'center', gap: 6 },
  days: { flexDirection: 'row', gap: 6 },
  dayTile: { flex: 1, paddingVertical: 8, borderWidth: 1, borderColor: colors.unselectedBorder, borderRadius: radius.md, backgroundColor: 'rgba(255, 255, 255, 0.6)', alignItems: 'center', gap: 1 },
  tileOn: { borderWidth: 1.5, borderColor: colors.sindoor, backgroundColor: colors.white },
  none: { alignItems: 'center', justifyContent: 'center', gap: 8, padding: 28 },
  noneCta: { alignSelf: 'stretch', marginTop: 10 },
});
