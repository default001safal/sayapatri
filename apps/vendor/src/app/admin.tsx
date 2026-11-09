import { Image } from 'expo-image';
import { useCallback, useEffect, useState } from 'react';
import { Linking, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { PrimaryButton, SecondaryButton, TextButton } from '@/components/buttons';
import { TextField } from '@/components/fields';
import { Dialog } from '@/components/sheet';
import { BackHeader, ListCard } from '@/components/ui';
import { CATEGORIES } from '@/data/categories';
import * as api from '@/data/api';
import { monthLabel, todayBs } from '@/lib/bs-calendar';
import { useBusiness, type PastWedding } from '@/store/business';
import { colors, layout, radius } from '@/theme/tokens';

type Decision = { item: api.ReviewItem; kind: 'needs_more' | 'rejected' };

/**
 * The review team's queue: vendors who sent their work, oldest first. Approve (they go live with
 * this month's badge), ask for more (say what), or reject. Only admins get here; the database
 * refuses everyone else regardless.
 */
export default function ReviewScreen() {
  const toast = useBusiness((s) => s.showToast);
  const [items, setItems] = useState<api.ReviewItem[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [asking, setAsking] = useState<Decision | null>(null);
  const [note, setNote] = useState('');
  const now = todayBs();
  const badge = monthLabel(now.year, now.month);

  const fetchQueue = useCallback(
    () =>
      api.loadReviewQueue().catch((err: unknown) => {
        toast({ text: err instanceof Error ? err.message : 'Couldn’t load the queue.', icon: 'information-circle' });
        return [];
      }),
    [toast],
  );
  const load = useCallback(() => fetchQueue().then(setItems), [fetchQueue]);
  useEffect(() => {
    fetchQueue().then(setItems);
  }, [fetchQueue]);

  const decide = async (item: api.ReviewItem, kind: 'approved' | 'needs_more' | 'rejected', text?: string) => {
    setBusy(item.vendor_id);
    try {
      await api.reviewVendor(item.vendor_id!, kind, text, kind === 'approved' ? badge : undefined);
      toast({ text: kind === 'approved' ? `${item.vendor_name} is live.` : kind === 'needs_more' ? `Asked ${item.vendor_name} for more.` : `${item.vendor_name} rejected.`, icon: 'checkmark-badge-01' });
      await load();
    } catch (err) {
      toast({ text: err instanceof Error ? err.message : 'That didn’t save. Try again.', icon: 'information-circle' });
    } finally {
      setBusy(null);
    }
  };

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <View style={styles.head}>
        <BackHeader title="Review vendors" ne="जाँच" sub={items ? `${items.length} waiting` : 'Loading…'} right={<TextButton label="Refresh" onPress={load} size={14} />} />
      </View>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {items?.length === 0 ? (
          <AppText size={15} color={colors.muted} align="center" style={styles.empty}>
            Nobody is waiting. New submissions show up here.
          </AppText>
        ) : null}
        {items?.map((item) => {
          const past = (Array.isArray(item.past_work) ? item.past_work : []) as PastWedding[];
          const cat = CATEGORIES.find((c) => c.id === item.category)?.label ?? item.category;
          const links = [item.instagram && ['Instagram', item.instagram], item.facebook && ['Facebook', item.facebook], item.tiktok && ['TikTok', item.tiktok], item.website && ['Website', item.website]].filter(Boolean) as [string, string][];
          return (
            <ListCard key={item.vendor_id} style={styles.card}>
              <View style={styles.pad}>
                <AppText size={17} weight="bold">{item.vendor_name}</AppText>
                <AppText size={13.5} color={colors.muted}>
                  {`${cat} · ${item.area}${item.owner_phone ? ` · ${item.owner_phone}` : ''}`}
                </AppText>
                {item.status === 'needs_more' ? (
                  <AppText size={13} color={colors.sindoor} style={styles.gap}>{`Waiting on them: ${item.reviewer_note ?? ''}`}</AppText>
                ) : null}

                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.photos}>
                  {item.photoUrls.slice(0, 12).map((uri) => (
                    <Image key={uri} source={{ uri }} style={styles.photo} contentFit="cover" />
                  ))}
                </ScrollView>
                <AppText size={13} color={colors.muted}>
                  {`${item.photos ?? 0} photos · ${item.packageNames.length ? item.packageNames.join(', ') : 'no packages'}`}
                </AppText>

                <AppText size={13.5} weight="semibold" style={styles.gap}>Pages</AppText>
                {links.length ? (
                  links.map(([label, url]) => (
                    <TextButton key={label} label={`${label}: ${url}`} size={13.5} color={colors.sindoor} onPress={() => Linking.openURL(/^https?:/.test(url) ? url : `https://${url.replace(/^@/, label === 'Instagram' ? 'instagram.com/' : label === 'TikTok' ? 'tiktok.com/@' : '')}`)} />
                  ))
                ) : (
                  <AppText size={13} color={colors.muted}>None given</AppText>
                )}

                <AppText size={13.5} weight="semibold" style={styles.gap}>{`Past weddings (${past.length})`}</AppText>
                {past.map((p, i) => (
                  <AppText key={i} size={13} color={colors.muted}>{`${p.couple} · ${p.date} · ${p.photos} photos`}</AppText>
                ))}
                {item.registration_no ? <AppText size={13} color={colors.muted} style={styles.gap}>{`Registration ${item.registration_no}`}</AppText> : null}

                <View style={styles.actions}>
                  <PrimaryButton label={busy === item.vendor_id ? 'Saving…' : `Approve · ${badge}`} height={48} disabled={busy !== null} onPress={() => decide(item, 'approved')} />
                  <SecondaryButton label="Ask for more" onPress={() => { setNote(''); setAsking({ item, kind: 'needs_more' }); }} />
                  <TextButton label="Reject" size={14} color={colors.muted} onPress={() => { setNote(''); setAsking({ item, kind: 'rejected' }); }} />
                </View>
              </View>
            </ListCard>
          );
        })}
      </ScrollView>

      <Dialog
        visible={asking !== null}
        onClose={() => setAsking(null)}
        title={asking?.kind === 'rejected' ? `Reject ${asking.item.vendor_name}?` : `What does ${asking?.item.vendor_name ?? ''} need to add?`}
        body={asking?.kind === 'rejected' ? 'They’ll be told why. Their listing stays hidden.' : 'They see this in the app and get a notification.'}>
        <TextField label={asking?.kind === 'rejected' ? 'Why (optional)' : 'What’s missing'} value={note} onChangeText={setNote} multiline />
        <PrimaryButton
          label={asking?.kind === 'rejected' ? 'Reject' : 'Send'}
          disabled={asking?.kind === 'needs_more' && !note.trim()}
          onPress={() => {
            const a = asking!;
            setAsking(null);
            decide(a.item, a.kind, note.trim());
          }}
        />
        <SecondaryButton label="Cancel" onPress={() => setAsking(null)} />
      </Dialog>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  head: { paddingHorizontal: layout.gutter },
  content: { paddingHorizontal: layout.gutter, paddingBottom: 40, gap: 14 },
  empty: { marginTop: 60 },
  card: { marginTop: 4 },
  pad: { padding: 16 },
  gap: { marginTop: 10 },
  photos: { marginVertical: 10 },
  photo: { width: 84, height: 84, borderRadius: radius.md, marginRight: 6, backgroundColor: colors.lokta },
  actions: { marginTop: 16, gap: 8 },
});
