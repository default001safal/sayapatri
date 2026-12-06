import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { PrimaryButton, SecondaryButton } from '@/components/buttons';
import { Segmented, Toggle } from '@/components/controls';
import { TextField } from '@/components/fields';
import { Icon } from '@/components/Icon';
import { PackageCard, unitLabel } from '@/components/listing';
import { Sheet, SheetLabel } from '@/components/sheet';
import { BackHeader } from '@/components/ui';
import { getCategory, type CategoryId } from '@/data/categories';
import { currencySymbol, money } from '@/data/world';
import { page } from '@/lib/web';
import { LIMITS, planNow } from '@/lib/launch';
import { fromLabel, packageFor, packageTotal, useBusiness, type PriceItem, type PriceUnit, type VendorPackage } from '@/store/business';
import { colors, fonts, layout, radius } from '@/theme/tokens';

const MAX_PACKAGES = 4;
const UNITS: { value: PriceUnit; label: string }[] = [
  { value: 'plate', label: 'Per plate' },
  { value: 'piece', label: 'Per piece' },
  { value: 'event', label: 'Per event' },
];
/** Per plate for food, per piece for cards and gifts, else per wedding: the units that fit what you do. */
const unitsFor = (category: CategoryId, current?: PriceUnit) => {
  const usual = getCategory(category).unit;
  return UNITS.filter((u) => u.value === 'event' || u.value === usual || u.value === current);
};
const amountOf = (t: string) => parseInt(t.replace(/\D/g, ''), 10) || 0;

/** Packages couples choose between, and extras on top. Couples see all of it upfront. */
export default function PricesScreen() {
  const b = useBusiness();
  const [editing, setEditing] = useState<VendorPackage | 'new' | null>(null);
  const [extra, setExtra] = useState<PriceItem | 'new' | null>(null);
  const example = packageFor(b.packages);
  const guests = 300;

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <View style={[styles.head, page]}>
        <BackHeader title="Packages and prices" ne="प्याकेज र रेट" sub="Couples see these upfront" />
      </View>
      <ScrollView contentContainerStyle={[styles.content, page]} showsVerticalScrollIndicator={false}>
        <AppText size={16} weight="bold" style={styles.section}>
          Packages
        </AppText>
        <AppText size={13.5} lineHeight={19} color={colors.muted}>
          {`Offer up to ${MAX_PACKAGES} tiers. Couples pick one when they ask for your date, and your quote starts from it.`}
        </AppText>
        <View style={styles.well}>
          {b.packages.map((p) => (
            <PackageCard key={p.id} pkg={p} onPress={() => setEditing(p)} />
          ))}
          {b.packages.length < Math.min(MAX_PACKAGES, LIMITS[planNow(b.plan, b.planUntil)].packages) ? (
            <Pressable accessibilityRole="button" onPress={() => setEditing('new')} style={styles.add}>
              <Icon name="add-01" size={18} color={colors.sindoor} strokeWidth={2} />
              <AppText size={14.5} weight="semibold">
                {b.packages.length ? 'Add a package' : 'Add your first package'}
              </AppText>
            </Pressable>
          ) : b.packages.length < MAX_PACKAGES ? (
            <Pressable accessibilityRole="button" onPress={() => router.push('/plan')} style={styles.add}>
              <Icon name="wallet-01" size={18} color={colors.sindoor} strokeWidth={2} />
              <AppText size={14.5} weight="semibold">
                {`Free holds ${LIMITS.free.packages} packages. More with Pro`}
              </AppText>
            </Pressable>
          ) : null}
        </View>

        <AppText size={16} weight="bold" style={styles.section}>
          {b.packages.length ? 'Extras' : 'Prices'}
        </AppText>
        <AppText size={13.5} lineHeight={19} color={colors.muted}>
          {b.packages.length ? 'Things couples can add to any package, like a mandap or an extra hour.' : 'With no packages, these prices are what couples see.'}
        </AppText>
        <View style={styles.well}>
          {b.prices.map((p) => (
            <Pressable key={p.id} accessibilityRole="button" accessibilityLabel={`${p.label}, ${money(p.amount, b.currency)} ${unitLabel(p.unit)}. Edit`} onPress={() => setExtra(p)} style={({ pressed }) => [styles.extra, pressed && { opacity: 0.85 }]}>
              <View style={styles.flex}>
                <AppText size={15} weight="bold">
                  {p.label}
                </AppText>
                {p.note ? (
                  <AppText size={12.5} color={colors.muted}>
                    {p.note}
                  </AppText>
                ) : null}
              </View>
              <View style={styles.right}>
                <AppText size={15.5} weight="bold">
                  {money(p.amount, b.currency)}
                </AppText>
                <AppText size={12} color={colors.muted}>
                  {unitLabel(p.unit)}
                </AppText>
              </View>
            </Pressable>
          ))}
          <Pressable accessibilityRole="button" onPress={() => setExtra('new')} style={styles.add}>
            <Icon name="add-01" size={18} color={colors.sindoor} strokeWidth={2} />
            <AppText size={14.5} weight="semibold">
              {b.packages.length ? 'Add an extra' : 'Add a price'}
            </AppText>
          </Pressable>
        </View>

        <AppText size={16} weight="bold" style={styles.section}>
          What couples will see
        </AppText>
        <View style={styles.seeCard}>
          <View style={styles.seeRow}>
            <AppText size={14} color={colors.muted}>
              On your card
            </AppText>
            <AppText size={14} weight="bold">
              {fromLabel(b.packages, b.prices, b.currency)}
            </AppText>
          </View>
          {example ? (
            <View style={[styles.seeRow, styles.rule]}>
              <AppText size={14} color={colors.muted}>{`${example.name}, ${guests} guests`}</AppText>
              <AppText size={14} weight="bold">{`≈\u00A0${money(packageTotal(example, guests), b.currency)}`}</AppText>
            </View>
          ) : null}
        </View>
        <View style={styles.note}>
          <Icon name="information-circle" size={16} color={colors.muted} strokeWidth={1.7} />
          <AppText size={13} lineHeight={18} color={colors.muted} style={styles.flex}>
            Changes show to couples straight away. Quotes you’ve already sent keep their price.
          </AppText>
        </View>
      </ScrollView>

      {editing ? <PackageSheet pkg={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} /> : null}
      {extra ? <ExtraSheet item={extra === 'new' ? undefined : extra} onClose={() => setExtra(null)} /> : null}
    </SafeAreaView>
  );
}

