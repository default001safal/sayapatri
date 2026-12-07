import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { IconButton, PrimaryButton } from '@/components/buttons';
import { Stepper } from '@/components/controls';
import { TextField } from '@/components/fields';
import { Icon } from '@/components/Icon';
import { CaptionSheet, lockedToast } from '@/components/mala';
import { MalaMark } from '@/components/MalaMark';
import { Cover } from '@/components/listing';
import { Sheet } from '@/components/sheet';
import { ratingLine } from '@/components/stars';
import { ListCard, ListRow, TabTitle } from '@/components/ui';
import { atLeast, PLAN_NAME, planNow } from '@/lib/launch';
import { getCategory } from '@/data/categories';
import { exportCsv, requestsCsv } from '@/lib/export';
import { plural } from '@/lib/format';
import { page, useWide, wideColumn } from '@/lib/web';
import { fromLabel, useBusiness } from '@/store/business';
import { colors, layout, radius } from '@/theme/tokens';

const PHOTO_GOAL = 12;

/** Your listing: what couples see, how ready it is, and everything you can change. */
export default function BusinessScreen() {
  const b = useBusiness();
  const [sheet, setSheet] = useState<null | 'about' | 'capacity' | 'caption'>(null);
  const v = b.verification;
  const hasSpaces = b.category === 'venue' || b.category === 'catering';

  const steps = [
    { done: b.photos.length >= PHOTO_GOAL, hint: `Add ${Math.max(0, PHOTO_GOAL - b.photos.length)} more photos. Listings with 12+ photos get more requests.` },
    { done: b.packages.length > 0 || b.prices.length > 0, hint: 'Add your packages so couples see prices upfront.' },
    { done: b.about.trim().length > 40, hint: 'Write a few lines about your business.' },
    { done: !hasSpaces || b.capacity > 0, hint: 'Say how many guests you can host.' },
    { done: v.status === 'approved' || v.status === 'submitted', hint: 'Send your work for verification so couples can find you.' },
  ];
  const done = steps.filter((s) => s.done).length;
  const next = steps.find((s) => !s.done);

  const verificationValue = v.status === 'approved' ? `Verified ${v.badge ?? ''}` : v.status === 'submitted' ? 'In review' : v.status === 'needs_more' ? 'Needs more' : 'Not sent';

  const whereValue = b.country === 'NP' ? b.area : `${b.area}, ${b.country}`;
  // Side by side on a desktop: the listing as couples see it and how finished it is on the right,
  // the things to go and edit on the left.
  const wide = useWide();

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <ScrollView contentContainerStyle={[styles.content, wide ? wideColumn : page]} showsVerticalScrollIndicator={false}>
        <TabTitle title="Business" ne="व्यवसाय" right={<IconButton icon="settings-02" label="Settings" onPress={() => router.push('/settings')} style={styles.edge} />} />

        <View style={wide ? styles.cols : undefined}>
          <View style={wide ? styles.main : undefined}>
        <Pressable accessibilityRole="button" accessibilityLabel={`${b.name}. See your listing as couples see it`} onPress={() => router.push('/preview')} style={({ pressed }) => [styles.card, pressed && { opacity: 0.9 }]}>
          <Cover height={132}>
            <View style={styles.seeAs}>
              <Icon name="view" size={15} strokeWidth={1.8} />
              <AppText size={13} weight="bold">
                As couples see it
              </AppText>
            </View>
          </Cover>
          <View style={styles.cardBody}>
            <AppText font="display" size={18} lineHeight={23}>
              {b.name}
            </AppText>
            <AppText size={12.5} color={colors.muted}>{`${getCategory(b.category).label} · ${b.place || b.area} · ${fromLabel(b.packages, b.prices, b.currency)}`}</AppText>
          </View>
        </Pressable>

        {next ? (
          <View style={styles.ready}>
            <View style={styles.readyTop}>
              <AppText size={14} weight="bold">{`Your listing is ${Math.round((done / steps.length) * 100)}% ready`}</AppText>
              <AppText size={14} weight="bold" color={colors.marigoldDeep}>{`${done} of ${steps.length}`}</AppText>
            </View>
            <View style={styles.bar}>
              <View style={[styles.barFill, { width: `${(done / steps.length) * 100}%` }]} />
            </View>
            <AppText size={13} lineHeight={18} color={colors.muted}>
              {next.hint}
            </AppText>
          </View>
        ) : null}

          </View>
          <View style={wide ? styles.side : undefined}>
        <AppText size={16} weight="bold" style={styles.section}>
          Your listing
        </AppText>
        <ListCard>
          <ListRow first icon="share-08" label="Your link" sub="Packages, prices and free dates, for your bio and visiting card" onPress={() => router.push('/link')} />
          <ListRow icon="image-upload" label="Photos" value={`${b.photos.length} of ${PHOTO_GOAL}`} onPress={() => router.push('/photos')} />
          <ListRow
            icon="wallet-01"
            label="Packages and prices"
            value={b.packages.length ? `${b.packages.length} ${plural(b.packages.length, 'package')}` : `${b.prices.length} ${plural(b.prices.length, 'price')}`}
            onPress={() => router.push('/prices')}
          />
          <ListRow icon="location-01" label="Where you work" value={whereValue} onPress={() => router.push('/where')} />
          {hasSpaces ? <ListRow icon="user-group" label="Guests" value={`Up to ${b.capacity}`} onPress={() => setSheet('capacity')} /> : null}
          <ListRow icon="edit-02" label="About" value={b.about.trim() ? 'Written' : 'Not yet'} onPress={() => setSheet('about')} />
          <ListRow icon="checkmark-badge-01" label="Verification" value={verificationValue} onPress={() => router.push('/verification')} />
          <ListRow icon="star" label="Reviews" value={ratingLine(b.rating, b.reviewCount)} onPress={() => router.push('/reviews')} />
          <ListRow icon="wallet-01" label="Your plan" value={`${PLAN_NAME[planNow(b.plan, b.planUntil)]}${b.foundingNo !== undefined ? ` · founding #${b.foundingNo}` : ''}`} onPress={() => router.push('/plan')} />
        </ListCard>

        <ListCard style={styles.malaCard}>
          <ListRow first iconNode={<MalaMark size={26} />} label="Write my page with Mala" sub="Free · from a few lines in your own words" onPress={() => router.push('/mala')} />
          <ListRow
            iconNode={<MalaMark size={26} />}
            label="An Instagram caption"
            sub={atLeast(planNow(b.plan, b.planUntil), 'premium') ? 'Mala writes it from your page' : 'Premium'}
            onPress={() => (atLeast(planNow(b.plan, b.planUntil), 'premium') ? setSheet('caption') : lockedToast('premium'))}
          />
        </ListCard>

        <AppText size={16} weight="bold" style={styles.section}>
          Your team
        </AppText>
        <ListCard>
          <ListRow first icon="user-add-01" label="People who can reply" sub="Each signs in with their own number" onPress={() => router.push('/team')} />
          <ListRow icon="calendar-03" label="Halls, branches and trades" sub="Calendars for each hall, other cities, more trades" onPress={() => router.push('/spaces')} />
          <ListRow icon="user-group" label="Vendors you work with" sub="Shown on your page, first for families who book you" onPress={() => router.push('/partners')} />
          <ListRow
            icon="file-01"
            label="Export your clients"
            sub="Every family who asked, as a spreadsheet"
            onPress={() => exportCsv(`${b.name} clients`, requestsCsv(b.requests)).catch(() => b.showToast({ text: 'That didn’t export. Try again.', icon: 'information-circle' }))}
          />
          <ListRow icon="money-receive-01" label="Payouts" value="Not set up" onPress={() => b.showToast({ text: 'Advances paid in the app are coming soon. Couples pay you directly for now.', icon: 'information-circle' })} />
        </ListCard>
          </View>
        </View>
      </ScrollView>

      {sheet === 'about' ? <AboutSheet onClose={() => setSheet(null)} /> : null}
      {sheet === 'caption' ? <CaptionSheet onClose={() => setSheet(null)} /> : null}
      {sheet === 'capacity' ? <CapacitySheet onClose={() => setSheet(null)} /> : null}
    </SafeAreaView>
  );
}

