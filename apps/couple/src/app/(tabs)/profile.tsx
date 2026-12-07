import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { IconButton } from '@/components/buttons';
import { Icon } from '@/components/Icon';
import { LaganCard } from '@/components/LaganCard';
import { MalaMark } from '@/components/MalaMark';
import { CitySheet, DetailsSheet } from '@/components/planSheets';
import { canReview, ReviewSheet, Stars } from '@/components/reviews';
import { TeamBeads } from '@/components/team';
import { ListCard, ListRow, TabTitle } from '@/components/ui';
import { VendorPhoto } from '@/components/vendors';
import { eventTitle, getEvent } from '@/data/events';
import { getCategory, getVendor, vendorsByIds, type Vendor } from '@/data/vendors';
import { formatMoney } from '@/lib/format';
import { page } from '@/lib/web';
import { useDay } from '@/lib/place';
import { getBudget, malaPackage, usePlanner } from '@/store/planner';
import { colors, festive, layout, shadow } from '@/theme/tokens';
import { PlanPrompt } from '@/components/guest';
import { usePlanning } from '@/lib/gate';

/** One fact about the wedding in the summary card: a small label over its value. */
function Fact({ label, value, onPress }: { label: string; value: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${value}. Change`} onPress={onPress} style={({ pressed }) => [styles.fact, pressed && { opacity: 0.6 }]}>
      <AppText size={12.5} lineHeight={16} color={colors.muted}>
        {label}
      </AppText>
      <AppText size={16} lineHeight={21} weight="bold" color={festive.heading} numberOfLines={1}>
        {value}
      </AppText>
    </Pressable>
  );
}

/** Profile: who's planning, the lagan dates, the wedding in four facts, what's saved, and the team. */
function ProfileScreenPlanning() {
  const p = usePlanner();
  const say = useDay();
  const names = [p.brideName.trim(), p.groomName.trim()].filter(Boolean);
  // A wedding shows both initials; every other ceremony shows whoever it's for.
  const initials = (p.kind === 'wedding' ? names : [p.subjectName.trim()].filter(Boolean))
    .map((n) => n[0]?.toUpperCase())
    .join('');
  const budget = getBudget(p.budget);
  const [sheet, setSheet] = useState<null | 'details' | 'city'>(null);
  const [reviewing, setReviewing] = useState<Vendor | null>(null);
  const team = Object.entries(p.booked)
    .map(([id, dateKey]) => ({ vendor: getVendor(id), dateKey }))
    .filter((x): x is { vendor: Vendor; dateKey: string } => !!x.vendor);
  const latest = p.malas[0];
  const saved = vendorsByIds(p.shortlist);
  const where = p.celebrations.length > 1 ? [...new Set(p.celebrations.map((c) => c.city))].join(' + ') : p.city;

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <ScrollView contentContainerStyle={[styles.content, page]} showsVerticalScrollIndicator={false}>
        <TabTitle
          title="Profile"
          ne={p.kind === 'wedding' ? 'हाम्रो बिहे' : getEvent(p.kind).ne}
          right={<IconButton icon="settings-02" label="Settings" strokeWidth={1.6} onPress={() => router.push('/settings')} style={styles.settings} />}
        />

        <View style={styles.who}>
          <View style={styles.monogram} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <AppText font="display" size={22} lineHeight={26}>
              {initials.length === 2 ? `${initials[0]}` : initials}
            </AppText>
            {initials.length === 2 ? (
              <>
                <AppText font="display" size={14} lineHeight={26} color={colors.sindoor}>
                  &
                </AppText>
                <AppText font="display" size={22} lineHeight={26}>
                  {initials[1]}
                </AppText>
              </>
            ) : null}
          </View>
          <View style={styles.flex}>
            <AppText font="display" size={22} lineHeight={27}>
              {eventTitle(p)}
            </AppText>
            <AppText size={14} color={colors.muted}>
              {`${p.role}${p.abroad ? ` · planning from ${p.livesIn}` : ` · ${p.city}`}`}
            </AppText>
          </View>
        </View>

        {/* The lagan card carries its own heading and Change link. */}
        <View style={styles.lagan}>
          <LaganCard onPress={() => router.push('/lagan')} />
        </View>

        <View style={styles.labelRow}>
          <AppText size={14} weight="semibold" color={colors.muted}>
            {`Your ${getEvent(p.kind).noun}`}
          </AppText>
          <Pressable accessibilityRole="button" onPress={() => setSheet('details')} hitSlop={10}>
            <AppText size={14} weight="semibold" color={festive.maroon}>
              Edit
            </AppText>
          </Pressable>
        </View>
        <View style={styles.facts}>
          <Fact label={p.celebrations.length > 1 ? `${p.celebrations.length} celebrations` : 'Where'} value={where} onPress={() => router.push('/celebrations')} />
          <Fact label="Guests" value={String(p.guests)} onPress={() => setSheet('details')} />
          <Fact label="Budget" value={budget.id === 'unsure' ? 'Not set' : `Rs ${budget.label}`} onPress={() => setSheet('details')} />
          <Fact label="Still to book" value={p.needs.length ? `${p.needs.length} ${p.needs.length === 1 ? 'kind' : 'kinds'}` : 'Not set'} onPress={() => setSheet('details')} />
        </View>

        <View style={styles.labelRow}>
          <AppText size={14} weight="semibold" color={colors.muted}>
            {saved.length ? `Saved · ${saved.length}` : 'Saved'}
          </AppText>
          {saved.length ? (
            <Pressable accessibilityRole="link" onPress={() => router.push('/shortlist')} hitSlop={10} style={styles.seeAll}>
              <AppText size={14} weight="semibold" color={festive.maroon}>
                Compare dates
              </AppText>
              <Icon name="arrow-right-01" size={16} color={festive.maroon} strokeWidth={2} />
            </Pressable>
          ) : null}
        </View>
        <ListCard style={[styles.card, styles.lifted]}>
          {saved.length ? (
            <Pressable accessibilityRole="link" accessibilityLabel={`Your shortlist: ${saved.map((v) => v.name).join(', ')}`} onPress={() => router.push('/shortlist')} style={styles.strip}>
              {saved.slice(0, saved.length > 4 ? 3 : 4).map((v) => (
                <View key={v.id} style={styles.savedItem}>
                  <VendorPhoto vendor={v} height={72} rounded={16} />
                  <AppText size={12} lineHeight={15} weight="semibold" numberOfLines={1} color={festive.soft}>
                    {v.name}
                  </AppText>
                </View>
              ))}
              {saved.length > 4 ? (
                <View style={styles.savedItem}>
                  <View style={styles.more}>
                    <AppText size={16} weight="bold" color={festive.maroon}>
                      {`+${saved.length - 3}`}
                    </AppText>
                  </View>
                  <AppText size={12} lineHeight={15} color={colors.muted}>
                    more
                  </AppText>
                </View>
              ) : null}
            </Pressable>
          ) : (
            <View style={styles.strip}>
              <AppText size={14} lineHeight={20} color={colors.muted} style={styles.flex}>
                Tap ♡ on any vendor and they’ll wait here, with your dates side by side.
              </AppText>
            </View>
          )}
          <ListRow
            iconNode={<MalaMark size={24} />}
            label={latest ? latest.title : 'Your malas'}
            value={latest ? formatMoney(malaPackage(latest, p.guests).total, malaPackage(latest, p.guests).currency) : 'None yet'}
            onPress={() => router.push('/mala-history')}
          />
        </ListCard>

        <ListCard style={styles.moreCard}>
          <ListRow first icon="mail-open-01" label="Invitation" sub="A page for guests, with RSVPs and a QR for printed cards" onPress={() => router.push('/invitation')} />
          <ListRow icon="calendar-heart" label="Find a saait" sub="Pasni, bratabandha, griha pravesh, lagan" onPress={() => router.push('/saait')} />
          <ListRow icon="notification-01" label="Every year" sub="Shraddha, birthdays and anniversaries, two weeks ahead" onPress={() => router.push('/reminders')} />
        </ListCard>

        {team.length ? (
          <>
            <AppText size={14} weight="semibold" color={colors.muted} style={styles.label}>
              {`Your team · ${team.length} booked`}
            </AppText>
            <View style={styles.team}>
              <TeamBeads needs={p.needs} booked={team.map((t) => t.vendor.category)} size={34} />
            </View>
            <ListCard style={styles.card}>
              {team.map(({ vendor, dateKey }, i) => {
                const stars = p.reviewed[vendor.id];
                const ask = canReview(dateKey, stars);
                return (
                  <ListRow
                    key={vendor.id}
                    first={i === 0}
                    icon={getCategory(vendor.category).icon}
                    label={vendor.name}
                    sub={`Booked for ${say(dateKey)}`}
                    right={
                      ask ? (
                        <AppText size={14} weight="bold" color={colors.sindoor}>
                          Review
                        </AppText>
                      ) : stars ? (
                        <Stars value={stars} size={11} />
                      ) : undefined
                    }
                    onPress={() => (ask ? setReviewing(vendor) : router.push({ pathname: '/chat/[id]', params: { id: vendor.id } }))}
                  />
                );
              })}
            </ListCard>
          </>
        ) : null}

      </ScrollView>
      {sheet === 'details' ? <DetailsSheet onClose={() => setSheet(null)} onCity={() => setSheet('city')} /> : null}
      {sheet === 'city' ? <CitySheet onClose={() => setSheet(null)} /> : null}
      {reviewing ? <ReviewSheet vendor={reviewing} onClose={() => setReviewing(null)} /> : null}
    </SafeAreaView>
  );
}

/** Without a plan, Profile is the way in, plus help and the small print. */
export default function ProfileScreen() {
  const planning = usePlanning();
  if (planning) return <ProfileScreenPlanning />;
  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <ScrollView contentContainerStyle={[styles.content, page]} showsVerticalScrollIndicator={false}>
        <TabTitle title="Profile" ne="प्रोफाइल" />
        <PlanPrompt
          icon="calendar-heart"
          title="Your plan lives here"
          lead="Your date, guests and the vendors you’ve saved and booked, shared with whoever’s planning with you."
        />
        <ListCard style={styles.guestList}>
          <ListRow first icon="help-circle" label="Help and feedback" onPress={() => router.push('/help')} />
          <ListRow icon="file-01" label="Terms" onPress={() => router.push({ pathname: '/legal', params: { doc: 'terms' } })} />
          <ListRow icon="lock-key" label="Privacy" onPress={() => router.push({ pathname: '/legal', params: { doc: 'privacy' } })} />
        </ListCard>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  moreCard: { marginTop: 12 },
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: colors.canvas },
  // The last card clears the Mala button, which rises above the tab bar.
  content: { paddingHorizontal: layout.gutter, paddingBottom: 52 },
  guestList: { marginTop: 18 },
  settings: { marginRight: -10, marginBottom: -4 },
  who: { marginTop: 14, flexDirection: 'row', alignItems: 'center', gap: 14 },
  monogram: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 1.5,
    borderColor: colors.sindoor,
    backgroundColor: colors.lokta,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lagan: { marginTop: 24 },
  team: { marginTop: 10, padding: 12, borderRadius: 16, backgroundColor: colors.lokta },
  label: { marginTop: 22 },
  labelRow: { marginTop: 24, flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  seeAll: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  card: { marginTop: 8 },
  // Four facts, two by two, on one lifted card.
  facts: { marginTop: 8, padding: 6, borderRadius: 20, backgroundColor: colors.white, flexDirection: 'row', flexWrap: 'wrap', ...shadow.lift },
  fact: { width: '50%', paddingHorizontal: 12, paddingVertical: 10, gap: 2 },
  strip: { padding: 14, flexDirection: 'row', gap: 10, justifyContent: 'space-between' },
  savedItem: { flex: 1, maxWidth: 76, gap: 6 },
  more: { height: 72, borderRadius: 16, backgroundColor: colors.fill, alignItems: 'center', justifyContent: 'center' },
  lifted: { borderWidth: 0, ...shadow.lift },
});
