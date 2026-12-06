/**
 * Celebrations and places: the pickers for a country and a city abroad, a Gregorian date sheet for
 * a celebration abroad, the sheet that edits one celebration, and the list of them used in
 * onboarding and on the "Your celebrations" screen.
 */
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Chip, PrimaryButton, TextButton } from '@/components/buttons';
import { Stepper } from '@/components/controls';
import { Tika } from '@/components/decor';
import { Icon } from '@/components/Icon';
import { Sheet, SheetLabel } from '@/components/sheet';
import { CITIES } from '@/data/places';
import { celebrationLabel } from '@/data/celebrations';
import { ABROAD, ALL_COUNTRIES, CEREMONIES_ABROAD, CELEBRATION_KINDS, countryByCode, currencyFor, kindLabel, kindNe, type CelebrationKind } from '@/data/world';
import { adChipLabel, adLongLabel, dateLabel, datesSentence, fromAD, toAD, toKey, todayBs, type DateKey } from '@/lib/bs-calendar';
import { placeLine } from '@/lib/place';
import { usePlanner, type Celebration } from '@/store/planner';
import { colors, radius } from '@/theme/tokens';
import { datesWord } from '@/data/events';

// ---------------------------------------------------------------------------------------------
// Small pieces
// ---------------------------------------------------------------------------------------------

/** "US", "NP": a quiet country tag, the way the designs show it. */
export function CountryTag({ code }: { code: string }) {
  return (
    <View style={styles.tag} accessible={false}>
      <AppText size={10.5} weight="bold" color={colors.muted} style={styles.tagText}>
        {code}
      </AppText>
    </View>
  );
}

