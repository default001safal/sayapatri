import { Fragment } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Line } from 'react-native-svg';

import { Icon } from '@/components/Icon';
import { CATEGORIES, type CategoryId } from '@/data/vendors';
import { colors } from '@/theme/tokens';

/**
 * The wedding team as a mala: one bead per category still to book, strung on the red dhago.
 * Booked beads are filled sindoor; the rest wait in outline.
 */
export function TeamBeads({ needs, booked, size = 38 }: { needs: CategoryId[]; booked: CategoryId[]; size?: number }) {
  const cats = CATEGORIES.filter((c) => needs.includes(c.id) || booked.includes(c.id));
  return (
    <View accessible accessibilityLabel={`${booked.length} of ${cats.length} booked`} style={styles.row}>
      {cats.map((c, i) => {
        const on = booked.includes(c.id);
        return (
          <Fragment key={c.id}>
            {i > 0 ? (
              <Svg width={10} height={2} style={styles.thread}>
                <Line x1={0} y1={1} x2={10} y2={1} stroke={colors.sindoor} strokeWidth={1.4} strokeDasharray={on ? undefined : '2 2'} />
              </Svg>
            ) : null}
            <View style={[styles.bead, { width: size, height: size, borderRadius: Math.round(size * 0.32) }, on ? styles.on : styles.off]}>
              <Icon name={c.icon} size={Math.round(size * 0.47)} color={on ? colors.white : colors.sindoor} strokeWidth={1.7} />
            </View>
          </Fragment>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', rowGap: 8 },
  thread: { flexShrink: 1 },
  bead: { alignItems: 'center', justifyContent: 'center' },
  on: { backgroundColor: colors.sindoor },
  off: { borderWidth: 1.3, borderColor: colors.sindoor, borderStyle: 'dashed', backgroundColor: colors.white },
});
