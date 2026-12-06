import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { AppText, NeWord } from '@/components/AppText';
import { PrimaryButton } from '@/components/buttons';
import { Stepper } from '@/components/controls';
import { Tika } from '@/components/decor';
import { Icon } from '@/components/Icon';
import { Sheet } from '@/components/sheet';
import { VendorPhoto } from '@/components/vendors';
import { fromLabel, getPackage, type Vendor, vendorCurrency } from '@/data/vendors';
import { availabilityFor } from '@/lib/availability';
import { dateLabel, fromKey, toNepaliDigits, type DateKey, adChipLabel, adLongLabel } from '@/lib/bs-calendar';
import { formatMoney } from '@/lib/format';
import { usePlace } from '@/lib/place';
import { priceFor } from '@/lib/mala';
import { firstReply } from '@/lib/replies';
import { requestMessage, usePlanner } from '@/store/planner';
import { colors, fonts, radius } from '@/theme/tokens';
import { getEvent } from '@/data/events';

const STATUS = { free: 'Free', booked: 'Booked', pending: 'Ask' } as const;

/** Ask one vendor about one of your lagan dates, with your guest count and a message they'll see first. */
export function RequestSheet({ vendor, onClose, initialDate, initialPackage }: { vendor: Vendor; onClose: () => void; initialDate?: DateKey; initialPackage?: string }) {
  const p = usePlanner();
  const place = usePlace();
  const dates = place.dates;
  const say = (k: DateKey) => (place.usesLagan ? dateLabel(k) : adLongLabel(k));
  const first = initialDate ?? dates.find((k) => availabilityFor(vendor, k) === 'free') ?? dates[0];
  const [date, setDate] = useState<DateKey | undefined>(first);
  const [guests, setGuests] = useState(place.celebration?.guests ?? p.guests);
  const kind = place.celebration?.kind;
  const eventKind = usePlanner((s) => s.kind);
  const [pkgId, setPkgId] = useState<string | undefined>(getPackage(vendor, initialPackage, kind)?.id);
  const pkg = getPackage(vendor, pkgId, kind);
  const [message, setMessage] = useState<string | null>(null);
  const where = place.abroad || place.celebration?.kind !== 'wedding' ? ` It’s our ${place.title.toLowerCase()}.` : '';
  const text = message ?? (date ? `${requestMessage(say(date), guests, eventKind)}${where}${pkg ? ` We’re interested in your ${pkg.name} package.` : ''}` : '');

  const send = () => {
    if (!date) return;
    p.sendRequests(date, [vendor.id], vendor.name, text.trim() || undefined, guests, pkg?.id);
    firstReply(vendor.id, date, guests);
    onClose();
    p.showToast({
      text: `Request sent to ${vendor.name}`,
      icon: 'tick-02',
      action: { label: 'Open', onPress: () => router.push({ pathname: '/chat/[id]', params: { id: vendor.id } }) },
    });
  };

  return (
    <Sheet
      visible
      onClose={onClose}
      ne="खाली छ?"
      title="Send a request"
      footer={<PrimaryButton label="Send request" disabled={!date} onPress={send} style={styles.flex} />}>
      <View style={styles.vendor}>
        <VendorPhoto vendor={vendor} height={44} rounded={12} style={styles.thumb} />
        <View style={styles.flex}>
          <AppText size={15} weight="bold" numberOfLines={1}>
            {vendor.name}
          </AppText>
          <View style={styles.verified}>
            <Icon name="checkmark-badge-01" size={13} color={colors.green} strokeWidth={1.8} />
            <AppText size={12.5} color={colors.muted} numberOfLines={1}>
              {`Verified · ${vendor.area} · ${fromLabel(vendor).replace('From ', 'from ')}`}
            </AppText>
          </View>
        </View>
      </View>

      <AppText size={14} weight="semibold" style={styles.label}>
        {place.usesLagan ? (
          <>
            Which <NeWord>{getEvent(usePlanner.getState().kind).dateWordNe}</NeWord>?
          </>
        ) : (
          'Your date'
        )}
      </AppText>
      <View accessibilityRole="radiogroup" style={styles.dates}>
        {dates.map((k) => {
          const status = availabilityFor(vendor, k);
          const on = date === k;
          const booked = status === 'booked';
          return (
            <Pressable
              key={k}
              accessibilityRole="radio"
              aria-checked={on} aria-disabled={booked}
              accessibilityLabel={`${say(k)}, ${STATUS[status]}`}
              disabled={booked}
              onPress={() => setDate(k)}
              style={[styles.date, on && styles.dateOn, booked && styles.dateBooked]}>
              <View>
                <AppText font={place.usesLagan ? 'ne' : undefined} weight="semibold" size={20} lineHeight={24} color={booked ? colors.muted : colors.ink}>
                  {place.usesLagan ? toNepaliDigits(fromKey(k).day) : adChipLabel(k)}
                </AppText>
                {on ? <Tika size={5} style={styles.tika} /> : null}
              </View>
              <AppText size={11.5} lineHeight={14} weight={on ? 'bold' : 'medium'} color={booked ? colors.muted : colors.ink}>
                {place.usesLagan ? `${dateLabel(k)} · ${STATUS[status]}` : STATUS[status]}
              </AppText>
            </Pressable>
          );
        })}
      </View>

      {vendor.packages?.length ? (
        <>
          <AppText size={14} weight="semibold" style={styles.label}>
            Package
          </AppText>
          <View accessibilityRole="radiogroup" style={styles.pkgs}>
            {vendor.packages.map((x) => {
              const on = x.id === pkg?.id;
              return (
                <Pressable key={x.id} accessibilityRole="radio" aria-checked={on} accessibilityLabel={`${x.name}, ${formatMoney(priceFor(vendor, guests, x.id).amount, vendorCurrency(vendor))}`} onPress={() => setPkgId(x.id)} style={[styles.pkg, on && styles.pkgOn]}>
                  <View style={styles.pkgTop}>
                    <AppText size={14} weight="bold" numberOfLines={1} style={styles.flex}>
                      {x.name}
                    </AppText>
                    {on ? <Tika size={6} /> : null}
                  </View>
                  <AppText size={12.5} color={colors.muted}>
                    {formatMoney(priceFor(vendor, guests, x.id).amount, vendorCurrency(vendor))}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
        </>
      ) : null}

      <View style={styles.guests}>
        <Icon name="user-group" size={18} color={colors.sindoor} strokeWidth={1.7} />
        <AppText size={15} weight="semibold" style={styles.flex}>
          Guests
        </AppText>
        <Stepper value={guests} onChange={setGuests} label="Guests" />
      </View>

      <AppText size={14} weight="semibold" style={styles.label}>
        Message
      </AppText>
      <TextInput
        value={text}
        onChangeText={setMessage}
        multiline
        accessibilityLabel="Message to the vendor"
        style={styles.message}
      />
      <View style={styles.note}>
        <Icon name="clock-01" size={14} color={colors.muted} strokeWidth={1.7} />
        <AppText size={12.5} lineHeight={17} color={colors.muted} style={styles.flex}>
          They usually reply within 2 hours. Nothing is booked until you both confirm.
        </AppText>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  vendor: { padding: 10, borderRadius: radius.md, backgroundColor: colors.white, flexDirection: 'row', alignItems: 'center', gap: 12 },
  thumb: { width: 44 },
  verified: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  label: { marginTop: 18, marginBottom: 8 },
  dates: { flexDirection: 'row', gap: 8 },
  date: {
    flex: 1,
    minHeight: 66,
    borderWidth: 1,
    borderColor: colors.unselectedBorder,
    borderRadius: radius.md,
    backgroundColor: colors.unselectedBg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  dateOn: { borderWidth: 1.5, borderColor: colors.sindoor, backgroundColor: colors.white },
  dateBooked: { backgroundColor: colors.loktaDeep, borderColor: colors.loktaDeep },
  tika: { position: 'absolute', top: 2, right: -7 },
  pkgs: { flexDirection: 'row', gap: 8 },
  pkg: { flex: 1, minHeight: 60, paddingHorizontal: 10, paddingVertical: 8, borderWidth: 1, borderColor: colors.unselectedBorder, borderRadius: radius.md, backgroundColor: colors.unselectedBg, justifyContent: 'center' },
  pkgOn: { borderWidth: 1.5, borderColor: colors.sindoor, backgroundColor: colors.white },
  pkgTop: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  guests: { marginTop: 12, paddingLeft: 14, paddingRight: 8, minHeight: 56, borderRadius: radius.md, backgroundColor: colors.white, flexDirection: 'row', alignItems: 'center', gap: 10 },
  message: {
    minHeight: 84,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    borderRadius: radius.md,
    backgroundColor: colors.white,
    color: colors.ink,
    fontFamily: fonts.body.regular,
    fontSize: 15,
    lineHeight: 21,
    textAlignVertical: 'top',
    outlineWidth: 0,
  },
  note: { marginTop: 10, flexDirection: 'row', gap: 6 },
});
