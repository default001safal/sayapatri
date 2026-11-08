import type { StyleProp, ViewStyle } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { MARK_FULL } from '@/theme/art';

const starPath = (cx: number, cy: number, r: number) =>
  `M${cx} ${cy - r}Q${cx} ${cy} ${cx + r} ${cy}Q${cx} ${cy} ${cx} ${cy + r}Q${cx} ${cy} ${cx - r} ${cy}Q${cx} ${cy} ${cx} ${cy - r}Z`;
/** A spark with a white halo drawn underneath (paint-order isn't supported on every platform). */
const star = (cx: number, cy: number, r: number, fill: string) =>
  `<path d="${starPath(cx, cy, r + 1.8)}" fill="#FFFFFF"/><path d="${starPath(cx, cy, r)}" fill="${fill}"/>`;

/** Bloom and spark: the sayapatri with a sindoor spark, chosen on the canvas as Mala AI's motif. */
const XML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><g transform="translate(-3 6) scale(0.86)">${MARK_FULL}</g>${star(50, 13, 9.5, '#A51C24')}${star(59.5, 27, 4, '#D47F16')}</svg>`;

/** Mala's mark, used wherever the AI planner appears (tab, header, chat, Inbox, Profile, onboarding). */
export function MalaMark({ size, style }: { size: number; style?: StyleProp<ViewStyle> }) {
  return <SvgXml xml={XML} width={size} height={size} style={style} accessible={false} />;
}
