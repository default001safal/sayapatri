import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { datesTitle, datesWord, getEvent } from '@/data/events';
import { Chip, PrimaryButton } from '@/components/buttons';
import { Stepper } from '@/components/controls';
import { Tika } from '@/components/decor';
import { Icon, type IconName } from '@/components/Icon';
import { Sheet } from '@/components/sheet';
import { CITIES, COUNTRIES, WEATHER } from '@/data/places';
import { CATEGORIES, type CategoryId } from '@/data/vendors';
import { datesSummary } from '@/lib/bs-calendar';
import { budgetsFor, usePlanner, type BudgetId } from '@/store/planner';
import { colors, radius } from '@/theme/tokens';

/** Where the day is: eight cities with today's weather. */
export function CitySheet({ onClose }: { onClose: () => void }) {
  const city = usePlanner((s) => s.city);
  const kind = usePlanner((s) => s.kind);
  const update = usePlanner((s) => s.update);
  const [pick, setPick] = useState(city);
  return (
    <Sheet
      visible
      onClose={onClose}
      ne="कहाँ?"
      title={`${getEvent(kind).label} city`}
      sub="Today’s weather beside each"
      footer={
        <PrimaryButton
          label={`Show vendors in ${pick}`}
          onPress={() => {
            update({ city: pick });
            onClose();
          }}
          style={styles.flex}
        />
      }>
      <View accessibilityRole="radiogroup" style={styles.cityGrid}>
        {CITIES.slice(0, 8).map(([en, ne]) => {
          const on = pick === en;
          return (
            <Pressable
              key={en}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              accessibilityLabel={`${en}, ${WEATHER[en] ?? 22} degrees`}
              onPress={() => setPick(en)}
              style={[styles.city, on && styles.cityOn]}>
              {on ? <Tika size={6} /> : null}
              <View style={styles.flex}>
                <AppText size={15} weight="bold">
                  {en}
                </AppText>
                <AppText font="neBody" size={12.5} lineHeight={16} color={colors.muted}>
                  {ne}
                </AppText>
              </View>
              <Icon name="sun-03" size={14} color={colors.marigoldDeep} strokeWidth={1.8} />
              <AppText size={12.5} weight="semibold" color={colors.muted}>{`${WEATHER[en] ?? 22}°`}</AppText>
            </Pressable>
          );
        })}
      </View>
      <View style={styles.note}>
        <Icon name="information-circle" size={15} color={colors.muted} strokeWidth={1.7} />
        <AppText size={13} lineHeight={18} color={colors.muted} style={styles.flex}>
          {`Changing the city changes which vendors and what weather we show. Your ${datesWord(kind)} stay the same.`}
        </AppText>
      </View>
    </Sheet>
  );
}

/** Where the couple is planning from (Settings). */
export function CountrySheet({ onClose }: { onClose: () => void }) {
  const { abroad, livesIn, update } = usePlanner();
  const [pick, setPick] = useState(abroad ? livesIn : 'Nepal');
  return (
    <Sheet
      visible
      onClose={onClose}
      ne="कहाँबाट?"
      title="Planning from"
      sub="We’ll show times in Nepal time and yours"
      footer={
        <PrimaryButton
          label="Save"
          onPress={() => {
            update(pick === 'Nepal' ? { abroad: false } : { abroad: true, livesIn: pick });
            onClose();
          }}
          style={styles.flex}
        />
      }>
      <View style={styles.chips}>
        {['Nepal', ...COUNTRIES].map((c) => (
          <Chip key={c} label={c} selected={pick === c} height={40} size={14} onPress={() => setPick(c)} />
        ))}
      </View>
    </Sheet>
  );
}

