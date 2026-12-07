import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useState } from 'react';

import { AppText } from '@/components/AppText';
import { Icon } from '@/components/Icon';
import { Mark } from '@/components/Mark';
import { BackHeader } from '@/components/ui';
import { money } from '@/data/world';
import { bothCalendars, PLAN_NAME, PLAN_ROWS, planNow, useLaunchInfo, type Plan } from '@/lib/launch';
import { page } from '@/lib/web';
import { useBusiness } from '@/store/business';
import { colors, radius } from '@/theme/tokens';

const PLANS: Plan[] = ['free', 'pro', 'premium'];

/**
 * Your plan: where you stand (a founding vendor, and until when), what happens next, and the
 * three plans side by side. Nothing is charged in the app yet; this says what will be.
 */
export default function PlanScreen() {
  const b = useBusiness();
  const l = useLaunchInfo();
  const now = planNow(b.plan, b.planUntil);
  const [shown, setShown] = useState<Plan>(now === 'free' ? 'pro' : now);
  const founding = b.foundingNo !== undefined;
  const until = b.planUntil ? bothCalendars(b.planUntil) : undefined;
  const price = (p: Plan) => (p === 'free' ? 'Free, always' : `${money(p === 'pro' ? l.proPrice : l.premiumPrice, 'NPR')} a month`);

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <ScrollView contentContainerStyle={[styles.content, page]} showsVerticalScrollIndicator={false}>
        <BackHeader title="Your plan" ne="तपाईंको प्लान" sub={`${PLAN_NAME[now]}${founding ? ` · founding vendor #${b.foundingNo}` : ''}`} />

        {founding ? (
          <View style={styles.hero}>
            <Mark size={44} />
            <AppText font="ne" weight="semibold" size={16} lineHeight={22} color={colors.sindoor} style={styles.heroNe}>
              {`पहिलो हजारमध्ये #${b.foundingNo}`}
            </AppText>
            <AppText size={22} lineHeight={28} weight="bold" style={styles.tight}>
              {`You’re founding vendor #${b.foundingNo}`}
            </AppText>
            <AppText size={14.5} lineHeight={21} color={colors.muted} style={styles.heroLead}>
              {`Premium is free until ${until ?? bothCalendars(l.foundingUntil)}. After that, Pro is ${money(l.foundingProPrice, 'NPR')} a month for your first year, half the usual ${money(l.proPrice, 'NPR')}. Or stay on Free: your listing never goes away.`}
            </AppText>
            <View style={styles.steps}>
              <Step icon="checkmark-circle-02" text="Now: every Premium feature, free" done />
              <Step icon="notification-01" text="A month before it ends, we remind you" />
              <Step icon="wallet-01" text={`Then pick Free, Pro at ${money(l.foundingProPrice, 'NPR')}, or Premium`} />
            </View>
          </View>
        ) : (
          <View style={styles.hero}>
            <AppText size={20} lineHeight={26} weight="bold" style={styles.tight}>
              {now === 'free' ? 'You’re on Free' : `You’re on ${PLAN_NAME[now]}`}
            </AppText>
            <AppText size={14.5} lineHeight={21} color={colors.muted} style={styles.heroLead}>
              {now === 'free'
                ? 'Your listing, prices, calendar and requests are free for as long as you’re here. Pro and Premium bring more couples to you.'
                : `Until ${until}.`}
            </AppText>
            {l.foundingLeft ? (
              <AppText size={14} weight="bold" color={colors.sindoor} style={styles.heroLead}>
                {`${l.foundingLeft} founding places left: Premium free until ${bothCalendars(l.foundingUntil)}.`}
              </AppText>
            ) : null}
          </View>
        )}

        <AppText size={16} weight="bold" style={styles.section}>
          The three plans
        </AppText>
        <View accessibilityRole="tablist" style={styles.tabs}>
          {PLANS.map((p) => (
            <Pressable key={p} accessibilityRole="tab" aria-selected={shown === p} onPress={() => setShown(p)} style={[styles.tab, shown === p && styles.tabOn]}>
              <AppText size={14.5} weight="bold" color={shown === p ? colors.white : colors.ink}>
                {PLAN_NAME[p]}
              </AppText>
              {now === p ? (
                <AppText size={11} weight="semibold" color={shown === p ? colors.white : colors.muted}>
                  Yours
                </AppText>
              ) : null}
            </Pressable>
          ))}
        </View>
        <View style={styles.card}>
          <AppText size={18} weight="bold">
            {price(shown)}
          </AppText>
          {shown === 'pro' && founding ? (
            <AppText size={13.5} color={colors.green} weight="semibold">
              {`${money(l.foundingProPrice, 'NPR')} a month for founding vendors, for a year`}
            </AppText>
          ) : null}
          {PLAN_ROWS.map((r, i) => {
            const v = shown === 'free' ? r.free : shown === 'pro' ? r.pro : r.premium;
            return (
              <View key={r.label} style={[styles.row, i === 0 && styles.rowFirst]}>
                <View style={styles.flex}>
                  <AppText size={14} color={colors.muted}>
                    {r.label}
                  </AppText>
                  {r.soon && v !== '—' ? (
                    <AppText size={12} weight="semibold" color={colors.marigoldDeep}>
                      Coming soon
                    </AppText>
                  ) : null}
                </View>
                <AppText size={14} weight="semibold" color={v === '—' ? colors.muted : colors.ink} style={styles.value}>
                  {v}
                </AppText>
              </View>
            );
          })}
        </View>
        <AppText size={13} lineHeight={19} color={colors.muted} style={styles.note}>
          Nothing is charged in the app yet. Verification, reviews and where you appear in normal search are never for sale.
        </AppText>
      </ScrollView>
    </SafeAreaView>
  );
}

function Step({ icon, text, done }: { icon: 'checkmark-circle-02' | 'notification-01' | 'wallet-01'; text: string; done?: boolean }) {
  return (
    <View style={styles.step}>
      <Icon name={icon} size={18} color={done ? colors.green : colors.muted} strokeWidth={1.8} />
      <AppText size={14} weight={done ? 'semibold' : undefined} style={styles.flex}>
        {text}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  tight: { letterSpacing: -0.4 },
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { paddingHorizontal: 20, paddingBottom: 48 },
  hero: { marginTop: 12, padding: 20, borderRadius: radius.lg, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line },
  heroNe: { marginTop: 10 },
  heroLead: { marginTop: 8 },
  steps: { marginTop: 16, gap: 10 },
  step: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  section: { marginTop: 26, marginBottom: 10 },
  tabs: { padding: 4, borderRadius: 14, backgroundColor: colors.fill, flexDirection: 'row', gap: 4 },
  tab: { flex: 1, minHeight: 48, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  tabOn: { backgroundColor: colors.sindoor },
  card: { marginTop: 12, padding: 18, borderRadius: radius.lg, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, gap: 4 },
  row: { minHeight: 44, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: 1, borderTopColor: colors.line },
  rowFirst: { marginTop: 10 },
  value: { maxWidth: '50%', textAlign: 'right' },
  note: { marginTop: 14 },
});
