import type { StyleProp, ViewStyle } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { Mark } from '@/components/Mark';
import type { EventKind } from '@/data/events';
import { EVENT_ART } from '@/theme/event-art';
import { colors } from '@/theme/tokens';

/**
 * One of the ceremony marks, in whatever colour the screen wants. Anything without art of its
 * own (a chhewar someone named themselves) falls back to the sayapatri flower.
 */
export function EventIcon({
  kind,
  size = 40,
  color = colors.sindoor,
  style,
}: {
  kind: EventKind | 'astrology';
  size?: number;
  color?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const d = EVENT_ART[kind];
  if (!d) return <Mark size={size} full style={style} />;
  const xml = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2048 2048"><path fill="${color}" fill-rule="evenodd" d="${d}"/></svg>`;
  return <SvgXml xml={xml} width={size} height={size} style={style} accessible={false} />;
}
