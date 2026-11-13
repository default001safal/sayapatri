import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { PrimaryButton, SecondaryButton } from '@/components/buttons';
import { Icon } from '@/components/Icon';
import { MalaMark } from '@/components/MalaMark';
import { CATEGORIES, getCategory, vendorCurrency } from '@/data/vendors';
import { money } from '@/data/world';
import { STRING_MS, stringMala, type MalaAnswer } from '@/lib/askMala';
import { formatMoney } from '@/lib/format';
import { freeOn, readPrompt } from '@/lib/mala';
import { namedCategories } from '@/lib/search';
import { usePlace, useDay } from '@/lib/place';
import { goToTab } from '@/lib/navigation';
import { track } from '@/lib/track';
import { usePlanner } from '@/store/planner';
import { colors, radius } from '@/theme/tokens';

/**
 * Mala, answering right where she was asked: the beads string, then the mala itself, with its
 * vendors, prices and total, ready to send. Same pipeline as the Mala tab (lib/askMala), and the
 * mala lands in "Your malas" like any other. "Keep talking" carries on in the Mala tab.
 */
export function MalaInline({ prompt, onClose }: { prompt: string; onClose: () => void }) {
  const planner = usePlanner();
  const place = usePlace();
  const day = useDay();
  const guests = place.celebration?.guests ?? planner.guests;
  const [request] = useState(() =>
    readPrompt(prompt, place.dates, planner.needs, { celebrationId: place.celebration?.id, place: { country: place.country, city: place.city }, kind: place.celebration?.kind }),
  );
  const [answer, setAnswer] = useState<MalaAnswer | null>(null);
  const [found, setFound] = useState(0);
  const [liveText, setLiveText] = useState<{ vendors?: number; reply?: string }>({});
  const id = useRef('');
  const weddingId = planner.weddingId;
  const { rememberMala, showToast } = planner;

  useEffect(() => {
    let live = true;
    id.current ||= `search-${Date.now()}`;
    const t = setInterval(() => setFound((n) => n + 1), STRING_MS);
    track('mala_asked', { from: 'search' });
    stringMala(prompt, request, { weddingId, guests, onProgress: (p) => live && setLiveText((l) => ({ ...l, ...p })) }).then((a) => {
      clearInterval(t);
      if (!live) return;
      setAnswer(a);
      if (a.fellBack) showToast({ text: `${a.fellBack} Here’s a mala from what’s on your phone.`, icon: 'information-circle' });
      if (a.pkg.items.length) {
        rememberMala({ id: a.malaId ?? id.current, title: a.pkg.title, dateKey: a.pkg.dateKey, vendorIds: a.pkg.items.map((x) => x.vendor.id), request: a.request, status: 'draft', when: 'Today' });
      }
    });
    return () => {
      live = false;
      clearInterval(t);
    };
  }, [prompt, request, weddingId, guests, rememberMala, showToast]);

  const pkg = answer?.pkg;
  // "Find xyzzy": nothing Mala knows. On the phone she says so instead of pretending.
  const asked = /^find (.+?)( free on .+)?\.?$/i.exec(prompt)?.[1];
  const unplaced = asked && !namedCategories(asked).length ? asked : undefined;
  const cats = CATEGORIES.filter((c) => request.categories.includes(c.id));

  const send = () => {
    if (!pkg || !answer) return;
    planner.sendRequests(pkg.dateKey, pkg.items.map((x) => x.vendor.id), pkg.title);
    rememberMala({ id: answer.malaId ?? id.current, title: pkg.title, dateKey: pkg.dateKey, vendorIds: pkg.items.map((x) => x.vendor.id), request: answer.request, status: 'sent', when: 'Today' });
    router.push({ pathname: '/sent', params: { title: pkg.title, date: pkg.dateKey, n: String(pkg.items.length) } });
  };
  const keepTalking = () => {
    if (!answer) return;
    planner.setMalaTurns((t) => [
      ...t,
      { id: id.current, prompt, request: answer.request, pkg: answer.pkg, sent: false, saved: false, reply: answer.reply, notes: answer.notes, malaId: answer.malaId },
    ]);
    goToTab('/mala');
  };

  return (
    <View style={styles.card} accessibilityLiveRegion="polite">
      <View style={styles.head}>
        <View style={styles.mark}>
          <MalaMark size={22} />
        </View>
        <AppText size={15} weight="bold">
          Mala
        </AppText>
        <View style={styles.ai}>
          <AppText size={10} lineHeight={12} weight="bold" color={colors.white}>
            AI
          </AppText>
        </View>
        <View style={styles.flex} />
        <Pressable accessibilityRole="button" accessibilityLabel="Close Mala" hitSlop={10} onPress={onClose}>
          <Icon name="cancel-01" size={18} color={colors.muted} strokeWidth={2} />
        </Pressable>
      </View>
      <AppText size={14} lineHeight={20} color={colors.muted} style={styles.asked}>
        {`“${prompt}”`}
      </AppText>

      {!pkg ? (
        <View accessibilityLabel={`Stringing your mala. ${Math.min(found, cats.length)} of ${cats.length} found.`}>
          <View style={styles.beads}>
            {cats.map((c, i) => {
              const on = i < found;
              return (
                <View key={c.id} style={styles.beadWrap}>
                  {i > 0 ? <View style={[styles.thread, !on && styles.threadIdle]} /> : null}
                  <View style={[styles.bead, on ? styles.beadOn : styles.beadIdle]}>{on ? <Icon name={c.icon} size={15} color={colors.sindoor} strokeWidth={1.7} /> : null}</View>
                </View>
              );
            })}
          </View>
          {liveText.reply ? (
            <AppText size={15} lineHeight={21} weight="semibold">
              {liveText.reply}
            </AppText>
          ) : (
            <AppText size={12.5} color={colors.muted}>
              {`Stringing your mala · checking ${liveText.vendors ?? freeOn(request.dateKey).length} vendors free on ${day(request.dateKey)}`}
            </AppText>
          )}
        </View>
      ) : pkg.items.length ? (
        <>
          <AppText size={15} lineHeight={21} weight="semibold" style={styles.reply}>
            {answer?.reply ?? (unplaced ? `I couldn’t tell what “${unplaced}” is, so here’s your mala for ${day(pkg.dateKey)}.` : `Here’s a mala for ${day(pkg.dateKey)}, and everyone on it is free that day.`)}
          </AppText>
          <View style={styles.list}>
            {pkg.items.map((it, i) => (
              <Pressable
                key={it.vendor.id}
                accessibilityRole="link"
                accessibilityLabel={`${it.vendor.name}, ${getCategory(it.vendor.category).label}, ${money(it.amount, vendorCurrency(it.vendor))}`}
                onPress={() => router.push({ pathname: '/vendor/[id]', params: { id: it.vendor.id } })}
                style={[styles.item, i > 0 && styles.rule]}>
                <View style={styles.well}>
                  <Icon name={getCategory(it.vendor.category).icon} size={17} color={colors.sindoor} strokeWidth={1.6} />
                </View>
                <View style={styles.flex}>
                  <AppText size={14.5} weight="bold" numberOfLines={1}>
                    {it.vendor.name}
                  </AppText>
                  <AppText size={12.5} color={colors.muted} numberOfLines={1}>
                    {it.packageName ? `${getCategory(it.vendor.category).label} · ${it.packageName}` : getCategory(it.vendor.category).label}
                  </AppText>
                </View>
                <AppText size={13.5} weight="semibold">
                  {money(it.amount, vendorCurrency(it.vendor))}
                </AppText>
              </Pressable>
            ))}
          </View>
          {answer?.notes?.map((n) => (
            <AppText key={n} size={12.5} lineHeight={17} color={colors.muted} style={styles.note}>
              {n}
            </AppText>
          ))}
          <View style={styles.total}>
            <AppText size={14} color={colors.muted}>
              {`${pkg.items.length} vendors · ${day(pkg.dateKey)}`}
            </AppText>
            <AppText size={16} weight="bold">
              {formatMoney(pkg.total, pkg.currency)}
            </AppText>
          </View>
          <PrimaryButton label={`Send requests to all ${pkg.items.length}`} height={48} onPress={send} />
          <SecondaryButton label="Keep talking to Mala" onPress={keepTalking} style={styles.second} />
        </>
      ) : (
        <>
          <AppText size={15} lineHeight={21} weight="semibold" style={styles.reply}>
            {`Nobody’s free for that on ${day(pkg.dateKey)}.`}
          </AppText>
          <SecondaryButton label="Try another date with Mala" onPress={keepTalking} style={styles.second} />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  card: { padding: 16, borderRadius: radius.xl, backgroundColor: colors.lokta, borderWidth: 1, borderColor: colors.line, gap: 10 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  mark: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  ai: { paddingHorizontal: 5, paddingVertical: 1, borderRadius: 4, backgroundColor: colors.sindoor },
  asked: { fontStyle: 'italic' },
  beads: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', rowGap: 8, marginVertical: 6 },
  beadWrap: { flexDirection: 'row', alignItems: 'center' },
  thread: { width: 14, height: 2, backgroundColor: colors.sindoor },
  threadIdle: { backgroundColor: colors.line },
  bead: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  beadOn: { backgroundColor: colors.white, borderWidth: 1.5, borderColor: colors.sindoor },
  beadIdle: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line },
  reply: { marginTop: 2 },
  list: { borderRadius: radius.lg, backgroundColor: colors.white, paddingHorizontal: 12 },
  item: { minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: 10 },
  rule: { borderTopWidth: 1, borderTopColor: colors.lineSoft },
  well: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.lokta, alignItems: 'center', justifyContent: 'center' },
  note: { marginTop: -2 },
  total: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingHorizontal: 2 },
  second: { marginTop: -2 },
});
