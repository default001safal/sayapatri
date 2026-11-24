import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { FlatList, Pressable, Share, StyleSheet, View, type FlatListInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { SvgXml } from 'react-native-svg';

import { AppText } from '@/components/AppText';
import { IconButton } from '@/components/buttons';
import { useColumnWidth } from '@/components/decor';
import { galleryFor, photoXml, type GalleryPhoto } from '@/components/vendors';
import { DEMO } from '@/lib/mode';
import { useVendor, useVendors } from '@/data/vendors';
import { goBack } from '@/lib/navigation';
import { usePlanner } from '@/store/planner';
import { colors } from '@/theme/tokens';

/** Full-screen photos for a vendor: swipe or tap a thumbnail; caption and who took it beneath. */
export default function GalleryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const VENDORS = useVendors();
  const vendor = useVendor(id) ?? VENDORS[0];
  const photos = galleryFor(vendor);
  const width = useColumnWidth();
  const [index, setIndex] = useState(0);
  const list = useRef<FlatListInstance>(null);
  const showToast = usePlanner((s) => s.showToast);
  // SAMPLE ONLY: demo photos get a made-up wedding and photographer. Real ones get no such claim.
  const photographer = VENDORS.find((v) => v.category === 'photo' && v.id !== vendor.id)?.name ?? 'Sayapatri';
  const show = (p: GalleryPhoto, size: 'full' | 'thumb') =>
    p.uri ? (
      <Image source={{ uri: p.uri }} style={{ width: '100%', height: '100%' }} contentFit={size === 'full' ? 'contain' : 'cover'} accessible={false} />
    ) : p.source ? (
      <Image source={p.source} style={{ width: '100%', height: '100%' }} contentFit={size === 'full' ? 'contain' : 'cover'} accessible={false} />
    ) : p.art ? (
      <SvgXml xml={photoXml(p.art)} width="100%" height="100%" />
    ) : null;

  if (!photos.length) {
    return (
      <SafeAreaView style={styles.screen}>
        <View style={styles.top}>
          <IconButton icon="cancel-01" label="Close photos" color={colors.white} background="rgba(255,255,255,0.12)" onPress={() => (router.canGoBack() ? router.back() : goBack())} />
        </View>
        <View style={styles.empty}>
          <AppText size={16} weight="bold" color={colors.white} align="center">
            {`${vendor.name} hasn’t added photos yet`}
          </AppText>
          <AppText size={14} lineHeight={20} color="rgba(255,255,255,0.7)" align="center">
            Ask them for pictures from past weddings in the chat.
          </AppText>
        </View>
      </SafeAreaView>
    );
  }

  const go = (i: number) => {
    setIndex(i);
    list.current?.scrollToIndex({ index: i, animated: true });
  };

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.top}>
        <IconButton icon="cancel-01" label="Close photos" color={colors.white} background="rgba(255,255,255,0.12)" onPress={() => (router.canGoBack() ? router.back() : goBack())} />
        <AppText size={15} weight="semibold" color={colors.white}>{`${index + 1} / ${photos.length}`}</AppText>
        <IconButton
          icon="share-08"
          label="Share photo"
          iconSize={19}
          color={colors.white}
          background="rgba(255,255,255,0.12)"
          onPress={async () => {
            try {
              await Share.share({ message: `${photos[index].caption}, at ${vendor.name} on Sayapatri` });
            } catch {
              showToast({ text: 'Sharing isn’t available here. Try from your phone.', icon: 'information-circle' });
            }
          }}
        />
      </View>

      <FlatList
        ref={list}
        data={photos}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        keyExtractor={(p) => p.key}
        getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
        onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
        renderItem={({ item }) => (
          <View style={[styles.page, { width }]}>
            <View style={{ width, height: width * 0.8 }}>
              {show(item, 'full')}
            </View>
          </View>
        )}
        style={styles.flex}
      />

      <View style={styles.caption}>
        <AppText size={16} weight="bold" color={colors.white}>
          {photos[index].caption}
        </AppText>
        {DEMO ? (
          <AppText size={13} lineHeight={18} color="rgba(255,255,255,0.7)">
            {`From a wedding on Mangsir 12 · photo by ${photographer}`}
          </AppText>
        ) : null}
      </View>

      <View style={styles.thumbs}>
        {photos.map((p, i) => (
          <Pressable key={p.key} accessibilityRole="button" accessibilityLabel={`Photo ${i + 1}: ${p.caption}`} accessibilityState={{ selected: i === index }} onPress={() => go(i)} style={[styles.thumb, i === index && styles.thumbOn]}>
            {show(p, 'thumb')}
          </Pressable>
        ))}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: '#14100D' },
  top: { height: 60, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  page: { justifyContent: 'center' },
  caption: { paddingHorizontal: 20, paddingTop: 8, gap: 4 },
  thumbs: { paddingHorizontal: 14, paddingTop: 18, paddingBottom: 18, flexDirection: 'row', gap: 6 },
  thumb: { flex: 1, aspectRatio: 1, borderRadius: 8, overflow: 'hidden', opacity: 0.7 },
  thumbOn: { opacity: 1, borderWidth: 2, borderColor: colors.white },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 32 },
});
