import type { StyleProp, ViewStyle } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { MARK_FULL, MARK_MUTED, MARK_SMALL } from '@/theme/art';

type MarkProps = {
  size: number;
  /** Faded, for onboarding steps not reached yet. */
  muted?: boolean;
  /** Keep the leaves even below 24px (the Mala tab and avatar). */
  full?: boolean;
  style?: StyleProp<ViewStyle>;
};

/** The sayapatri (marigold) mark. Below 24px the leaves drop away so the flower stays crisp. */
export function Mark({ size, muted = false, full = false, style }: MarkProps) {
  const body = muted ? MARK_MUTED : size < 24 && !full ? MARK_SMALL : MARK_FULL;
  const xml = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${body}</svg>`;
  return <SvgXml xml={xml} width={size} height={size} style={style} accessible={false} />;
}
