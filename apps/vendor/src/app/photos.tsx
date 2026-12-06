import { router } from 'expo-router';
import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { PrimaryButton, SecondaryButton } from '@/components/buttons';
import { Icon } from '@/components/Icon';
import { Sheet } from '@/components/sheet';
import { BackHeader } from '@/components/ui';
import { pickPhotos } from '@/components/verify';
import { page } from '@/lib/web';
import { LIMITS, planNow } from '@/lib/launch';
import { useBusiness } from '@/store/business';
import { colors, layout, radius } from '@/theme/tokens';

const GOAL = 12;

/** Your photos: the first is your cover. Tap one to make it the cover or remove it. */
export default function PhotosScreen() {
  const { photos, addPhotos, removePhoto, makeCover, showToast, plan, planUntil } = useBusiness();
  // Free holds 8 photos; Pro and Premium hold as many as you like. Nothing is taken away if you go over.
  const max = LIMITS[planNow(plan, planUntil)].photos;
  const full = photos.length >= max;
  const [open, setOpen] = useState<string | null>(null);

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <View style={[styles.head, page]}>
        <BackHeader title="Photos" ne="फोटो" sub={`${photos.length} of ${GOAL} · the first one is your cover`} />
      </View>
      <ScrollView contentContainerStyle={[styles.content, page]} showsVerticalScrollIndicator={false}>
        <View style={styles.tip}>
          <Icon name="image-01" size={18} color={colors.marigoldDeep} strokeWidth={1.7} />
          <AppText size={13.5} lineHeight={19} style={styles.flex}>
            Show your space and real work you’ve done, in daylight and at night. Listings with 12 or more photos get more requests.
          </AppText>
        </View>
        <View style={styles.grid}>
          {photos.map((uri, i) => (
            <Pressable key={uri} accessibilityRole="button" accessibilityLabel={i === 0 ? 'Cover photo. Options' : `Photo ${i + 1}. Options`} onPress={() => setOpen(uri)} style={styles.cell}>
              <Image source={{ uri }} style={styles.photo} contentFit="cover" />
              {i === 0 ? (
                <View style={styles.cover}>
                  <AppText size={11} weight="bold" color={colors.white}>
                    COVER
                  </AppText>
                </View>
              ) : null}
            </Pressable>
          ))}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={full ? `Free holds ${max} photos. See plans` : 'Add photos'}
            onPress={() => (full ? router.push('/plan') : pickPhotos(addPhotos))}
            style={[styles.cell, styles.add]}>
            <Icon name={full ? 'wallet-01' : 'image-upload'} size={26} color={colors.sindoor} strokeWidth={1.6} />
            <AppText size={13} weight="semibold" align="center">
              {full ? `Free holds ${max}. More with Pro` : 'Add photos'}
            </AppText>
          </Pressable>
        </View>
        {!photos.length ? (
          <AppText size={14} lineHeight={20} align="center" color={colors.muted} style={styles.empty}>
            No photos yet. Couples skip listings without them.
          </AppText>
        ) : null}
      </ScrollView>

      {open ? (
        <Sheet
          visible
          onClose={() => setOpen(null)}
          title={photos[0] === open ? 'Your cover photo' : 'This photo'}
          footer={
            <>
              <SecondaryButton
                label="Remove"
                onPress={() => {
                  removePhoto(open);
                  setOpen(null);
                  showToast({ text: 'Photo removed.', icon: 'delete-02' });
                }}
              />
              {photos[0] !== open ? (
                <PrimaryButton
                  label="Make it the cover"
                  onPress={() => {
                    makeCover(open);
                    setOpen(null);
                    showToast({ text: 'Cover photo changed.', icon: 'tick-02' });
                  }}
                  style={styles.flex}
                />
              ) : null}
            </>
          }>
          <Image source={{ uri: open }} style={styles.preview} contentFit="cover" />
        </Sheet>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: colors.canvas },
  head: { paddingHorizontal: layout.gutter },
  content: { paddingHorizontal: layout.gutter, paddingBottom: 40 },
  tip: { marginTop: 8, padding: 14, borderRadius: radius.lg, backgroundColor: colors.tint, flexDirection: 'row', gap: 10 },
  grid: { marginTop: 14, flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  cell: { width: '32.4%', aspectRatio: 1, borderRadius: radius.sm, overflow: 'hidden', backgroundColor: colors.lokta },
  photo: { width: '100%', height: '100%' },
  cover: { position: 'absolute', left: 6, top: 6, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, backgroundColor: 'rgba(31, 26, 23, 0.7)' },
  add: { borderWidth: 1.2, borderStyle: 'dashed', borderColor: colors.paperDash, alignItems: 'center', justifyContent: 'center', gap: 6 },
  empty: { marginTop: 18 },
  preview: { width: '100%', aspectRatio: 4 / 3, borderRadius: radius.lg },
});
