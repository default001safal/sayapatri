import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { PrimaryButton, SecondaryButton } from '@/components/buttons';
import { Celebrate } from '@/components/Celebrate';
import { Mark } from '@/components/Mark';
import { numberWord, plural } from '@/lib/format';
import { useDay } from '@/lib/place';
import { goToTab } from '@/lib/navigation';
import { colors, radius } from '@/theme/tokens';

const STEPS = [
  ['Vendors reply in Inbox', 'Most answer within a few hours.'],
  ['They hold the date', 'A free date can be held for you while you decide.'],
  ['You confirm', 'Then it’s on your wedding team, with a receipt.'],
];

/** After sending a mala's requests: what happens next, and Inbox one tap away. */
export default function SentScreen() {
  const say = useDay();
  const { title, date, n } = useLocalSearchParams<{ title?: string; date?: string; n?: string }>();
  const count = Number(n) || 1;
  return (
    <Celebrate
      art={<Mark size={84} full />}
      ne="सोधियो"
      title={`Sent to ${numberWord(count)} ${plural(count, 'vendor')}`}
      lead={
        <>
          {`${title?.startsWith('Your') ? title : `Your ${title ?? 'requests'}`}${date ? ' for ' : ''}`}
          {date ? (
            <AppText size={15} weight="bold">
              {say(date)}
            </AppText>
          ) : null}
          . Nothing is booked until you both confirm.
        </>
      }
      actions={
        <>
          <PrimaryButton label="Open Inbox" onPress={() => goToTab('/inbox')} />
          <SecondaryButton label="Back to Mala" onPress={() => (router.canGoBack() ? router.back() : goToTab('/mala'))} />
        </>
      }>
      <View style={styles.steps}>
        {STEPS.map(([head, body], i) => (
          <View key={head} style={styles.step}>
            <View style={styles.num}>
              <AppText size={13} weight="bold">
                {String(i + 1)}
              </AppText>
            </View>
            <View style={styles.flex}>
              <AppText size={15} weight="semibold">
                {head}
              </AppText>
              <AppText size={13.5} lineHeight={19} color={colors.muted}>
                {body}
              </AppText>
            </View>
          </View>
        ))}
      </View>
    </Celebrate>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  steps: { marginTop: 24, alignSelf: 'stretch', padding: 16, gap: 14, borderRadius: radius.xl, backgroundColor: 'rgba(255, 255, 255, 0.7)' },
  step: { flexDirection: 'row', gap: 12 },
  num: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
});