/** Add or change a package: its name, price, what it includes, and whether it's your most booked. */
function PackageSheet({ pkg, onClose }: { pkg?: VendorPackage; onClose: () => void }) {
  const b = useBusiness();
  const unit = getCategory(b.category).unit;
  const [name, setName] = useState(pkg?.name ?? '');
  const [price, setPrice] = useState(pkg ? String(pkg.price) : '');
  const [per, setPer] = useState<PriceUnit>(pkg?.unit ?? unit);
  const [includes, setIncludes] = useState<string[]>(pkg?.includes.length ? pkg.includes : ['', '']);
  const [popular, setPopular] = useState(Boolean(pkg?.popular));
  const lines = includes.map((l) => l.trim()).filter(Boolean);
  const ok = name.trim() && amountOf(price) > 0 && lines.length > 0;

  const save = () => {
    b.savePackage({ id: pkg?.id ?? `pkg-${Date.now().toString(36)}`, name: name.trim(), price: amountOf(price), unit: per, includes: lines, popular });
    b.showToast({ text: `${name.trim()} saved. Couples see it now.`, icon: 'tick-02' });
    onClose();
  };

  return (
    <Sheet
      visible
      onClose={onClose}
      ne="प्याकेज"
      title={pkg ? `Edit ${pkg.name}` : 'New package'}
      sub="A name, a price and what’s included"
      footer={
        <>
          {pkg ? (
            <SecondaryButton
              label="Remove"
              onPress={() => {
                b.removePackage(pkg.id);
                b.showToast({ text: `${pkg.name} removed.`, icon: 'delete-02' });
                onClose();
              }}
            />
          ) : null}
          <PrimaryButton label="Save package" disabled={!ok} onPress={save} style={styles.flex} />
        </>
      }>
      <TextField label="Name" value={name} onChangeText={setName} placeholder="e.g. Classic" />
      <SheetLabel>Price</SheetLabel>
      <View style={styles.priceRow}>
        <View style={styles.rs}>
          <AppText size={16} weight="semibold" color={colors.muted}>
            {currencySymbol(b.currency)}
          </AppText>
        </View>
        <TextInput value={price} onChangeText={(t) => setPrice(t.replace(/\D/g, ''))} keyboardType="number-pad" placeholder="1800" placeholderTextColor={colors.placeholder} accessibilityLabel={`Price in ${b.currency}`} style={[styles.input, styles.flex]} />
      </View>
      <Segmented options={unitsFor(b.category, pkg?.unit)} value={per} onChange={setPer} style={styles.segmented} />
      <SheetLabel>What’s included</SheetLabel>
      {includes.map((line, i) => (
        <View key={i} style={styles.includeRow}>
          <Icon name="tick-02" size={16} color={colors.green} strokeWidth={2.2} />
          <TextInput
            value={line}
            onChangeText={(t) => setIncludes((l) => l.map((x, j) => (j === i ? t : x)))}
            placeholder={i === 0 ? 'e.g. Lawn and covered hall' : 'Another thing that’s included'}
            placeholderTextColor={colors.placeholder}
            accessibilityLabel={`Included, line ${i + 1}`}
            style={[styles.input, styles.flex]}
          />
          {includes.length > 1 ? (
            <Pressable accessibilityRole="button" accessibilityLabel={`Remove line ${i + 1}`} onPress={() => setIncludes((l) => l.filter((_, j) => j !== i))} hitSlop={8}>
              <Icon name="cancel-01" size={18} color={colors.muted} strokeWidth={1.8} />
            </Pressable>
          ) : null}
        </View>
      ))}
      {includes.length < 6 ? (
        <Pressable accessibilityRole="button" onPress={() => setIncludes((l) => [...l, ''])} style={styles.addLine}>
          <Icon name="add-01" size={18} color={colors.sindoor} strokeWidth={2} />
          <AppText size={14.5} weight="semibold">
            Add a line
          </AppText>
        </Pressable>
      ) : null}
      <View style={styles.toggleRow}>
        <View style={styles.flex}>
          <AppText size={15} weight="semibold">
            Most booked
          </AppText>
          <AppText size={12.5} color={colors.muted}>
            Shown first, with a tag. Only one package can have it.
          </AppText>
        </View>
        <Toggle label="Most booked" value={popular} onChange={() => setPopular(!popular)} />
      </View>
    </Sheet>
  );
}

