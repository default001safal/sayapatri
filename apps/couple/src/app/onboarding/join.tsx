import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { IconButton, PrimaryButton, TextButton } from '@/components/buttons';
import { useColumnWidth } from '@/components/decor';
import { CodeBoxes, FaceStack } from '@/components/family';
import { Icon } from '@/components/Icon';
import { DateMedallion } from '@/components/LaganCard';
import { Mark } from '@/components/Mark';
import * as api from '@/data/api';
import { canLine, cleanCode, whoLine, type Access, type Member } from '@/data/family';
import { loadEverything, useSession, waitToBeLetIn } from '@/data/sync';
import { DEMO } from '@/lib/mode';
import { track } from '@/lib/track';
import { demoFamily, useFamily } from '@/store/family';
import { usePlanner, type Role } from '@/store/planner';
import { colors, festive, radius } from '@/theme/tokens';
import { runIntent } from '@/lib/gate';

const DHAKA = require('../../../assets/images/dhaka-tone.png');

/** Demo mode: every code opens Aasha and Rohan's plan, as whoever the role step said they are. */
function demoPreview(role: Role): api.InvitePreview {
  const p = usePlanner.getState();
  const as: Record<string, [string, string]> = { Parent: ['Ama', 'Mum'], Sibling: ['Didi', 'Sister or brother'], 'Other relative': ['Phupu', 'Relative'], 'Friend or planner': ['Sujan', 'Friend or planner'] };
  const [name, relation] = as[role] ?? as.Parent;
  return {
    result: 'ok', bride_name: p.brideName || 'Aasha', groom_name: p.groomName || 'Rohan', city: p.city || 'Kathmandu', dates: p.laganDates.length ? p.laganDates : ['2083-11-11', '2083-11-16', '2083-11-20'],
    invite_name: name, relation, side: 'bride', access: 'plan', sees_money: false, for_me: true,
  };
}

const WHY: Record<string, string> = {
  wrong: 'That code doesn’t match an invite. Check it with whoever sent it.',
  used: 'Someone has already used that invite. Ask them to send you a new one.',
  expired: 'That invite has run out. Ask them to send it again.',
};

/**
 * Joining the family's plan: the code they were sent, then (once signed in) whose plan it is and
 * what they'd join as, then in. From a number the invite wasn't sent to, they ask, and wait here.
 */
