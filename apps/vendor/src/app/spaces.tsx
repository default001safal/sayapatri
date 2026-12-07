import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Chip, PrimaryButton, TextButton } from '@/components/buttons';
import { Stepper } from '@/components/controls';
import { TextField } from '@/components/fields';
import { Icon } from '@/components/Icon';
import { Sheet, SheetLabel } from '@/components/sheet';
import { BackHeader, ListCard, ListRow } from '@/components/ui';
import { AREAS, CATEGORIES, getCategory, type CategoryId } from '@/data/categories';
import { money } from '@/data/world';
import { LIMITS, PLAN_NAME, planNow, useLaunchInfo } from '@/lib/launch';
import { page } from '@/lib/web';
import { useBusiness } from '@/store/business';
import { useExtras } from '@/store/extras';
import { colors, layout, radius } from '@/theme/tokens';

type Adding = null | 'trade' | 'space' | 'branch';

/**
 * More of your business: other trades you're found under, halls or teams with their own
 * calendars, and branches in other areas. What fits is set by the plan, and the database keeps
 * to it; past it, this says what the next plan or an extra would give.
 */
export default function SpacesScreen() {
  const b = useBusiness();
  const x = useExtras();
  const l = useLaunchInfo();
  const [adding, setAdding] = useState<Adding>(null);
  useEffect(() => {
    x.load();
    // Once per visit: the plan may have changed on the server since.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const plan = x.allowance?.plan ?? planNow(b.plan, b.planUntil);
  const allow = x.allowance ?? { plan, ...LIMITS[plan] };
  const tradesLeft = allow.categories - 1 - x.trades.length;
  const spacesLeft = allow.spaces - x.spaces.length;
  const branchesLeft = allow.branches - x.branches.length;

  /** "2 of 2" and what to do when it's full. */
  const room = (have: number, cap: number, price: number, what: string) => {
    if (have < cap) return `${have} of ${cap} on ${PLAN_NAME[plan]}`;
    if (plan === 'business') return `${have} of ${cap}. Each extra ${what} is ${money(price, 'NPR')} a month`;
    return cap ? `${have} of ${cap}. More on Business` : 'On Business';
  };

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <ScrollView contentContainerStyle={[styles.content, page]} showsVerticalScrollIndicator={false}>
        <BackHeader title="Halls, branches and trades" ne="हल, शाखा र काम" sub="For a business that’s more than one of anything" />

        {!x.loaded ? <ActivityIndicator color={colors.sindoor} style={styles.loading} /> : null}

        <Section
          title="Trades you’re found under"
          sub={room(x.trades.length + 1, allow.categories, l.categoryPrice, 'trade')}
          lead="A venue that also caters shows up when families look for either.">
          <ListRow first icon={getCategory(b.category).icon} label={getCategory(b.category).label} value="Main" />
          {x.trades.map((c) => (
            <ListRow key={c} icon={getCategory(c).icon} label={getCategory(c).label} right={<Remove label={getCategory(c).label} onPress={() => x.removeTrade(c)} />} />
          ))}
          <Add label="Add a trade" open={tradesLeft > 0} onPress={() => setAdding('trade')} />
        </Section>

        <Section
          title="Halls, lawns or teams"
          sub={room(x.spaces.length, allow.spaces, l.spacePrice, 'space')}
          lead="Each has its own calendar, so a booked banquet doesn’t close your lawn. Families see you as free while any of them is.">
          {x.spaces.length ? null : <ListRow first icon="calendar-03" label="Your main calendar" value="Everything, for now" />}
          {x.spaces.map((s, i) => (
            <ListRow
              key={s.id}
              first={i === 0}
              icon="calendar-03"
              label={s.name}
              sub={s.capacity ? `Up to ${s.capacity} guests` : undefined}
              right={<Remove label={s.name} onPress={() => x.removeSpace(s.id)} />}
              onPress={() => router.push({ pathname: '/calendar', params: { space: s.id } })}
            />
          ))}
          <Add label="Add a hall, lawn or team" open={spacesLeft > 0} onPress={() => setAdding('space')} />
        </Section>

        <Section
          title="Branches"
          sub={room(x.branches.length, allow.branches, l.branchPrice, 'branch')}
          lead={`Families in another city find you there too. Your main one is ${b.area}.`}>
          <ListRow first icon="location-01" label={b.area} sub={b.place || undefined} value="Main" />
          {x.branches.map((br) => (
            <ListRow key={br.id} icon="location-01" label={br.area} sub={br.place} right={<Remove label={br.area} onPress={() => x.removeBranch(br.id)} />} />
          ))}
          <Add label="Add a branch" open={branchesLeft > 0} onPress={() => setAdding('branch')} />
        </Section>

        <AppText size={13} lineHeight={19} color={colors.muted} style={styles.note}>
          {plan === 'business'
            ? 'Until paying in the app opens, we add extras to your plan for you. Write to us from Settings, under Help.'
            : `Business is ${money(l.businessPrice, 'NPR')} a month with 3 trades, 2 halls or teams, a branch and 10 logins.`}
        </AppText>
        {plan !== 'business' ? <TextButton label="See the plans" onPress={() => router.push('/plan')} style={styles.plans} /> : null}
      </ScrollView>

      {adding === 'trade' ? <TradeSheet main={b.category} have={x.trades} onClose={() => setAdding(null)} /> : null}
      {adding === 'space' ? <SpaceSheet onClose={() => setAdding(null)} /> : null}
      {adding === 'branch' ? <BranchSheet onClose={() => setAdding(null)} /> : null}
    </SafeAreaView>
  );
}

function Section({ title, sub, lead, children }: { title: string; sub: string; lead: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <AppText size={16} weight="bold">
        {title}
      </AppText>
      <AppText size={13} weight="semibold" color={colors.marigoldDeep}>
        {sub}
      </AppText>
      <AppText size={13.5} lineHeight={19} color={colors.muted} style={styles.lead}>
        {lead}
      </AppText>
      <ListCard>{children}</ListCard>
    </View>
  );
}

function Add({ label, open, onPress }: { label: string; open: boolean; onPress: () => void }) {
  if (!open) return null;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.add, pressed && { opacity: 0.7 }]}>
      <Icon name="add-01" size={18} color={colors.sindoor} strokeWidth={2} />
      <AppText size={14.5} weight="bold" color={colors.sindoor}>
        {label}
      </AppText>
    </Pressable>
  );
}

