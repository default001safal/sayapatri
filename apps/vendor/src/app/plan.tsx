import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useEffect, useState } from 'react';
import * as api from '@/data/api';
import { DEMO } from '@/lib/mode';

import { AppText } from '@/components/AppText';
import { Icon } from '@/components/Icon';
import { Mark } from '@/components/Mark';
import { BackHeader } from '@/components/ui';
import { money } from '@/data/world';
import { bothCalendars, PLAN_NAME, PLAN_NE, PLAN_ROWS, PLANS, planNow, useLaunchInfo, type Plan } from '@/lib/launch';
import { page } from '@/lib/web';
import { useBusiness } from '@/store/business';
import { colors, radius } from '@/theme/tokens';

/**
 * Your plan: where you stand (a founding vendor, and until when), what happens next, and the
 * four plans side by side. Nothing is charged in the app yet; this says what will be.
 */
export default function PlanScreen() {
  const b = useBusiness();
  const l = useLaunchInfo();
  const now = planNow(b.plan, b.planUntil);
  const [shown, setShown] = useState<Plan>(now === 'free' ? 'pro' : now);
  const founding = b.foundingNo !== undefined;
  const until = b.planUntil ? bothCalendars(b.planUntil) : undefined;
  const monthly: Record<Plan, number> = { free: 0, pro: l.proPrice, premium: l.premiumPrice, business: l.businessPrice };
  const price = (p: Plan) => (p === 'free' ? 'Free, always' : `${money(monthly[p], 'NPR')} a month`);
  const founded = b.plan === 'business' ? 'Business' : 'Premium';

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
              {`${founded} is free until ${until ?? bothCalendars(l.foundingUntil)}. After that, Pro is ${money(l.foundingProPrice, 'NPR')} a month for your first year, half the usual ${money(l.proPrice, 'NPR')}. Or stay on Free: your listing never goes away.`}
            </AppText>
            <View style={styles.steps}>
              <Step icon="checkmark-circle-02" text={`Now: every ${founded} feature, free`} done />
              <Step icon="notification-01" text="A month before it ends, we remind you" />
              <Step icon="wallet-01" text={`Then pick Free, Pro at ${money(l.foundingProPrice, 'NPR')}, Premium or Business`} />
            </View>
          </View>
        ) : (
          <View style={styles.hero}>
            <AppText size={20} lineHeight={26} weight="bold" style={styles.tight}>
              {now === 'free' ? 'You’re on Free' : `You’re on ${PLAN_NAME[now]}`}
            </AppText>
            <AppText size={14.5} lineHeight={21} color={colors.muted} style={styles.heroLead}>
              {now === 'free'
                ? 'Your listing, prices, calendar and requests are free for as long as you’re here. The paid plans bring more families to you.'
                : `Until ${until}.`}
            </AppText>
            {l.foundingLeft ? (
              <AppText size={14} weight="bold" color={colors.sindoor} style={styles.heroLead}>
                {`${l.foundingLeft} founding places left: Premium free until ${bothCalendars(l.foundingUntil)}.`}
              </AppText>
            ) : null}
          </View>
        )}

        {founding ? <FoundingReport since={l.vendorsOpen} /> : null}

        <AppText size={16} weight="bold" style={styles.section}>
          The four plans
        </AppText>
        <View accessibilityRole="tablist" style={styles.tabs}>
          {PLANS.map((p) => (
            <Pressable key={p} accessibilityRole="tab" aria-selected={shown === p} onPress={() => setShown(p)} style={[styles.tab, shown === p && styles.tabOn]}>
              <AppText size={14} weight="bold" color={shown === p ? colors.white : colors.ink}>
                {PLAN_NAME[p]}
              </AppText>
              <AppText font="ne" size={11.5} lineHeight={15} color={shown === p ? colors.white : colors.muted}>
                {PLAN_NE[p]}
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
            {`${PLAN_NAME[shown]} · ${price(shown)}`}
          </AppText>
          {shown === 'business' ? (
            <AppText size={13.5} lineHeight={19} color={colors.muted}>
              {`For hotels, banquets and businesses with more than one hall, branch or trade. Each extra hall or team ${money(l.spacePrice, 'NPR')}, branch ${money(l.branchPrice, 'NPR')}, trade ${money(l.categoryPrice, 'NPR')} a month.`}
            </AppText>
          ) : null}
          {shown === 'pro' && founding ? (
            <AppText size={13.5} color={colors.green} weight="semibold">
              {`${money(l.foundingProPrice, 'NPR')} a month for founding vendors, for a year`}
            </AppText>
          ) : null}
          {PLAN_ROWS.map((r, i) => {
            const v = r[shown];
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
          Prices include VAT. Nothing is charged in the app yet. Verification, reviews and where you appear in normal search are never for sale.
        </AppText>
      </ScrollView>
    </SafeAreaView>
  );
}

/** What the founding months have brought so far: the numbers to decide on Pro with. */
function FoundingReport({ since }: { since: string }) {
  const vendorId = useBusiness((s) => s.vendorId);
  const [stats, setStats] = useState<api.VendorStats | null>(DEMO ? { views: 1240, saves: 96, requests: 31, replied: 29, booked: 7 } : null);
  useEffect(() => {
    if (DEMO || !vendorId) return;
    const days = Math.max(1, Math.ceil((Date.now() - new Date(`${since}T00:00:00`).getTime()) / 86400000));
    api.myStats(days).then(setStats).catch(() => undefined);
  }, [vendorId, since]);
  if (!stats) return null;
  const cells: [string, number][] = [['Views', stats.views], ['Saves', stats.saves], ['Requests', stats.requests], ['Booked', stats.booked]];
  return (
    <View style={styles.card}>
      <AppText size={15} weight="bold">What your founding months brought</AppText>
      <AppText size={13} color={colors.muted}>{`Since ${bothCalendars(since)}`}</AppText>
      <View style={styles.statRow}>
        {cells.map(([label, n]) => (
          <View key={label} style={styles.stat}>
            <AppText size={22} weight="bold">{n.toLocaleString('en-IN')}</AppText>
            <AppText size={12.5} color={colors.muted}>{label}</AppText>
          </View>
        ))}
      </View>
    </View>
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
  tab: { flex: 1, minHeight: 54, paddingVertical: 4, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  tabOn: { backgroundColor: colors.sindoor },
  card: { marginTop: 12, padding: 18, borderRadius: radius.lg, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, gap: 4 },
  row: { minHeight: 44, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: 1, borderTopColor: colors.line },
  rowFirst: { marginTop: 10 },
  value: { maxWidth: '50%', textAlign: 'right' },
  note: { marginTop: 14 },
  statRow: { marginTop: 10, flexDirection: 'row', gap: 8 },
  stat: { flex: 1, padding: 10, borderRadius: radius.md, backgroundColor: colors.canvas, alignItems: 'center' },
});
