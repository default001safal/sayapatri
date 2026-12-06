import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, NeWord } from '@/components/AppText';
import { PrimaryButton } from '@/components/buttons';
import { Tika } from '@/components/decor';
import { Icon } from '@/components/Icon';
import { BackHeader, NeEyebrow } from '@/components/ui';
import { HeartIcon, openVendor, VendorPhoto } from '@/components/vendors';
import { fromLabel, getCategory, vendorsByIds, type Availability, type Vendor } from '@/data/vendors';
import { availabilityFor, compareDates } from '@/lib/availability';
import { page } from '@/lib/web';
import { datesSentence, fromKey, toAD, toNepaliDigits, weekdayShort } from '@/lib/bs-calendar';
import { plural } from '@/lib/format';
import { goToTab } from '@/lib/navigation';
import { firstReply } from '@/lib/replies';
import { usePlanner } from '@/store/planner';
import { servingPlace, useDay, usePlace } from '@/lib/place';
import { colors, layout, radius } from '@/theme/tokens';
import { getEvent } from '@/data/events';

const COL = 50;

function Cell({ status }: { status: Availability }) {
  if (status === 'free')
    return (
      <View style={[styles.mark, styles.markFree]}>
        <Icon name="tick-02" size={13} color={colors.green} strokeWidth={2.6} />
      </View>
    );
  if (status === 'booked')
    return (
      <View style={[styles.mark, styles.markBooked]}>
        <Icon name="cancel-01" size={11} color={colors.muted} strokeWidth={2.6} />
      </View>
    );
  return (
    <View style={[styles.mark, styles.markPending]}>
      <AppText size={11} weight="bold" color={colors.muted}>
        ?
      </AppText>
    </View>
  );
}