function Remove({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${label}`} hitSlop={10} onPress={onPress} style={styles.remove}>
      <Icon name="delete-02" size={18} color={colors.muted} strokeWidth={1.8} />
    </Pressable>
  );
}

function TradeSheet({ main, have, onClose }: { main: CategoryId; have: CategoryId[]; onClose: () => void }) {
  const add = useExtras((s) => s.addTrade);
  const [pick, setPick] = useState<CategoryId>();
  const options = CATEGORIES.filter((c) => c.id !== main && !have.includes(c.id));
  return (
    <Sheet
      visible
      onClose={onClose}
      ne="अर्को काम"
      title="Add a trade"
      sub="Families looking for it will find you too"
      footer={<PrimaryButton label="Add" disabled={!pick} onPress={async () => { if (pick && (await add(pick))) onClose(); }} style={styles.flex} />}>
      <View style={styles.chips}>
        {options.map((c) => (
          <Chip key={c.id} label={c.label} selected={pick === c.id} onPress={() => setPick(c.id)} height={40} size={14} />
        ))}
      </View>
    </Sheet>
  );
}

function SpaceSheet({ onClose }: { onClose: () => void }) {
  const add = useExtras((s) => s.addSpace);
  const [name, setName] = useState('');
  const [guests, setGuests] = useState(300);
  return (
    <Sheet
      visible
      onClose={onClose}
      ne="हल वा टोली"
      title="Add a hall, lawn or team"
      sub="It gets its own calendar"
      footer={<PrimaryButton label="Add" disabled={!name.trim()} onPress={async () => { if (await add(name.trim(), guests)) onClose(); }} style={styles.flex} />}>
      <TextField label="Name" value={name} onChangeText={setName} maxLength={40} placeholder="Banquet hall, Garden lawn, Team B" />
      <View style={styles.capacity}>
        <AppText size={15} weight="semibold">
          Up to
        </AppText>
        <Stepper value={guests} onChange={setGuests} step={50} min={10} max={3000} label="Guests" />
      </View>
    </Sheet>
  );
}

function BranchSheet({ onClose }: { onClose: () => void }) {
  const add = useExtras((s) => s.addBranch);
  const main = useBusiness((s) => s.area);
  const [area, setArea] = useState<string>();
  const [place, setPlace] = useState('');
  return (
    <Sheet
      visible
      onClose={onClose}
      ne="शाखा"
      title="Add a branch"
      sub="Where else families can find you"
      footer={<PrimaryButton label="Add" disabled={!area} onPress={async () => { if (area && (await add(area, place))) onClose(); }} style={styles.flex} />}>
      <SheetLabel>City</SheetLabel>
      <View style={styles.chips}>
        {AREAS.filter((a) => a !== main).map((a) => (
          <Chip key={a} label={a} selected={area === a} onPress={() => setArea(a)} height={40} size={14} />
        ))}
      </View>
      <TextField label="Neighbourhood" value={place} onChangeText={setPlace} maxLength={80} placeholder="Lakeside" style={styles.place} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { paddingHorizontal: layout.gutter, paddingBottom: 40 },
  loading: { marginTop: 24 },
  section: { marginTop: 22 },
  lead: { marginTop: 4, marginBottom: 10 },
  add: { minHeight: 52, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: 1, borderTopColor: colors.line },
  remove: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  capacity: { marginTop: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  place: { marginTop: 14 },
  note: { marginTop: 18 },
  plans: { marginTop: 6, alignSelf: 'flex-start' },
});
