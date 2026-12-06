import { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { PrimaryButton, TextButton } from '@/components/buttons';
import { TextField } from '@/components/fields';
import { Sheet } from '@/components/sheet';
import { ratingLine, Stars } from '@/components/stars';
import { BackHeader } from '@/components/ui';
import * as api from '@/data/api';
import { SAMPLE_REVIEWS } from '@/data/reviews';
import { DEMO } from '@/lib/mode';
import { page } from '@/lib/web';
import { useBusiness } from '@/store/business';
import { colors, layout, radius } from '@/theme/tokens';

/**
 * What couples said after their weddings, newest first. Couples write one each, the day after,
 * and only if they booked through Sayapatri. You can reply once to each, in public.
 */
export default function ReviewsScreen() {
  const { vendorId, rating, reviewCount, showToast, name } = useBusiness();
  const [reviews, setReviews] = useState<api.CoupleReview[] | null>(DEMO ? SAMPLE_REVIEWS : null);
  const [replying, setReplying] = useState<api.CoupleReview | null>(null);

  const fetchReviews = useCallback(
    (): Promise<api.CoupleReview[] | null> =>
      DEMO || !vendorId
        ? Promise.resolve(null)
        : api.loadReviews(vendorId).catch((err: unknown) => {
            showToast({ text: err instanceof Error ? err.message : 'Couldn’t load your reviews.', icon: 'information-circle' });
            return [];
          }),
    [vendorId, showToast],
  );
  useEffect(() => {
    fetchReviews().then((list) => list && setReviews(list));
  }, [fetchReviews]);

  const replied = (id: string, reply: string) =>
    setReviews((list) => list?.map((r) => (r.id === id ? { ...r, reply, repliedAt: new Date().toISOString() } : r)) ?? null);

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <View style={[styles.head, page]}>
        <BackHeader title="Reviews" ne="रिभ्यु" sub={reviews ? ratingLine(rating, DEMO ? reviews.length : reviewCount) : 'Loading…'} />
      </View>
      <ScrollView contentContainerStyle={[styles.content, page]} showsVerticalScrollIndicator={false}>
        {reviews?.length === 0 ? (
          <View style={styles.empty}>
            <AppText size={16} weight="bold" align="center">
              No reviews yet
            </AppText>
            <AppText size={14} lineHeight={20} color={colors.muted} align="center">
              {`After each day you’re booked for, the family can say how it went. Their reviews show on ${name || 'your listing'} for everyone to read.`}
            </AppText>
          </View>
        ) : null}
        {reviews?.map((r) => (
          <View key={r.id} style={styles.card}>
            <View style={styles.top}>
              <Stars value={r.rating} />
              <AppText size={12.5} color={colors.muted}>
                {r.weddingMonth ?? ''}
              </AppText>
            </View>
            <AppText size={15} weight="bold" style={styles.author}>
              {r.authorName}
            </AppText>
            {r.body ? (
              <AppText size={14.5} lineHeight={21}>
                {r.body}
              </AppText>
            ) : null}
            {r.reply ? (
              <View style={styles.reply}>
                <AppText size={12.5} weight="bold" color={colors.muted}>
                  Your reply
                </AppText>
                <AppText size={14} lineHeight={20}>
                  {r.reply}
                </AppText>
              </View>
            ) : (
              <TextButton label="Reply" size={14} color={colors.sindoor} onPress={() => setReplying(r)} style={styles.replyBtn} />
            )}
          </View>
        ))}
      </ScrollView>
      {replying ? <ReplySheet review={replying} onClose={() => setReplying(null)} onDone={replied} /> : null}
    </SafeAreaView>
  );
}

function ReplySheet({ review, onClose, onDone }: { review: api.CoupleReview; onClose: () => void; onDone: (id: string, reply: string) => void }) {
  const showToast = useBusiness((s) => s.showToast);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const send = async () => {
    const reply = text.trim();
    setBusy(true);
    try {
      if (!DEMO) await api.replyToReview(review.id, reply);
      onDone(review.id, reply);
      showToast({ text: `Replied. ${review.authorName.split(' & ')[0]} will see it.`, icon: 'tick-02' });
      onClose();
    } catch (err) {
      showToast({ text: err instanceof Error ? err.message : 'That didn’t send. Try again.', icon: 'information-circle' });
    } finally {
      setBusy(false);
    }
  };
  return (
    <Sheet
      visible
      onClose={onClose}
      ne="जवाफ"
      title={`Reply to ${review.authorName}`}
      sub="Everyone who reads the review sees your reply. You can reply once."
      footer={<PrimaryButton label={busy ? 'Sending…' : 'Send reply'} disabled={!text.trim() || busy} onPress={send} style={styles.flex} />}>
      <TextField label="Your reply" value={text} onChangeText={(t) => setText(t.slice(0, 800))} multiline placeholder="Thank them, or say what you’ve changed since." />
      <AppText size={12.5} color={colors.muted} style={styles.count}>{`${text.length} / 800`}</AppText>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: colors.canvas },
  head: { paddingHorizontal: layout.gutter },
  content: { paddingHorizontal: layout.gutter, paddingBottom: 40, gap: 12 },
  empty: { marginTop: 60, gap: 8, paddingHorizontal: 12 },
  card: { padding: 16, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white, gap: 6 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  author: { marginTop: 2 },
  reply: { marginTop: 6, padding: 12, borderRadius: radius.md, backgroundColor: colors.fill, gap: 4 },
  replyBtn: { alignSelf: 'flex-start', marginTop: 2 },
  count: { marginTop: 6, alignSelf: 'flex-end' },
});
