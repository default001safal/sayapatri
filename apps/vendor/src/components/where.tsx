import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Chip } from '@/components/buttons';
import { Toggle } from '@/components/controls';
import { Tika } from '@/components/decor';
import { TextField } from '@/components/fields';
import { Icon } from '@/components/Icon';
import { Sheet } from '@/components/sheet';
import { AREAS, getCategory, LANGUAGES } from '@/data/categories';
import { ALL_COUNTRIES, countryByCode, currencyFor, SHIPPABLE, VENDORS_ABROAD, type Reach } from '@/data/world';
import { useBusiness } from '@/store/business';
import { colors, radius } from '@/theme/tokens';

/** "US" in a small box: which country, at a glance. */
function CountryTag({ code }: { code: string }) {
  return (
    <View style={styles.tag}>
      <AppText size={10.5} weight="bold" color={colors.muted}>
        {code}
      </AppText>
    </View>
  );
}

function CountrySheet({ value, onPick, onClose }: { value: string; onPick: (code: string) => void; onClose: () => void }) {
  return (
    <Sheet visible onClose={onClose} ne="देश" title="Which country?" sub="Where your business is. Couples abroad look for Nepali vendors near them.">
      <View style={styles.list}>
        {ALL_COUNTRIES.map((c) => (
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

/** How far a vendor goes, said the way it matters to them: at home, "abroad" means couples abroad; abroad, it means Nepal too. */
function reachOptions(country: string): { id: Reach; title: string; sub: string }[] {
  const home = country === 'NP';
  const name = countryByCode(country).name;
  const all: { id: Reach; title: string; sub: string }[] = [
    { id: 'local', title: 'Just my area', sub: home ? 'The city you picked (the valley counts as one)' : 'The metro you picked' },
    { id: 'country', title: `Anywhere in ${home ? 'Nepal' : name}`, sub: home ? 'Pokhara, Chitwan, Dharan: wherever the ceremony is' : `Any Nepali ceremony in ${name}` },
    { id: 'abroad', title: home ? 'I travel abroad too' : 'I travel, Nepal too', sub: home ? 'Families abroad can book you for their ceremony there' : 'For families whose big day is back home' },
  ];
  return all.filter((o) => VENDORS_ABROAD || o.id !== 'abroad');
}

/**
 * Where a business is and how far it goes: country, city or metro, neighbourhood, reach, shipping and
 * languages. Money follows the country (USD in the US). Used in sign-up and from Business.
 */
export function WhereForm() {
  const b = useBusiness();
  const [picker, setPicker] = useState(false);
  const home = b.country === 'NP';
  const areas = home ? AREAS : countryByCode(b.country).metros;
  const shippable = VENDORS_ABROAD && SHIPPABLE.includes(b.category);

  const setCountry = (code: string) => {
    if (code === b.country) return;
    const c = countryByCode(code);
    const currency = currencyFor(code);
    b.update({ country: code, currency, area: code === 'NP' ? 'Kathmandu' : (c.metros[0] ?? ''), place: '' });
    // Amounts stay as typed; only the currency changes, so prices already set need a look.
    if (currency !== b.currency && (b.packages.length || b.prices.length)) {
      b.showToast({ text: `Your prices are now in ${currency}. Check them in Packages and prices.`, icon: 'wallet-01' });
    }
  };

  return (
    <View>
      {/* Nepal only for now: the country and currency rows come back with vendors abroad. */}
      {VENDORS_ABROAD || !home ? (
        <View style={styles.card}>
          <Pressable accessibilityRole="button" accessibilityLabel={`Country: ${countryByCode(b.country).name}. Change`} onPress={() => setPicker(true)} style={styles.pickRow}>
            <AppText size={14} color={colors.muted}>
              Country
            </AppText>
            <View style={styles.pickValue}>
              <CountryTag code={b.country} />
              <AppText size={15} weight="bold">
                {countryByCode(b.country).name}
              </AppText>
              <Icon name="arrow-down-01" size={16} strokeWidth={2} />
            </View>
          </Pressable>
          <View style={[styles.pickRow, styles.rule]}>
            <AppText size={14} color={colors.muted}>
              Prices in
            </AppText>
            <AppText size={15} weight="bold">
              {b.currency}
            </AppText>
          </View>
        </View>
      ) : null}

      <AppText size={14} weight="semibold" style={styles.label}>
        {home ? 'City' : 'Metro'}
      </AppText>
      <View style={styles.chips}>
        {areas.map((a) => (
          <Chip key={a} label={a} selected={b.area === a} height={38} size={14} onPress={() => b.update({ area: a })} />
        ))}
      </View>
      <TextField label="Neighbourhood" value={b.place} onChangeText={(place) => b.update({ place })} placeholder={home ? 'e.g. Jhamsikhel, Lalitpur' : 'e.g. Irving, Texas'} style={styles.field} />

      <AppText size={14} weight="semibold" style={styles.label}>
        How far do you go?
      </AppText>
      <View accessibilityRole="radiogroup" accessibilityLabel="How far you go" style={styles.options}>
        {reachOptions(b.country).map((o) => {
          const on = b.reach === o.id;
          return (
            <Pressable
              key={o.id}
              accessibilityRole="radio"
              aria-checked={on}
              accessibilityLabel={`${o.title}. ${o.sub}`}
              onPress={() => b.update({ reach: o.id })}
              style={[styles.reach, on && styles.reachOn]}>
              <View style={styles.flex}>
                <AppText size={15} weight={on ? 'bold' : 'semibold'}>
                  {o.title}
                </AppText>
                <AppText size={12.5} lineHeight={17} color={colors.muted}>
                  {o.sub}
                </AppText>
              </View>
              {on ? <Tika size={9} /> : <View style={styles.ring} />}
            </Pressable>
          );
        })}
      </View>

      {shippable ? (
        <View style={styles.toggleRow}>
          <View style={styles.flex}>
            <AppText size={15} weight="semibold">
              {home ? 'I ship abroad' : 'I ship to other countries'}
            </AppText>
            <AppText size={12.5} lineHeight={17} color={colors.muted}>
              {`${getCategory(b.category).label} sent to couples wherever they live. They see you even when you’re far away.`}
            </AppText>
          </View>
          <Toggle label="I ship abroad" value={b.shipsAbroad} onChange={() => b.update({ shipsAbroad: !b.shipsAbroad })} />
        </View>
      ) : null}

      <AppText size={14} weight="semibold" style={styles.label}>
        Languages you speak
      </AppText>
      <View style={styles.chips}>
        {LANGUAGES.map((l) => {
          const on = b.languages.includes(l.id);
          return <Chip key={l.id} label={l.label} selected={on} height={38} size={14} onPress={() => b.update({ languages: on ? b.languages.filter((x) => x !== l.id) : [...b.languages, l.id] })} />;
        })}
      </View>
      {!home && b.languages.includes('ne') ? (
        <View style={styles.note}>
          <Icon name="information-circle" size={16} color={colors.muted} strokeWidth={1.6} />
          <AppText size={12.5} lineHeight={17} color={colors.muted} style={styles.flex}>
            Couples abroad see “Nepali-speaking” on your card.
          </AppText>
        </View>
      ) : null}

      {picker ? <CountrySheet value={b.country} onPick={setCountry} onClose={() => setPicker(false)} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  card: { marginTop: 16, paddingHorizontal: 14, borderRadius: radius.lg, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line },
  pickRow: { minHeight: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  pickValue: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rule: { borderTopWidth: 1, borderTopColor: colors.lineSoft },
  tag: { paddingHorizontal: 5, height: 18, borderRadius: 5, borderWidth: 1, borderColor: colors.lineStrong, alignItems: 'center', justifyContent: 'center' },
  label: { marginTop: 18, marginBottom: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  field: { marginTop: 14 },
  options: { gap: 8 },
  reach: {
    minHeight: 64,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.unselectedBorder,
    backgroundColor: colors.unselectedBg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  reachOn: { borderWidth: 1.5, borderColor: colors.sindoor, backgroundColor: colors.white },
  ring: { width: 18, height: 18, borderRadius: 9, borderWidth: 1.5, borderColor: colors.lineStrong },
  toggleRow: { marginTop: 14, padding: 14, borderRadius: radius.lg, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, flexDirection: 'row', alignItems: 'center', gap: 12 },
  note: { marginTop: 10, flexDirection: 'row', gap: 6 },
  list: { gap: 6 },
  option: { minHeight: 50, paddingHorizontal: 14, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, flexDirection: 'row', alignItems: 'center', gap: 10 },
  optionOn: { borderWidth: 1.5, borderColor: colors.sindoor, backgroundColor: colors.white },
});
