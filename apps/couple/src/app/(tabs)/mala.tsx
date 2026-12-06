import { router } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View, type ScrollViewInstance, type TextInputInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { IconButton, PrimaryButton, SparkPill } from '@/components/buttons';
import { Icon, type IconName } from '@/components/Icon';
import { ListenSheet, SwapSheet } from '@/components/malaSheets';
import { MalaMark } from '@/components/MalaMark';
import { CitySheet, DetailsSheet } from '@/components/planSheets';
import { HeartIcon, openVendor } from '@/components/vendors';
import { setMalaStatus } from '@/data/api';
import { CATEGORIES, getCategory } from '@/data/vendors';
import { convert } from '@/data/world';
import { adChipLabel, datesSummary, dateLabel } from '@/lib/bs-calendar';
import { page } from '@/lib/web';
import { formatMoney, numberWord } from '@/lib/format';
import { usePlace } from '@/lib/place';
import { useRates } from '@/lib/rates';
import { STRING_MS, stringMala } from '@/lib/askMala';
import { followUps, freeOn, readPrompt, swapVendor, type MalaPackage, type MalaRequest, type MalaTurn } from '@/lib/mala';
import { goToTab } from '@/lib/navigation';
import { needPlan, usePlanning } from '@/lib/gate';
import { firstReply } from '@/lib/replies';
import { getEvent, type EventKind } from '@/data/events';
import { getBudget, greetName, usePlanner, type SavedMala } from '@/store/planner';
import { colors, fonts, layout, radius, shadow } from '@/theme/tokens';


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

  // What Mala already knows, as one quiet line under the title.
  const facts: { icon: IconName; text: string }[] = [
    { icon: 'calendar-heart', text: !laganDates.length ? 'No dates yet' : place.usesLagan ? datesSummary(laganDates).replace(/, /g, ' · ') : adChipLabel(laganDates[0]) },
    { icon: 'location-01', text: place.abroad ? place.title : city },
    { icon: 'user-group', text: `${guests} guests` },
    { icon: 'wallet-01', text: budget === 'unsure' ? 'Budget open' : `Rs ${getBudget(budget).label}` },
  ];

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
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
          {planning ? <IconButton icon="clock-01" label="Your malas" strokeWidth={1.6} onPress={() => router.push('/mala-history')} style={styles.history} /> : null}
        </View>

        <ScrollView ref={scroll} style={styles.flex} contentContainerStyle={[styles.content, page]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          {turns.length === 0 ? (
            <View>
              <AppText font="ne" weight="semibold" size={17} lineHeight={22} color={colors.sindoor} style={styles.greet}>
                {planning && greetName(planner) ? `नमस्ते, ${greetName(planner)}` : 'नमस्ते'}
              </AppText>
              <AppText font="display" size={28} lineHeight={32} accessibilityRole="header" style={styles.title}>
                {getEvent(planner.kind).malaLine}
              </AppText>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Mala knows: ${facts.map((f) => f.text).join(', ')}. Edit`}
                onPress={() => setSheet('details')}
                hitSlop={6}
                style={({ pressed }) => [styles.known, pressed && { opacity: 0.6 }]}>
                {/* Two quiet columns: each fact with its icon, easy to scan, no chips. */}
                <View style={styles.facts}>
                  {facts.map((f) => (
                    <View key={f.icon} style={styles.fact}>
                      <Icon name={f.icon} size={15} color={colors.sindoor} strokeWidth={1.7} />
                      <AppText size={13.5} lineHeight={18} color={colors.ink} numberOfLines={1} style={styles.flex}>
                        {f.text}
                      </AppText>
                    </View>
                  ))}
                </View>
                <Icon name="edit-02" size={14} color={colors.muted} strokeWidth={1.8} />
              </Pressable>

              <AppText size={14} weight="semibold" color={colors.muted} style={styles.tryLabel}>
                Try asking
              </AppText>
              <View style={styles.suggestions}>
                {suggestions.map((s) => (
                  <Pressable
                    key={s.label}
                    accessibilityRole="button"
                    accessibilityLabel={`Ask Mala: ${s.label}`}
                    onPress={() => send(s.prompt)}
                    style={({ pressed }) => [styles.suggestion, pressed && { backgroundColor: colors.lokta }]}>
                    <Icon name="sparkles" size={18} color={colors.marigoldDeep} strokeWidth={1.7} />
                    <AppText size={15} weight="semibold" style={styles.flex}>
                      {s.label}
                    </AppText>
                    <Icon name="arrow-right-01" size={16} color={colors.muted} strokeWidth={2} />
                  </Pressable>
                ))}
              </View>
            </View>
          ) : (
            turns.map((turn, i) => (
              <View key={turn.id} style={i > 0 && styles.turnGap}>
                {turn.prompt ? (
                  <View style={styles.bubble}>
                    <AppText size={15} lineHeight={22}>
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
                        <>
                          {'Your mala for '}
                          <AppText size={15} weight="bold">
                            {turn.pkg.place && turn.pkg.place.country !== 'NP' ? adChipLabel(turn.pkg.dateKey) : dateLabel(turn.pkg.dateKey)}
                          </AppText>
                          {turn.pkg.items.length === 1 ? '. It’s free that day.' : turn.pkg.items.length === 2 ? '. Both are free.' : `. All ${numberWord(turn.pkg.items.length)} are free.`}
                        </>
                      ) : (
                        turn.pkg.place && turn.pkg.place.country !== 'NP'
                          ? `No one near ${turn.pkg.place.city} is free on ${adChipLabel(turn.pkg.dateKey)} yet. We’re adding vendors abroad city by city.`
                          : `No one is free on ${dateLabel(turn.pkg.dateKey)} yet. Try another of your dates.`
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
                    {turn.notes?.map((note) => (
                      <MalaLine key={note} muted>
                        {note}
                      </MalaLine>
                    ))}
                    {i === turns.length - 1 ? (
                      <View style={styles.followUps}>
                        {followUps(turn.request, laganDates).map((f) => (
                          <SparkPill key={f.label} label={f.label} onPress={() => run(f.label, f.apply(turn.request))} />
                        ))}
                      </View>
                    ) : null}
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
            <TextInput
              ref={input}
              value={draft}
              onChangeText={setDraft}
              placeholder={`Describe the ${getEvent(planner.kind).noun}…`}
              placeholderTextColor={colors.placeholder}
              accessibilityLabel="Message Mala"
              multiline
              blurOnSubmit
              returnKeyType="send"
              onSubmitEditing={() => send()}
              style={styles.input}
            />
            <View style={styles.tools}>
              <View style={styles.toolRow}>
                <ToolButton icon="image-add-01" label="Add an inspiration photo" onPress={() => setHint('Inspiration photos are coming soon. Describe the look for now.')} />
                <ToolButton icon="mic-01" label="Speak to Mala" onPress={() => setSheet('listen')} />
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Send"
                aria-disabled={!draft.trim()}
                onPress={() => send()}
                style={({ pressed }) => [styles.sendBtn, pressed && { backgroundColor: colors.sindoorPressed }, !draft.trim() && styles.sendIdle]}>
                <Icon name="arrow-up-02" size={22} color={colors.white} strokeWidth={2} />
              </Pressable>
            </View>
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
              {i < found ? <Icon name={c.icon} size={16} color={colors.sindoor} strokeWidth={1.7} /> : null}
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
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.tool, pressed && { backgroundColor: colors.loktaDeep }]}>
      <Icon name={icon} size={19} strokeWidth={1.7} />
    </Pressable>
  );
}

/** A line from Mala, with the flower beside it. */
function MalaLine({ children, muted = false }: { children: ReactNode; muted?: boolean }) {
  return (
    <View style={styles.malaLine}>
      <View style={styles.malaAvatar}>
        <MalaMark size={26} />
      </View>
      <AppText size={15} lineHeight={22} color={muted ? colors.muted : colors.ink} style={styles.flex} accessibilityLiveRegion="polite">
        {children}
      </AppText>
    </View>
  );
}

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
  return (
    <View accessibilityLabel={`${pkg.title} package`} style={styles.pkg}>
      <AppText font="display" size={19} lineHeight={23} accessibilityRole="header" style={styles.pkgTitle}>
        {pkg.title}
      </AppText>
      <View style={styles.list}>
        {pkg.items.map(({ vendor, amount, currency, packageName }, i) => (
          <View key={vendor.id} style={[styles.item, i > 0 && styles.itemRule]}>
            <Pressable accessibilityRole="link" accessibilityLabel={`${vendor.name}, ${formatMoney(amount, currency)}. Open profile`} onPress={() => onOpen(vendor.id)} style={styles.itemMain}>
              <View style={styles.itemIcon}>
                <Icon name={getCategory(vendor.category).icon} size={20} color={colors.sindoor} strokeWidth={1.6} />
              </View>
              <View style={styles.flex}>
                <AppText size={15} lineHeight={19} weight="semibold" numberOfLines={1}>
                  {vendor.name}
                </AppText>
                <AppText size={13.5} lineHeight={18} weight="semibold" color={colors.muted}>
                  {packageName ? `${packageName} · ${formatMoney(amount, currency)}` : formatMoney(amount, currency)}
                </AppText>
              </View>
            </Pressable>
            <IconButton icon="exchange-01" label={`Swap ${vendor.name}`} size={40} iconSize={17} color={colors.muted} onPress={() => onSwap(vendor.id)} />
          </View>
        ))}
      </View>
      <View style={styles.totalRow}>
        <View>
          <AppText size={14} weight="semibold">
            Total
          </AppText>
          <AppText size={12.5} weight="semibold" color={withinBudget ? colors.green : colors.sindoor}>
            {withinBudget ? 'Within your budget' : 'Over your budget'}
          </AppText>
        </View>
        <AppText font="display" size={22} lineHeight={26}>
          {formatMoney(pkg.total, pkg.currency)}
        </AppText>
      </View>
      <View style={styles.actions}>
        <PrimaryButton
          label={sent ? 'Sent · open Inbox' : `Send requests to all ${n}`}
          height={50}
          onPress={onSend}
          style={[styles.flex, sent && styles.sentBtn]}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={saved ? 'Saved. Open your shortlist' : 'Save this mala to your shortlist'}
          aria-selected={saved}
          onPress={onSave}
          style={({ pressed }) => [styles.save, pressed && { backgroundColor: colors.lokta }]}>
          <HeartIcon on={saved} size={20} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: colors.canvas },
  header: { height: 56, marginTop: 6, paddingHorizontal: layout.gutter, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.lokta, alignItems: 'center', justifyContent: 'center' },
  ai: { height: 18, paddingHorizontal: 6, borderRadius: 9, backgroundColor: colors.ink, justifyContent: 'center', marginLeft: -4 },
  aiText: { letterSpacing: 0.6 },
  history: { marginRight: -8 },
  content: { paddingHorizontal: layout.gutter, paddingBottom: 24 },
  greet: { marginTop: 30 },
  title: { marginTop: 2, letterSpacing: -0.28 },
  known: { marginTop: 14, flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  facts: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', rowGap: 10 },
  fact: { width: '50%', paddingRight: 8, flexDirection: 'row', alignItems: 'center', gap: 7 },
  tryLabel: { marginTop: 28 },
  suggestions: { marginTop: 8, gap: 8 },
  suggestion: {
    minHeight: 52,
    paddingLeft: 14,
    paddingRight: 12,
    borderRadius: radius.lg,
    backgroundColor: colors.white,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    ...shadow.card,
  },
  turnGap: { marginTop: 24 },
  bubble: {
    marginTop: 16,
    alignSelf: 'flex-end',
    maxWidth: '78%',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 18,
    borderBottomRightRadius: 4,
    backgroundColor: colors.bubble,
  },
  malaLine: { marginTop: 16, flexDirection: 'row', alignItems: 'center', gap: 10 },
  malaAvatar: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.lokta, alignItems: 'center', justifyContent: 'center' },
  pkg: { marginTop: 12, paddingTop: 16, paddingHorizontal: 14, paddingBottom: 14, borderRadius: radius.xl, backgroundColor: colors.lokta },
  pkgTitle: { paddingHorizontal: 2 },
  list: { marginTop: 12, borderRadius: radius.md, backgroundColor: colors.white, overflow: 'hidden' },
  item: { paddingVertical: 8, paddingLeft: 12, paddingRight: 4, flexDirection: 'row', alignItems: 'center', gap: 4 },
  itemMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  itemRule: { borderTopWidth: 1, borderTopColor: colors.lineSoft },
  itemIcon: { width: 36, height: 36, borderRadius: 12, backgroundColor: colors.lokta, alignItems: 'center', justifyContent: 'center' },
  totalRow: { marginTop: 14, paddingHorizontal: 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  actions: { marginTop: 14, flexDirection: 'row', gap: 8 },
  sentBtn: { backgroundColor: colors.green },
  save: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow.float,
  },
  followUps: { marginTop: 14, flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  // Clear of the raised Mala button in the tab bar below.
  composerWrap: { paddingTop: 8, paddingHorizontal: 16, paddingBottom: 38, backgroundColor: colors.canvas },
  composer: {
    paddingTop: 14,
    paddingLeft: 16,
    paddingRight: 10,
    paddingBottom: 10,
    borderRadius: 24,
    backgroundColor: colors.white,
    borderWidth: 1.5,
    borderColor: colors.line,
    gap: 8,
  },
  input: {
    minHeight: 88,
    maxHeight: 160,
    padding: 0,
    color: colors.ink,
    fontFamily: fonts.body.regular,
    fontSize: 17,
    lineHeight: 24,
    textAlignVertical: 'top',
    outlineWidth: 0,
  },
  tools: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  toolRow: { flexDirection: 'row', gap: 8 },
  tool: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.fill, alignItems: 'center', justifyContent: 'center' },
  sendBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.sindoor, alignItems: 'center', justifyContent: 'center' },
  sendIdle: { opacity: 0.55 },
  disclaimer: { marginTop: 6 },
  beads: { marginTop: 14, marginLeft: 40, flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', rowGap: 8 },
  beadWrap: { flexDirection: 'row', alignItems: 'center' },
  thread: { width: 6, height: 1.5, backgroundColor: colors.sindoor },
  threadIdle: { backgroundColor: colors.lineStrong },
  bead: { width: 32, height: 32, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  beadOn: { borderWidth: 1.5, borderColor: colors.sindoor, backgroundColor: colors.white },
  beadIdle: { borderWidth: 1, borderColor: colors.lineStrong, borderStyle: 'dashed', backgroundColor: colors.lokta },
  beadNote: { marginTop: 10, marginLeft: 40 },
});
