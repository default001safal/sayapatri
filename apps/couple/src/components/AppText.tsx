import { Text, type TextProps } from 'react-native';

import { colors, fonts, type FontFamily, type FontWeight } from '@/theme/tokens';

export type AppTextProps = TextProps & {
  size?: number;
  weight?: FontWeight;
  /** body = Space Grotesk, display = Space Grotesk bold, ne = Eczar (Devanagari display), neBody = Mukta. */
  font?: FontFamily;
  color?: string;
  /** Defaults to 1.3 × size. */
  lineHeight?: number;
  align?: 'left' | 'center' | 'right';
};

/** All text goes through this, so each family and weight uses its own font file. */
export function AppText({
  size = 15,
  weight = 'regular',
  font = 'body',
  color = colors.ink,
  lineHeight,
  align,
  style,
  ...rest
}: AppTextProps) {
  return (
    <Text
      {...rest}
      style={[
        {
          fontFamily: fonts[font][weight],
          fontSize: size,
          lineHeight: Math.round(lineHeight ?? size * 1.3),
          color,
          textAlign: align,
        },
        style,
      ]}
    />
  );
}

/** A Devanagari word set inside an English heading, in red Eczar, like लगन on Home. */
export function NeWord({ children, color = colors.sindoor }: { children: string; color?: string }) {
  return (
    // Eczar's ascenders (the curl on इ) sit above a Latin line box, so Android gets its font
    // padding back rather than cropping them.
    <Text style={{ fontFamily: fonts.ne.semibold, color, includeFontPadding: true }}>
      {children}
    </Text>
  );
}
