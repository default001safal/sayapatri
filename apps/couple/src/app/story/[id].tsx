import { useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { DhakaBand } from '@/components/discover';
import { PrimaryButton } from '@/components/buttons';
import { BackHeader } from '@/components/ui';
import { getEvent } from '@/data/events';
import { VendorRow } from '@/components/vendors';
import { DEMO_PHOTOS, demoFocus } from '@/data/demo-photos';
import { useColumnWidth } from '@/components/decor';
import { useStory } from '@/data/discover';
import { getCategory } from '@/data/vendors';
import { usePlace } from '@/lib/place';
import { page } from '@/lib/web';
import { usePlanner } from '@/store/planner';
import { colors, festive, layout } from '@/theme/tokens';
import { sawStory } from '@/store/browsing';
import { needPlan, usePlanning } from '@/lib/gate';

const NONE: string[] = [];

/** A real wedding: the picture, a line about the day, and every vendor who made it, with your dates. */
export default function StoryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const found = useStory(id);
  const place = usePlace();
  const planning = usePlanning();
  const shortlist = usePlanner((s) => (planning ? s.shortlist : NONE));
  const storyKind = found?.story.kind;
  useEffect(() => {
    if (storyKind) sawStory(storyKind);
  }, [storyKind]);
  const width = useColumnWidth() - layout.gutter * 2;

  if (!found) {
    return (
      <SafeAreaView edges={['top']} style={styles.screen}>
        <View style={styles.pad}>
          <BackHeader title="Real day" />
          <AppText size={15} color={colors.muted} style={styles.gone}>
            This one isn’t shown any more.
          </AppText>
        </View>
      </SafeAreaView>
    );
  }
  const { story, vendors } = found;
  const unsaved = vendors.filter((v) => !shortlist.includes(v.id));
  // Save everyone not saved yet, in one go, with an undo.
  const saveAll = () => {
    if (!needPlan({ do: 'plan' })) return;
    const p = usePlanner.getState();
    unsaved.forEach((v) => p.toggleShortlist(v.id));
    p.showToast({
      text: `Saved ${unsaved.length} to your shortlist`,
      icon: 'favourite',
      action: { label: 'Undo', onPress: () => unsaved.forEach((v) => usePlanner.getState().toggleShortlist(v.id)) },
    });
  };
  const H = Math.round(width * 0.62);

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <View style={styles.pad}>
        <BackHeader ne={story.kind === 'wedding' ? 'साँचो बिहे' : getEvent(story.kind).ne} title={story.couple} sub={`${story.where} · ${story.when}`} />
      </View>
      <ScrollView contentContainerStyle={[styles.content, page]} showsVerticalScrollIndicator={false}>
        <View style={[styles.poster, { height: H }]}>
          <Image source={DEMO_PHOTOS[story.art]} style={{ width: '100%', height: H }} contentFit="cover" contentPosition={demoFocus(story.art)} accessible={false} />
        </View>
        <DhakaBand width={width} height={10} />
        <AppText size={17} lineHeight={24} color={festive.heading} style={styles.note}>
          {story.note}
        </AppText>

        <AppText size={20} lineHeight={26} weight="semibold" color={festive.heading} accessibilityRole="header" style={styles.head}>
          Who made it
        </AppText>
        <AppText size={14} lineHeight={19} color={colors.muted}>
          {place.dates.length ? 'Ticks show who’s free on your dates' : 'Tap anyone to see their packages'}
        </AppText>
        <View style={styles.list}>
          {vendors.map((v) => (
            <View key={v.id}>
              <AppText size={11} lineHeight={14} weight="bold" color={festive.gold} style={styles.kind}>
                {getCategory(v.category).short.toUpperCase()}
              </AppText>
              <VendorRow vendor={v} dates={place.dates} />
            </View>
          ))}
        </View>
        {unsaved.length ? (
          <PrimaryButton label={unsaved.length === vendors.length ? `Save all ${vendors.length}` : `Save the other ${unsaved.length}`} onPress={saveAll} style={styles.save} />
        ) : (
          <AppText size={14} color={colors.muted} align="center" style={styles.save}>
            They’re all in your shortlist.
          </AppText>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: festive.bg },
  pad: { paddingHorizontal: layout.gutter },
  content: { paddingHorizontal: layout.gutter, paddingBottom: 40 },
  gone: { marginTop: 24 },
  poster: { marginTop: 8, borderTopLeftRadius: 24, borderTopRightRadius: 24, overflow: 'hidden', backgroundColor: festive.maroon },
  note: { marginTop: 16 },
  head: { marginTop: 26 },
  // Each row carries its own side padding; the list sits on a card so the rows and labels line up.
  list: { marginTop: 12, marginHorizontal: -layout.gutter, paddingVertical: 4, backgroundColor: colors.white },
  kind: { marginTop: 12, marginBottom: -6, paddingHorizontal: 20, letterSpacing: 1.1 },
  save: { marginTop: 22 },
});