function AboutSheet({ onClose }: { onClose: () => void }) {
  const { about, update, showToast } = useBusiness();
  const [text, setText] = useState(about);
  return (
    <Sheet
      visible
      onClose={onClose}
      ne="हाम्रो बारेमा"
      title="About"
      sub="A few lines couples read on your listing"
      footer={<PrimaryButton label="Save" onPress={() => { update({ about: text.trim() }); showToast({ text: 'Saved. Couples see it from now.', icon: 'tick-02' }); onClose(); }} style={styles.flex} />}>
      <TextField label="About your business" value={text} onChangeText={setText} multiline placeholder="What makes your work special, what’s included, parking, food…" />
      <AppText size={12.5} color={colors.muted} style={styles.count}>{`${text.length} / 600`}</AppText>
    </Sheet>
  );
}

function CapacitySheet({ onClose }: { onClose: () => void }) {
  const { capacity, update } = useBusiness();
  const [n, setN] = useState(capacity);
  return (
    <Sheet visible onClose={onClose} ne="पाहुना" title="Guests" sub="The most you can host at one event" footer={<PrimaryButton label="Save" onPress={() => { update({ capacity: n }); onClose(); }} style={styles.flex} />}>
      <View style={styles.capacity}>
        {/* The stepper shows the number; a second big copy of it beside the stepper only repeated it. */}
        <AppText size={16} weight="semibold">
          Up to
        </AppText>
        <Stepper value={n} onChange={setN} step={50} min={50} max={3000} label="Guests" big />
      </View>
      <AppText size={13} lineHeight={18} color={colors.muted}>
        Families planning bigger events won’t see you in their results.
      </AppText>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  cols: { flexDirection: 'row', gap: 28, alignItems: 'flex-start' },
  main: { width: 360 },
  side: { flex: 1, minWidth: 0 },
  flex: { flex: 1 },
  malaCard: { marginTop: 12 },
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { paddingHorizontal: layout.gutter, paddingBottom: 32 },
  edge: { marginRight: -10 },
  card: { marginTop: 10, borderRadius: radius.xl, overflow: 'hidden', borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white },
  seeAs: { position: 'absolute', right: 10, top: 10, height: 32, paddingHorizontal: 12, borderRadius: 16, backgroundColor: colors.white, flexDirection: 'row', alignItems: 'center', gap: 6 },
  cardBody: { paddingHorizontal: 14, paddingVertical: 12 },
  ready: { marginTop: 12, padding: 14, borderRadius: radius.lg, backgroundColor: colors.tint, gap: 8 },
  readyTop: { flexDirection: 'row', justifyContent: 'space-between' },
  bar: { height: 6, borderRadius: 3, backgroundColor: '#F3DDB2', overflow: 'hidden' },
  barFill: { height: '100%', backgroundColor: colors.marigoldDeep },
  section: { marginTop: 24, marginBottom: 8 },
  count: { marginTop: 6, alignSelf: 'flex-end' },
  capacity: { paddingVertical: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