function SheetRow({ icon, label, value, onPress }: { icon: IconName; label: string; value: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${value}`} onPress={onPress} style={({ pressed }) => [styles.whiteRow, pressed && { opacity: 0.8 }]}>
      <View style={styles.well}>
        <Icon name={icon} size={18} color={colors.sindoor} strokeWidth={1.7} />
      </View>
      <AppText size={15} weight="semibold" style={styles.flex}>
        {label}
      </AppText>
      <AppText size={14} color={colors.muted}>
        {value}
      </AppText>
      <Icon name="arrow-right-01" size={16} color={colors.muted} strokeWidth={2} />
    </Pressable>
  );
}

function Label({ icon, children, note }: { icon: IconName; children: string; note?: string }) {
  return (
    <View style={styles.label}>
      <Icon name={icon} size={16} color={colors.sindoor} strokeWidth={1.8} />
      <AppText size={14} weight="semibold">
        {children}
      </AppText>
      {note ? (
        <AppText size={13} color={colors.muted}>
          {`· ${note}`}
        </AppText>
      ) : null}
    </View>
  );
}

/**
 * The plan's details from onboarding, all in one place: city, dates, guests, budget and what's
 * still to book. Mala and every vendor list read these.
 */
export function DetailsSheet({ onClose, onCity }: { onClose: () => void; onCity: () => void }) {
  const p = usePlanner();
  const [guests, setGuests] = useState(p.guests);
  const [budget, setBudget] = useState<BudgetId>(p.budget);
  const [needs, setNeeds] = useState<CategoryId[]>(p.needs);
  const toggle = (id: CategoryId) => setNeeds((n) => (n.includes(id) ? n.filter((x) => x !== id) : [...n, id]));

  return (
    <Sheet
      visible
      onClose={onClose}
      ne={p.kind === 'wedding' ? 'हाम्रो बिहे' : getEvent(p.kind).ne}
      title={`Your ${getEvent(p.kind).label.toLowerCase()}`}
      sub="Mala and every vendor list use these"
      footer={
        <PrimaryButton
          label="Save"
          onPress={() => {
            p.update({ guests, budget, needs });
            onClose();
            p.showToast({ text: 'Saved. Mala will use these from now on.', icon: 'tick-02' });
          }}
          style={styles.flex}
        />
      }>
      <SheetRow icon="location-01" label="City" value={p.city} onPress={onCity} />
      <SheetRow
        icon="calendar-heart"
        label={datesTitle(p.kind)}
        value={p.laganDates.length ? datesSummary(p.laganDates).replace(/, /g, ' · ') : 'Add dates'}
        onPress={() => {
          onClose();
          router.push('/lagan');
        }}
      />

      <Label icon="user-group">Guests</Label>
      <View style={styles.stepperCard}>
        <Stepper value={guests} onChange={setGuests} label="Guests" big />
      </View>

      <Label icon="wallet-01" note="in rupees">
        Budget
      </Label>
      <View style={styles.grid3}>
        {budgetsFor(p.kind).map((b) => (
          <Chip key={b.id} label={b.id === 'unsure' ? 'Not sure' : b.label} selected={budget === b.id} full height={40} size={13.5} onPress={() => setBudget(b.id)} style={styles.third} />
        ))}
      </View>

      <Label icon="task-done-01">Still to book</Label>
      <View style={styles.chips}>
        {CATEGORIES.map((c) => (
          <Chip key={c.id} label={c.label} selected={needs.includes(c.id)} height={38} size={14} onPress={() => toggle(c.id)} />
        ))}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  cityGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  city: {
    width: '48.5%',
    minHeight: 58,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: colors.unselectedBorder,
    borderRadius: radius.md,
    backgroundColor: colors.unselectedBg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  cityOn: { borderWidth: 1.5, borderColor: colors.sindoor, backgroundColor: colors.white },
  note: { marginTop: 14, flexDirection: 'row', gap: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  whiteRow: {
    minHeight: 56,
    marginBottom: 8,
    paddingHorizontal: 14,
    borderRadius: radius.md,
    backgroundColor: colors.white,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  well: { width: 34, height: 34, borderRadius: 11, backgroundColor: colors.lokta, alignItems: 'center', justifyContent: 'center' },
  label: { marginTop: 14, marginBottom: 8, flexDirection: 'row', alignItems: 'center', gap: 7 },
  stepperCard: { padding: 8, borderRadius: radius.md, backgroundColor: colors.white },
  grid3: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  third: { flexBasis: '31%', flexGrow: 1 },
});