/** Add or change an extra (or a plain price when you offer no packages). */
function ExtraSheet({ item, onClose }: { item?: PriceItem; onClose: () => void }) {
  const b = useBusiness();
  const [label, setLabel] = useState(item?.label ?? '');
  const [amount, setAmount] = useState(item ? String(item.amount) : '');
  const [unit, setUnit] = useState<PriceUnit>(item?.unit ?? 'event');
  const [note, setNote] = useState(item?.note ?? '');
  const ok = label.trim() && amountOf(amount) > 0;
  return (
    <Sheet
      visible
      onClose={onClose}
      ne="थप"
      title={item ? `Edit ${item.label}` : b.packages.length ? 'New extra' : 'New price'}
      footer={
        <>
          {item ? (
            <SecondaryButton
              label="Remove"
              onPress={() => {
                b.removePrice(item.id);
                onClose();
              }}
            />
          ) : null}
          <PrimaryButton
            label="Save"
            disabled={!ok}
            onPress={() => {
              b.savePrice({ id: item?.id ?? `p-${Date.now().toString(36)}`, label: label.trim(), amount: amountOf(amount), unit, note: note.trim() || undefined });
              onClose();
            }}
            style={styles.flex}
          />
        </>
      }>
      <TextField label="What it is" value={label} onChangeText={setLabel} placeholder="e.g. Mandap setup" />
      <SheetLabel>Price</SheetLabel>
      <View style={styles.priceRow}>
        <View style={styles.rs}>
          <AppText size={16} weight="semibold" color={colors.muted}>
            {currencySymbol(b.currency)}
          </AppText>
        </View>
        <TextInput value={amount} onChangeText={(t) => setAmount(t.replace(/\D/g, ''))} keyboardType="number-pad" placeholder="35000" placeholderTextColor={colors.placeholder} accessibilityLabel={`Price in ${b.currency}`} style={[styles.input, styles.flex]} />
      </View>
      <Segmented options={unitsFor(b.category, item?.unit)} value={unit} onChange={setUnit} style={styles.segmented} />
      <TextField label="Note" value={note} onChangeText={setNote} placeholder="e.g. Free with 250+ guests" style={styles.field} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  screen: { flex: 1, backgroundColor: colors.canvas },
  head: { paddingHorizontal: layout.gutter },
  content: { paddingHorizontal: layout.gutter, paddingBottom: 40 },
  section: { marginTop: 18, marginBottom: 2 },
  well: { marginTop: 10, padding: 10, borderRadius: radius.xl, backgroundColor: colors.fill, gap: 8 },
  add: { height: 48, borderRadius: radius.md, borderWidth: 1.2, borderStyle: 'dashed', borderColor: colors.paperDash, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  extra: { padding: 14, borderRadius: radius.lg, backgroundColor: colors.white, flexDirection: 'row', alignItems: 'center', gap: 10 },
  right: { alignItems: 'flex-end' },
  seeCard: { marginTop: 8, paddingHorizontal: 14, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line },
  seeRow: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  rule: { borderTopWidth: 1, borderTopColor: colors.lineSoft },
  note: { marginTop: 12, flexDirection: 'row', gap: 8 },
  priceRow: { flexDirection: 'row', gap: 8 },
  rs: { width: 52, height: 52, borderRadius: radius.md, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.lineStrong, alignItems: 'center', justifyContent: 'center' },
  input: { height: 52, paddingHorizontal: 14, borderWidth: 1, borderColor: colors.lineStrong, borderRadius: radius.md, backgroundColor: colors.white, color: colors.ink, fontFamily: fonts.body.regular, fontSize: 16, outlineWidth: 0 },
  segmented: { marginTop: 10 },
  includeRow: { marginBottom: 8, flexDirection: 'row', alignItems: 'center', gap: 10 },
  addLine: { height: 44, flexDirection: 'row', alignItems: 'center', gap: 6 },
  toggleRow: { marginTop: 14, padding: 14, borderRadius: radius.lg, backgroundColor: colors.white, flexDirection: 'row', alignItems: 'center', gap: 12 },
  field: { marginTop: 14 },
});
