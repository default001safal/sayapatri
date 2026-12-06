import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { PrimaryButton } from '@/components/buttons';
import { Icon, type IconName } from '@/components/Icon';
import { OutlineCard } from '@/components/LaganCard';
import { Sheet } from '@/components/sheet';
import { BackHeader } from '@/components/ui';
import * as api from '@/data/api';
import { DEMO } from '@/lib/mode';
import { page } from '@/lib/web';
import { usePlanner } from '@/store/planner';
import { colors, fonts, layout, radius, shadow } from '@/theme/tokens';

const FAQ = [
  ['How is a vendor verified?', 'Before a vendor appears, they send us photos of their space or work, links to their Instagram, Facebook, TikTok or website, three past jobs with dates, and their business registration if they have one. Our team checks it all, compares prices with what they charge, and calls if anything is unclear. The month we verified them shows on their profile.'],
  ['What does holding a date mean?', 'A vendor can keep a free date for you while you decide, usually for two weeks. Nothing is booked and nothing is paid until you confirm.'],
  ['How do advances and refunds work?', 'Most vendors ask for an advance of about a tenth to confirm the date, and the rest on the day. Each vendor’s refund terms are on your receipt.'],
  ['Can family help plan with me?', 'Yes. Family can sign in with their own phone number and see the same plan, shortlist and messages. Inviting them from Profile is coming soon.'],
  ['Is Mala a real person?', 'No. Mala is our AI planner. It suggests vendors who are free on your dates, but every booking is confirmed by the vendor and by you.'],
];

/** Talk to a person, common questions, and a note to the team. */
export default function HelpScreen() {
  const showToast = usePlanner((s) => s.showToast);
  const [open, setOpen] = useState<number | null>(null);
  const [feedback, setFeedback] = useState(false);
  const [note, setNote] = useState('');

  const [kind, setKind] = useState<'note' | 'chat'>('note');
  const [sending, setSending] = useState(false);

  /** Into the team's queue (feedback_inbox), with the number to reach you on. */
  const send = async (how: 'note' | 'chat' | 'call', body?: string) => {
    setSending(true);
    try {
      if (!DEMO) await api.sendFeedback(how, body);
      showToast({
        text: how === 'call' ? 'Got it. Someone from our team will call you, 9 to 6 Nepal time.' : how === 'chat' ? 'Sent. Someone from our team will get back to you on your number.' : 'Thank you. We read every note.',
        icon: how === 'call' ? 'call-02' : how === 'chat' ? 'bubble-chat' : 'favourite',
      });
      return true;
    } catch (err) {
      showToast({ text: err instanceof Error ? err.message : 'That didn’t send. Try again.', icon: 'information-circle' });
      return false;
    } finally {
      setSending(false);
    }
  };

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <View style={styles.pad}>
        <BackHeader ne="सहयोग" title="Help and feedback" />
      </View>
      <ScrollView contentContainerStyle={[styles.content, page]} showsVerticalScrollIndicator={false}>
        <OutlineCard style={styles.talk}>
          <AppText font="display" size={20} lineHeight={25} color={colors.paperInk}>
            Talk to a person
          </AppText>
          <AppText size={13.5} lineHeight={19} color={colors.paperMuted} style={styles.talkBody}>
            Our team in Kathmandu, 9 to 6 Nepal time. In English or{' '}
            <AppText font="neBody" size={13.5} color={colors.paperMuted}>
              नेपाली
            </AppText>
            .
          </AppText>
          <View style={styles.talkBtns}>
            <ContactButton
              icon="bubble-chat"
              label="Write to us"
              onPress={() => {
                setKind('chat');
                setFeedback(true);
              }}
            />
            <ContactButton icon="call-02" label="Call me back" onPress={() => !sending && send('call')} />
          </View>
        </OutlineCard>

        <AppText size={14} weight="semibold" color={colors.muted} style={styles.label}>
          Common questions
        </AppText>
        <View style={styles.faq}>
          {FAQ.map(([q, a], i) => {
            const on = open === i;
            return (
              <View key={q} style={i > 0 && styles.rule}>
                <Pressable accessibilityRole="button" aria-expanded={on} onPress={() => setOpen(on ? null : i)} style={styles.q}>
                  <AppText size={15} weight="semibold" style={styles.flex}>
                    {q}
                  </AppText>
                  <Icon name={on ? 'arrow-down-01' : 'arrow-right-01'} size={16} color={colors.muted} strokeWidth={2} />
                </Pressable>
                {on ? (
                  <AppText size={14} lineHeight={21} color={colors.muted} style={styles.a}>
                    {a}
                  </AppText>
                ) : null}
              </View>
            );
          })}
        </View>

        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setKind('note');
            setFeedback(true);
          }}
          style={({ pressed }) => [styles.feedback, pressed && { opacity: 0.6 }]}>
          <Icon name="sparkles" size={17} color={colors.marigoldDeep} strokeWidth={1.8} />
          <AppText size={15} weight="semibold">
            Send us feedback
          </AppText>
        </Pressable>
      </ScrollView>

      {feedback ? (
        <Sheet
          visible
          onClose={() => setFeedback(false)}
          ne={kind === 'chat' ? 'हामीलाई लेख्नुहोस्' : 'तपाईंको सुझाव'}
          title={kind === 'chat' ? 'Write to us' : 'Send us feedback'}
          sub={kind === 'chat' ? 'A person reads it and gets back to you on your number' : 'What’s working, what isn’t, what you wish we had'}
          footer={
            <PrimaryButton
              label={sending ? 'Sending…' : 'Send'}
              disabled={!note.trim() || sending}
              onPress={async () => {
                if (!(await send(kind, note.trim()))) return;
                setFeedback(false);
                setNote('');
              }}
              style={styles.flex}
            />
          }>
          <TextInput value={note} onChangeText={(t) => setNote(t.slice(0, 2000))} multiline autoFocus placeholder="Write to the Sayapatri team…" placeholderTextColor={colors.placeholder} accessibilityLabel={kind === 'chat' ? 'Your message' : 'Feedback'} style={styles.input} />
        </Sheet>
      ) : null}
    </SafeAreaView>
  );
}

function ContactButton({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.contact, pressed && { backgroundColor: colors.lokta }]}>
      <Icon name={icon} size={16} color={colors.sindoor} strokeWidth={1.8} />
      <AppText size={14} weight="semibold">
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: colors.canvas },
  pad: { paddingHorizontal: layout.gutter },
  content: { paddingHorizontal: layout.gutter, paddingTop: 6, paddingBottom: 32 },
  talk: { paddingTop: 18, paddingBottom: 18 },
  talkBody: { marginTop: 4 },
  talkBtns: { marginTop: 12, flexDirection: 'row', gap: 8 },
  contact: { height: 40, paddingHorizontal: 14, borderRadius: 20, backgroundColor: colors.white, flexDirection: 'row', alignItems: 'center', gap: 6 },
  label: { marginTop: 24, marginBottom: 8 },
  faq: { borderRadius: radius.lg, backgroundColor: colors.white, overflow: 'hidden', ...shadow.card },
  rule: { borderTopWidth: 1, borderTopColor: colors.lineSoft },
  q: { minHeight: 54, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 10 },
  a: { paddingHorizontal: 14, paddingBottom: 14, marginTop: -4 },
  feedback: { marginTop: 22, minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  input: {
    minHeight: 140,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    borderRadius: radius.md,
    backgroundColor: colors.white,
    color: colors.ink,
    fontFamily: fonts.body.regular,
    fontSize: 15,
    lineHeight: 21,
    textAlignVertical: 'top',
    outlineWidth: 0,
  },
});
