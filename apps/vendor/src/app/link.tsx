import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Platform, Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { PrimaryButton, SecondaryButton } from '@/components/buttons';
import { Icon } from '@/components/Icon';
import { QrCode } from '@/components/QrCode';
import { BackHeader } from '@/components/ui';
import * as api from '@/data/api';
import type { LinkAsk } from '@/data/api';
import { dateLabel } from '@/lib/bs-calendar';
import { useLaunchInfo } from '@/lib/launch';
import { DEMO } from '@/lib/mode';
import { track } from '@/lib/track';
import { page } from '@/lib/web';
import { useBusiness } from '@/store/business';
import { colors, layout, radius } from '@/theme/tokens';

const KIND: Record<string, string> = { wedding: 'Wedding', pasni: 'Pasni', bratabandha: 'Bratabandha', housewarming: 'Griha pravesh', birthday: 'Birthday', puja: 'Puja', rites: 'Rites', other: 'Something else' };
const digits = (s: string) => s.replace(/[^\d+]/g, '');
const isEmail = (s: string) => s.includes('@');

/**
 * Your link: the page families open from your Instagram bio, WhatsApp status or a QR on your
 * visiting card. It shows your packages, prices and free saait days, and anyone can ask for a
 * date from it without an account. What they ask lands here, and on your phone at once.
 */
