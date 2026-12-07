import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { PrimaryButton, TextButton } from '@/components/buttons';
import { Icon } from '@/components/Icon';
import { BackHeader, ListCard, ListRow } from '@/components/ui';
import * as api from '@/data/api';
import type { Teammate } from '@/data/api';
import { formatInvite } from '@/lib/format';
import { LIMITS, PLAN_NAME, planNow } from '@/lib/launch';
import { DEMO } from '@/lib/mode';
import { page } from '@/lib/web';
import { useBusiness } from '@/store/business';
import { colors, layout, radius } from '@/theme/tokens';

/**
 * Your team: who signs in to this business. Teammates answer requests, send quotes, mark the
 * calendar and change the listing. Only the owner sees verification papers and payouts, and
 * only the owner adds or removes people. Each person signs in with their own number.
 */
export default function TeamScreen() {
  const b = useBusiness();
  const plan = planNow(b.plan, b.planUntil);
  const logins = LIMITS[plan].logins;
  const [team, setTeam] = useState<Teammate[] | null>(DEMO ? [{ userId: 'me', name: b.owner, owner: true, me: true, active: true }] : null);
  const [code, setCode] = useState<string>();
  const [busy, setBusy] = useState(false);
  const say = (err: unknown) => b.showToast({ text: err instanceof Error ? err.message : 'Something went wrong. Please try again.', icon: 'information-circle' });

  const load = useCallback(() => {
    if (DEMO) return;
    api.loadTeam().then(setTeam).catch(say);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(load, [load]);

  const isOwner = team?.find((m) => m.me)?.owner ?? true;
  const used = team?.length ?? 1;

  const invite = async () => {
    if (DEMO) return setCode('7F3A2C');
    setBusy(true);
    try {
      setCode(await api.inviteTeammate());
    } catch (err) {
      say(err);
    } finally {
      setBusy(false);
    }
  };
  const share = (c: string) =>
    Share.share({
      message: `Join ${b.name} on Sayapatri for Business. Open the app, tap “I have an invite code” and type ${formatInvite(c)}. It works for a week.`,
    }).catch(() => undefined);
  const remove = async (m: Teammate) => {
    try {
      await api.removeTeammate(m.userId);
      if (m.me) {
        b.signOut();
        router.replace('/');
        return;
      }
      load();
    } catch (err) {
      say(err);
    }
  };

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <ScrollView contentContainerStyle={[styles.content, page]} showsVerticalScrollIndicator={false}>
        <BackHeader title="Your team" ne="तपाईंको टोली" sub={`${used} of ${logins} ${logins === 1 ? 'login' : 'logins'} on ${PLAN_NAME[plan]}`} />

        <AppText size={14.5} lineHeight={21} color={colors.muted} style={styles.lead}>
          Teammates sign in with their own number. They answer families, send quotes, mark the calendar and change your listing. Verification and payouts stay with you.
        </AppText>

        {team === null ? (
          <ActivityIndicator color={colors.sindoor} style={styles.loading} />
        ) : (
          <ListCard style={styles.list}>
            {team.map((m, i) => (
              <ListRow
                key={m.userId}
                first={i === 0}
                icon={m.owner ? 'checkmark-badge-01' : 'user-group'}
                label={`${m.name || (m.me ? 'You' : 'Teammate')}${m.me && m.name ? ' (you)' : ''}`}
                sub={[m.owner ? 'Owner' : m.active ? 'Teammate' : `Paused: past ${PLAN_NAME[plan]}’s logins`, m.phoneEnd ? `number ending ${m.phoneEnd}` : ''].filter(Boolean).join(' · ')}
                right={!m.owner && (isOwner || m.me) ? (
                  <Pressable accessibilityRole="button" accessibilityLabel={m.me ? 'Leave this team' : `Remove ${m.name || 'teammate'}`} hitSlop={10} onPress={() => remove(m)} style={styles.remove}>
                    <Icon name="delete-02" size={18} color={colors.muted} strokeWidth={1.8} />
                  </Pressable>
                ) : undefined}
              />
            ))}
          </ListCard>
        )}

        {isOwner ? (
          code ? (
            <View style={styles.codeCard}>
              <AppText size={13} weight="semibold" color={colors.muted}>
                Their code, good for a week
              </AppText>
              <AppText size={30} weight="bold" style={styles.code} selectable>
                {formatInvite(code)}
              </AppText>
              <AppText size={13.5} lineHeight={19} color={colors.muted} align="center">
                They open Sayapatri for Business, tap “I have an invite code” and type it.
              </AppText>
              <PrimaryButton label="Send it to them" onPress={() => share(code)} style={styles.button} />
              <TextButton label="Another code" size={14} onPress={invite} />
            </View>
          ) : used < logins ? (
            <PrimaryButton label={busy ? 'Making a code…' : 'Add someone'} disabled={busy} onPress={invite} style={styles.button} />
          ) : (
            <View style={styles.full}>
              <AppText size={14} lineHeight={20} color={colors.muted}>
                {logins === 1 ? 'Free is one login. Pro has 2, Premium 5 and Business 10.' : `${PLAN_NAME[plan]} has ${logins} logins, and they’re all in use.`}
              </AppText>
              <TextButton label="See the plans" size={14} onPress={() => router.push('/plan')} />
            </View>
          )
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { paddingHorizontal: layout.gutter, paddingBottom: 40 },
  lead: { marginTop: 10 },
  loading: { marginTop: 24 },
  list: { marginTop: 16 },
  remove: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md },
  codeCard: { marginTop: 18, padding: 18, borderRadius: radius.lg, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, alignItems: 'center', gap: 8 },
  code: { letterSpacing: 3 },
  button: { marginTop: 18, alignSelf: 'stretch' },
  full: { marginTop: 18, gap: 6 },
});
