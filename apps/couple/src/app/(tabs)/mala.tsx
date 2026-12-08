import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View, type ScrollViewInstance, type TextInputInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { AppText } from '@/components/AppText';
import { IconButton } from '@/components/buttons';
import { Icon, type IconName } from '@/components/Icon';
import { ListenSheet, SwapSheet } from '@/components/malaSheets';
import { MalaMark } from '@/components/MalaMark';
import { Mark } from '@/components/Mark';
import { CitySheet, DetailsSheet } from '@/components/planSheets';
import { HeartIcon, openVendor, VendorPhoto } from '@/components/vendors';
import { setMalaStatus } from '@/data/api';
import { CATEGORIES, getCategory, getVendor, useVendors, type CategoryId } from '@/data/vendors';
import { convert } from '@/data/world';
import { adChipLabel, dateLabel } from '@/lib/bs-calendar';
import { page } from '@/lib/web';
import { formatMoney, numberWord } from '@/lib/format';
import { usePlace } from '@/lib/place';
import { useRates } from '@/lib/rates';
import { STRING_MS, stringMala } from '@/lib/askMala';
import { buildPackage, followUps, freeOn, readPrompt, swapVendor, type MalaPackage, type MalaRequest, type MalaTurn } from '@/lib/mala';
import { goToTab } from '@/lib/navigation';
import { needPlan, usePlanning } from '@/lib/gate';
import { firstReply } from '@/lib/replies';
import { partsOf } from '@/lib/plan';
import { getEvent, type EventKind } from '@/data/events';
import { getBudget, greetName, usePlanner, type SavedMala } from '@/store/planner';
import { colors, festive, fonts, layout, shadow } from '@/theme/tokens';

const DHAKA = require('../../../assets/images/dhaka-tone.png');


/**
 * Suggestions on the start screen: what the row says, and what it sends. Both bend to the ceremony
 * and to the date actually picked — a chip that asks for someone else's day is worse than no chip.
 */
function suggestionsFor(kind: EventKind, when: string): { label: string; prompt: string }[] {
  const spec = getEvent(kind);
  return [
    { label: spec.malaAsk, prompt: `${spec.malaAsk}${when ? ` on ${when}` : ''}. Simple decor.` },
    ...(when ? [{ label: `Everything for ${when}`, prompt: `Everything for ${when}.` }] : []),
    { label: 'A Newari bhoj', prompt: 'A Newari bhoj, with panche baja.' },
  ];
}

