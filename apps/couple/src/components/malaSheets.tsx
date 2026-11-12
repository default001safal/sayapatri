import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';

import { AppText } from '@/components/AppText';
import { PrimaryButton } from '@/components/buttons';
import { Icon } from '@/components/Icon';
import { MalaMark } from '@/components/MalaMark';
import { Sheet } from '@/components/sheet';
import { VendorPhoto } from '@/components/vendors';
import { getCategory, vendorCurrency } from '@/data/vendors';
import { formatMoney } from '@/lib/format';
import { priceFor, swapOptions, type MalaPackage } from '@/lib/mala';
import { useDay } from '@/lib/place';
import { colors, radius } from '@/theme/tokens';

/** The noun in "Swap the …". */
const SWAP_NOUN: Record<string, string> = {
  venue: 'venue',
  photo: 'photographer',
  makeup: 'makeup artist',
  mehendi: 'mehendi artist',
  catering: 'caterer',
  decor: 'decorator',
  pandit: 'pandit',
  band: 'panche baja',
};

/** Swap one bead of the mala for someone else in the same category who is free that day. */
export function SwapSheet({ pkg, vendorId, guests, city, onClose, onPick }: { pkg: MalaPackage; vendorId: string; guests: number; city: string; onClose: () => void; onPick: (vendorId: string) => void }) {
  const say = useDay();
  const options = swapOptions(pkg, vendorId);
  const current = options[0];
  const [pick, setPick] = useState(vendorId);
  if (!current) return null;
  const base = priceFor(current, guests).amount;
  const picked = options.find((v) => v.id === pick) ?? current;
  const valley = ['Kathmandu', 'Lalitpur', 'Bhaktapur'].includes(city) ? 'in Kathmandu valley' : `in ${city}`;

  return (
    <Sheet
      visible
      onClose={onClose}
      ne="अर्को छान्नुहोस्"
      title={`Swap the ${SWAP_NOUN[current.category] ?? 'vendor'}`}
      sub={
        <View style={styles.subRow}>
          <MalaMark size={20} />
          <AppText size={13.5} lineHeight={18} color={colors.muted} style={styles.flex}>
            {`Free on ${say(pkg.dateKey)} · for ${guests} guests · ${valley}`}
          </AppText>
        </View>
      }
      footer={<PrimaryButton label={pick === vendorId ? `Keep ${current.name}` : `Swap to ${picked.name}`} onPress={() => (pick === vendorId ? onClose() : onPick(pick))} style={styles.flex} />}>
      <View accessibilityRole="radiogroup" style={styles.options}>
        {options.map((v) => {
          const on = v.id === pick;
          const amount = priceFor(v, guests).amount;
          const delta = amount - base;
          return (
            <Pressable
              key={v.id}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              accessibilityLabel={`${v.name}, ${formatMoney(amount, vendorCurrency(v))}`}
              onPress={() => setPick(v.id)}
              style={[styles.option, on && styles.optionOn]}>
              <VendorPhoto vendor={v} height={56} rounded={12} style={styles.thumb} />
              <View style={styles.flex}>
                <AppText size={15} weight="bold" numberOfLines={1}>
                  {v.name}
                </AppText>
                <AppText size={12.5} color={colors.muted} numberOfLines={1}>
                  {v.id === vendorId ? `${v.area} · in your mala now` : `${v.area}${v.capacity ? ` · up to ${v.capacity} guests` : ` · ${getCategory(v.category).short}`}`}
                </AppText>
                <AppText size={13.5} weight="bold">
                  {formatMoney(amount, vendorCurrency(v))}
                  {delta && vendorCurrency(v) === vendorCurrency(current) ? (
                    <AppText size={13.5} weight="bold" color={delta < 0 ? colors.green : colors.sindoor}>
                      {`  ${delta < 0 ? '−' : '+'} ${formatMoney(Math.abs(delta), vendorCurrency(v))}`}
                    </AppText>
                  ) : null}
                </AppText>
              </View>
              <View style={[styles.radio, on && styles.radioOn]}>{on ? <Icon name="tick-02" size={13} color={colors.white} strokeWidth={2.8} /> : null}</View>
            </Pressable>
          );
        })}
      </View>
    </Sheet>
  );
}

function Bar({ i }: { i: number }) {
  const h = useSharedValue(8 + ((i * 7) % 18));
  useEffect(() => {
    h.value = withRepeat(withSequence(withTiming(10 + ((i * 11) % 26), { duration: 320 + i * 20 }), withTiming(6 + ((i * 5) % 12), { duration: 300 })), -1, true);
  }, [h, i]);
  const style = useAnimatedStyle(() => ({ height: h.value }));
  return <Animated.View style={[styles.bar, { backgroundColor: i % 3 === 1 ? colors.sindoor : colors.marigold }, style]} />;
}

/**
 * The microphone. Voice isn't built yet, so this says so plainly and hands back to typing,
 * rather than pretending to listen.
 */
export function ListenSheet({ onClose, onType }: { onClose: () => void; onType: () => void }) {
  return (
    <Sheet visible onClose={onClose} ne="बोलेर भन्नुहोस्" title="Talk to Mala" footer={<PrimaryButton label="Type instead" onPress={onType} style={styles.flex} />}>
      <View style={styles.listen}>
        <View style={styles.listenMark}>
          <MalaMark size={44} />
        </View>
        <View style={styles.bars} accessible={false}>
          {Array.from({ length: 13 }, (_, i) => (
            <Bar key={i} i={i} />
          ))}
        </View>
        <AppText size={15} lineHeight={22} align="center">
          Soon you’ll be able to tell Mala about your wedding out loud, in English or{' '}
          <AppText font="neBody" size={15}>
            नेपाली
          </AppText>
          .
        </AppText>
        <AppText size={13.5} lineHeight={19} align="center" color={colors.muted} style={styles.listenNote}>
          Voice is coming in the next update. For now, type what you’d like and Mala will string it.
        </AppText>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  subRow: { marginTop: 4, flexDirection: 'row', alignItems: 'center', gap: 6 },
  options: { gap: 8 },
  option: {
    padding: 10,
    borderWidth: 1,
    borderColor: colors.unselectedBorder,
    borderRadius: radius.lg,
    backgroundColor: 'rgba(255, 255, 255, 0.6)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  optionOn: { borderWidth: 1.5, borderColor: colors.ink, backgroundColor: colors.white },
  thumb: { width: 56 },
  radio: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, borderColor: colors.lineStrong, alignItems: 'center', justifyContent: 'center' },
  radioOn: { borderColor: colors.sindoor, backgroundColor: colors.sindoor },
  listen: { alignItems: 'center', paddingBottom: 6 },
  listenMark: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  bars: { height: 40, marginTop: 18, marginBottom: 16, flexDirection: 'row', alignItems: 'center', gap: 4 },
  bar: { width: 4, borderRadius: 2 },
  listenNote: { marginTop: 8 },
});
