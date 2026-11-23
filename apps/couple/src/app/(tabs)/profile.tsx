import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { IconButton } from '@/components/buttons';
import { LaganCard } from '@/components/LaganCard';
import { Icon } from '@/components/Icon';
import { MalaMark } from '@/components/MalaMark';
import { CitySheet, DetailsSheet } from '@/components/planSheets';
import { canReview, ReviewSheet, Stars } from '@/components/reviews';
import { TeamBeads } from '@/components/team';
import { ListCard, ListRow, TabTitle } from '@/components/ui';
import { getCategory, getVendor, type Vendor } from '@/data/vendors';
import { formatMoney } from '@/lib/format';
import { useDay } from '@/lib/place';
import { getBudget, malaPackage, usePlanner } from '@/store/planner';
import { colors, layout } from '@/theme/tokens';

/** Profile: who's planning, My lagan, the wedding details from onboarding, and what's saved. */
export default function ProfileScreen() {
  const p = usePlanner();
  const say = useDay();
  const names = [p.brideName.trim(), p.groomName.trim()].filter(Boolean);
  const initials = names.map((n) => n[0]?.toUpperCase()).join('');
  const budget = getBudget(p.budget);
  const [sheet, setSheet] = useState<null | 'details' | 'city'>(null);
  const [reviewing, setReviewing] = useState<Vendor | null>(null);
  const team = Object.entries(p.booked)
    .map(([id, dateKey]) => ({ vendor: getVendor(id), dateKey }))
    .filter((x): x is { vendor: Vendor; dateKey: string } => !!x.vendor);
  const latest = p.malas[0];

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <TabTitle
          title="Profile"
          ne="हाम्रो बिहे"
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
              {names.join(' & ') || 'Your wedding'}
            </AppText>
            <AppText size={14} color={colors.muted}>
              {`${p.role}${p.abroad ? ` · planning from ${p.livesIn}` : ` · ${p.city}`}`}
            </AppText>
          </View>
        </View>

        <View style={styles.labelRow}>
          <AppText size={14} weight="semibold" color={colors.muted}>
            My lagan
          </AppText>
          <Pressable accessibilityRole="button" accessibilityLabel="Edit your lagan dates" hitSlop={8} onPress={() => router.push('/lagan')} style={styles.edit}>
            <Icon name="edit-02" size={14} strokeWidth={1.8} />
            <AppText size={13.5} weight="semibold">
              Edit
            </AppText>
          </Pressable>
        </View>
        <LaganCard onPress={() => router.push('/lagan')} />

        <AppText size={14} weight="semibold" color={colors.muted} style={styles.label}>
          Your wedding
        </AppText>
        <ListCard style={styles.card}>
          <ListRow
            first
            icon="calendar-heart"
            label="Your celebrations"
            value={p.celebrations.length === 1 ? `${p.celebrations[0].city}` : `${p.celebrations.length} · ${[...new Set(p.celebrations.map((c) => c.city))].join(' + ')}`}
            onPress={() => router.push('/celebrations')}
          />
          {p.plan !== 'abroad' ? <ListRow icon="location-01" label="Wedding at home" value={p.city} onPress={() => setSheet('city')} /> : null}
          <ListRow icon="user-group" label="Guests" value={String(p.guests)} onPress={() => setSheet('details')} />
          <ListRow icon="wallet-01" label="Budget" value={budget.id === 'unsure' ? 'Not set' : `Rs ${budget.label}`} onPress={() => setSheet('details')} />
          <ListRow icon="task-done-01" label="Still to book" value={p.needs.length ? `${p.needs.length} ${p.needs.length === 1 ? 'kind' : 'kinds'}` : 'Not set'} onPress={() => setSheet('details')} />
        </ListCard>

        {team.length ? (
          <>
            <AppText size={14} weight="semibold" color={colors.muted} style={styles.label}>
              {`Your wedding team · ${team.length} booked`}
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

        <AppText size={14} weight="semibold" color={colors.muted} style={styles.label}>
          Saved
        </AppText>
        <ListCard style={styles.card}>
          <ListRow first icon="favourite" label="Shortlist" value={`${p.shortlist.length} vendors`} onPress={() => router.push('/shortlist')} />
          <ListRow
            iconNode={<MalaMark size={24} />}
            label={latest ? latest.title : 'Your malas'}
            value={latest ? formatMoney(malaPackage(latest, p.guests).total, malaPackage(latest, p.guests).currency) : 'None yet'}
            onPress={() => router.push('/mala-history')}
          />
        </ListCard>
      </ScrollView>
      {sheet === 'details' ? <DetailsSheet onClose={() => setSheet(null)} onCity={() => setSheet('city')} /> : null}
      {sheet === 'city' ? <CitySheet onClose={() => setSheet(null)} /> : null}
      {reviewing ? <ReviewSheet vendor={reviewing} onClose={() => setReviewing(null)} /> : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: colors.canvas },
  // The last card clears the Mala button, which rises above the tab bar.
  content: { paddingHorizontal: layout.gutter, paddingBottom: 52 },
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
  labelRow: { marginTop: 22, marginBottom: 8, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  edit: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  team: { marginTop: 10, padding: 12, borderRadius: 16, backgroundColor: colors.lokta },
  label: { marginTop: 22 },
  card: { marginTop: 8 },
});
