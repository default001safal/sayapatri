import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { PrimaryButton, SecondaryButton } from '@/components/buttons';
import { Toggle } from '@/components/controls';
import { Dialog, Sheet } from '@/components/sheet';
import { BackHeader, ListCard, ListRow } from '@/components/ui';
import { deleteAccount } from '@/data/api';
import { useSession } from '@/data/sync';
import { DEMO } from '@/lib/mode';
import { useBusiness } from '@/store/business';
import { colors, layout } from '@/theme/tokens';

const FAQ = [
  { q: 'How do couples find me?', a: 'Couples add their lagan dates and see vendors who are free on them. Keep your calendar up to date, and your packages and photos complete, and you show up for more weddings.' },
  { q: 'How does verification work?', a: 'It’s all online. You send photos, your social pages and three past weddings. Our team checks them, may call a couple you worked for, and replies within two working days.' },
  { q: 'Can I change my prices?', a: 'Any time, from Business › Packages and prices. Couples see the change straight away. Quotes you’ve already sent keep their price.' },
  { q: 'What does it cost?', a: 'Listing on Sayapatri is free. Couples pay you directly for now.' },
];

/** Notifications, your number, help, and signing out. */
export default function SettingsScreen() {
  const b = useBusiness();
  const [help, setHelp] = useState(false);
  const [open, setOpen] = useState<number | null>(0);
  const [signOut, setSignOut] = useState(false);
  const [remove, setRemove] = useState(false);
  const admin = useSession((s) => s.role === 'admin');
  const [deleting, setDeleting] = useState(false);

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <View style={styles.head}>
        <BackHeader title="Settings" ne="सेटिङ" />
      </View>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <AppText size={16} weight="bold" style={styles.section}>
          Notifications
        </AppText>
        <ListCard>
          <ListRow first icon="notification-01" label="New requests" sub="As soon as a couple asks for your date" right={<Toggle label="New requests" value={b.notify.requests} onChange={() => b.toggleNotify('requests')} />} />
          <ListRow icon="calendar-heart" label="Held dates" sub="A day before a hold runs out" right={<Toggle label="Held dates" value={b.notify.reminders} onChange={() => b.toggleNotify('reminders')} />} />
        </ListCard>

        <AppText size={16} weight="bold" style={styles.section}>
          Account
        </AppText>
        <ListCard>
          <ListRow first icon="user-group" label="Owner" value={b.owner} />
          <ListRow icon="call-02" label="Phone" value={b.phone} />
          <ListRow icon="help-circle" label="Help" onPress={() => setHelp(true)} />
          {admin ? <ListRow icon="checkmark-badge-01" label="Review vendors" sub="Approve new listings" onPress={() => router.push('/admin')} /> : null}
          <ListRow icon="logout-03" label="Sign out" onPress={() => setSignOut(true)} />
          <ListRow icon="delete-02" label="Delete my account" onPress={() => setRemove(true)} />
        </ListCard>
      </ScrollView>

      {help ? (
        <Sheet visible onClose={() => setHelp(false)} ne="सहयोग" title="Help" footer={<PrimaryButton label="Done" onPress={() => setHelp(false)} style={styles.flex} />}>
          <ListCard>
            {FAQ.map((f, i) => (
              <View key={f.q}>
                <ListRow first={i === 0} label={f.q} onPress={() => setOpen(open === i ? null : i)} />
                {open === i ? (
                  <AppText size={14} lineHeight={20} color={colors.muted} style={styles.answer}>
                    {f.a}
                  </AppText>
                ) : null}
              </View>
            ))}
          </ListCard>
        </Sheet>
      ) : null}

      <Dialog visible={signOut} onClose={() => setSignOut(false)} title="Sign out?" body="Couples can still send requests. You’ll see them when you sign back in.">
        <PrimaryButton
          label="Sign out"
          onPress={() => {
            setSignOut(false);
            b.signOut();
            router.replace('/onboarding');
          }}
        />
        <SecondaryButton label="Stay signed in" onPress={() => setSignOut(false)} />
      </Dialog>

      <Dialog
        visible={remove}
        onClose={() => (deleting ? undefined : setRemove(false))}
        title="Delete your account?"
        body="Your listing comes down straight away and couples can no longer find you. Your packages, photos and calendar are deleted. Couples keep the messages you sent them. This can’t be undone.">
        <PrimaryButton
          label={deleting ? 'Deleting…' : 'Delete everything'}
          disabled={deleting}
          onPress={async () => {
            if (!DEMO) {
              setDeleting(true);
              try {
                await deleteAccount();
              } catch (err) {
                setDeleting(false);
                b.showToast({ text: err instanceof Error ? err.message : 'Couldn’t delete your account. Try again.', icon: 'information-circle' });
                return;
              }
              setDeleting(false);
            }
            setRemove(false);
            b.signOut();
            router.replace('/onboarding');
          }}
        />
        <SecondaryButton label="Keep my account" onPress={() => setRemove(false)} />
      </Dialog>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: colors.white },
  head: { paddingHorizontal: layout.gutter },
  content: { paddingHorizontal: layout.gutter, paddingBottom: 40 },
  section: { marginTop: 18, marginBottom: 8 },
  answer: { paddingHorizontal: 14, paddingBottom: 14 },
});
