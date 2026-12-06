import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Face, FaceStack } from '@/components/family';
import { ApproveSheet, InviteSheet, MemberSheet, ShareVendorSheet, VoteSheet } from '@/components/familySheets';
import { Icon } from '@/components/Icon';
import { BackHeader } from '@/components/ui';
import { eventTitle } from '@/data/events';
import { whoLine, type Choice, type JoinAsk, type Member, type Vote } from '@/data/family';
import { getVendor } from '@/data/vendors';
import { plural } from '@/lib/format';
import { page } from '@/lib/web';
import { useAccess } from '@/store/access';
import { useFamily } from '@/store/family';
import { usePlanner } from '@/store/planner';
import { colors, festive, fonts, radius, shadow } from '@/theme/tokens';

/** "9:30 am", from an ISO time. Messages are read the same day they arrive, mostly. */
function clock(at: string): string {
  const d = new Date(at);
  if (Number.isNaN(d.getTime())) return '';
  const h = d.getHours();
  return `${((h + 11) % 12) + 1}:${String(d.getMinutes()).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
}

const CHOICES: { value: Choice; label: string; color: string }[] = [
  { value: 'yes', label: 'Yes', color: colors.green },
  { value: 'unsure', label: 'Not sure', color: festive.gold },
  { value: 'no', label: 'No', color: colors.sindoor },
];

/** An open question with everyone's answers, and yours to give. */
function VoteCard({ vote, myId, now, onCast }: { vote: Vote; myId: string; now: number; onCast: (choice: Choice) => void }) {
  const mine = vote.ballots[myId];
  const counts = CHOICES.map((c) => Object.values(vote.ballots).filter((b) => b === c.value).length);
  const total = counts.reduce((a, b) => a + b, 0);
  const vendor = vote.vendorId ? getVendor(vote.vendorId) : undefined;
  const left = Math.max(0, Math.round((new Date(vote.endsAt).getTime() - now) / 3_600_000));
  return (
    <View style={styles.vote}>
      <View style={styles.voteTop}>
        <Icon name="help-circle" size={18} color={festive.maroon} strokeWidth={1.8} />
        <AppText size={15} lineHeight={20} weight="semibold" style={styles.flex}>
          {vote.question}
        </AppText>
      </View>
      {vendor ? (
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={`${vendor.name}, open`}
          onPress={() => router.push({ pathname: '/vendor/[id]', params: { id: vendor.id } })}>
          <AppText size={13} color={colors.sindoor} weight="semibold">
            {vendor.name}
          </AppText>
        </Pressable>
      ) : null}
      <View style={styles.choices}>
        {CHOICES.map((c, i) => {
          const on = mine === c.value;
          return (
            <Pressable
              key={c.value}
              accessibilityRole="radio"
              aria-checked={on}
              accessibilityLabel={`${c.label}${counts[i] ? `, ${counts[i]} so far` : ''}`}
              onPress={() => onCast(c.value)}
              style={({ pressed }) => [styles.choice, on && { borderColor: c.color, backgroundColor: colors.fill }, pressed && { opacity: 0.8 }]}>
              <AppText size={13.5} weight={on ? 'bold' : 'semibold'} color={on ? c.color : colors.ink}>
                {c.label}
              </AppText>
              {counts[i] ? (
                <AppText size={12} color={colors.muted}>
                  {counts[i]}
                </AppText>
              ) : null}
            </Pressable>
          );
        })}
      </View>
      <AppText size={12} color={colors.muted}>
        {total ? `${total} ${plural(total, 'answer')} so far` : 'Nobody has answered yet'}
        {left > 0 ? ` · closes in ${left} ${plural(left, 'hour')}` : ' · closed'}
      </AppText>
    </View>
  );
}

/**
 * The family: who's in, who's asking to be, what's being decided, and the chat they do it in.
 * Reached from the strip on Home and from the faces in its header.
 */
export default function FamilyScreen() {
  const insets = useSafeAreaInsets();
  const planner = usePlanner();
  const { members, asks, messages, votes, myId, send, markRead, castVote } = useFamily();
  const { couple } = useAccess();
  const access = members.find((m) => m.id === myId)?.access ?? 'look';
  const canSay = access !== 'look';
  const [text, setText] = useState('');
  const [sheet, setSheet] = useState<null | 'invite' | 'vote' | 'share'>(null);
  const [member, setMember] = useState<Member | undefined>();
  const [ask, setAsk] = useState<JoinAsk | undefined>();
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);

  useEffect(() => {
    markRead();
  }, [markRead]);

  // Read the clock once a minute rather than on every render, so a vote closes while you watch.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);
  const open = votes.filter((v) => new Date(v.endsAt).getTime() > now);
  const others = members.filter((m) => m.id !== myId);

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <View style={styles.pad}>
        <BackHeader
          ne="परिवार"
          title="Planning together"
          sub={`${members.length} on ${eventTitle(planner)}`}
          right={
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Invite someone"
              onPress={() => setSheet('invite')}
              style={({ pressed }) => [styles.add, pressed && { opacity: 0.8 }]}>
              <Icon name="user-add-01" size={18} color={festive.maroon} strokeWidth={1.8} />
            </Pressable>
          }
        />
      </View>

      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={8}>
        <View style={styles.top}>
          {/* Who's here. Tap a face for what they can do. */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.faces}>
            {members.map((m) => (
              <Pressable
                key={m.id}
                accessibilityRole="button"
                accessibilityLabel={`${m.name}, ${whoLine(m)}`}
                onPress={() => setMember(m)}
                style={({ pressed }) => [styles.person, pressed && { opacity: 0.75 }]}>
                <Face id={m.id} name={m.name} size={46} />
                <AppText size={12} weight="semibold" numberOfLines={1} style={styles.personName}>
                  {m.id === myId ? 'You' : m.name}
                </AppText>
              </Pressable>
            ))}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Invite someone"
              onPress={() => setSheet('invite')}
              style={({ pressed }) => [styles.person, pressed && { opacity: 0.75 }]}>
              <View style={styles.addFace}>
                <Icon name="add-01" size={20} color={festive.maroon} strokeWidth={2} />
              </View>
              <AppText size={12} weight="semibold" color={colors.muted} style={styles.personName}>
                Invite
              </AppText>
            </Pressable>
          </ScrollView>

          {/* Anyone waiting to be let in comes first: they can't see a thing until you answer. */}
          {asks.map((a) => (
            <Pressable
              key={a.id}
              accessibilityRole="button"
              accessibilityLabel={`${a.name} is asking to join. Answer`}
              onPress={() => setAsk(a)}
              style={({ pressed }) => [styles.ask, pressed && { opacity: 0.85 }]}>
              <Face name={a.name} waiting size={38} />
              <View style={styles.flex}>
                <AppText size={14.5} weight="semibold">
                  {`${a.name} wants to join`}
                </AppText>
                <AppText size={12.5} color={colors.muted} numberOfLines={1}>
                  {a.relation ?? 'Tap to say what they can see'}
                </AppText>
              </View>
              <Icon name="arrow-right-01" size={16} color={festive.maroon} strokeWidth={2} />
            </Pressable>
          ))}

        </View>

        <ScrollView
          ref={scroll}
          contentContainerStyle={[styles.content, page]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}>
          {/* Open questions ride above the chat: a long chat scrolls them away, and every vote is
              in the thread too. */}
          {open.map((v) => (
            <VoteCard key={v.id} vote={v} myId={myId} now={now} onCast={(c) => castVote(v.id, c)} />
          ))}
          <View style={styles.rule}>
            <AppText size={12.5} color={colors.muted}>
              Family chat
            </AppText>
          </View>

          {messages.length === 0 ? (
            <View style={styles.empty}>
              <FaceStack people={others.map((m) => ({ id: m.id, name: m.name }))} size={34} max={3} ring={festive.bg} />
              <AppText size={14} lineHeight={20} color={colors.muted} align="center">
                Nothing said yet. Everyone here sees the same dates, vendors and replies.
              </AppText>
            </View>
          ) : null}

          {messages.map((m) => {
            if (m.kind === 'activity') {
              return (
                <AppText key={m.id} size={12.5} align="center" color={colors.muted} style={styles.activity}>
                  {m.text}
                </AppText>
              );
            }
            const mine = m.authorId === myId;
            const vendor = m.vendorId ? getVendor(m.vendorId) : undefined;
            return (
              <View key={m.id} style={mine ? styles.mine : styles.theirs}>
                {!mine && m.author ? (
                  <AppText size={12} weight="semibold" color={colors.muted} style={styles.author}>
                    {m.author}
                  </AppText>
                ) : null}
                <View style={mine ? styles.bubbleMine : styles.bubbleTheirs}>
                  {m.text ? (
                    <AppText size={15} lineHeight={21}>
                      {m.text}
                    </AppText>
                  ) : null}
                  {vendor ? (
                    <Pressable
                      accessibilityRole="link"
                      accessibilityLabel={`${vendor.name}, open`}
                      onPress={() => router.push({ pathname: '/vendor/[id]', params: { id: vendor.id } })}
                      style={({ pressed }) => [styles.shared, !m.text && styles.sharedAlone, pressed && { opacity: 0.8 }]}>
                      <Icon name="ph-storefront" size={15} color={colors.sindoor} strokeWidth={1.8} />
                      <AppText size={13.5} weight="semibold" color={colors.sindoor} numberOfLines={1} style={styles.flex}>
                        {vendor.name}
                      </AppText>
                    </Pressable>
                  ) : null}
                </View>
                <AppText size={11.5} color={colors.muted} style={mine ? styles.timeMine : styles.timeTheirs}>
                  {clock(m.at)}
                </AppText>
              </View>
            );
          })}
        </ScrollView>

        {canSay ? (
          <View style={[styles.bottom, { paddingBottom: Math.max(insets.bottom, 10) + 4 }]}>
            <View style={styles.quick}>
              <Pressable
                accessibilityRole="button"
                onPress={() => setSheet('vote')}
                style={({ pressed }) => [styles.quickBtn, pressed && { backgroundColor: colors.lokta }]}>
                <Icon name="help-circle" size={15} color={colors.sindoor} strokeWidth={1.8} />
                <AppText size={13.5} weight="semibold">
                  Ask the family
                </AppText>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => setSheet('share')}
                style={({ pressed }) => [styles.quickBtn, pressed && { backgroundColor: colors.lokta }]}>
                <Icon name="ph-storefront" size={15} color={colors.sindoor} strokeWidth={1.8} />
                <AppText size={13.5} weight="semibold">
                  Share a vendor
                </AppText>
              </Pressable>
            </View>
            <View style={styles.composer}>
              <TextInput
                value={text}
                onChangeText={setText}
                placeholder="Say something"
                placeholderTextColor={colors.muted}
                multiline
                accessibilityLabel="Message the family"
                style={styles.input}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Send"
                aria-disabled={!text.trim()}
                onPress={() => {
                  if (!text.trim()) return;
                  send(text.trim());
                  setText('');
                }}
                style={({ pressed }) => [styles.send, !text.trim() && styles.sendOff, pressed && { opacity: 0.85 }]}>
                <Icon name="arrow-up-02" size={18} color={colors.white} strokeWidth={2.1} />
              </Pressable>
            </View>
          </View>
        ) : (
          <View style={[styles.bottom, { paddingBottom: Math.max(insets.bottom, 10) + 4 }]}>
            <AppText size={13} lineHeight={18} color={colors.muted} align="center">
              {`You're here to look. Ask ${couple} if you'd like to help plan.`}
            </AppText>
          </View>
        )}
      </KeyboardAvoidingView>

      <InviteSheet visible={sheet === 'invite'} onClose={() => setSheet(null)} />
      <VoteSheet visible={sheet === 'vote'} onClose={() => setSheet(null)} />
      <ShareVendorSheet visible={sheet === 'share'} onClose={() => setSheet(null)} />
      <MemberSheet member={member} onClose={() => setMember(undefined)} />
      <ApproveSheet ask={ask} onClose={() => setAsk(undefined)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: festive.bg },
  pad: { paddingHorizontal: 20 },
  add: { width: 38, height: 38, borderRadius: 19, backgroundColor: festive.petal, alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 18, flexGrow: 1, justifyContent: 'flex-end' },
  faces: { gap: 14, paddingVertical: 12, paddingRight: 8 },
  person: { width: 56, alignItems: 'center', gap: 6 },
  personName: { maxWidth: 56, textAlign: 'center' },
  addFace: { width: 46, height: 46, borderRadius: 23, borderWidth: 1.5, borderStyle: 'dashed', borderColor: festive.marigold, alignItems: 'center', justifyContent: 'center' },
  ask: { marginTop: 6, marginBottom: 8, padding: 12, borderRadius: radius.md, backgroundColor: colors.white, borderWidth: 1.5, borderStyle: 'dashed', borderColor: festive.marigold, flexDirection: 'row', alignItems: 'center', gap: 12 },
  vote: { marginTop: 8, padding: 14, borderRadius: radius.md, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, gap: 10, ...shadow.lift },
  voteTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 9 },
  choices: { flexDirection: 'row', gap: 8 },
  choice: { flex: 1, height: 40, borderRadius: 20, borderWidth: 1.5, borderColor: colors.line, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6 },
  rule: { marginTop: 14, marginBottom: 10, alignItems: 'center' },
  empty: { paddingVertical: 24, alignItems: 'center', gap: 12 },
  activity: { marginVertical: 8 },
  mine: { alignSelf: 'flex-end', maxWidth: '84%', marginTop: 10 },
  theirs: { alignSelf: 'flex-start', maxWidth: '84%', marginTop: 10 },
  author: { marginBottom: 3, marginLeft: 4 },
  bubbleMine: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 18, borderBottomRightRadius: 6, backgroundColor: festive.petal, gap: 8 },
  bubbleTheirs: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 18, borderBottomLeftRadius: 6, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, gap: 8 },
  shared: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingTop: 8, borderTopWidth: 1, borderTopColor: colors.lineSoft },
  sharedAlone: { paddingTop: 0, borderTopWidth: 0 },
  // A hairline under the pinned block, so the chat visibly passes beneath it rather than
  // looking cut off.
  top: { paddingHorizontal: 20, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: colors.lineSoft },
  timeMine: { marginTop: 3, textAlign: 'right' },
  timeTheirs: { marginTop: 3, marginLeft: 4 },
  bottom: { paddingHorizontal: 20, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.white, gap: 10 },
  quick: { flexDirection: 'row', gap: 8 },
  quickBtn: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 12, height: 36, borderRadius: 18, borderWidth: 1, borderColor: colors.line },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
  input: { flex: 1, minHeight: 44, maxHeight: 120, paddingHorizontal: 14, paddingTop: 12, paddingBottom: 10, borderRadius: 22, borderWidth: 1, borderColor: colors.line, backgroundColor: festive.bg, fontFamily: fonts.body.regular, fontSize: 15, color: colors.ink },
  send: { width: 44, height: 44, borderRadius: 22, backgroundColor: festive.maroon, alignItems: 'center', justifyContent: 'center' },
  sendOff: { opacity: 0.4 },
});
