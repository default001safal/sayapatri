import { View } from 'react-native';

import { Icon } from '@/components/Icon';
import { colors } from '@/theme/tokens';

/** Five stars, the first `value` filled in marigold. Read as "4 of 5". */
export function Stars({ value, size = 14 }: { value: number; size?: number }) {
  const full = Math.round(value);
  return (
    <View accessible accessibilityLabel={`${value} of 5`} style={{ flexDirection: 'row', gap: 2 }}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Icon key={i} name="star" size={size} strokeWidth={1.6} color={i <= full ? colors.marigoldDeep : colors.lineStrong} fill={i <= full ? colors.marigold : undefined} />
      ))}
    </View>
  );
}

/** "4.7 · 3 reviews", or nothing yet. */
export const ratingLine = (rating: number | null, count: number) =>
  count ? `${rating?.toFixed(1)} · ${count} ${count === 1 ? 'review' : 'reviews'}` : 'None yet';
