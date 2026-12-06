import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { PrimaryButton, TextButton } from '@/components/buttons';
import { Segmented, Toggle } from '@/components/controls';
import { Icon } from '@/components/Icon';
import { CountrySheet } from '@/components/planSheets';
import { Dialog } from '@/components/sheet';
import { BackHeader, ListCard, ListRow } from '@/components/ui';
import { DIAL_CODES } from '@/data/places';
import { deleteAccount } from '@/data/api';
import { useSession } from '@/data/sync';
import { DEMO } from '@/lib/mode';
import { page } from '@/lib/web';
import { usePlanner, type Lang } from '@/store/planner';
import { colors, layout } from '@/theme/tokens';

/** Language, notifications, account, help, and signing out. */
export default function SettingsScreen() {
  const p = usePlanner();
  const [sheet, setSheet] = useState<null | 'country' | 'signout' | 'delete'>(null);
  const [deleting, setDeleting] = useState(false);
  const dial = p.abroad ? (DIAL_CODES.find((d) => d.name === p.livesIn)?.code ?? '+1') : '+977';
  // Whichever way they signed in: the Google account's email, or the number for a texted code.
  const email = useSession((s) => s.email);
  const account = email
    ? { icon: 'google' as const, label: 'Signed in as', value: email, back: `Sign in with Google as ${email}` }
    : p.phone.trim()
      ? { icon: 'call-02' as const, label: 'Phone', value: `${dial} ${p.phone}`, back: `Sign in with ${dial} ${p.phone}` }
      : { icon: 'google' as const, label: 'Signed in with', value: DEMO ? 'Google (demo)' : 'Google', back: 'Sign in with the same Google account' };

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <View style={styles.pad}>
        <BackHeader ne="सेटिङ" title="Settings" />
      </View>
      <ScrollView contentContainerStyle={[styles.content, page]} showsVerticalScrollIndicator={false}>
        <AppText size={14} weight="semibold" color={colors.muted} style={styles.label}>
          Language ·{' '}
          <AppText font="neBody" size={14} weight="semibold" color={colors.muted}>
            भाषा
          </AppText>
        </AppText>
        <Segmented<Lang>
          options={[
            { value: 'en', label: 'English' },
            { value: 'ne', label: 'नेपाली', ne: true },
          ]}
          value={p.lang}
          onChange={(lang) => {
            p.setLang(lang);
            if (lang === 'ne') p.showToast({ text: 'Tabs and Welcome are in नेपाली now. More screens are on the way.', icon: 'globe-02' });
          }}
        />

        <AppText size={14} weight="semibold" color={colors.muted} style={styles.label}>
          Notifications
        </AppText>
        <ListCard>
          <ListRow first icon="bubble-chat" label="Replies from vendors" right={<Toggle value={p.notify.replies} onChange={() => p.toggleNotify('replies')} label="Replies from vendors" />} />
          <ListRow icon="sparkles" label="Ideas from Mala" right={<Toggle value={p.notify.mala} onChange={() => p.toggleNotify('mala')} label="Ideas from Mala" />} />
          <ListRow icon="calendar-heart" label="Saait reminders" sub="Auspicious days from the patro" right={<Toggle value={p.notify.saait} onChange={() => p.toggleNotify('saait')} label="Saait reminders" />} />
        </ListCard>

        <AppText size={14} weight="semibold" color={colors.muted} style={styles.label}>
          Account
        </AppText>
        <ListCard>
          <ListRow first icon={account.icon} label={account.label} value={account.value} />
          <ListRow icon="globe-02" label="Planning from" value={p.abroad ? p.livesIn : 'Nepal'} onPress={() => setSheet('country')} />
          <ListRow icon="help-circle" label="Help and feedback" onPress={() => router.push('/help')} />
          <ListRow icon="file-01" label="Terms" onPress={() => router.push({ pathname: '/legal', params: { doc: 'terms' } })} />
          <ListRow icon="lock-key" label="Privacy" onPress={() => router.push({ pathname: '/legal', params: { doc: 'privacy' } })} />
        </ListCard>

        <Pressable accessibilityRole="button" onPress={() => setSheet('signout')} style={({ pressed }) => [styles.signOut, pressed && { opacity: 0.6 }]}>
          <Icon name="logout-03" size={18} color={colors.sindoor} strokeWidth={1.7} />
          <AppText size={15} weight="semibold" color={colors.sindoor}>
            Sign out
          </AppText>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => setSheet('delete')} style={({ pressed }) => [styles.delete, pressed && { opacity: 0.6 }]}>
          <AppText size={14} color={colors.muted}>
            Delete my account
          </AppText>
        </Pressable>
        <AppText size={12} align="center" color={colors.muted}>
          Sayapatri 1.0 · made in Kathmandu
        </AppText>
      </ScrollView>

      {sheet === 'country' ? <CountrySheet onClose={() => setSheet(null)} /> : null}
      <Dialog
        visible={sheet === 'signout'}
        onClose={() => setSheet(null)}
        title="Sign out?"
        body={`Your plan, malas and messages stay saved. ${account.back} to pick up where you left off.`}>
        <PrimaryButton
          label="Sign out"
          height={50}
          onPress={() => {
            setSheet(null);
            p.signOut();
          }}
        />
        <TextButton label="Stay signed in" onPress={() => setSheet(null)} />
      </Dialog>
      <Dialog
        visible={sheet === 'delete'}
        onClose={() => (deleting ? undefined : setSheet(null))}
        title="Delete your account?"
        body="Every plan you have — its dates, shortlist, malas and requests — is deleted for good. Vendors keep the messages you sent them, without your name. This can’t be undone.">
        <PrimaryButton
          label={deleting ? 'Deleting…' : 'Delete everything'}
          height={50}
          disabled={deleting}
          onPress={async () => {
            if (DEMO) {
              setSheet(null);
              p.signOut();
              return;
            }
            setDeleting(true);
            try {
              await deleteAccount();
              setSheet(null);
              p.signOut();
            } catch (err) {
              p.showToast({ text: err instanceof Error ? err.message : 'Couldn’t delete your account. Try again.', icon: 'information-circle' });
            } finally {
              setDeleting(false);
            }
          }}
        />
        <TextButton label="Keep my account" onPress={() => setSheet(null)} />
      </Dialog>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  pad: { paddingHorizontal: layout.gutter },
  content: { paddingHorizontal: layout.gutter, paddingBottom: 32 },
  label: { marginTop: 22, marginBottom: 8 },
  signOut: { marginTop: 28, minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  delete: { minHeight: 44, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
});
