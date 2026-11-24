import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Chip } from '@/components/buttons';
import { Tika } from '@/components/decor';
import { TextField } from '@/components/fields';
import { Icon } from '@/components/Icon';
import { OnboardingScreen } from '@/components/onboarding';
import { CATEGORIES, CATEGORY_GROUPS } from '@/data/categories';
import { useBusiness } from '@/store/business';
import { colors, radius } from '@/theme/tokens';

/** Step 1: what you do and your business name. The essentials as tiles, everything else as chips by group. */
export default function BusinessStep() {
  const b = useBusiness();
  return (
    <OnboardingScreen
      step={1}
      eyebrow="तपाईं के गर्नुहुन्छ?"
      title="What do you do?"
      lead="Pick one. You can add another business later."
      cta="Continue"
      ctaDisabled={!b.name.trim() || !b.owner.trim()}
      onNext={() => router.push('/onboarding/where')}>
      <View accessibilityRole="radiogroup" accessibilityLabel="What you do" style={styles.grid}>
        {CATEGORIES.filter((c) => c.group === 'essentials').map((c) => {
          const on = b.category === c.id;
          return (
            <Pressable key={c.id} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => b.update({ category: c.id })} style={[styles.tile, on && styles.tileOn]}>
              <View style={styles.tileTop}>
                <Icon name={c.icon} size={24} strokeWidth={1.6} />
                {on ? <Tika size={8} /> : null}
              </View>
              <AppText size={14.5} weight={on ? 'bold' : 'medium'}>
                {c.label}
              </AppText>
            </Pressable>
          );
        })}
      </View>
      {CATEGORY_GROUPS.filter((g) => g.id !== 'essentials').map((g) => (
        <View key={g.id}>
          <AppText size={14} weight="semibold" style={styles.label}>
            {g.label}
            <AppText font="neBody" size={14} weight="medium" color={colors.muted}>
              {` · ${g.ne}`}
            </AppText>
          </AppText>
          <View style={styles.chips}>
            {CATEGORIES.filter((c) => c.group === g.id).map((c) => (
              <Chip key={c.id} label={c.label} selected={b.category === c.id} height={38} size={14} onPress={() => b.update({ category: c.id })} />
            ))}
          </View>
        </View>
      ))}
      <TextField label="Your name" labelNe="तपाईंको नाम" value={b.owner} onChangeText={(owner) => b.update({ owner })} placeholder="So couples know who they’re talking to" style={styles.field} />
      <TextField label="Business name" labelNe="बिजनेसको नाम" value={b.name} onChangeText={(name) => b.update({ name })} style={styles.field} />
    </OnboardingScreen>
  );
}

const styles = StyleSheet.create({
  grid: { marginTop: 16, flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: { width: '48.5%', height: 76, padding: 12, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.unselectedBorder, backgroundColor: colors.unselectedBg, justifyContent: 'space-between' },
  tileOn: { borderWidth: 1.5, borderColor: colors.sindoor, backgroundColor: colors.white },
  tileTop: { flexDirection: 'row', justifyContent: 'space-between' },
  field: { marginTop: 16 },
  label: { marginTop: 16, marginBottom: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
