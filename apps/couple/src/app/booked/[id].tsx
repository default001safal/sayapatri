import { useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { PrimaryButton, SecondaryButton } from '@/components/buttons';
import { Celebrate } from '@/components/Celebrate';
import { TeamBeads } from '@/components/team';
import { VendorPhoto } from '@/components/vendors';
import { getCategory, getVendor, isVendor } from '@/data/vendors';
import { useDay } from '@/lib/place';
import { goToTab } from '@/lib/navigation';
import { usePlanner } from '@/store/planner';
import { colors, radius } from '@/theme/tokens';

const NOUN: Record<string, string> = { venue: 'venue', photo: 'photographer', makeup: 'makeup artist', mehendi: 'mehendi artist', catering: 'caterer', decor: 'decorator', pandit: 'pandit', band: 'panche baja' };

/** शुभ बुकिङ! A vendor joins the wedding team, and Mala is ready for the next one. */
export default function BookedScreen() {
  const say = useDay();
  const { id } = useLocalSearchParams<{ id: string }>();
  const vendor = getVendor(id);
  const booked = usePlanner((s) => s.booked);
  const needs = usePlanner((s) => s.needs);
  const bookedCats = Object.keys(booked).map(getVendor).filter(isVendor).map((v) => v.category);
  const total = new Set([...needs, ...bookedCats]).size;
  const date = vendor ? booked[vendor.id] : undefined;

  return (
    <Celebrate
      art={vendor ? <VendorPhoto vendor={vendor} height={108} rounded={54} style={styles.photo} /> : null}
      ne="शुभ बुकिङ!"
      title={`Your ${vendor ? NOUN[vendor.category] : 'vendor'} is booked`}
      lead={
        <>
          {`${vendor?.name ?? 'They'} ${vendor ? 'is' : 'are'} on your wedding team${date ? ' for ' : ''}`}
          {date ? (
            <AppText size={15} weight="bold">
              {say(date)}
            </AppText>
          ) : null}
          . A receipt is in your Inbox.
        </>
      }
      actions={
        <>
          <PrimaryButton label="Book the next one with Mala" onPress={() => goToTab('/mala')} />
          <SecondaryButton label="See my wedding team" onPress={() => goToTab('/profile')} />
        </>
      }>
      <View style={styles.team}>
        <AppText size={13.5} color={colors.muted} style={styles.teamLabel}>
          {`Your wedding team · ${bookedCats.length} of ${total} booked`}
        </AppText>
        <TeamBeads needs={needs} booked={bookedCats} size={36} />
        {vendor ? (
          <AppText size={12.5} color={colors.muted} style={styles.next}>
            {`Next: ${needs.filter((n) => !bookedCats.includes(n)).map((n) => getCategory(n).label.toLowerCase()).slice(0, 2).join(' and ') || 'nothing left to book'}`}
          </AppText>
        ) : null}
      </View>
    </Celebrate>
  );
}

const styles = StyleSheet.create({
  photo: { width: 108 },
  team: { marginTop: 24, alignSelf: 'stretch', padding: 16, borderRadius: radius.xl, backgroundColor: 'rgba(255, 255, 255, 0.7)' },
  teamLabel: { marginBottom: 12 },
  next: { marginTop: 12 },
});