export default function JoinScreen() {
  const insets = useSafeAreaInsets();
  const width = useColumnWidth();
  const params = useLocalSearchParams<{ code?: string }>();
  const joining = useFamily((s) => s.joining);
  const setJoining = useFamily((s) => s.setJoining);
  const session = useSession((s) => s.status);
  const signedIn = DEMO || session === 'signedIn';
  const role = usePlanner((s) => s.role);
  const shortlist = usePlanner((s) => s.shortlist);
  const [code, setCode] = useState(() => cleanCode(params.code ?? joining?.code ?? ''));
  const [preview, setPreview] = useState<api.InvitePreview>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const couple = preview ? [preview.bride_name, preview.groom_name].filter(Boolean).join(' & ') || 'The couple' : joining?.couple ?? 'The couple';
  const first = (preview?.bride_name || preview?.groom_name || joining?.couple?.split(' & ')[0] || 'them').trim();

  const join = async (c = code) => {
    setBusy(true);
    setError('');
    // Vendors saved before joining come along into the family's plan.
    const carry = usePlanner.getState().shortlist;
    if (DEMO) {
      const p = preview ?? demoPreview(role);
      const fam = demoFamily();
      let me = fam.members.find((m) => m.name === p.invite_name);
      if (!me) {
        me = { id: 'joiner', name: p.invite_name ?? 'You', relation: p.relation ?? undefined, side: p.side ?? undefined, access: (p.access ?? 'plan') as Access, seesMoney: !!p.sees_money, jobs: [], notify: 'all', joinedAt: new Date().toISOString() } as Member;
        fam.members.push(me);
      }
      useFamily.getState().hydrate({ ...fam, myId: me.id, invites: [], asks: [], joining: undefined, messages: [...fam.messages, { id: 'joined-now', kind: 'activity', text: `${me.name} joined`, at: new Date().toISOString() }] });
      usePlanner.getState().hydrate({ budget: me.seesMoney ? usePlanner.getState().budget : 'unsure' });
      usePlanner.getState().finishOnboarding();
      setBusy(false);
      router.replace('/');
      usePlanner.getState().showToast({ text: `You’re in. Say hello in the family chat.`, icon: 'user-add-01' });
      runIntent();
      return;
    }
    try {
      const r = await api.redeemInvite(c);
      track('invite_redeemed', { result: r.result });
      if (r.result === 'wrong') return setError(WHY.wrong);
      if (r.result === 'asked') {
        setJoining({ code: c, status: 'asked', name: r.invite_name ?? undefined, couple });
        waitToBeLetIn();
        return;
      }
      await loadEverything();
      if (carry.length) usePlanner.getState().addToShortlist(carry.filter((id) => api.isUuid(id)));
      router.replace('/');
      usePlanner.getState().showToast({ text: `You’re in. Say hello in the family chat.`, icon: 'user-add-01' });
      runIntent();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const look = async (c = code) => {
    if (c.length < 8) return;
    setError('');
    // Signing in comes first, so the couple knows who's joining. The code waits here.
    if (!signedIn) {
      setJoining({ code: c, status: 'entered' });
      router.push('/onboarding/phone');
      return;
    }
    setBusy(true);
    try {
      const p = DEMO ? demoPreview(role) : await api.previewInvite(c);
      if (p.result === 'member') return void (await join(c));
      if (p.result !== 'ok') return void setError(WHY[p.result] ?? WHY.wrong);
      setPreview(p);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  // Back from signing in with a code already typed: look it up without making them tap again.
  // Signing in happens outside React, so acting on it here is what an effect is for; `look` shows
  // a spinner before it awaits, which is the cascading render the rule warns about.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (signedIn && joining?.status === 'entered' && joining.code.length === 8 && !preview) look(joining.code);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signedIn]);

  const restart = () => {
    setJoining(undefined);
    setPreview(undefined);
    setCode('');
    setError('');
  };

  // ---------- Waiting to be let in, or not let in ----------
  if (joining?.status === 'asked' || joining?.status === 'declined') {
    const declined = joining.status === 'declined';
    return (
      <SafeAreaView edges={['top']} style={styles.screen}>
        <View style={styles.center}>
          <Mark size={64} />
          <AppText font="ne" weight="semibold" size={16} color={colors.sindoor} style={styles.eyebrowC}>
            {declined ? 'यसपटक भएन' : 'अलिकति पर्खनुस्'}
          </AppText>
          <AppText font="display" size={26} lineHeight={31} align="center" accessibilityRole="header">
            {declined ? 'Not this time' : `Waiting for ${joining.couple ?? 'the family'} to let you in`}
          </AppText>
          <AppText size={15} lineHeight={22} color={colors.muted} align="center" style={styles.leadC}>
            {declined
              ? `${joining.couple ?? 'The couple'} didn’t add you to their plan. Ask them if you think that’s a mistake.`
              : 'This invite was sent to another number, so they’ll check it’s you. You’re in the moment one of them says yes.'}
          </AppText>
        </View>
        <View style={[styles.footer, { paddingBottom: insets.bottom + 22 }]}>
          {declined ? <PrimaryButton label="Start our own plan" onPress={() => { restart(); router.replace('/onboarding/couple'); }} /> : null}
          <TextButton label="Use a different code" onPress={restart} style={styles.centerSelf} />
        </View>
      </SafeAreaView>
    );
  }

  // ---------- B · Whose plan it is, and what you'd join as ----------
  if (preview) {
    const dates = (preview.dates ?? []).slice(0, 3);
    const people = [preview.bride_name, preview.groom_name].filter((n): n is string => !!n).map((n) => ({ id: n, name: n }));
    const access = (preview.access ?? 'plan') as Access;
    return (
      <SafeAreaView edges={['top']} style={styles.screen}>
        <Image source={DHAKA} accessible={false} style={[styles.dhaka, { width, height: (width * 400) / 390 }]} contentFit="cover" />
        <View style={styles.header}>
          <IconButton icon="arrow-left-01" label="Back" size={40} iconSize={20} bordered onPress={() => setPreview(undefined)} />
        </View>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <View style={styles.faces}>
            <FaceStack people={people} size={56} ring={colors.lokta} />
          </View>
          <AppText font="ne" weight="semibold" size={17} lineHeight={24} color={colors.sindoor} align="center" style={styles.eyebrowC}>
            {`${preview.invite_name ?? 'नमस्ते'}, बिहेको तयारीमा सँगै लागौं!`}
          </AppText>
          <AppText font="display" size={27} lineHeight={32} align="center" accessibilityRole="header">
            {people.length > 1 ? `${couple} want you to plan with them` : `${couple} wants you to plan with them`}
          </AppText>

          <View style={styles.card}>
            <AppText size={13} color={colors.muted}>
              {`${couple}’s wedding${preview.city ? ` · ${preview.city}` : ''}`}
            </AppText>
            {dates.length ? (
              <View style={styles.dates}>
                {dates.map((d) => (
                  <DateMedallion key={d} dateKey={d} festive />
                ))}
              </View>
            ) : null}
            <View style={styles.rows}>
              <Line label="You join as" value={whoLine({ relation: preview.relation ?? undefined, side: preview.side ?? undefined }) || preview.invite_name || 'Family'} />
              <Line label="You can" value={canLine(access, !!preview.sees_money).split(' · ')[0]} />
              {!preview.sees_money ? <Line label="Kept private" value="Budget and payments" /> : null}
            </View>
          </View>

          {shortlist.length ? (
            <View style={styles.note}>
              <Icon name="favourite" size={16} color={festive.maroon} strokeWidth={1.8} />
              <AppText size={13.5} lineHeight={19} color={festive.maroon} style={styles.flex}>
                {`You already saved ${shortlist.length} ${shortlist.length === 1 ? 'vendor' : 'vendors'}. They come with you into ${first}’s plan.`}
              </AppText>
            </View>
          ) : null}
          {!preview.for_me ? (
            <View style={[styles.note, styles.noteQuiet]}>
              <Icon name="lock-key" size={16} color={colors.muted} strokeWidth={1.8} />
              <AppText size={13.5} lineHeight={19} color={colors.muted} style={styles.flex}>
                {`This invite was sent to another number, so ${couple} will check it’s you before you’re in.`}
              </AppText>
            </View>
          ) : null}
          {error ? (
            <AppText size={14} color={colors.sindoor} accessibilityLiveRegion="polite" style={styles.error}>
              {error}
            </AppText>
          ) : null}
        </ScrollView>
        <View style={[styles.footer, { paddingBottom: insets.bottom + 22 }]}>
          <PrimaryButton label={busy ? 'Joining…' : preview.for_me ? 'Join their plan' : 'Ask to join'} disabled={busy} onPress={() => join()} />
          <AppText size={13.5} color={colors.muted} align="center">
            {'Not you? '}
            <AppText size={13.5} color={colors.ink} style={styles.underline}>
              {`Ask ${first} to send it again`}
            </AppText>
          </AppText>
        </View>
      </SafeAreaView>
    );
  }

  // ---------- The code ----------
  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.header}>
          <IconButton icon="arrow-left-01" label="Back" size={40} iconSize={20} bordered onPress={() => (router.canGoBack() ? router.back() : router.replace('/onboarding'))} />
        </View>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <AppText font="ne" weight="semibold" size={16} color={colors.sindoor}>
            परिवारसँगै
          </AppText>
          <AppText font="display" size={28} lineHeight={33} accessibilityRole="header" style={styles.title}>
            Join your family’s plan
          </AppText>
          <AppText size={15.5} lineHeight={22} color={colors.muted} style={styles.lead}>
            Type the code from the WhatsApp, Viber or text they sent you. You’ll see the same dates, vendors and replies.
          </AppText>
          <View style={styles.codeWrap}>
            <CodeBoxes value={code} onChange={(c) => { setCode(c); setError(''); }} autoFocus error={!!error} />
          </View>
          {error ? (
            <AppText size={14} color={colors.sindoor} accessibilityLiveRegion="polite" style={styles.error}>
              {error}
            </AppText>
          ) : (
            <AppText size={13} color={colors.muted} style={styles.error}>
              {signedIn ? 'Eight letters and numbers, like SAYA-2345.' : 'Next, sign in, so they know it’s you.'}
            </AppText>
          )}
        </ScrollView>
        <View style={[styles.footer, { paddingBottom: insets.bottom + 22 }]}>
          <PrimaryButton label={busy ? 'Checking…' : 'Continue'} disabled={code.length < 8 || busy} onPress={() => look()} />
          <TextButton label="No code? Start your own plan" onPress={() => { restart(); router.push('/onboarding/couple'); }} style={styles.centerSelf} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.line}>
      <AppText size={14} color={colors.muted}>
        {label}
      </AppText>
      <AppText size={14} weight="semibold" align="right" style={styles.flex}>
        {value}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: colors.lokta },
  dhaka: { position: 'absolute', top: 0, left: 0 },
  header: { height: 56, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center' },
  content: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 24 },
  title: { marginTop: 4, letterSpacing: -0.3 },
  lead: { marginTop: 10 },
  codeWrap: { marginTop: 28 },
  error: { marginTop: 12 },
  footer: { paddingHorizontal: 20, paddingTop: 12, gap: 10 },
  centerSelf: { alignSelf: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28 },
  eyebrowC: { marginTop: 18, marginBottom: 4 },
  leadC: { marginTop: 10 },
  faces: { alignItems: 'center', marginTop: 4 },
  card: { marginTop: 22, padding: 16, borderRadius: radius.lg, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line },
  dates: { marginTop: 12, flexDirection: 'row', justifyContent: 'space-between' },
  rows: { marginTop: 14, paddingTop: 6, borderTopWidth: 1, borderTopColor: colors.lineSoft },
  line: { minHeight: 32, flexDirection: 'row', alignItems: 'center', gap: 12 },
  note: { marginTop: 14, padding: 14, borderRadius: radius.md, backgroundColor: festive.petal, flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  noteQuiet: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line },
  underline: { textDecorationLine: 'underline' },
});
