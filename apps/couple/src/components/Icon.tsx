import type { StyleProp, ViewStyle } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { ICONS, type IconName } from '@/theme/icon-data';
import { colors } from '@/theme/tokens';

export type { IconName };

type IconProps = {
  name: IconName;
  size?: number;
  color?: string;
  /** Hugeicons are drawn at 1.5; the designs use 1.6–2.6 in places. */
  strokeWidth?: number;
  /** Fill an outline icon, e.g. the shortlisted heart. */
  fill?: string;
  style?: StyleProp<ViewStyle>;
};

/** Icons from the design: Hugeicons, Phosphor for the tabs, and our own diyo, henna leaf and makeup. */
export function Icon({ name, size = 24, color = colors.ink, strokeWidth, fill, style }: IconProps) {
  const { vb, body } = ICONS[name];
  let inner = body.replaceAll('currentColor', color);
  if (strokeWidth) inner = inner.replace(/stroke-width="1\.5"/g, `stroke-width="${strokeWidth}"`);
  if (fill) inner = inner.replace(/fill="none"/g, `fill="${fill}"`);
  const xml = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}">${inner}</svg>`;
  return <SvgXml xml={xml} width={size} height={size} style={style} accessible={false} />;
}
