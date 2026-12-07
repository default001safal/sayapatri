import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Chip, PrimaryButton } from '@/components/buttons';
import { TextField } from '@/components/fields';
import { Sheet } from '@/components/sheet';
import * as api from '@/data/api';
import { calendarFreshness, getCategory, getVendor, isVendor, type Vendor } from '@/data/vendors';
import { DEMO } from '@/lib/mode';
import { usePlanner } from '@/store/planner';
import { colors, radius } from '@/theme/tokens';

/** "Calendar updated 3 days ago", under the dates, so families know how far to trust "free". */
export function Freshness({ vendor }: { vendor: Vendor }) {
  const f = calendarFreshness(vendor);
  if (!f) return null;
  return (
    <AppText size={12.5} color={f.days > 14 ? colors.marigoldDeep : colors.muted} style={styles.fresh}>
      {f.days > 14 ? `${f.label}: ask them to confirm` : f.label}
    </AppText>
  );
}

/** The vendors this one works with, as they named them, each opening its page. */
export function WorksWith({ vendor }: { vendor: Vendor }) {
  const list = (vendor.partners ?? []).map(getVendor).filter(isVendor).slice(0, 8);
  if (!list.length) return null;
  return (
    <>
      <AppText font="display" size={19} lineHeight={24} accessibilityRole="header" style={styles.section}>
        Works with
      </AppText>
      <AppText size={13.5} lineHeight={19} color={colors.muted}>
        {`The vendors ${vendor.name} trusts for the rest of the day.`}
      </AppText>
      <View style={styles.team}>
        {list.map((p) => (
          <Pressable key={p.id} accessibilityRole="link" onPress={() => router.push({ pathname: '/vendor/[id]', params: { id: p.id } })} style={({ pressed }) => [styles.partner, pressed && { opacity: 0.8 }]}>
            <AppText size={14} weight="bold" numberOfLines={1}>{p.name}</AppText>
            <AppText size={12.5} color={colors.muted}>{`${getCategory(p.category).short} · ${p.area}`}</AppText>
          </Pressable>
        ))}
      </View>
    </>
  );
}

const REASONS: [string, string][] = [['wrong', 'Something on it isn’t true'], ['fake', 'It isn’t a real business'], ['scam', 'They asked for money in a way that felt wrong'], ['rude', 'They were rude or unsafe'], ['other', 'Something else']];

/** "Report this listing": goes to the review team, never to the vendor. */
export function ReportLink({ vendor }: { vendor: Vendor }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<string>();
  const [note, setNote] = useState('');
  const toast = usePlanner((s) => s.showToast);
  const send = async () => {
    if (!reason) return;
    try {
      if (!DEMO) await api.reportVendor(vendor.id, reason, note);
      toast({ text: 'Thank you. Our team will look at it.', icon: 'tick-02' });
      setOpen(false);
    } catch {
      toast({ text: 'That didn’t go through. Try again.', icon: 'information-circle' });
    }
  };
  return (
    <>
      <Pressable accessibilityRole="button" onPress={() => setOpen(true)} hitSlop={8} style={styles.report}>
        <AppText size={13} color={colors.muted} style={styles.underline}>Report this listing</AppText>
      </Pressable>
      <Sheet visible={open} onClose={() => setOpen(false)} ne="उजुरी" title="Report this listing" sub="It goes to our review team, not to the vendor"
        footer={<PrimaryButton label="Send" disabled={!reason} onPress={send} style={styles.flex} />}>
        <View style={styles.reasons}>
          {REASONS.map(([id, label]) => <Chip key={id} label={label} selected={reason === id} onPress={() => setReason(id)} height={40} size={14} />)}
        </View>
        <TextField label="A few words" value={note} onChangeText={setNote} multiline maxLength={500} placeholder="What happened?" style={styles.note} />
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  fresh: { marginTop: 8 },
  section: { marginTop: 28, marginBottom: 6 },
  team: { marginTop: 10, flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  partner: { width: '48%', flexGrow: 1, padding: 12, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white, gap: 2 },
  report: { marginTop: 28, alignSelf: 'center', minHeight: 44, justifyContent: 'center' },
  underline: { textDecorationLine: 'underline' },
  reasons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  note: { marginTop: 14 },
});

/**
 * The replacement promise: a booked vendor has dropped out. The family says so (it goes on record
 * for our review team), the booking closes, and verified vendors of the same kind who are free on
 * that day come straight back. Best effort; no money moves through us.
 */
export function DropoutSheet({ vendor, requestId, onClose }: { vendor: Vendor; requestId?: string; onClose: () => void }) {
  const [note, setNote] = useState('');
  const [step, setStep] = useState<'ask' | 'busy' | 'found'>('ask');
  const [found, setFound] = useState<api.Replacement[]>([]);
  const toast = usePlanner((s) => s.showToast);
  const go = async () => {
    setStep('busy');
    try {
      if (!DEMO && requestId) {
        await api.vendorDroppedOut(requestId, note);
        setFound(await api.replacements(requestId));
      }
      usePlanner.setState((s) => {
        const booked = { ...s.booked };
        delete booked[vendor.id];
        return { booked };
      });
      setStep('found');
    } catch (err) {
      toast({ text: err instanceof Error ? err.message : 'That didn’t go through. Try again.', icon: 'information-circle' });
      setStep('ask');
    }
  };
  const kind = getCategory(vendor.category).short.toLowerCase();
  return (
    <Sheet
      visible
      onClose={onClose}
      ne="अर्को खोज्नुहोस्"
      title={step === 'found' ? `Free instead of ${vendor.name}` : `${vendor.name} dropped out?`}
      sub={step === 'found' ? `Verified ${kind}s free on your day` : 'We’ll close the booking and show you who’s free instead'}
      footer={step === 'found' ? <PrimaryButton label="Done" onPress={onClose} style={styles.flex} /> : <PrimaryButton label={step === 'busy' ? 'Looking…' : 'Yes, find someone free'} disabled={step === 'busy'} onPress={go} style={styles.flex} />}>
      {step === 'found' ? (
        found.length ? (
          <View style={styles.team}>
            {found.map((r) => (
              <Pressable key={r.id} accessibilityRole="link" onPress={() => { onClose(); router.push({ pathname: '/vendor/[id]', params: { id: r.id } }); }} style={({ pressed }) => [styles.partner, pressed && { opacity: 0.8 }]}>
                <AppText size={14} weight="bold" numberOfLines={1}>{r.name}</AppText>
                <AppText size={12.5} color={colors.muted}>{[r.area, r.reviewCount ? `★ ${Number(r.rating).toFixed(1)}` : null, r.verifiedIn ? `Verified ${r.verifiedIn}` : null].filter(Boolean).join(' · ')}</AppText>
              </Pressable>
            ))}
          </View>
        ) : (
          <AppText size={14} lineHeight={20} color={colors.muted}>
            {`No verified ${kind} is free on your day yet. Look through everyone in Discover, or write to us from Help and we’ll look with you.`}
          </AppText>
        )
      ) : (
        <>
          <AppText size={14} lineHeight={20} color={colors.muted}>
            {`This tells our review team ${vendor.name} cancelled on you. If you paid them an advance, take that up with them directly: Sayapatri never holds your money.`}
          </AppText>
          <TextField label="What happened?" value={note} onChangeText={setNote} multiline maxLength={500} placeholder="They stopped answering, said they’re double-booked…" style={styles.note} />
        </>
      )}
    </Sheet>
  );
}
