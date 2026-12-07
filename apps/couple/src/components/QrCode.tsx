import qrcode from 'qrcode-generator';
import { useMemo } from 'react';
import Svg, { Path, Rect } from 'react-native-svg';

/**
 * A QR code for a link, drawn as one SVG path so it prints sharp on a visiting card or an
 * invitation. Error correction M: still reads with a small logo-sized smudge.
 */
export function QrCode({ value, size = 180, color = '#1F1A17', background = '#FFFFFF' }: { value: string; size?: number; color?: string; background?: string }) {
  const { d, n } = useMemo(() => {
    const qr = qrcode(0, 'M');
    qr.addData(value);
    qr.make();
    const count = qr.getModuleCount();
    let path = '';
    for (let r = 0; r < count; r++) for (let c = 0; c < count; c++) if (qr.isDark(r, c)) path += `M${c + 2} ${r + 2}h1v1h-1z`;
    return { d: path, n: count + 4 };   // two modules of quiet zone each side
  }, [value]);
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${n} ${n}`} accessibilityLabel={`QR code for ${value}`}>
      <Rect width={n} height={n} fill={background} />
      <Path d={d} fill={color} />
    </Svg>
  );
}
