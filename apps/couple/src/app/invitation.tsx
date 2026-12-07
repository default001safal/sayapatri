import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, Share, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Chip, PrimaryButton } from '@/components/buttons';
import { Toggle } from '@/components/controls';
import { TextField } from '@/components/fields';
import { QrCode } from '@/components/QrCode';
import { BackHeader, ListCard, ListRow } from '@/components/ui';
import * as api from '@/data/api';
import type { Invitation, Rsvp } from '@/data/api';
import { getEvent } from '@/data/events';
import { adChipLabel, dateLabel, fromKey, toAD, type DateKey } from '@/lib/bs-calendar';
import { useLaunchInfo } from '@/lib/launch';
import { DEMO } from '@/lib/mode';
import { track } from '@/lib/track';
import { page } from '@/lib/web';
import { usePlanner } from '@/store/planner';
import { colors, layout, radius } from '@/theme/tokens';

const iso = (key: DateKey) => {
  const d = toAD(fromKey(key));
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const toLines = (s: { time: string; what: string }[]) => s.map((x) => `${x.time} ${x.what}`.trim()).join('\n');
const fromLines = (text: string) =>
  text.split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 12).map((l) => {
    const m = /^(\d{1,2}[:.]\d{2}\s*(?:am|pm)?|\d{1,2}\s*(?:am|pm))\s+(.*)$/i.exec(l);
    return m ? { time: m[1], what: m[2] } : { time: '', what: l };
  });

/**
 * The invitation: a page for the day that guests open from WhatsApp, Viber or the QR on a printed
 * card. They answer there, and the answers come back here. After the day, if the family agrees,
 * it names the vendors who did the work, each linking to their own page.
 */
