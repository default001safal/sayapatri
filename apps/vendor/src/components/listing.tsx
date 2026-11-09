import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { AppText } from '@/components/AppText';
import { Icon } from '@/components/Icon';
import { LoktaWell } from '@/components/ui';
import { getCategory } from '@/data/categories';
import { money } from '@/data/world';
import { useBusiness, type VendorPackage } from '@/store/business';
import { colors, radius } from '@/theme/tokens';

/** Your cover photo, or a lokta placeholder with your category until you add one. */
export function Cover({ height, children, style }: { height: number; children?: ReactNode; style?: StyleProp<ViewStyle> }) {
  const photo = useBusiness((s) => s.photos[0]);
  const category = useBusiness((s) => s.category);
  return (
    <View style={[{ height }, styles.cover, style]}>
      {photo ? (
        <Image source={{ uri: photo }} style={StyleSheet.absoluteFill} contentFit="cover" accessible={false} />
      ) : (
        <View style={styles.placeholder}>
          <LoktaWell icon={getCategory(category).icon} size={52} style={styles.well} />
          <AppText size={12.5} weight="semibold" color={colors.paperMuted}>
            Your cover photo goes here
          </AppText>
        </View>
      )}
      {children}
    </View>
  );
}

export const unitLabel = (unit: VendorPackage['unit']) => (unit === 'plate' ? 'per plate' : unit === 'piece' ? 'per piece' : 'per wedding');

/** One package as couples see it: name, price, what's in it. Tap to edit when `onPress` is given. */
export function PackageCard({ pkg, onPress, estimate }: { pkg: VendorPackage; onPress?: () => void; estimate?: string }) {
  const currency = useBusiness((s) => s.currency);
  const body = (
    <>
      <View style={styles.pkgTop}>
        <View style={styles.flex}>
          {pkg.popular ? (
            <View style={styles.tag}>
              <AppText size={11.5} weight="bold" color={colors.marigoldDeep}>
                MOST BOOKED
              </AppText>
            </View>
          ) : null}
          <AppText font="display" size={19} lineHeight={24}>
            {pkg.name}
          </AppText>
        </View>
        <View style={styles.price}>
          <AppText size={17} weight="bold">
            {money(pkg.price, currency)}
          </AppText>
          <AppText size={12} color={colors.muted}>
            {unitLabel(pkg.unit)}
          </AppText>
        </View>
        {onPress ? <Icon name="edit-02" size={17} color={colors.muted} strokeWidth={1.7} /> : null}
      </View>
      <View style={styles.includes}>
        {pkg.includes.map((line) => (
          <View key={line} style={styles.line}>
            <Icon name="tick-02" size={15} color={colors.green} strokeWidth={2.2} />
            <AppText size={14} lineHeight={20} style={styles.flex}>
              {line}
            </AppText>
          </View>
        ))}
      </View>
      {estimate ? (
        <AppText size={12.5} weight="semibold" color={colors.muted} style={styles.estimate}>
          {estimate}
        </AppText>
      ) : null}
    </>
  );
  return onPress ? (
    <Pressable accessibilityRole="button" accessibilityLabel={`${pkg.name} package, ${money(pkg.price, currency)} ${unitLabel(pkg.unit)}. Edit`} onPress={onPress} style={({ pressed }) => [styles.pkg, pkg.popular && styles.pkgPopular, pressed && { opacity: 0.85 }]}>
      {body}
    </Pressable>
  ) : (
    <View style={[styles.pkg, pkg.popular && styles.pkgPopular]}>{body}</View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  cover: { overflow: 'hidden', backgroundColor: colors.loktaDeep },
  placeholder: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
  well: { backgroundColor: colors.lokta },
  pkg: { padding: 14, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white },
  pkgPopular: { borderWidth: 1.5, borderColor: colors.marigold },
  pkgTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  tag: { alignSelf: 'flex-start', marginBottom: 4, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6, backgroundColor: colors.tint },
  price: { alignItems: 'flex-end' },
  includes: { marginTop: 10, gap: 6 },
  line: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  estimate: { marginTop: 10 },
});
