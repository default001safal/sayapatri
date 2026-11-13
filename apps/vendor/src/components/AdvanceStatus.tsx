import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Icon } from '@/components/Icon';
import * as api from '@/data/api';
import { money } from '@/data/world';
import { DEMO } from '@/lib/mode';
import { useBusiness } from '@/store/business';
import { colors, radius } from '@/theme/tokens';

const HOW: Record<string, string> = { khalti: 'Khalti', esewa: 'eSewa', cash: 'cash', bank: 'bank transfer' };

/**
 * Whether the couple has paid the advance. Paid in the app, it shows here by itself; paid in cash
 * or by bank, the vendor says so (and the couple sees it in their chat).
 */
export function AdvanceStatus({ requestId, advance: fallback, currency: fallbackCurrency }: { requestId: string; advance: number; currency: string }) {
  const showToast = useBusiness((s) => s.showToast);
  const [info, setInfo] = useState<api.AdvanceInfo | null>(null);
  const [sample, setSample] = useState<string | null>(null);
  const [round, setRound] = useState(0);

  useEffect(() => {
    if (DEMO) return;
    let live = true;
    api
      .bookingPayment(requestId)
      .then((i) => live && setInfo(i))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [requestId, round]);

  const advance = info?.advance ?? fallback;
  const currency = info?.currency ?? fallbackCurrency;
  const paidWith = DEMO ? sample : info?.paidAt ? (info.paidWith ?? 'cash') : null;
  if (advance <= 0 && !paidWith) return null;

  const mark = async (method: 'cash' | 'bank') => {
    if (DEMO) {
      setSample(method);
      return;
    }
    try {
      await api.markAdvancePaid(requestId, method);
      setRound((n) => n + 1);
      showToast({ text: 'Marked as received. The couple sees it too.', icon: 'checkmark-badge-01' });
    } catch (err) {
      showToast({ text: err instanceof Error ? err.message : 'Couldn’t save that.', icon: 'information-circle' });
    }
  };

  if (paidWith) {
    return (
      <View style={styles.row} accessible accessibilityLabel={`Advance of ${money(advance, currency)} received by ${HOW[paidWith] ?? paidWith}`}>
        <Icon name="checkmark-circle-02" size={17} color={colors.green} strokeWidth={1.8} />
        <AppText size={13} weight="semibold" color={colors.paperInk} style={styles.flex}>
          {`Advance of ${money(advance, currency)} received · ${HOW[paidWith] ?? paidWith}`}
        </AppText>
      </View>
    );
  }
  return (
    <View style={styles.wrap}>
      <AppText size={13} color={colors.paperMuted}>
        {`Advance of ${money(advance, currency)} not paid yet. Couples can pay it in the app; if they paid you directly, say so:`}
      </AppText>
      <View style={styles.row}>
        {(['cash', 'bank'] as const).map((m) => (
          <Pressable key={m} accessibilityRole="button" onPress={() => mark(m)} style={({ pressed }) => [styles.pill, pressed && styles.pressed]}>
            <AppText size={13.5} weight="semibold" color={colors.paperInk}>
              {m === 'cash' ? 'Got it in cash' : 'Got it by bank'}
            </AppText>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  wrap: { gap: 8, marginTop: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 },
  pill: { flex: 1, minHeight: 40, borderRadius: radius.md, borderWidth: 1, borderColor: colors.lineStrong, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  pressed: { backgroundColor: colors.lokta },
});