export default function LinkScreen() {
  const b = useBusiness();
  const l = useLaunchInfo();
  const [slug, setSlug] = useState<string | undefined>(DEMO ? 'garden-lawn' : undefined);
  const [asks, setAsks] = useState<LinkAsk[] | null>(DEMO ? [{ id: 'd1', at: new Date().toISOString(), name: 'Sita Shrestha', contact: '9841234567', dateKey: '2083-11-16', guests: 300, kind: 'pasni', status: 'new' }] : null);
  const say = (err: unknown) => b.showToast({ text: err instanceof Error ? err.message : 'Something went wrong. Please try again.', icon: 'information-circle' });

  const load = useCallback(() => {
    if (DEMO || !b.vendorId) return;
    api.loadLinkInfo(b.vendorId).then((i) => setSlug(i.slug)).catch(say);
    api.loadLinkAsks(b.vendorId).then(setAsks).catch(say);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [b.vendorId]);
  useEffect(load, [load]);

  const url = slug ? `${l.siteUrl}/v/${slug}` : undefined;
  const share = () => {
    if (!url) return;
    track('link_shared');
    Share.share({ message: `${b.name} on Sayapatri: packages, prices and our free saait days. Ask for your date here: ${url}` }).catch(() => undefined);
  };
  const mark = async (a: LinkAsk, status: LinkAsk['status']) => {
    setAsks((list) => list?.map((x) => (x.id === a.id ? { ...x, status } : x)) ?? null);
    if (!DEMO) api.markLinkAsk(a.id, status).catch((err) => { say(err); load(); });
  };
  const reach = (a: LinkAsk, how: 'call' | 'whatsapp' | 'email') => {
    mark(a, 'answered');
    const n = digits(a.contact);
    const intl = n.startsWith('+') ? n.slice(1) : n.length === 10 ? `977${n}` : n;
    const to = how === 'email' ? `mailto:${a.contact}` : how === 'call' ? `tel:${n}` : `https://wa.me/${intl}?text=${encodeURIComponent(`Namaste ${a.name}, this is ${b.name}. You asked about ${a.dateKey ? dateLabel(a.dateKey) : 'a date'} on Sayapatri.`)}`;
    Linking.openURL(to).catch(() => undefined);
  };
  const open = asks?.filter((a) => a.status === 'new') ?? [];
  const done = asks?.filter((a) => a.status !== 'new') ?? [];

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <ScrollView contentContainerStyle={[styles.content, page]} showsVerticalScrollIndicator={false}>
        <BackHeader title="Your link" ne="तपाईंको लिंक" sub="For your Instagram bio, WhatsApp status and visiting card" />

        <View style={styles.card}>
          {url ? (
            <>
              <QrCode value={url} size={196} />
              <AppText size={15} weight="bold" selectable style={styles.url}>
                {url.replace(/^https:\/\//, '')}
              </AppText>
              <AppText size={13.5} lineHeight={19} color={colors.muted} align="center">
                Families see your packages, prices and which coming saait days are free, and ask for theirs. No app or account needed.
              </AppText>
              <PrimaryButton label="Share my link" onPress={share} style={styles.button} />
              {Platform.OS === 'web' ? <SecondaryButton label="Open it" icon="share-08" onPress={() => Linking.openURL(url)} style={styles.button} /> : null}
            </>
          ) : (
            <ActivityIndicator color={colors.sindoor} />
          )}
        </View>
        {!b.live ? (
          <AppText size={13.5} lineHeight={19} color={colors.marigoldDeep} style={styles.note}>
            Your link works once your listing is live, after review.
          </AppText>
        ) : null}

        <AppText size={16} weight="bold" style={styles.section}>
          {open.length ? `Waiting for you · ${open.length}` : 'Asked from your link'}
        </AppText>
        {asks === null ? <ActivityIndicator color={colors.sindoor} /> : null}
        {asks?.length === 0 ? (
          <AppText size={14} lineHeight={20} color={colors.muted}>
            Nobody yet. Put the link in your Instagram bio and on your WhatsApp status, and print the QR on your visiting card.
          </AppText>
        ) : null}
        {[...open, ...done].map((a) => (
          <View key={a.id} style={[styles.ask, a.status !== 'new' && styles.askDone]}>
            <View style={styles.askHead}>
              <AppText size={15} weight="bold" style={styles.flex}>
                {a.name}
              </AppText>
              {a.status !== 'new' ? (
                <AppText size={12} weight="semibold" color={colors.green}>
                  {a.status === 'answered' ? 'Answered' : 'Closed'}
                </AppText>
              ) : null}
            </View>
            <AppText size={13.5} color={colors.muted}>
              {[a.kind ? KIND[a.kind] ?? a.kind : null, a.dateKey ? dateLabel(a.dateKey) : 'Date not fixed', a.guests ? `${a.guests} guests` : null, a.contact].filter(Boolean).join(' · ')}
            </AppText>
            {a.note ? (
              <AppText size={14} lineHeight={20} style={styles.askNote}>
                {a.note}
              </AppText>
            ) : null}
            <View style={styles.actions}>
              {isEmail(a.contact) ? (
                <Action icon="mail-open-01" label="Email" onPress={() => reach(a, 'email')} />
              ) : (
                <>
                  <Action icon="call-02" label="Call" onPress={() => reach(a, 'call')} />
                  <Action icon="bubble-chat" label="WhatsApp" onPress={() => reach(a, 'whatsapp')} />
                </>
              )}
              {a.status === 'new' ? <Action icon="tick-02" label="Done" onPress={() => mark(a, 'answered')} /> : null}
            </View>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

function Action({ icon, label, onPress }: { icon: 'call-02' | 'bubble-chat' | 'mail-open-01' | 'tick-02'; label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.action, pressed && { opacity: 0.7 }]}>
      <Icon name={icon} size={16} color={colors.sindoor} strokeWidth={1.8} />
      <AppText size={13.5} weight="bold" color={colors.sindoor}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { paddingHorizontal: layout.gutter, paddingBottom: 40 },
  card: { marginTop: 14, padding: 20, borderRadius: radius.lg, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, alignItems: 'center', gap: 10 },
  url: { marginTop: 4 },
  button: { alignSelf: 'stretch' },
  note: { marginTop: 10 },
  section: { marginTop: 26, marginBottom: 10 },
  ask: { padding: 14, borderRadius: radius.lg, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, marginBottom: 10, gap: 4 },
  askDone: { opacity: 0.7 },
  askHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  askNote: { marginTop: 4 },
  actions: { marginTop: 8, flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  action: { minHeight: 40, paddingHorizontal: 14, borderRadius: 20, borderWidth: 1, borderColor: colors.line, flexDirection: 'row', alignItems: 'center', gap: 6 },
});
