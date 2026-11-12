import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { PrimaryButton } from '@/components/buttons';
import { TextField } from '@/components/fields';
import { Icon } from '@/components/Icon';
import { Sheet } from '@/components/sheet';
import { VendorPhoto } from '@/components/vendors';
import type { VendorReview } from '@/data/api';
import type { Vendor } from '@/data/vendors';
import { fromKey, isPast, type DateKey } from '@/lib/bs-calendar';
import { usePlanner } from '@/store/planner';
import { colors, radius } from '@/theme/tokens';

/** Five stars, the first `value` filled in marigold. */
export function Stars({ value, size = 14 }: { value: number; size?: number }) {
  const full = Math.round(value);
  return (
    <View accessible accessibilityLabel={`${value} of 5`} style={styles.stars}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Icon key={i} name="star" size={size} strokeWidth={1.6} color={i <= full ? colors.marigoldDeep : colors.lineStrong} fill={i <= full ? colors.marigold : undefined} />
      ))}
    </View>
  );
}

/** "4.7 · 12 reviews" */
export const ratingText = (rating: number, count: number) => `${rating.toFixed(1)} · ${count} ${count === 1 ? 'review' : 'reviews'}`;

/** A booked vendor can be reviewed from the day after the wedding, once. */
export const canReview = (dateKey: DateKey | undefined, stars: number | undefined) => Boolean(dateKey) && !stars && isPast(fromKey(dateKey!));

/** One review, as everyone reads it: stars, who and when, what they said, and the vendor's reply. */
export function ReviewCard({ review, vendorName }: { review: VendorReview; vendorName: string }) {
  return (
    <View style={styles.card}>
      <View style={styles.top}>
        <Stars value={review.rating} size={13} />
        <AppText size={12.5} color={colors.muted}>
          {review.weddingMonth ?? ''}
        </AppText>
      </View>
      <AppText size={14} weight="bold">
        {review.authorName}
      </AppText>
      {review.body ? (
        <AppText size={14} lineHeight={20}>
          {review.body}
        </AppText>
      ) : null}
      {review.reply ? (
        <View style={styles.reply}>
          <AppText size={12.5} weight="bold" color={colors.muted}>
            {`${vendorName} replied`}
          </AppText>
          <AppText size={13.5} lineHeight={19}>
            {review.reply}
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

const WORDS = ['', 'Not good', 'Could be better', 'Good', 'Very good', 'Wonderful'];

/** How did it go? Stars and a few words, shown on their listing with your first names. */
export function ReviewSheet({ vendor, onClose }: { vendor: Vendor; onClose: () => void }) {
  const p = usePlanner();
  const [stars, setStars] = useState(0);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const names = [p.brideName.trim(), p.groomName.trim()].filter(Boolean).join(' & ') || 'A Sayapatri couple';

  const send = async () => {
    setBusy(true);
    const ok = await p.leaveReview(vendor.id, stars, text);
    setBusy(false);
    if (!ok) return;
    onClose();
    p.showToast({ text: `Thank you. Your review is on ${vendor.name}’s listing.`, icon: 'tick-02' });
  };

  return (
    <Sheet
      visible
      onClose={onClose}
      ne="कस्तो रह्यो?"
      title={`How was ${vendor.name}?`}
      sub="Couples planning after you read these. Be fair, and say what they’d want to know."
      footer={<PrimaryButton label={busy ? 'Sending…' : 'Post review'} disabled={!stars || busy} onPress={send} style={styles.flex} />}>
      <View style={styles.vendor}>
        <VendorPhoto vendor={vendor} height={44} rounded={12} style={styles.thumb} />
        <AppText size={15} weight="bold" style={styles.flex}>
          {vendor.name}
        </AppText>
      </View>
      <View accessibilityRole="radiogroup" accessibilityLabel="Stars" style={styles.pick}>
        {[1, 2, 3, 4, 5].map((i) => (
          <Pressable
            key={i}
            accessibilityRole="radio"
            accessibilityLabel={`${i} ${i === 1 ? 'star' : 'stars'}`}
            accessibilityState={{ checked: stars === i }}
            hitSlop={4}
            onPress={() => setStars(i)}>
            <Icon name="star" size={38} strokeWidth={1.4} color={i <= stars ? colors.marigoldDeep : colors.lineStrong} fill={i <= stars ? colors.marigold : undefined} />
          </Pressable>
        ))}
      </View>
      <AppText size={14} weight="semibold" align="center" color={stars ? colors.ink : colors.muted} style={styles.word}>
        {stars ? WORDS[stars] : 'Tap a star'}
      </AppText>
      <TextField
        label="What should other couples know? (optional)"
        value={text}
        onChangeText={(t) => setText(t.slice(0, 1200))}
        multiline
        placeholder="Were they on time? Was it what they promised? Would you book them again?"
      />
      <AppText size={12.5} lineHeight={17} color={colors.muted} style={styles.note}>
        {`Shown as “${names}”. ${vendor.name} can reply once.`}
      </AppText>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  stars: { flexDirection: 'row', gap: 2 },
  card: { padding: 14, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white, gap: 4 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  reply: { marginTop: 6, padding: 10, borderRadius: radius.md, backgroundColor: colors.lokta, gap: 2 },
  vendor: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  thumb: { width: 44 },
  pick: { marginTop: 18, flexDirection: 'row', justifyContent: 'center', gap: 10 },
  word: { marginTop: 8, marginBottom: 8 },
  note: { marginTop: 8 },
});