export default function InvitationScreen() {
  const p = usePlanner();
  const l = useLaunchInfo();
  const ev = getEvent(p.kind);
  const dates = [...new Set([...Object.values(p.booked), ...p.laganDates])].sort();
  const fresh = (): Invitation => ({
    title: p.kind === 'wedding' ? [p.brideName, p.groomName].filter(Boolean).join(' & ') || 'Our wedding' : `${p.subjectName ? `${p.subjectName}’s ` : ''}${ev.label.toLowerCase()}`,
    hosts: '', dateKey: dates[0], dateAd: dates[0] ? iso(dates[0]) : undefined, time: '', venue: '', mapUrl: '', schedule: [], message: '', credits: true, published: false,
  });
  const online = !DEMO && Boolean(p.weddingId);
  const [inv, setInv] = useState<Invitation | null>(() => (online ? null : fresh()));
  const [schedule, setSchedule] = useState('');
  const [rsvps, setRsvps] = useState<Rsvp[]>([]);
  const [busy, setBusy] = useState(false);
  const say = (err: unknown) => p.showToast({ text: err instanceof Error ? err.message : 'Something went wrong. Please try again.', icon: 'information-circle' });

  useEffect(() => {
    if (!online || !p.weddingId) return;
    api.loadInvitation(p.weddingId).then((i) => {
      const got = i ?? fresh();
      setInv(got);
      setSchedule(toLines(got.schedule));
    }).catch(say);
    api.loadRsvps().then(setRsvps).catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.weddingId]);

  if (!inv) {
    return (
      <SafeAreaView edges={['top']} style={styles.screen}>
        <ActivityIndicator color={colors.sindoor} style={styles.loading} />
      </SafeAreaView>
    );
  }
  const set = (patch: Partial<Invitation>) => setInv({ ...inv, ...patch });
  const url = inv.slug ? `${l.siteUrl}/i/${inv.slug}` : undefined;
  const save = async (publish?: boolean) => {
    const next = { ...inv, schedule: fromLines(schedule), published: publish ?? inv.published };
    setBusy(true);
    try {
      const slug = DEMO || !p.weddingId ? 'demo1234' : await api.saveInvitation(p.weddingId, next);
      setInv({ ...next, slug });
      if (publish) track('invitation_published');
      p.showToast({ text: publish ? 'Your invitation is live. Share the link.' : 'Saved.', icon: 'tick-02' });
    } catch (err) {
      say(err);
    } finally {
      setBusy(false);
    }
  };
  const coming = rsvps.filter((r) => r.coming);
  const heads = coming.reduce((n, r) => n + r.guests, 0);

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <ScrollView contentContainerStyle={[styles.content, page]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <BackHeader title="Invitation" ne="निम्तो" sub={inv.published ? 'Live: guests can open it' : 'Not shared yet'} />

        {inv.published && url ? (
          <View style={styles.share}>
            <QrCode value={url} size={168} />
            <AppText size={14} weight="bold" selectable>{url.replace(/^https:\/\//, '')}</AppText>
            <AppText size={13} lineHeight={18} color={colors.muted} align="center">Send it on WhatsApp or Viber. Give the QR to whoever prints your cards.</AppText>
            <PrimaryButton label="Send the link" onPress={() => Share.share({ message: `${inv.title}: you’re invited. ${url}` }).catch(() => undefined)} style={styles.stretch} />
          </View>
        ) : null}

        {rsvps.length ? (
          <ListCard style={styles.block}>
            <ListRow first icon="user-group" label={`${heads} coming`} sub={`${coming.length} answered yes · ${rsvps.length - coming.length} can’t come`} />
            {rsvps.slice(0, 8).map((r, i) => (
              <ListRow key={`${r.name}${i}`} icon={r.coming ? 'tick-02' : 'cancel-01'} label={r.name} sub={[r.coming ? `${r.guests} coming` : 'Can’t come', r.note].filter(Boolean).join(' · ')} />
            ))}
          </ListCard>
        ) : null}

        <TextField label="Title" value={inv.title} onChangeText={(t) => set({ title: t })} maxLength={80} style={styles.field} />
        <TextField label="From" value={inv.hosts} onChangeText={(t) => set({ hosts: t })} maxLength={120} placeholder="The Shrestha family" style={styles.field} />
        {dates.length ? (
          <>
            <AppText size={14} weight="semibold" style={styles.field}>The day</AppText>
            <View style={styles.chips}>
              {dates.slice(0, 8).map((k) => (
                <Chip key={k} label={`${dateLabel(k)} · ${adChipLabel(k)}`} selected={inv.dateKey === k} onPress={() => set({ dateKey: k, dateAd: iso(k) })} height={40} size={14} />
              ))}
            </View>
          </>
        ) : null}
        <TextField label="Time" value={inv.time} onChangeText={(t) => set({ time: t })} maxLength={40} placeholder="From 11 in the morning" style={styles.field} />
        <TextField label="Where" value={inv.venue} onChangeText={(t) => set({ venue: t })} maxLength={120} placeholder="Garden lawn banquet, Jhamsikhel" style={styles.field} />
        <TextField label="Map link" value={inv.mapUrl} onChangeText={(t) => set({ mapUrl: t })} autoCapitalize="none" keyboardType="url" placeholder="https://maps.app.goo.gl/…" style={styles.field} />
        <TextField label="The day, hour by hour" value={schedule} onChangeText={setSchedule} multiline placeholder={'11:00 Puja\n12:30 Bhoj'} style={styles.field} />
        <TextField label="A few words" value={inv.message} onChangeText={(t) => set({ message: t })} multiline maxLength={600} placeholder="Come bless our son on his first rice." style={styles.field} />

        <View style={styles.toggle}>
          <View style={styles.flex}>
            <AppText size={14.5} weight="semibold">Thank your vendors after the day</AppText>
            <AppText size={13} lineHeight={18} color={colors.muted}>The page then names who did the work, so guests can find them.</AppText>
          </View>
          <Toggle label="Thank your vendors" value={inv.credits} onChange={() => set({ credits: !inv.credits })} />
        </View>

        <PrimaryButton label={busy ? 'Saving…' : inv.published ? 'Save changes' : 'Make it live'} disabled={busy || !inv.title.trim()} onPress={() => save(inv.published ? undefined : true)} style={styles.save} />
        {inv.published ? (
          <AppText size={13.5} color={colors.sindoor} onPress={() => save(false)} style={styles.unpublish}>Take it down</AppText>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { paddingHorizontal: layout.gutter, paddingBottom: 48 },
  loading: { marginTop: 60 },
  share: { marginTop: 14, padding: 18, borderRadius: radius.lg, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, alignItems: 'center', gap: 8 },
  stretch: { alignSelf: 'stretch', marginTop: 6 },
  block: { marginTop: 14 },
  field: { marginTop: 14 },
  chips: { marginTop: 8, flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  toggle: { marginTop: 18, flexDirection: 'row', alignItems: 'center', gap: 12 },
  save: { marginTop: 22 },
  unpublish: { marginTop: 14, alignSelf: 'center', textDecorationLine: 'underline' },
});
