import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View, type TextInputInstance } from 'react-native';

import { AppText } from '@/components/AppText';
import { TextButton } from '@/components/buttons';
import { OnboardingScreen } from '@/components/onboarding';
import { colors, radius } from '@/theme/tokens';

const LENGTH = 6;

/** Six-digit code with autofill. (Prototype: any six digits work.) */
export default function CodeScreen() {
  const { to } = useLocalSearchParams<{ to?: string }>();
  const [code, setCode] = useState('');
  const [left, setLeft] = useState(24);
  const input = useRef<TextInputInstance>(null);

  useEffect(() => {
    if (left <= 0) return;
    const t = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);

  const verify = () => router.push('/onboarding/ready');

  return (
    <OnboardingScreen
      step={6}
      eyebrow="कोड हाल्नुहोस्"
      title="Enter the code"
      lead={`We sent ${LENGTH} digits to ${to ?? 'your phone'}.`}
      cta="Verify"
      ctaDisabled={code.length < LENGTH}
      onNext={verify}>
      <TextButton label="Change number" onPress={() => router.back()} style={styles.change} />
      <TextInput
        ref={input}
        accessibilityLabel="6-digit code"
        value={code}
        onChangeText={(t) => {
          const next = t.replace(/\D/g, '').slice(0, LENGTH);
          setCode(next);
          if (next.length === LENGTH) setTimeout(verify, 250);
        }}
        keyboardType="number-pad"
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        autoFocus
        caretHidden
        style={styles.hidden}
      />
      <Pressable accessible={false} onPress={() => input.current?.focus()} style={styles.boxes}>
        {Array.from({ length: LENGTH }, (_, i) => {
          const active = i === Math.min(code.length, LENGTH - 1);
          return (
            <View key={i} style={[styles.box, active && styles.boxOn]}>
              {code[i] ? (
                <AppText size={26} weight="bold" lineHeight={30}>
                  {code[i]}
                </AppText>
              ) : active ? (
                <View style={styles.caret} />
              ) : null}
            </View>
          );
        })}
      </Pressable>
      {left > 0 ? (
        <AppText size={14} color={colors.muted} style={styles.resend}>
          {`Resend code in 0:${String(left).padStart(2, '0')}`}
        </AppText>
      ) : (
        <TextButton label="Resend code" onPress={() => setLeft(24)} style={styles.resendBtn} />
      )}
    </OnboardingScreen>
  );
}

const styles = StyleSheet.create({
  change: { alignSelf: 'flex-start' },
  hidden: { position: 'absolute', width: 1, height: 1, opacity: 0 },
  boxes: { marginTop: 14, flexDirection: 'row', justifyContent: 'space-between' },
  box: {
    width: 48,
    height: 58,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    borderRadius: radius.md,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxOn: { borderWidth: 1.5, borderColor: colors.ink },
  caret: { width: 2, height: 26, backgroundColor: colors.ink },
  resend: { marginTop: 18 },
  resendBtn: { marginTop: 6, alignSelf: 'flex-start' },
});
