import { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { PrimaryButton } from '@/components/buttons';
import { TextField } from '@/components/fields';
import { unlockPreview } from '@/lib/preview';
import { colors, radius } from '@/theme/tokens';

/**
 * Wraps the flower on a pre-launch screen. Seven quick taps show a field for the team's preview
 * code; the right code lets this device in. Nothing shows for anyone who doesn't know.
 */
export function PreviewUnlock({ children, onUnlocked }: { children: React.ReactNode; onUnlocked: () => void }) {
  const taps = useRef<number[]>([]);
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState('');
  const [state, setState] = useState<'idle' | 'busy' | 'wrong'>('idle');
  const tap = () => {
    const now = Date.now();
    taps.current = [...taps.current.filter((t) => now - t < 3000), now];
    if (taps.current.length >= 7) {
      taps.current = [];
      setOpen(true);
    }
  };
  const go = async () => {
    setState('busy');
    if (await unlockPreview(code)) onUnlocked();
    else setState('wrong');
  };
  return (
    <>
      <Pressable onPress={tap} accessible={false}>
        {children}
      </Pressable>
      {open ? (
        <View style={styles.box}>
          <TextField label="Preview code" value={code} onChangeText={(t) => { setCode(t); setState('idle'); }} autoCapitalize="characters" autoCorrect={false} />
          {state === 'wrong' ? <AppText size={13} color={colors.sindoor}>That code doesn’t work.</AppText> : null}
          <PrimaryButton label={state === 'busy' ? 'Checking…' : 'Open the app'} disabled={!code.trim() || state === 'busy'} onPress={go} />
        </View>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  box: { marginTop: 16, padding: 14, gap: 10, borderRadius: radius.md, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, alignSelf: 'stretch' },
});