/** Your saved vendors against every lagan date, so the best date is obvious; then request them all for it. */
export default function ShortlistScreen() {
  const insets = useSafeAreaInsets();
  const p = usePlanner();
  const place = usePlace();
  const say = useDay();
  // The dates of the place being shown: the lagan dates at home, the one date abroad.
  const vendors = servingPlace(vendorsByIds(p.shortlist), place);
  const dates = [...place.dates].sort();
  const { best, everyoneFree } = compareDates(vendors, dates);
  const freeOnBest = best ? vendors.filter((v) => availabilityFor(v, best) === 'free') : [];

  const remove = (v: Vendor) => {
    p.toggleShortlist(v.id);
    p.showToast({ text: `Removed ${v.name}`, icon: 'favourite', action: { label: 'Undo', onPress: () => usePlanner.getState().toggleShortlist(v.id) } });
  };

  if (!vendors.length) {
    return (
      <SafeAreaView edges={['top']} style={styles.screen}>
        <View style={styles.pad}>
          <BackHeader ne="मन परेका" title="Your shortlist" />
        </View>
        <View style={styles.empty}>
          <View style={styles.emptyIcon}>
            <HeartIcon on={false} size={26} color={colors.sindoor} />
          </View>
          <NeEyebrow size={15} style={styles.emptyNe}>
            मन परेका
          </NeEyebrow>
          <AppText font="display" size={21} lineHeight={26} align="center">
            Nothing saved yet
          </AppText>
          <AppText size={14.5} lineHeight={21} align="center" color={colors.muted}>
            Tap the heart on any vendor to keep them here and compare them on your dates.
          </AppText>
          <PrimaryButton label="Browse vendors" height={50} onPress={() => router.replace({ pathname: '/browse', params: { list: 'free' } })} style={styles.emptyCta} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <View style={styles.pad}>
        <BackHeader ne="मन परेका" title="Your shortlist" sub={`${vendors.length} ${plural(vendors.length, 'vendor')}${dates.length ? ` · checked for ${place.usesLagan ? datesSentence(dates) : say(dates[0])}` : ''}`} />
      </View>
      <ScrollView contentContainerStyle={[styles.content, page]} showsVerticalScrollIndicator={false}>
        {dates.length ? (
          <View style={styles.compare}>
            <AppText font="display" size={18} lineHeight={23} style={styles.compareTitle}>
              {place.usesLagan ? (
                <>
                  Compare your <NeWord>{getEvent(usePlanner.getState().kind).dateWordNe}</NeWord>
                </>
              ) : (
                `Free on ${say(dates[0])}`
              )}
            </AppText>
            <View style={styles.table}>
              <View style={styles.tr}>
                <AppText size={12.5} color={colors.muted} style={[styles.flex, styles.thName]}>
                  {`${vendors.length} ${plural(vendors.length, 'vendor')}`}
                </AppText>
                {dates.map((k) => (
                  <View key={k} style={[styles.th, k === best && styles.colBest]}>
                    <View>
                      <AppText font={place.usesLagan ? 'ne' : undefined} weight="semibold" size={18} lineHeight={22}>
                        {place.usesLagan ? toNepaliDigits(fromKey(k).day) : String(toAD(fromKey(k)).getDate())}
                      </AppText>
                      {k === best ? <Tika size={5} style={styles.thTika} /> : null}
                    </View>
                    <AppText size={11} color={colors.muted}>
                      {weekdayShort(k)}
                    </AppText>
                  </View>
                ))}
              </View>
              {vendors.map((v) => (
                <Pressable key={v.id} accessibilityRole="link" accessibilityLabel={v.name} onPress={() => openVendor(v.id)} style={[styles.tr, styles.trRule]}>
                  <View style={[styles.flex, styles.nameCell]}>
                    <View style={styles.well}>
                      <Icon name={getCategory(v.category).icon} size={15} color={colors.sindoor} strokeWidth={1.7} />
                    </View>
                    <AppText size={13.5} weight="semibold" numberOfLines={1} style={styles.flex}>
                      {v.name}
                    </AppText>
                  </View>
                  {dates.map((k) => (
                    <View key={k} style={[styles.td, k === best && styles.colBest]}>
                      <Cell status={availabilityFor(v, k)} />
                    </View>
                  ))}
                </Pressable>
              ))}
            </View>
            {best ? (
              <View style={styles.verdict}>
                <Icon name="checkmark-circle-02" size={16} color={colors.green} strokeWidth={1.8} />
                <AppText size={13.5} weight="semibold" color={colors.green}>
                  {everyoneFree.includes(best) ? `Everyone is free on ${say(best)}` : `${say(best)} has the most free: ${freeOnBest.length} of ${vendors.length}`}
                </AppText>
              </View>
            ) : null}
          </View>
        ) : null}

        <AppText font="display" size={19} lineHeight={24} style={styles.section}>
          Vendors
        </AppText>
        {vendors.map((v, i) => (
          <Pressable key={v.id} accessibilityRole="link" accessibilityLabel={`${v.name}, ${fromLabel(v)}`} onPress={() => openVendor(v.id)} style={[styles.vRow, i > 0 && styles.trRule]}>
            <VendorPhoto vendor={v} height={48} rounded={12} style={styles.thumb} />
            <View style={styles.flex}>
              <AppText size={15} weight="semibold" numberOfLines={1}>
                {v.name}
              </AppText>
              <AppText size={13} color={colors.muted}>
                {fromLabel(v)}
              </AppText>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${v.name} from shortlist`} hitSlop={8} onPress={() => remove(v)} style={styles.heart}>
              <HeartIcon on size={20} />
            </Pressable>
          </Pressable>
        ))}
      </ScrollView>
      {best && freeOnBest.length ? (
        <View style={[styles.bottom, { paddingBottom: Math.max(insets.bottom, 12) + 8 }]}>
          <PrimaryButton
            label={`Send requests for ${say(best)}`}
            onPress={() => {
              const ids = freeOnBest.map((v) => v.id);
              p.sendRequests(best, ids, 'Shortlist');
              firstReply(ids[0], best, p.guests);
              router.push({ pathname: '/sent', params: { title: 'shortlist', date: best, n: String(ids.length) } });
            }}
          />
        </View>
      ) : (
        <View style={[styles.bottom, { paddingBottom: Math.max(insets.bottom, 12) + 8 }]}>
          <PrimaryButton label="Ask Mala for someone free" onPress={() => goToTab('/mala')} />
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: colors.canvas },
  pad: { paddingHorizontal: layout.gutter },
  content: { paddingHorizontal: layout.gutter, paddingTop: 8, paddingBottom: 24 },
  compare: { padding: 12, paddingTop: 14, borderRadius: radius.xl, backgroundColor: colors.fill },
  compareTitle: { paddingHorizontal: 4, marginBottom: 12 },
  table: { borderRadius: radius.md, backgroundColor: colors.white, overflow: 'hidden' },
  tr: { minHeight: 52, flexDirection: 'row', alignItems: 'stretch' },
  trRule: { borderTopWidth: 1, borderTopColor: colors.lineSoft },
  thName: { alignSelf: 'flex-end', paddingLeft: 12, paddingBottom: 8 },
  th: { width: COL, paddingVertical: 8, alignItems: 'center', justifyContent: 'flex-end' },
  thTika: { position: 'absolute', top: 2, right: -7 },
  td: { width: COL, alignItems: 'center', justifyContent: 'center' },
  colBest: { backgroundColor: colors.tint },
  nameCell: { paddingLeft: 10, paddingRight: 6, flexDirection: 'row', alignItems: 'center', gap: 10 },
  well: { width: 30, height: 30, borderRadius: 9, backgroundColor: colors.lokta, alignItems: 'center', justifyContent: 'center' },
  mark: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  markFree: { backgroundColor: colors.greenBg },
  markBooked: { backgroundColor: colors.bookedBg },
  markPending: { borderWidth: 1, borderColor: colors.lineStrong, borderStyle: 'dashed' },
  verdict: { marginTop: 10, paddingHorizontal: 4, flexDirection: 'row', alignItems: 'center', gap: 6 },
  section: { marginTop: 26, marginBottom: 6 },
  vRow: { minHeight: 66, flexDirection: 'row', alignItems: 'center', gap: 12 },
  thumb: { width: 48 },
  heart: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  bottom: { paddingHorizontal: layout.gutter, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.white },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 36, gap: 6, paddingBottom: 60 },
  emptyIcon: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.fill, alignItems: 'center', justifyContent: 'center' },
  emptyNe: { marginTop: 10 },
  emptyCta: { alignSelf: 'stretch', marginTop: 12 },
});