/** A row with a label on the left and a value that opens a picker. */
export function PickRow({ label, value, code, onPress, first }: { label: string; value: string; code?: string; onPress: () => void; first?: boolean }) {
  return (
    // The whole row opens the picker, not just the value on the right.
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value}. Change`}
      onPress={onPress}
      style={[styles.pickRow, !first && styles.pickRowTop]}>
      <AppText size={14} color={colors.muted}>
        {label}
      </AppText>
      <View style={styles.pickValue}>
        {code ? <CountryTag code={code} /> : null}
        <AppText size={15} weight="bold" numberOfLines={1} style={styles.shrink}>
          {value}
        </AppText>
        <Icon name="arrow-down-01" size={16} strokeWidth={2} />
      </View>
    </Pressable>
  );
}

/** When a celebration happens: its own date, or the lagan dates for the wedding at home. */
export function whenLabel(c: Celebration, laganDates: DateKey[]): string {
  if (c.dateKey) return c.country === 'NP' ? dateLabel(c.dateKey) : adLongLabel(c.dateKey);
  const word = usePlanner.getState().kind === 'wedding' ? 'lagan dates' : 'saait';
  if (!laganDates.length) return `On your ${word}`;
  return laganDates.length === 1 ? dateLabel(laganDates[0]) : `${laganDates.length} ${usePlanner.getState().kind === 'wedding' ? 'lagan dates' : 'saait dates'}`;
}

// ---------------------------------------------------------------------------------------------
// Pickers
// ---------------------------------------------------------------------------------------------

export function CountrySheet({ value, onPick, onClose, includeNepal = true }: { value: string; onPick: (code: string) => void; onClose: () => void; includeNepal?: boolean }) {
  const list = includeNepal ? ALL_COUNTRIES : ABROAD;
  return (
    <Sheet visible onClose={onClose} ne="देश" title="Which country?" sub="Where Nepali vendors are listed so far. Yours missing? Tell us from Help.">
      <View style={styles.list}>
        {list.map((c) => (
          <Pressable
            key={c.code}
            accessibilityRole="radio"
            aria-checked={c.code === value}
            onPress={() => {
              onPick(c.code);
              onClose();
            }}
            style={[styles.option, c.code === value && styles.optionOn]}>
            <CountryTag code={c.code} />
            <AppText size={15} weight={c.code === value ? 'bold' : 'medium'} style={styles.flex}>
              {c.name}
            </AppText>
            <AppText size={13} color={colors.muted}>
              {c.currency}
            </AppText>
          </Pressable>
        ))}
      </View>
    </Sheet>
  );
}

/** The cities the home-city grid shows as tiles; its "Another city" sheet lists the rest. */
/** The ten cities Sayapatri opens in come first, as tiles; the rest are under Another city. */
export const GRID_CITIES = CITIES.slice(0, 10).map(([en]) => en);

export function CitySheetFor({ country, value, onPick, onClose, exclude = [] }: { country: string; value: string; onPick: (city: string) => void; onClose: () => void; exclude?: string[] }) {
  const cities = (country === 'NP' ? CITIES.map(([en]) => en) : countryByCode(country).metros).filter((c) => !exclude.includes(c));
  return (
    <Sheet visible onClose={onClose} ne="सहर" title={country === 'NP' ? 'Which city?' : `Where in ${countryByCode(country).name}?`} sub={country === 'NP' ? undefined : 'Vendors list the area they work in. Pick the nearest.'}>
      <View style={styles.grid}>
        {cities.map((city) => (
          <Chip
            key={city}
            label={city}
            selected={city === value}
            onPress={() => {
              onPick(city);
              onClose();
            }}
          />
        ))}
      </View>
    </Sheet>
  );
}

const AD_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** A Gregorian month calendar, for a celebration abroad. Picks are kept as BS keys like every other date. */
export function AdDateSheet({ value, onPick, onClose, title = 'Which day?' }: { value?: DateKey; onPick: (key: DateKey) => void; onClose: () => void; title?: string }) {
  const start = value ? toAD({ year: Number(value.slice(0, 4)), month: Number(value.slice(5, 7)), day: Number(value.slice(8, 10)) }) : toAD(todayBs());
  const [cursor, setCursor] = useState({ y: start.getFullYear(), m: start.getMonth() });
  const first = new Date(cursor.y, cursor.m, 1);
  const days = new Date(cursor.y, cursor.m + 1, 0).getDate();
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const cells: (number | null)[] = [...Array(first.getDay()).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  const move = (delta: number) => setCursor((c) => ({ y: c.y + Math.floor((c.m + delta) / 12), m: (((c.m + delta) % 12) + 12) % 12 }));
  return (
    <Sheet visible onClose={onClose} ne="मिति" title={title} sub={value ? adLongLabel(value) : 'Dates where you live, as you’d write them.'}>
      <View style={styles.monthHead}>
        <Pressable accessibilityRole="button" accessibilityLabel="Previous month" onPress={() => move(-1)} style={styles.monthBtn}>
          <Icon name="arrow-left-01" size={20} strokeWidth={1.8} />
        </Pressable>
        <AppText size={16} weight="bold">{`${AD_MONTHS[cursor.m]} ${cursor.y}`}</AppText>
        <Pressable accessibilityRole="button" accessibilityLabel="Next month" onPress={() => move(1)} style={styles.monthBtn}>
          <Icon name="arrow-right-01" size={20} strokeWidth={1.8} />
        </Pressable>
      </View>
      <View style={styles.week}>
        {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
          <AppText key={i} size={12} weight="bold" color={colors.muted} align="center" style={styles.cell}>
            {d}
          </AppText>
        ))}
      </View>
      <View style={styles.days}>
        {cells.map((d, i) => {
          if (d === null) return <View key={`e${i}`} style={styles.cell} />;
          const date = new Date(cursor.y, cursor.m, d);
          const key = toKey(fromAD(date));
          const past = date < today;
          const on = key === value;
          return (
            <Pressable
              key={key}
              accessibilityRole="button"
              aria-selected={on} aria-disabled={past}
              accessibilityLabel={adLongLabel(key)}
              disabled={past}
              onPress={() => {
                onPick(key);
                onClose();
              }}
              style={[styles.cell, styles.day, on && styles.dayOn]}>
              <AppText size={15} weight={on ? 'bold' : 'medium'} color={on ? colors.white : past ? colors.lineStrong : colors.ink}>
                {d}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </Sheet>
  );
}

// ---------------------------------------------------------------------------------------------
// One celebration
// ---------------------------------------------------------------------------------------------

export function CelebrationSheet({ id, onClose }: { id: string; onClose: () => void }) {
  const c = usePlanner((s) => s.celebrations.find((x) => x.id === id));
  const count = usePlanner((s) => s.celebrations.length);
  const laganDates = usePlanner((s) => s.laganDates);
  const update = usePlanner((s) => s.updateCelebration);
  const remove = usePlanner((s) => s.removeCelebration);
  const [picker, setPicker] = useState<'country' | 'city' | 'date' | null>(null);
  const kind = usePlanner((s) => s.kind);
  if (!c) return null;
  const atHome = c.country === 'NP';
  return (
    <>
      <Sheet
        visible={picker === null}
        onClose={onClose}
        ne={kindNe(c.kind)}
        title={celebrationLabel(c, kind)}
        sub={placeLine(c.country, c.city)}
        footer={<PrimaryButton label="Done" onPress={onClose} style={styles.flex} />}>
        <SheetLabel>What it is</SheetLabel>
        <View style={styles.grid}>
          {CELEBRATION_KINDS.map((k) => (
            <Chip key={k.id} label={k.label} selected={c.kind === k.id} height={38} size={14} onPress={() => update(c.id, { kind: k.id })} />
          ))}
        </View>

        <SheetLabel>Where</SheetLabel>
        <View style={styles.card}>
          {CEREMONIES_ABROAD ? <PickRow first label="Country" value={countryByCode(c.country).name} code={c.country} onPress={() => setPicker('country')} /> : null}
          <PickRow label="City" value={c.city} onPress={() => setPicker('city')} />
        </View>

        <SheetLabel>When</SheetLabel>
        <View style={styles.card}>
          {atHome && !c.dateKey ? (
            <View style={styles.pickRow}>
              <AppText size={14} color={colors.muted} style={styles.flex}>
                {laganDates.length ? `On your pandit’s ${datesWord(usePlanner.getState().kind)}: ${datesSentence(laganDates)}` : `Your pandit’s ${datesWord(usePlanner.getState().kind)}, added next`}
              </AppText>
              <TextButton label="Own date" size={14} color={colors.sindoor} onPress={() => setPicker('date')} />
            </View>
          ) : (
            <PickRow first label="Date" value={c.dateKey ? whenLabel(c, laganDates) : 'Pick a day'} onPress={() => setPicker('date')} />
          )}
          {atHome && c.dateKey ? (
            <TextButton label={`Use the ${datesWord(usePlanner.getState().kind)} instead`} size={14} color={colors.sindoor} onPress={() => update(c.id, { dateKey: undefined })} />
          ) : null}
        </View>

        <SheetLabel>Guests</SheetLabel>
        <Stepper label="Guests" value={c.guests ?? 300} step={10} min={10} max={3000} onChange={(n) => update(c.id, { guests: n })} />

        <AppText size={13} lineHeight={18} color={colors.muted} style={styles.note}>
          {`Prices for this one are shown in ${currencyFor(c.country)}.`}
        </AppText>
        {count > 1 ? (
          <TextButton
            label={`Remove the ${celebrationLabel(c, kind).toLowerCase()}`}
            size={14}
            color={colors.muted}
            onPress={() => {
              remove(c.id);
              onClose();
            }}
          />
        ) : null}
      </Sheet>
      {picker === 'country' ? (
        <CountrySheet
          value={c.country}
          onPick={(code) => update(c.id, { country: code, city: code === 'NP' ? 'Kathmandu' : countryByCode(code).metros[0] ?? '', dateKey: code === 'NP' ? undefined : c.dateKey })}
          onClose={() => setPicker(null)}
        />
      ) : null}
      {picker === 'city' ? <CitySheetFor country={c.country} value={c.city} onPick={(city) => update(c.id, { city })} onClose={() => setPicker(null)} /> : null}
      {picker === 'date' ? <AdDateSheet value={c.dateKey} onPick={(key) => update(c.id, { dateKey: key })} onClose={() => setPicker(null)} title={`When is the ${celebrationLabel(c, kind).toLowerCase()}?`} /> : null}
    </>
  );
}

// ---------------------------------------------------------------------------------------------
// The list
// ---------------------------------------------------------------------------------------------

const ADDABLE: CelebrationKind[] = ['mehendi', 'haldi', 'sangeet', 'reception', 'party'];

/** Every celebration as a card (tap to edit), and chips to add another. */
export function CelebrationList() {
  const celebrations = usePlanner((s) => s.celebrations);
  const kind = usePlanner((s) => s.kind);
  const laganDates = usePlanner((s) => s.laganDates);
  const add = usePlanner((s) => s.addCelebration);
  const [editing, setEditing] = useState<string | null>(null);
  return (
    <View style={styles.listWrap}>
      {celebrations.map((c) => {
        const missingDate = c.country !== 'NP' && !c.dateKey;
        return (
          <Pressable
            key={c.id}
            accessibilityRole="button"
            accessibilityLabel={`${celebrationLabel(c, kind)}, ${placeLine(c.country, c.city)}, ${whenLabel(c, laganDates)}. Edit`}
            onPress={() => setEditing(c.id)}
            style={({ pressed }) => [styles.event, pressed && { opacity: 0.85 }]}>
            <View style={styles.eventTop}>
              <View style={styles.well}>
                <Icon name={c.country === 'NP' ? 'diyo' : 'globe-02'} size={21} color={colors.sindoor} strokeWidth={1.6} />
              </View>
              <View style={styles.flex}>
                <AppText size={16} weight="bold">
                  {celebrationLabel(c, kind)}{' '}
                  <AppText font="neBody" size={14} color={colors.muted}>
                    {kindNe(c.kind)}
                  </AppText>
                </AppText>
                <View style={styles.inline}>
                  <CountryTag code={c.country} />
                  <AppText size={13.5} color={colors.muted} numberOfLines={1} style={styles.shrink}>
                    {c.city}
                  </AppText>
                </View>
              </View>
              <Icon name="arrow-right-01" size={20} strokeWidth={1.8} />
            </View>
            <View style={styles.badges}>
              <Badge text={missingDate ? 'Add the date' : whenLabel(c, laganDates)} tone={missingDate ? 'warn' : 'plain'} />
              {c.country === 'NP' && !c.dateKey ? <Badge text={kind === 'wedding' ? 'Lagan from your pandit' : 'Saait from your pandit'} tone="good" /> : null}
              {c.guests ? <Badge text={`${c.guests} guests`} tone="plain" /> : null}
              <Badge text={`Prices in ${currencyFor(c.country) === 'NPR' ? 'Rs' : currencyFor(c.country)}`} tone="plain" />
            </View>
          </Pressable>
        );
      })}
      <AppText size={14} weight="bold" style={styles.addLabel}>
        Add another
      </AppText>
      <View style={styles.grid}>
        {(kind === 'wedding' ? ADDABLE : (['party'] as CelebrationKind[])).map((k) => (
          <Chip key={k} label={`+ ${kindLabel(k)}`} selected={false} tika={false} height={38} size={14} onPress={() => add(k)} />
        ))}
      </View>
      {editing ? <CelebrationSheet id={editing} onClose={() => setEditing(null)} /> : null}
    </View>
  );
}

function Badge({ text, tone }: { text: string; tone: 'plain' | 'good' | 'warn' }) {
  const bg = tone === 'good' ? colors.greenBg : tone === 'warn' ? colors.tint : colors.bookedBg;
  const fg = tone === 'good' ? colors.green : tone === 'warn' ? '#8A4B0F' : colors.ink;
  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <AppText size={12} weight="bold" color={fg}>
        {text}
      </AppText>
    </View>
  );
}

/** The Nepal city grid for the wedding at home (onboarding and settings). */
/**
 * The eight cities most weddings are in, and a last tile for anywhere else (the other cities, in a
 * sheet). A city picked from the sheet shows on that tile, so the choice is always on screen.
 */
export function HomeCityGrid({ value, onPick, onMore }: { value: string; onPick: (city: string) => void; onMore?: () => void }) {
  const top = CITIES.filter(([en]) => GRID_CITIES.includes(en));
  const elsewhere = value && !top.some(([en]) => en === value) ? CITIES.find(([en]) => en === value) : undefined;
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Cities" style={styles.cityGrid}>
      {top.map(([en, ne]) => {
        const on = value === en;
        return (
          <Pressable
            key={en}
            accessibilityRole="radio"
            aria-checked={on}
            accessibilityLabel={en}
            onPress={() => onPick(en)}
            style={[styles.cityTile, on ? styles.cityOn : styles.cityOff]}>
            <View>
              <AppText size={15} weight="bold" lineHeight={18}>
                {en}
              </AppText>
              <AppText font="neBody" size={13} lineHeight={17} color={colors.muted}>
                {ne}
              </AppText>
            </View>
            {on ? <Tika size={9} /> : null}
          </Pressable>
        );
      })}
      {onMore ? (
        <Pressable
          accessibilityRole="radio"
          aria-checked={Boolean(elsewhere)}
          accessibilityLabel={elsewhere ? `${elsewhere[0]}. Change` : 'Another city'}
          onPress={onMore}
          style={[styles.cityTile, styles.cityWide, elsewhere ? styles.cityOn : styles.cityOff]}>
          {elsewhere ? (
            <View>
              <AppText size={15} weight="bold" lineHeight={18}>
                {elsewhere[0]}
              </AppText>
              <AppText font="neBody" size={13} lineHeight={17} color={colors.muted}>
                {elsewhere[1]}
              </AppText>
            </View>
          ) : (
            <AppText size={15} weight="semibold" color={colors.muted}>
              Another city
            </AppText>
          )}
          {elsewhere ? <Tika size={9} /> : <Icon name="arrow-down-01" size={16} color={colors.muted} strokeWidth={2} />}
        </Pressable>
      ) : null}
    </View>
  );
}

export { adChipLabel };

const styles = StyleSheet.create({
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  tag: { height: 20, minWidth: 26, paddingHorizontal: 5, borderRadius: 5, borderWidth: 1, borderColor: colors.unselectedBorder, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  tagText: { letterSpacing: 0.4 },
  pickRow: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  pickRowTop: { borderTopWidth: 1, borderTopColor: colors.lineSoft },
  pickValue: { height: 48, flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
  list: { gap: 6 },
  option: { minHeight: 52, paddingHorizontal: 14, borderRadius: radius.md, borderWidth: 1, borderColor: colors.unselectedBorder, backgroundColor: colors.unselectedBg, flexDirection: 'row', alignItems: 'center', gap: 12 },
  optionOn: { borderWidth: 1.5, borderColor: colors.sindoor, backgroundColor: colors.white },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  monthHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  monthBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  week: { flexDirection: 'row', marginTop: 6 },
  days: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, height: 44, alignItems: 'center', justifyContent: 'center' },
  day: { borderRadius: 22 },
  dayOn: { backgroundColor: colors.sindoor },
  card: { borderRadius: radius.lg, backgroundColor: colors.white, paddingHorizontal: 16, paddingVertical: 2 },
  note: { marginTop: 14 },
  listWrap: { marginTop: 18, gap: 10 },
  event: { borderRadius: radius.lg, backgroundColor: colors.white, paddingTop: 14, paddingBottom: 12, paddingLeft: 16, paddingRight: 14, gap: 10 },
  eventTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  well: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.lokta, alignItems: 'center', justifyContent: 'center' },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  badges: { borderTopWidth: 1, borderTopColor: colors.lineSoft, paddingTop: 10, flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  badge: { height: 24, paddingHorizontal: 8, borderRadius: 12, justifyContent: 'center' },
  addLabel: { marginTop: 6 },
  cityGrid: { marginTop: 10, flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  cityTile: { width: '47%', flexGrow: 1, height: 56, paddingHorizontal: 14, borderRadius: radius.md, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cityWide: { width: '100%' },
  cityOn: { borderWidth: 1.5, borderColor: colors.sindoor, backgroundColor: colors.white },
  cityOff: { borderWidth: 1, borderColor: colors.unselectedBorder, backgroundColor: colors.unselectedBg },
});
