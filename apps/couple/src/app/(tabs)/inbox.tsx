import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { PrimaryButton } from '@/components/buttons';
import { Icon } from '@/components/Icon';
import { MalaMark } from '@/components/MalaMark';
import { Mark } from '@/components/Mark';
import { LoktaGroup, LoktaWell, TabTitle, TikaChip } from '@/components/ui';
import { getCategory, getVendor } from '@/data/vendors';
import { fromKey, toAD, toNepaliDigits } from '@/lib/bs-calendar';
import { page } from '@/lib/web';
import { plural } from '@/lib/format';
import { goToTab } from '@/lib/navigation';
import { useDay } from '@/lib/place';
import { usePlanner, type Thread } from '@/store/planner';
import { colors, layout } from '@/theme/tokens';
import { PlanPrompt } from '@/components/guest';
import { usePlanning } from '@/lib/gate';

type Filter = 'all' | 'replies' | 'waiting';
const replied = (t: Thread) => t.messages.some((m) => m.from === 'vendor');

/** Requests and replies, grouped in a lokta card for the mala (or vendor) they came from. */
function InboxScreenPlanning() {
  const say = useDay();
  const requests = usePlanner((s) => s.requests);
  const threads = usePlanner((s) => s.threads);
  const [filter, setFilter] = useState<Filter>('all');

  const all = Object.values(threads);
  const nReplies = all.filter(replied).length;
  const nWaiting = all.length - nReplies;
  const keep = (t: Thread) => filter === 'all' || (filter === 'replies' ? replied(t) : !replied(t));

  // One group per request, newest first; each vendor shows once, in the newest group it was sent from.
  const seen = new Set<string>();
  const groups = requests
    .map((r) => {
      const items = r.vendorIds
        .filter((id) => !seen.has(id) && threads[id])
        .map((id) => {
          seen.add(id);
          return threads[id];
        })
        .filter(keep);
      return { r, items };
    })
    .filter((g) => g.items.length);

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <ScrollView contentContainerStyle={[styles.content, page]} showsVerticalScrollIndicator={false}>
        <TabTitle title="Inbox" ne="सन्देश" />
        {all.length ? (
          <>
            <View accessibilityRole="radiogroup" style={styles.filters}>
              <TikaChip label="All" on={filter === 'all'} onPress={() => setFilter('all')} />
              <TikaChip label="Replies" count={nReplies} on={filter === 'replies'} onPress={() => setFilter('replies')} />
              <TikaChip label="Waiting" count={nWaiting} on={filter === 'waiting'} onPress={() => setFilter('waiting')} />
            </View>
            {groups.map(({ r, items }) => (
              <LoktaGroup
                key={r.id}
                numeral={say.abroad(r.dateKey) ? String(toAD(fromKey(r.dateKey)).getDate()) : toNepaliDigits(fromKey(r.dateKey).day)}
                title={r.from}
                sub={`${say(r.dateKey)} · ${r.vendorIds.length} ${plural(r.vendorIds.length, 'request')}`}
                right={
                  r.vendorIds.length > 1 ? (
                    <Pressable accessibilityRole="button" accessibilityLabel={`Open ${r.from} in Mala`} onPress={() => goToTab('/mala')} style={styles.malaBtn}>
                      <MalaMark size={28} />
                    </Pressable>
                  ) : null
                }
                style={styles.group}>
                {items.map((t, i) => (
                  <ThreadRow key={t.vendorId} thread={t} first={i === 0} />
                ))}
              </LoktaGroup>
            ))}
          </>
        ) : (
          <View style={styles.empty}>
            <Mark size={64} />
            <AppText font="display" size={20} lineHeight={25} align="center" style={styles.emptyTitle}>
              No messages yet
            </AppText>
            <AppText size={15} lineHeight={22} align="center" color={colors.muted}>
              Send requests from a vendor or a mala, and replies will come here.
            </AppText>
            <PrimaryButton label="Ask Mala for a package" height={50} onPress={() => goToTab('/mala')} style={styles.emptyCta} />
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function ThreadRow({ thread, first }: { thread: Thread; first: boolean }) {
  const v = getVendor(thread.vendorId);
  if (!v) return null;
  const last = thread.messages[thread.messages.length - 1];
  const waiting = !replied(thread);
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${v.name}${thread.unread ? ', unread' : ''}: ${waiting ? 'request sent, waiting for a reply' : last.text}`}
      onPress={() => router.push({ pathname: '/chat/[id]', params: { id: v.id } })}
      style={({ pressed }) => [styles.row, !first && styles.rowRule, pressed && { opacity: 0.7 }]}>
      <LoktaWell icon={getCategory(v.category).icon} size={42} />
      <View style={styles.flex}>
        <View style={styles.rowTop}>
          <AppText size={15} weight={thread.unread ? 'bold' : 'semibold'} numberOfLines={1} style={styles.flex}>
            {v.name}
          </AppText>
          <AppText size={12.5} weight={thread.unread ? 'bold' : 'medium'} color={thread.unread ? colors.sindoor : colors.muted}>
            {thread.time}
          </AppText>
        </View>
        {waiting ? (
          <View style={styles.waiting}>
            <Icon name="clock-01" size={14} color={colors.muted} strokeWidth={1.7} />
            <AppText size={13.5} color={colors.muted}>
              Request sent · waiting for a reply
            </AppText>
          </View>
        ) : (
          <View style={styles.waiting}>
            <AppText size={14} numberOfLines={1} color={thread.unread ? colors.ink : colors.muted} style={styles.flex}>
              {last.from === 'me' ? `You: ${last.text}` : last.text}
            </AppText>
            {thread.unread ? <View style={styles.dot} /> : null}
          </View>
        )}
      </View>
    </Pressable>
  );
}

/** Chats live with a plan; someone just looking is told what will be here, and how to start. */
export default function InboxScreen() {
  const planning = usePlanning();
  if (planning) return <InboxScreenPlanning />;
  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <ScrollView contentContainerStyle={[styles.content, page]} showsVerticalScrollIndicator={false}>
        <TabTitle title="Inbox" ne="सन्देश" />
        <PlanPrompt
          icon="bubble-chat"
          title="Your chats with vendors"
          lead="Ask a vendor about your date and their reply lands here, with the price and anything they’re holding for you."
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: colors.canvas },
  // The last card clears the Mala button, which rises above the tab bar.
  content: { flexGrow: 1, paddingHorizontal: layout.gutter, paddingBottom: 52 },
  filters: { marginTop: 8, flexDirection: 'row', gap: 8 },
  group: { marginTop: 16 },
  malaBtn: { width: 40, height: 40, marginRight: -4, borderRadius: 20, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  row: { minHeight: 64, paddingVertical: 9, flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowRule: { borderTopWidth: 1, borderTopColor: colors.lineSoft },
  rowTop: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  waiting: { marginTop: 2, flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.sindoor },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12, gap: 8, paddingBottom: 40 },
  emptyTitle: { marginTop: 8 },
  emptyCta: { marginTop: 12, alignSelf: 'stretch' },
});