/** Mala AI: describe the day, get a package of vendors free on your date. */
export default function MalaScreen() {
  const planning = usePlanning();
  const planner = usePlanner();
  const { needs, budget, malaTurns: turns, setMalaTurns: setTurns, malaDraft: draft, setMalaDraft: setDraft } = planner;
  // Mala plans the celebration Home is showing: its place, its dates, its guests and money.
  const place = usePlace();
  const laganDates = place.dates;
  const city = place.city;
  const guests = place.celebration?.guests ?? planner.guests;
  // The chips speak about this plan's own ceremony and its first date.
  const suggestions = suggestionsFor(planner.kind, laganDates[0] ? (place.abroad ? adChipLabel(laganDates[0]) : dateLabel(laganDates[0])) : '');
  const at = { celebrationId: place.celebration?.id, place: { country: place.country, city: place.city }, kind: place.celebration?.kind };
  const [hint, setHint] = useState<string | null>(null);
  const [sheet, setSheet] = useState<null | 'details' | 'city' | 'listen' | { turnId: string; vendorId: string }>(null);
  const scroll = useRef<ScrollViewInstance>(null);
  const input = useRef<TextInputInstance>(null);
  const nextId = useRef(0);

  const remember = (turn: MalaTurn, status: SavedMala['status']) =>
    turn.pkg &&
    planner.rememberMala({ id: turn.malaId ?? turn.id, title: turn.pkg.title, dateKey: turn.pkg.dateKey, vendorIds: turn.pkg.items.map((i) => i.vendor.id), request: turn.request, status, when: 'Today' });

  /** Shows a finished mala in its turn and keeps it in the history. */
  const land = (id: string, pkg: MalaPackage, request: MalaRequest, extra: Partial<MalaTurn> = {}) => {
    setTurns((t) => t.map((x) => (x.id === id ? { ...x, pkg, ...extra } : x)));
    if (pkg.items.length) {
      planner.rememberMala({ id: extra.malaId ?? id, title: pkg.title, dateKey: pkg.dateKey, vendorIds: pkg.items.map((i) => i.vendor.id), request, status: 'draft', when: 'Today' });
    }
    setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 50);
  };

  const run = (prompt: string, request: MalaRequest) => {
    nextId.current += 1;
    const id = `turn-${nextId.current}-${turns.length}`;
    setTurns((t) => [...t, { id, prompt, request, pkg: null, sent: false, saved: false }]);
    setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 50);
    // The conversation so far goes with it, so "try Falgun 20 instead" means something.
    const history = turns.flatMap((t) => [
      ...(t.prompt ? [{ role: 'user' as const, content: t.prompt }] : []),
      ...(t.reply ? [{ role: 'assistant' as const, content: t.reply }] : []),
    ]);
    const onProgress = (p: { vendors?: number; reply?: string }) =>
      setTurns((all) => all.map((t) => (t.id === id ? { ...t, live: { ...t.live, ...p } } : t)));
    stringMala(prompt, request, { weddingId: planner.weddingId, guests, history, onProgress }).then((a) => {
      if (a.fellBack) planner.showToast({ text: `${a.fellBack} Here’s a mala from what’s on your phone.`, icon: 'information-circle' });
      land(id, a.pkg, a.request, { reply: a.reply, notes: a.notes, malaId: a.malaId });
    });
  };

  const send = (text = draft) => {
    const prompt = text.trim();
    if (!prompt) return;
    setDraft('');
    setHint(null);
    run(prompt, readPrompt(prompt, laganDates, needs, at));
  };

  const update = (id: string, fn: (t: MalaTurn) => MalaTurn) => setTurns((t) => t.map((x) => (x.id === id ? fn(x) : x)));
  const swapping = sheet && typeof sheet === 'object' ? turns.find((t) => t.id === sheet.turnId) : undefined;

  // Where the plan stands: what's booked, what's left, for the strip and for Mala's opening lines.
  const all = useVendors();
  const parts = partsOf({
    needs: needs.length ? needs : getEvent(planner.kind).needs,
    booked: planner.booked,
    threads: planner.threads,
    shortlist: planner.shortlist,
    vendorOf: (id) => all.find((v) => v.id === id) ?? getVendor(id),
  });
  const done = parts.filter((p) => p.stage === 'booked').map((p) => p.category);
  const toBook = parts.filter((p) => p.stage !== 'booked').map((p) => p.category);
  const when = !laganDates.length ? '' : place.abroad ? adChipLabel(laganDates[0]) : dateLabel(laganDates[0]);
  const where = place.abroad ? place.title : city;
  const name = planning ? greetName(planner) : '';
  // Only promise what's there: the kinds with someone free on the day.
  // The same pick Mala makes on the phone: free that day, and working this place.
  const found = laganDates[0] && toBook.length ? buildPackage({ ...readPrompt('', laganDates, toBook, at), dateKey: laganDates[0] }, guests).items.map((x) => x.vendor.category) : [];
  const findable = toBook.filter((c) => found.includes(c));
  const opening = openingLines({ done, toBook, findable, when, budgeted: budget !== 'unsure' });
  const askFor = (label: string, cats: CategoryId[]) => run(label, { ...readPrompt('', laganDates, cats, at), dateKey: laganDates[0] });
  const allLabel = findable.length === toBook.length ? (findable.length === 2 ? 'Both for me' : `All ${numberWord(findable.length)} for me`) : `Those ${numberWord(findable.length)} for me`;
  // Tap-to-reply: Mala's offer first, then a smaller step, then the budget.
  const replies: { label: string; onPress: () => void }[] =
    findable.length && when
      ? [
          findable.length === 1
            ? { label: `Find my ${lower(findable[0])}`, onPress: () => askFor(`Find my ${lower(findable[0])}`, findable) }
            : { label: allLabel, onPress: () => askFor(allLabel, findable) },
          ...(findable.length > 2 ? [{ label: `Just ${lower(findable[0])} & ${lower(findable[1])}`, onPress: () => askFor(`Just ${lower(findable[0])} & ${lower(findable[1])}`, findable.slice(0, 2)) }] : []),
          { label: budget === 'unsure' ? 'Set my budget first' : 'Change my budget first', onPress: () => setSheet('details') },
        ]
      : when
        ? [...(toBook.length ? [{ label: 'Try another date', onPress: () => setSheet('details') }] : []), ...suggestions.map((x) => ({ label: x.label, onPress: () => send(x.prompt) }))]
        : [{ label: 'Pick my dates', onPress: () => setSheet('details') }];

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <View style={styles.dhaka} pointerEvents="none">
        <Image source={DHAKA} accessible={false} contentFit="cover" contentPosition="top" style={StyleSheet.absoluteFill} />
        {/* The pattern melts into the paper instead of stopping at a line. */}
        <Svg width="100%" height={140} style={styles.melt} accessible={false}>
          <Defs>
            <LinearGradient id="melt" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={colors.canvas} stopOpacity={0} />
              <Stop offset="1" stopColor={colors.canvas} stopOpacity={1} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#melt)" />
        </Svg>
      </View>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.header}>
          <View style={styles.brand}>
            <View style={styles.avatar}>
              <MalaMark size={28} />
            </View>
            <AppText font="display" size={20} lineHeight={24} accessibilityRole="header">
              Mala
            </AppText>
            <View style={styles.ai}>
              <AppText size={10.5} lineHeight={13} weight="bold" color={colors.white} style={styles.aiText}>
                AI
              </AppText>
            </View>
          </View>
          <View style={styles.headTools}>
            {planning ? <IconButton icon="clock-01" label="Your malas" strokeWidth={1.6} onPress={() => router.push('/mala-history')} style={styles.round} /> : null}
            {turns.length ? <IconButton icon="edit-02" label="Start a new chat" strokeWidth={1.6} onPress={() => setTurns(() => [])} style={styles.round} /> : null}
          </View>
        </View>

        {/* The plan Mala is working on: the day, the place, and a marigold for each kind booked. */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${when || 'No dates yet'}, ${where}. ${done.length} of ${parts.length} booked. Edit details`}
          onPress={() => setSheet('details')}
          style={({ pressed }) => [styles.strip, pressed && { opacity: 0.75 }]}>
          <View style={styles.flex}>
            <AppText size={14} lineHeight={18} weight="bold" numberOfLines={1}>
              {`${when || 'No dates yet'} · ${where}`}
            </AppText>
            <AppText size={12.5} lineHeight={16} color={colors.muted}>
              {`${done.length} of ${parts.length} booked`}
            </AppText>
          </View>
          <View style={styles.garland} accessible={false}>
            {parts.slice(0, 10).map((p, i) => (
              <Mark key={p.category + i} size={15} muted={p.stage !== 'booked'} />
            ))}
          </View>
        </Pressable>

        <ScrollView ref={scroll} style={styles.flex} contentContainerStyle={[styles.content, page]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          {turns.length === 0 ? (
            <View>
              <AppText size={11.5} weight="semibold" align="center" color={colors.muted} style={styles.stamp}>
                TODAY
              </AppText>
              <MalaLine>
                <AppText font="ne" weight="semibold" size={17} lineHeight={24} color={festive.maroon}>
                  {name ? `नमस्ते ${name}!` : 'नमस्ते!'}
                </AppText>
                {`\n${opening[0]}`}
              </MalaLine>
              {opening[1] ? <MalaLine follow>{opening[1]}</MalaLine> : null}
              <Replies lead items={replies} />
            </View>
          ) : (
            turns.map((turn, i) => (
              <View key={turn.id} style={i > 0 && styles.turnGap}>
                {turn.prompt ? (
                  <View style={styles.bubble}>
                    <AppText size={15} lineHeight={21} weight="semibold" color={colors.white}>
                      {turn.prompt}
                    </AppText>
                  </View>
                ) : null}
                {turn.pkg ? (
                  <>
                    <MalaLine>
                      {turn.reply ? (
                        turn.reply
                      ) : turn.pkg.items.length ? (
                        `Here’s your mala. ${turn.pkg.items.length === 1 ? 'Free' : 'All free'} on ${turn.pkg.place && turn.pkg.place.country !== 'NP' ? adChipLabel(turn.pkg.dateKey) : dateLabel(turn.pkg.dateKey)}.`
                      ) : turn.pkg.place && turn.pkg.place.country !== 'NP' ? (
                        `No one near ${turn.pkg.place.city} is free on ${adChipLabel(turn.pkg.dateKey)} yet. We’re adding vendors abroad city by city.`
                      ) : (
                        `No one is free on ${dateLabel(turn.pkg.dateKey)} yet. Try another of your dates.`
                      )}
                    </MalaLine>
                    {turn.pkg.items.length ? (
                      <PackageCard
                        pkg={turn.pkg}
                        withinBudget={convert(turn.pkg.total, turn.pkg.currency, 'NPR', useRates.getState().rates) <= getBudget(budget).max}
                        sent={turn.sent}
                        saved={turn.saved}
                        onSwap={(vendorId) => setSheet({ turnId: turn.id, vendorId })}
                        onOpen={(vendorId) => openVendor(vendorId)}
                        onSend={() => {
                          const pkg = turn.pkg!;
                          if (turn.sent) return goToTab('/inbox');
                          if (!needPlan({ do: 'plan' })) return;
                          planner.sendRequests(pkg.dateKey, pkg.items.map((x) => x.vendor.id), pkg.title);
                          firstReply(pkg.items[0].vendor.id, pkg.dateKey, guests);
                          update(turn.id, (t) => ({ ...t, sent: true }));
                          remember(turn, 'sent');
                          if (turn.malaId) setMalaStatus(turn.malaId, 'sent').catch(() => undefined);
                          router.push({ pathname: '/sent', params: { title: pkg.title, date: pkg.dateKey, n: String(pkg.items.length) } });
                        }}
                        onSave={() => {
                          if (turn.saved) return router.push('/shortlist');
                          if (!needPlan({ do: 'plan' })) return;
                          planner.addToShortlist(turn.pkg!.items.map((x) => x.vendor.id));
                          update(turn.id, (t) => ({ ...t, saved: true }));
                          if (!turn.sent) remember(turn, 'saved');
                          if (turn.malaId && !turn.sent) setMalaStatus(turn.malaId, 'saved').catch(() => undefined);
                          planner.showToast({ text: 'Saved to your shortlist', icon: 'favourite', action: { label: 'Open', onPress: () => router.push('/shortlist') } });
                        }}
                      />
                    ) : null}
                    {!turn.notes?.length && turn.pkg.items.length && turn.pkg.items.length < turn.request.categories.length ? (
                      <MalaLine follow muted>
                        {missingLine(turn.request.categories, turn.pkg.items.map((x) => x.vendor.category), turn.pkg.dateKey)}
                      </MalaLine>
                    ) : null}
                    {turn.notes?.map((note) => (
                      <MalaLine key={note} follow muted>
                        {note}
                      </MalaLine>
                    ))}
                    {i === turns.length - 1 ? <Replies items={followUps(turn.request, laganDates).map((f) => ({ label: f.label, onPress: () => run(f.label, f.apply(turn.request)) }))} /> : null}
                  </>
                ) : (
                  <Stringing request={turn.request} live={turn.live} />
                )}
              </View>
            ))
          )}
        </ScrollView>

        <View style={styles.composerWrap}>
          <View style={styles.composer}>
            <ToolButton icon="add-01" label="Add an inspiration photo" onPress={() => setHint('Inspiration photos are coming soon. Describe the look for now.')} />
            <TextInput
              ref={input}
              value={draft}
              onChangeText={setDraft}
              placeholder="Ask Mala anything…"
              placeholderTextColor={colors.placeholder}
              accessibilityLabel="Message Mala"
              multiline
              blurOnSubmit
              returnKeyType="send"
              onSubmitEditing={() => send()}
              style={styles.input}
            />
            <ToolButton icon="mic-01" label="Speak to Mala" onPress={() => setSheet('listen')} />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Send"
              aria-disabled={!draft.trim()}
              onPress={() => send()}
              style={({ pressed }) => [styles.sendBtn, pressed && { opacity: 0.85 }, !draft.trim() && styles.sendIdle]}>
              <Icon name="arrow-up-02" size={22} color={colors.white} strokeWidth={2} />
            </Pressable>
          </View>
          <AppText size={11.5} lineHeight={15} align="center" color={colors.muted} style={styles.disclaimer} accessibilityLiveRegion="polite">
            {hint ?? 'Mala can make mistakes. Vendors confirm every booking.'}
          </AppText>
        </View>
      </KeyboardAvoidingView>

      {sheet === 'details' ? <DetailsSheet onClose={() => setSheet(null)} onCity={() => setSheet('city')} /> : null}
      {sheet === 'city' ? <CitySheet onClose={() => setSheet(null)} /> : null}
      {sheet === 'listen' ? (
        <ListenSheet
          onClose={() => setSheet(null)}
          onType={() => {
            setSheet(null);
            setTimeout(() => input.current?.focus(), 300);
          }}
        />
      ) : null}
      {swapping?.pkg && sheet && typeof sheet === 'object' ? (
        <SwapSheet
          pkg={swapping.pkg}
          vendorId={sheet.vendorId}
          guests={guests}
          city={city}
          onClose={() => setSheet(null)}
          onPick={(toId) => {
            const pkg = swapVendor(swapping.pkg!, sheet.vendorId, guests, toId);
            update(swapping.id, (t) => ({ ...t, pkg, sent: false }));
            planner.rememberMala({ id: swapping.malaId ?? swapping.id, title: pkg.title, dateKey: pkg.dateKey, vendorIds: pkg.items.map((x) => x.vendor.id), request: swapping.request, status: 'draft', when: 'Today', total: pkg.total });
            setSheet(null);
          }}
        />
      ) : null}
    </SafeAreaView>
  );
}

const lower = (c: CategoryId) => getCategory(c).short.toLowerCase();

/** "venue and photo & video", "venue, makeup and decor". */
function listOf(cats: CategoryId[]) {
  const words = cats.map((c) => getCategory(c).short);
  const said = words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;
  return said ? said[0].toUpperCase() + said.slice(1).toLowerCase() : '';
}

/** What Mala says first: where the plan stands, then what she can honestly do about it. */
function openingLines({ done, toBook, findable, when, budgeted }: { done: CategoryId[]; toBook: CategoryId[]; findable: CategoryId[]; when: string; budgeted: boolean }): [string, string?] {
  if (!when) return ['Tell me your dates and I’ll find who’s free on them.'];
  if (!toBook.length) return [`Everyone’s booked for ${when}. Want to add anything else?`];
  const cap = (w: string) => w[0].toUpperCase() + w.slice(1);
  const left = toBook.length === 1 ? `Just the ${lower(toBook[0])} to go for ${when}.` : `${cap(numberWord(toBook.length))} to go for ${when}.`;
  const first = done.length ? `${listOf(done)} ${done.length === 1 ? 'is' : 'are'} done. ${left}` : left.replace(' to go', ' to book');
  const money = budgeted ? ' inside your budget' : '';
  if (!findable.length) return [first, `No one’s free for those on ${when} yet. Another of your dates might work.`];
  if (findable.length < toBook.length) {
    return [first, `${findable.length === 1 ? `The ${lower(findable[0])} has` : `${listOf(findable)} have`} someone free that day. Want me to string ${findable.length === 1 ? 'that' : 'those'}${money}?`];
  }
  if (toBook.length === 1) return [first, `I can find one free that day${money}.`];
  return [first, `I can string all ${numberWord(toBook.length)}, free that day${budgeted ? ' and inside your budget' : ''}. Or we go one at a time?`];
}

/** "No one’s free for catering and panche baja on Falgun 17 yet." */
function missingLine(asked: CategoryId[], got: CategoryId[], day: string) {
  const gone = asked.filter((c) => !got.includes(c));
  return `No one’s free for ${listOf(gone).toLowerCase()} on ${dateLabel(day)} yet. Ask me again in a few days, or try another date.`;
}

/** Mala's suggested answers, one per row; the first is the one she'd pick. */
function Replies({ items, lead = false }: { items: { label: string; onPress: () => void }[]; lead?: boolean }) {
  if (!items.length) return null;
  return (
    <View style={styles.replies}>
      {items.map((r, i) => (
        <Pressable
          key={r.label}
          accessibilityRole="button"
          onPress={r.onPress}
          style={({ pressed }) => [styles.reply, lead && i === 0 && styles.replyFirst, pressed && { opacity: 0.8 }]}>
          <AppText size={14.5} weight="semibold" color={lead && i === 0 ? colors.white : colors.ink} numberOfLines={1}>
            {r.label}
          </AppText>
        </Pressable>
      ))}
    </View>
  );
}

/** While Mala works: one bead per category, filled as vendors are found. */
function Stringing({ request, live }: { request: MalaRequest; live?: MalaTurn['live'] }) {
  const [found, setFound] = useState(0);
  const total = request.categories.length;
  useEffect(() => {
    const t = setInterval(() => setFound((n) => Math.min(total, n + 1)), STRING_MS);
    return () => clearInterval(t);
  }, [total]);
  const cats = CATEGORIES.filter((c) => request.categories.includes(c.id));
  return (
    <View accessibilityLiveRegion="polite" accessibilityLabel={`Stringing your mala. ${found} of ${total} found.`}>
      <MalaLine muted>Stringing your mala…</MalaLine>
      <View style={styles.beads}>
        {cats.map((c, i) => (
          <View key={c.id} style={styles.beadWrap}>
            {i > 0 ? <View style={[styles.thread, i > found && styles.threadIdle]} /> : null}
            <View style={[styles.bead, i < found ? styles.beadOn : styles.beadIdle]}>
              {i < found ? <Icon name={c.icon} size={16} color={festive.maroon} strokeWidth={1.7} /> : null}
            </View>
          </View>
        ))}
      </View>
      {live?.reply ? (
        <AppText size={15} lineHeight={22} style={styles.beadNote}>
          {live.reply}
        </AppText>
      ) : (
        <AppText size={12.5} color={colors.muted} style={styles.beadNote}>
          {`Checking ${live?.vendors ?? freeOn(request.dateKey).length} vendors free on ${dateLabel(request.dateKey)} · ${found} of ${total} found`}
        </AppText>
      )}
    </View>
  );
}


function ToolButton({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.tool, pressed && { backgroundColor: colors.lokta }]}>
      <Icon name={icon} size={20} color={colors.muted} strokeWidth={1.7} />
    </Pressable>
  );
}

/** A line from Mala in a bubble, with the flower beside the first of a run. */
function MalaLine({ children, muted = false, follow = false }: { children: ReactNode; muted?: boolean; follow?: boolean }) {
  return (
    <View style={[styles.malaLine, follow && styles.malaFollow]}>
      <View style={[styles.malaAvatar, follow && styles.hidden]}>
        <MalaMark size={22} />
      </View>
      <View style={styles.malaBubble}>
        <AppText size={15} lineHeight={22} color={muted ? colors.muted : colors.ink} accessibilityLiveRegion="polite">
          {children}
        </AppText>
      </View>
    </View>
  );
}

const SHOWN = 4;

function PackageCard({
  pkg,
  withinBudget,
  sent,
  saved,
  onSwap,
  onOpen,
  onSend,
  onSave,
}: {
  pkg: MalaPackage;
  withinBudget: boolean;
  sent: boolean;
  saved: boolean;
  onSwap: (vendorId: string) => void;
  onOpen: (vendorId: string) => void;
  onSend: () => void;
  onSave: () => void;
}) {
  const n = pkg.items.length;
  const [open, setOpen] = useState(n <= SHOWN + 1);
  const items = open ? pkg.items : pkg.items.slice(0, SHOWN);
  const title = pkg.title === 'Your mala' ? (n === 1 ? 'Your pick' : `Your ${numberWord(n)}`) : pkg.title;
  return (
    <View accessibilityLabel={`${title} package`} style={styles.pkg}>
      <View style={styles.pkgHead}>
        <AppText size={15.5} weight="bold" accessibilityRole="header">
          {title}
        </AppText>
        <AppText size={12.5} color={colors.muted}>
          Tap one to swap
        </AppText>
      </View>
      {items.map(({ vendor, amount, currency }) => (
        <Pressable
          key={vendor.id}
          accessibilityRole="button"
          accessibilityLabel={`${vendor.name}, ${getCategory(vendor.category).short}, ${formatMoney(amount, currency)}. Swap`}
          onPress={() => onSwap(vendor.id)}
          style={({ pressed }) => [styles.item, pressed && { backgroundColor: colors.lokta }]}>
          <Pressable accessibilityRole="link" accessibilityLabel={`Open ${vendor.name}`} onPress={() => onOpen(vendor.id)} hitSlop={4}>
            <VendorPhoto vendor={vendor} height={46} rounded={12} style={styles.thumb} />
          </Pressable>
          <View style={styles.flex}>
            <AppText size={14.5} lineHeight={19} weight="semibold" numberOfLines={1}>
              {vendor.name}
            </AppText>
            <AppText size={12.5} lineHeight={17} color={colors.muted} numberOfLines={1}>
              {getCategory(vendor.category).short}
            </AppText>
          </View>
          <AppText size={13.5} weight="semibold">
            {formatMoney(amount, currency)}
          </AppText>
        </Pressable>
      ))}
      <View style={styles.pkgFoot}>
        <View style={styles.flex}>
          <AppText size={13} color={colors.muted} numberOfLines={1}>
            {!open ? (
              <AppText size={13} color={colors.muted} onPress={() => setOpen(true)} accessibilityRole="button">
                {`+${n - SHOWN} more · `}
              </AppText>
            ) : null}
            <AppText size={15.5} weight="bold">
              {formatMoney(pkg.total, pkg.currency)}
            </AppText>
          </AppText>
          {!withinBudget ? (
            <AppText size={12} color={colors.muted}>
              Over your budget
            </AppText>
          ) : null}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={saved ? 'Saved. Open your shortlist' : 'Save this mala to your shortlist'}
          aria-selected={saved}
          onPress={onSave}
          hitSlop={6}
          style={({ pressed }) => [styles.save, pressed && { opacity: 0.6 }]}>
          <HeartIcon on={saved} size={19} />
        </Pressable>
        <Pressable accessibilityRole="button" onPress={onSend} style={({ pressed }) => [styles.ask, pressed && { opacity: 0.85 }]}>
          <AppText size={14} weight="bold" color={colors.white}>
            {sent ? 'Open Inbox' : n === 1 ? 'Ask them' : n === 2 ? 'Ask both' : `Ask all ${numberWord(n)}`}
          </AppText>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  hidden: { opacity: 0 },
  screen: { flex: 1, backgroundColor: colors.canvas },
  dhaka: { position: 'absolute', top: 0, left: 0, right: 0, height: 340, opacity: 0.6 },
  melt: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  header: { height: 56, marginTop: 6, paddingHorizontal: layout.gutter, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  ai: { height: 18, paddingHorizontal: 6, borderRadius: 9, backgroundColor: colors.ink, justifyContent: 'center', marginLeft: -4 },
  aiText: { letterSpacing: 0.6 },
  headTools: { flexDirection: 'row', gap: 8 },
  round: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line },
  strip: {
    marginTop: 8,
    marginHorizontal: layout.gutter,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 18,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    ...shadow.card,
  },
  garland: { flexDirection: 'row', gap: 1 },
  content: { paddingHorizontal: layout.gutter, paddingBottom: 24 },
  stamp: { marginTop: 16, letterSpacing: 0.6 },
  turnGap: { marginTop: 18 },
  bubble: {
    marginTop: 16,
    alignSelf: 'flex-end',
    maxWidth: '78%',
    paddingVertical: 11,
    paddingHorizontal: 15,
    borderRadius: 20,
    borderBottomRightRadius: 6,
    backgroundColor: festive.maroon,
  },
  malaLine: { marginTop: 12, flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  malaFollow: { marginTop: 8 },
  malaAvatar: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  malaBubble: {
    flexShrink: 1,
    maxWidth: 300,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 20,
    borderBottomLeftRadius: 6,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
  },
  replies: { marginTop: 12, marginLeft: 36, gap: 8 },
  reply: {
    minHeight: 46,
    paddingHorizontal: 16,
    borderRadius: 23,
    backgroundColor: colors.white,
    borderWidth: 1.5,
    borderColor: colors.line,
    justifyContent: 'center',
  },
  replyFirst: { backgroundColor: festive.maroon, borderColor: festive.maroon },
  pkg: { marginTop: 10, marginLeft: 36, borderRadius: 22, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, overflow: 'hidden', ...shadow.card },
  pkgHead: { paddingTop: 13, paddingBottom: 7, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  item: { paddingVertical: 8, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 11, borderTopWidth: 1, borderTopColor: colors.lineSoft },
  thumb: { width: 46 },
  pkgFoot: { paddingVertical: 11, paddingLeft: 14, paddingRight: 11, flexDirection: 'row', alignItems: 'center', gap: 8, borderTopWidth: 1, borderTopColor: colors.lineSoft },
  save: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  ask: { height: 40, paddingHorizontal: 16, borderRadius: 20, backgroundColor: festive.maroon, alignItems: 'center', justifyContent: 'center' },
  // Clear of the raised Mala button in the tab bar below.
  composerWrap: { paddingTop: 8, paddingHorizontal: 12, paddingBottom: 38, backgroundColor: colors.canvas },
  composer: {
    minHeight: 58,
    paddingVertical: 6,
    paddingLeft: 7,
    paddingRight: 7,
    borderRadius: 29,
    backgroundColor: colors.white,
    borderWidth: 1.5,
    borderColor: colors.line,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    ...shadow.card,
  },
  input: {
    flex: 1,
    maxHeight: 120,
    paddingTop: 10,
    paddingBottom: 10,
    paddingHorizontal: 4,
    color: colors.ink,
    fontFamily: fonts.body.regular,
    fontSize: 15.5,
    lineHeight: 21,
    textAlignVertical: 'center',
    outlineWidth: 0,
  },
  tool: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  sendBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: festive.maroon, alignItems: 'center', justifyContent: 'center' },
  sendIdle: { opacity: 0.55 },
  disclaimer: { marginTop: 6 },
  beads: { marginTop: 14, marginLeft: 36, flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', rowGap: 8 },
  beadWrap: { flexDirection: 'row', alignItems: 'center' },
  thread: { width: 6, height: 1.5, backgroundColor: festive.maroon },
  threadIdle: { backgroundColor: colors.lineStrong },
  bead: { width: 32, height: 32, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  beadOn: { borderWidth: 1.5, borderColor: festive.maroon, backgroundColor: colors.white },
  beadIdle: { borderWidth: 1, borderColor: colors.lineStrong, borderStyle: 'dashed', backgroundColor: colors.lokta },
  beadNote: { marginTop: 10, marginLeft: 36 },
});
