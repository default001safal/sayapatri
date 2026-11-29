import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Chip } from '@/components/buttons';
import { EventIcon } from '@/components/EventIcon';
import { TextField } from '@/components/fields';
import { CodeBoxes } from '@/components/family';
import { Icon } from '@/components/Icon';
import { OnboardingScreen, stepOf } from '@/components/onboarding';
import { getEvent } from '@/data/events';
import { useFamily } from '@/store/family';
import { usePlanner } from '@/store/planner';
import { colors, festive, radius } from '@/theme/tokens';

/**
 * Who the ceremony is for, and who's doing the planning. The question bends: a wedding asks for
 * two names and whether you're the bride or the groom; a bratabandha asks for the boy's name and
 * whether you're his mother, father or mama.
 *
 * Anyone who isn't the obvious organiser is asked first whether the family has already started a
 * plan — joining theirs beats starting a second one nobody else can see.
 */
export default function WhoScreen() {
  const { kind, role, brideName, groomName, subjectName, update } = usePlanner();
  const spec = getEvent(kind);
  const wedding = kind === 'wedding';
  const [starting, setStarting] = useState(false);
  const [code, setCode] = useState('');

  // The first two roles are whoever usually starts the plan. The rest are likely joining one.
  const mightBeJoining = role ? spec.roles.indexOf(role) >= 2 : false;
  const asking = mightBeJoining && !starting;

  const joinTheirs = () => {
    useFamily.getState().setJoining({ code, status: 'entered' });
    router.push({ pathname: '/onboarding/join', params: { code } });
  };

  const named = wedding ? Boolean(brideName.trim() || groomName.trim()) : Boolean(subjectName.trim());
  return (
    <OnboardingScreen
      step={stepOf('who', kind)}
      eyebrow={wedding ? 'कसको बिहे?' : `कसको ${spec.ne}?`}
      title={spec.subjectQuestion}
      lead={
        wedding
          ? 'We’ll put your names on your plan and on the requests you send to vendors.'
          : 'We’ll put the name on your plan and on the requests you send to vendors.'
      }
      cta="Continue"
      ctaDisabled={!named && !spec.subjectOptional}
      onNext={() => router.push('/onboarding/city')}>
      <View style={styles.fields}>
        {wedding ? (
          <>
            <TextField
              label="Bride’s name"
              labelNe="बेहुली"
              value={brideName}
              onChangeText={(t) => update({ brideName: t })}
              autoComplete="given-name"
              autoCapitalize="words"
              maxLength={60}
            />
            <TextField
              label="Groom’s name"
              labelNe="बेहुला"
              value={groomName}
              onChangeText={(t) => update({ groomName: t })}
              autoComplete="given-name"
              autoCapitalize="words"
              maxLength={60}
            />
          </>
        ) : (
          <TextField
            label={spec.subjectLabel}
            labelNe={spec.subjectLabelNe}
            value={subjectName}
            onChangeText={(t) => update({ subjectName: t })}
            placeholder={spec.subjectPlaceholder}
            autoCapitalize="words"
            maxLength={60}
          />
        )}
      </View>

      <AppText size={14} weight="semibold" style={styles.label}>
        I’m the
      </AppText>
      <View accessibilityRole="radiogroup" accessibilityLabel="I’m the" style={styles.roles}>
        {spec.roles.map((r) => (
          <Chip key={r} label={r} selected={role === r} onPress={() => update({ role: r })} />
        ))}
      </View>

      {asking ? (
        // Someone's mother or mama signing up: is the family already planning here? Then join
        // them rather than starting a second plan of the same day.
        <View style={styles.join}>
          <AppText size={16} lineHeight={21} weight="semibold">
            {`Is the family already planning this ${spec.label.toLowerCase()} on Sayapatri?`}
          </AppText>
          <AppText size={13.5} lineHeight={19} color={colors.muted} style={styles.joinLead}>
            Join their plan and see the same dates, vendors and replies. Type the code they sent you.
          </AppText>
          <CodeBoxes value={code} onChange={setCode} />
          <View style={styles.joinFoot}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: code.length < 8 }}
              onPress={code.length === 8 ? joinTheirs : () => router.push('/onboarding/join')}
              hitSlop={8}>
              <AppText size={14.5} weight="bold" color={colors.sindoor}>
                {code.length === 8 ? 'Join their plan' : 'I have a link or code'}
              </AppText>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => setStarting(true)} hitSlop={8}>
              <AppText size={14} weight="semibold" color={colors.muted}>
                No, I’m starting it
              </AppText>
            </Pressable>
          </View>
        </View>
      ) : null}

      {kind === 'bratabandha' ? (
        <View style={styles.hint}>
          <View style={styles.hintWell}>
            <EventIcon kind="bratabandha" size={24} />
          </View>
          <AppText size={13.5} lineHeight={19} color={colors.muted} style={styles.flex}>
            Mama has a big part in a bratabandha. You can invite him to plan it with you.
          </AppText>
        </View>
      ) : (
        <View style={styles.note}>
          <Icon name="lock-key" size={15} color={colors.muted} strokeWidth={1.7} />
          <AppText size={13} lineHeight={18} color={colors.muted} style={styles.flex}>
            {wedding
              ? 'Vendors see these names. Nobody else does until you invite them.'
              : 'Vendors see the name. Nobody else does until you invite them.'}
          </AppText>
        </View>
      )}
    </OnboardingScreen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  label: { marginTop: 26 },
  roles: { marginTop: 10, flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  fields: { marginTop: 24, gap: 16 },
  note: { marginTop: 14, flexDirection: 'row', alignItems: 'center', gap: 7 },
  hint: { marginTop: 18, padding: 13, borderRadius: radius.md, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, flexDirection: 'row', alignItems: 'center', gap: 12 },
  hintWell: { width: 40, height: 40, borderRadius: 13, backgroundColor: festive.petal, alignItems: 'center', justifyContent: 'center' },
  join: { marginTop: 18, padding: 16, borderRadius: radius.lg, backgroundColor: colors.white, borderWidth: 1.5, borderStyle: 'dashed', borderColor: festive.marigold, gap: 12 },
  joinLead: { marginTop: -6 },
  joinFoot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
