import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Icon } from '@/components/Icon';
import { OnboardingScreen } from '@/components/onboarding';
import { claimListing, useSession } from '@/data/sync';
import { formatInvite } from '@/lib/format';
import { DEMO } from '@/lib/mode';
import { colors, fonts, radius } from '@/theme/tokens';

const NO_MATCH = 'That code doesn’t match a listing. Check it against the message we sent, or ask us to send it again.';

/**
 * For a business we've already added: they type the code we sent them, sign in with their
 * number, and the listing is theirs. Signed in already (a code that didn't match the first
 * time), it claims straight away.
 */
export default function ClaimStep() {
  const params = useLocalSearchParams<{ error?: string; code?: string }>();
  const signedIn = useSession((s) => s.status === 'signedIn' && Boolean(s.userId));
  const [code, setCode] = useState(formatInvite(params.code ?? ''));
  const [error, setError] = useState(params.error === 'nomatch' ? NO_MATCH : '');
  const [busy, setBusy] = useState(false);
  const ready = code.replace('-', '').length === 8;

  const next = async () => {
    if (!signedIn || DEMO) {
      router.push({ pathname: '/onboarding/phone', params: { claim: code } });
      return;
    }
    setBusy(true);
    const result = await claimListing(code);
    setBusy(false);
    if (result === 'nomatch') setError(NO_MATCH);
    else if (result === 'ok') router.replace('/');
  };

  return (
    <OnboardingScreen
      step={1}
      eyebrow="तपाईंको कोड"
      title="Enter your invite code"
      lead="We’ve added your business to Sayapatri. Type the code we sent you, then sign in to make the listing yours."
      cta={busy ? 'Checking…' : signedIn && !DEMO ? 'Claim my listing' : 'Continue'}
      ctaDisabled={!ready || busy}
      onNext={next}>
      <AppText size={14} weight="semibold" style={styles.label}>
        Invite code
      </AppText>
      <TextInput
        accessibilityLabel="Invite code"
        value={code}
        onChangeText={(t) => {
          setCode(formatInvite(t));
          setError('');
        }}
        placeholder="K7QM-29XD"
        placeholderTextColor={colors.placeholder}
        autoCapitalize="characters"
        autoCorrect={false}
        autoComplete="off"
        maxLength={9}
        style={[styles.input, error ? styles.inputError : null]}
      />
      {error ? (
        <AppText size={14} lineHeight={19} color={colors.sindoor} accessibilityLiveRegion="polite" style={styles.error}>
          {error}
        </AppText>
      ) : null}
      <View style={styles.hint}>
        <Icon name="information-circle" size={15} color={colors.muted} strokeWidth={1.7} />
        <AppText size={13} lineHeight={18} color={colors.muted} style={styles.flex}>
          Eight letters and numbers, sent by text or WhatsApp. Your listing is already up, marked as not on Sayapatri yet — once it’s yours, you fill in the rest.
        </AppText>
      </View>
    </OnboardingScreen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  label: { marginTop: 24 },
  input: {
    marginTop: 8,
    height: 58,
    paddingHorizontal: 16,
    borderWidth: 1.5,
    borderColor: colors.ink,
    borderRadius: radius.md,
    backgroundColor: colors.white,
    color: colors.ink,
    fontFamily: fonts.body.bold,
    fontSize: 22,
    letterSpacing: 3,
    outlineWidth: 0,
  },
  inputError: { borderColor: colors.sindoor },
  error: { marginTop: 10 },
  hint: { marginTop: 14, flexDirection: 'row', gap: 8 },
});
