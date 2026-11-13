import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { create } from 'zustand';

import { AppText } from '@/components/AppText';
import { Icon } from '@/components/Icon';
import * as api from '@/data/api';
import { vendorCurrency, type Vendor } from '@/data/vendors';
import { formatMoney } from '@/lib/format';
import { DEMO } from '@/lib/mode';
import { track } from '@/lib/track';
import { usePlanner } from '@/store/planner';
import { colors, radius } from '@/theme/tokens';

const WALLET_NAME: Record<string, string> = { khalti: 'Khalti', esewa: 'eSewa', cash: 'cash', bank: 'bank transfer' };

/** Sample payments in demo mode, kept while the app is open. */
const useSamplePaid = create<{ paid: Record<string, string>; pay: (vendorId: string, wallet: string) => void }>((set) => ({
  paid: {},
  pay: (vendorId, wallet) => set((s) => ({ paid: { ...s.paid, [vendorId]: wallet } })),
}));

/**
 * The booking's advance: paid (and how), or paid right here with Khalti or eSewa. The amount is
 * the booking's, from the database; the wallet's own answer is what marks it paid. Vendors abroad,
 * and bookings with no advance, are paid the way couple and vendor agree.
 */
export function AdvancePay({ vendor, requestId, fallbackAdvance }: { vendor: Vendor; requestId?: string; fallbackAdvance: number }) {
  const showToast = usePlanner((s) => s.showToast);
  const sample = useSamplePaid();
  const [info, setInfo] = useState<api.AdvanceInfo | null>(null);
  const [wallets, setWallets] = useState<{ mode: 'off' | 'test' | 'live'; providers: api.Wallet[] }>({ mode: 'off', providers: [] });
  const [busy, setBusy] = useState<api.Wallet | null>(null);
  const [round, setRound] = useState(0);

  useEffect(() => {
    if (DEMO || !requestId) return;
    let live = true;
    Promise.all([api.bookingPayment(requestId), api.paymentOptions()])
      .then(([i, w]) => {
        if (!live) return;
        setInfo(i);
        setWallets(w);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [requestId, round]);

  const currency = info?.currency ?? vendorCurrency(vendor);
  const advance = info?.advance || fallbackAdvance;
  const paidWith = DEMO ? sample.paid[vendor.id] : info?.paidAt ? (info.paidWith ?? 'cash') : undefined;
  const offered: api.Wallet[] = DEMO ? (currency === 'NPR' ? ['khalti', 'esewa'] : []) : info?.payable ? wallets.providers : [];

  const pay = async (wallet: api.Wallet) => {
    setBusy(wallet);
    track('advance_pay', { wallet });
    try {
      if (DEMO) {
        await new Promise((r) => setTimeout(r, 900));
        sample.pay(vendor.id, wallet);
        showToast({ text: `Sample payment: no money moved. ${vendor.name} sees the advance as paid.`, icon: 'checkmark-badge-01' });
        return;
      }
      const started = await api.startPayment(requestId!, wallet);
      await WebBrowser.openAuthSessionAsync(started.url, 'sayapatri://paid');
      const status = await api.checkPayment(started.payment_id);
      if (status === 'completed') showToast({ text: `Advance paid. ${vendor.name} can see it.`, icon: 'checkmark-badge-01' });
      else if (status === 'failed') showToast({ text: 'Not paid, and nothing was taken. You can try again.', icon: 'information-circle' });
      else showToast({ text: `${WALLET_NAME[wallet]} hasn’t confirmed it yet. It shows here once they do.`, icon: 'information-circle' });
      setRound((n) => n + 1);
    } catch (err) {
      showToast({ text: err instanceof Error ? err.message : 'Couldn’t reach the wallet.', icon: 'information-circle' });
    } finally {
      setBusy(null);
    }
  };

  if (paidWith) {
    return (
      <View style={styles.paid} accessible accessibilityLabel={`Advance of ${formatMoney(advance, currency)} paid with ${WALLET_NAME[paidWith] ?? paidWith}`}>
        <Icon name="checkmark-circle-02" size={17} color={colors.green} strokeWidth={1.8} />
        <AppText size={13} weight="semibold" color={colors.paperInk} style={styles.flex}>
          {`Advance of ${formatMoney(advance, currency)} paid · ${WALLET_NAME[paidWith] ?? paidWith}`}
        </AppText>
      </View>
    );
  }

  return (
    <View style={styles.wrap}>
      <AppText size={12.5} color={colors.paperMuted}>
        {offered.length
          ? `Advance to confirm: ${formatMoney(advance, currency)} · the rest on the day`
          : `Advance to confirm: ${formatMoney(advance, currency)} · pay ${vendor.name} as you agree`}
      </AppText>
      {offered.length ? (
        <>
          <View style={styles.row}>
            {offered.map((w) => (
              <Pressable
                key={w}
                accessibilityRole="button"
                accessibilityLabel={`Pay the advance with ${WALLET_NAME[w]}`}
                disabled={busy !== null}
                onPress={() => pay(w)}
                style={({ pressed }) => [styles.wallet, pressed && styles.pressed, busy && busy !== w && styles.dim]}>
                {busy === w ? <ActivityIndicator size="small" color={colors.sindoor} /> : null}
                <AppText size={14} weight="semibold" color={colors.paperInk}>
                  {`Pay with ${WALLET_NAME[w]}`}
                </AppText>
              </Pressable>
            ))}
          </View>
          <AppText size={11.5} lineHeight={15} color={colors.paperMuted}>
            {wallets.mode === 'test' || DEMO ? 'Test payments: no real money moves.' : `Paid to Sayapatri and passed on to ${vendor.name}.`}
          </AppText>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  wrap: { gap: 8 },
  row: { flexDirection: 'row', gap: 8 },
  wallet: {
    flex: 1,
    minHeight: 42,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: colors.white,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 8,
  },
  pressed: { backgroundColor: colors.lokta },
  dim: { opacity: 0.5 },
  paid: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
