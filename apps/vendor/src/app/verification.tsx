import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { PrimaryButton } from '@/components/buttons';
import { Icon, type IconName } from '@/components/Icon';
import { BackHeader } from '@/components/ui';
import { VerifyList } from '@/components/verify';
import { sendForReview } from '@/lib/review';
import { page } from '@/lib/web';
import { readyToSubmit, useBusiness, type Verification } from '@/store/business';
import { colors, layout, radius } from '@/theme/tokens';

const STATUS: Record<Verification['status'], { icon: IconName; title: string; body: string; bg: string; fg: string }> = {
  draft: { icon: 'checkmark-badge-01', title: 'Not sent yet', body: 'Add your photos, a social page and three past jobs, then send them to us. Families can’t find you until you’re verified.', bg: colors.tint, fg: colors.marigoldDeep },
  submitted: { icon: 'clock-01', title: 'In review', body: 'We’re checking your photos, pages and past work. Most reviews take two working days. We’ll tell you here.', bg: colors.tint, fg: colors.marigoldDeep },
  needs_more: { icon: 'information-circle', title: 'We need a little more', body: 'Our team left a note below. Add what’s missing and send it again.', bg: colors.tint, fg: colors.sindoor },
  approved: { icon: 'checkmark-badge-01', title: 'Verified', body: 'Couples see your badge and the month you were verified. Keep your photos and prices up to date.', bg: colors.greenBg, fg: colors.green },
};

/** Where verification stands, what's been sent, and the button to send it. All online: no visit. */
export default function VerificationScreen() {
  const insets = useSafeAreaInsets();
  const b = useBusiness();
  const v = b.verification;
  const s = STATUS[v.status];
  const ready = readyToSubmit(v);
  const canSend = v.status === 'draft' || v.status === 'needs_more';

  const submit = () => {
    sendForReview();
    b.showToast({ text: 'Sent for review. We’ll tell you here within two working days.', icon: 'clock-01' });
  };

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <View style={[styles.head, page]}>
        <BackHeader title="Verification" ne="जाँच" sub="Done online, no visit needed" />
      </View>
      <ScrollView contentContainerStyle={[styles.content, page]} showsVerticalScrollIndicator={false}>
        <View style={[styles.status, { backgroundColor: s.bg }]}>
          <Icon name={s.icon} size={22} color={s.fg} strokeWidth={1.8} />
          <View style={styles.flex}>
            <AppText size={15.5} weight="bold" color={v.status === 'approved' ? colors.green : colors.ink}>
              {v.status === 'approved' ? `Verified ${v.badge ?? ''}` : s.title}
            </AppText>
            <AppText size={13.5} lineHeight={19} color={colors.muted}>
              {v.status === 'needs_more' && v.note ? v.note : s.body}
            </AppText>
          </View>
        </View>
        <VerifyList />
      </ScrollView>
      {canSend ? (
        <View style={[styles.footer, { paddingBottom: insets.bottom + 20 }]}>
          {!ready ? (
            <AppText size={13} color={colors.muted} align="center">
              Photos, a social page and three past jobs are needed to send.
            </AppText>
          ) : null}
          <PrimaryButton label="Send for review" disabled={!ready} onPress={submit} />
        </View>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: colors.lokta },
  head: { paddingHorizontal: layout.gutter },
  content: { paddingHorizontal: layout.gutter, paddingBottom: 32 },
  status: { marginTop: 8, padding: 14, borderRadius: radius.lg, flexDirection: 'row', gap: 12 },
  footer: { paddingHorizontal: layout.gutter, paddingTop: 12, gap: 8 },
});
