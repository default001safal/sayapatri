import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Chip } from '@/components/buttons';
import { TextField } from '@/components/fields';
import { Icon } from '@/components/Icon';
import { OnboardingScreen } from '@/components/onboarding';
import { ROLES, usePlanner } from '@/store/planner';
import { colors } from '@/theme/tokens';

/** In Nepal a parent or sibling often does the planning, so we ask who you are. */
export default function CoupleScreen() {
  const { role, brideName, groomName, update } = usePlanner();
  return (
    <OnboardingScreen
      step={1}
      eyebrow="कसको बिहे?"
      title="Whose wedding are we planning?"
      lead="We’ll put your names on your plan and on the requests you send to vendors."
      cta="Continue"
      ctaDisabled={!brideName.trim() && !groomName.trim()}
      onNext={() => router.push('/onboarding/city')}>
      <AppText size={14} weight="semibold" style={styles.label}>
        I’m the
      </AppText>
      <View accessibilityRole="radiogroup" accessibilityLabel="I’m the" style={styles.roles}>
        {ROLES.map((r) => (
          <Chip key={r} label={r} selected={role === r} onPress={() => update({ role: r })} />
        ))}
      </View>
      <View style={styles.fields}>
        <TextField
          label="Bride’s name"
          labelNe="बेहुली"
          value={brideName}
          onChangeText={(t) => update({ brideName: t })}
          autoComplete="given-name"
          autoCapitalize="words"
          returnKeyType="next"
        />
        <TextField
          label="Groom’s name"
          labelNe="बेहुला"
          value={groomName}
          onChangeText={(t) => update({ groomName: t })}
          autoCapitalize="words"
        />
      </View>
      <View style={styles.note}>
        <Icon name="lock-password" size={16} color={colors.muted} strokeWidth={1.6} />
        <AppText size={13} color={colors.muted} style={styles.flex}>
          Only you and the vendors you contact see your names.
        </AppText>
      </View>
    </OnboardingScreen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  label: { marginTop: 24 },
  roles: { marginTop: 10, flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  fields: { marginTop: 26, gap: 16 },
  note: { marginTop: 14, flexDirection: 'row', alignItems: 'center', gap: 7 },
});
