import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { PrimaryButton } from '@/components/buttons';
import { TextField } from '@/components/fields';
import { Icon, type IconName } from '@/components/Icon';
import { Sheet } from '@/components/sheet';
import { useBusiness, verificationSteps, type PastWedding } from '@/store/business';
import { colors, fonts, radius } from '@/theme/tokens';

/** Pick photos from the phone. On web and in demo mode they stay on the device until upload is wired. */
export async function pickPhotos(add: (uris: string[]) => void) {
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: 20, quality: 0.8 });
  if (!result.canceled) add(result.assets.map((a) => a.uri));
}

function Item({ icon, title, sub, done, optional, onPress }: { icon: IconName; title: string; sub: string; done: boolean; optional?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${title}${done ? ', done' : optional ? ', optional' : ''}`} onPress={onPress} style={({ pressed }) => [styles.item, pressed && { opacity: 0.85 }]}>
      <View style={[styles.well, done && styles.wellDone]}>
        <Icon name={done ? 'tick-02' : icon} size={19} color={done ? colors.green : colors.sindoor} strokeWidth={done ? 2.4 : 1.7} />
      </View>
      <View style={styles.flex}>
        <AppText size={15} weight="bold">
          {title}
          {optional ? (
            <AppText size={12.5} weight="semibold" color={colors.muted}>
              {' · optional'}
            </AppText>
          ) : null}
        </AppText>
        <AppText size={13} lineHeight={18} color={done ? colors.green : colors.muted}>
          {sub}
        </AppText>
      </View>
      <Icon name="arrow-right-01" size={16} color={colors.muted} strokeWidth={2} />
    </Pressable>
  );
}

/**
 * Online verification: photos, social pages, three past weddings, a website and registration.
 * Used in sign-up and from Business → Verification.
 */
export function VerifyList() {
  const b = useBusiness();
  const v = b.verification;
  const steps = verificationSteps(v);
  const [sheet, setSheet] = useState<null | 'social' | 'past' | 'website' | 'registration'>(null);

  return (
    <View style={styles.list}>
      <Item
        icon="image-upload"
        title="Photos"
        sub={v.photos ? `${v.photos} added${v.photos < 8 ? `: add ${8 - v.photos} more` : ': your space and real weddings'}` : 'At least 8: your space and real weddings'}
        done={steps.photos}
        onPress={() => pickPhotos(b.addPhotos)}
      />
      <Item icon="instagram" title="Social pages" sub={[v.instagram, v.facebook, v.tiktok].filter(Boolean).join(' · ') || 'Instagram, Facebook or TikTok'} done={steps.social} onPress={() => setSheet('social')} />
      <Item icon="calendar-heart" title="Three past weddings" sub={v.pastWeddings.length ? `${v.pastWeddings.length} of 3 added` : 'Date, couple and a few photos from each'} done={steps.past} onPress={() => setSheet('past')} />
      <Item icon="globe-02" title="Website" sub={v.website || 'If you have one'} done={steps.website} optional onPress={() => setSheet('website')} />
      <Item icon="file-01" title="Registration or PAN" sub={v.registration ? 'Added, kept private' : 'Gets your badge faster'} done={steps.registration} optional onPress={() => setSheet('registration')} />
      <View style={styles.note}>
        <Icon name="lock-key" size={15} color={colors.muted} strokeWidth={1.7} />
        <AppText size={13} lineHeight={18} color={colors.muted} style={styles.flex}>
          Documents stay private. Couples only see your photos, links and the month you were verified.
        </AppText>
      </View>

      {sheet === 'social' ? <SocialSheet onClose={() => setSheet(null)} /> : null}
      {sheet === 'past' ? <PastSheet onClose={() => setSheet(null)} /> : null}
      {sheet === 'website' ? <OneFieldSheet field="website" title="Website" ne="वेबसाइट" placeholder="www.gardenlawn.com.np" onClose={() => setSheet(null)} /> : null}
      {sheet === 'registration' ? <OneFieldSheet field="registration" title="Registration or PAN" ne="दर्ता नम्बर" placeholder="Company or PAN number" onClose={() => setSheet(null)} /> : null}
    </View>
  );
}

function SocialSheet({ onClose }: { onClose: () => void }) {
  const { verification: v, setVerification } = useBusiness();
  const [ig, setIg] = useState(v.instagram);
  const [fb, setFb] = useState(v.facebook);
  const [tt, setTt] = useState(v.tiktok);
  return (
    <Sheet visible onClose={onClose} ne="सोसल मिडिया" title="Social pages" sub="We check that the work there matches your photos" footer={<PrimaryButton label="Save" onPress={() => { setVerification({ instagram: ig.trim(), facebook: fb.trim(), tiktok: tt.trim() }); onClose(); }} style={styles.flex} />}>
      <TextField label="Instagram" value={ig} onChangeText={setIg} placeholder="@gardenlawnbanquet" autoCapitalize="none" />
      <TextField label="Facebook" value={fb} onChangeText={setFb} placeholder="facebook.com/…" autoCapitalize="none" style={styles.field} />
      <TextField label="TikTok" value={tt} onChangeText={setTt} placeholder="@…" autoCapitalize="none" style={styles.field} />
    </Sheet>
  );
}

function PastSheet({ onClose }: { onClose: () => void }) {
  const { verification: v, setVerification } = useBusiness();
  const [list, setList] = useState<PastWedding[]>(v.pastWeddings.length ? v.pastWeddings : [{ couple: '', date: '', photos: 0 }]);
  const set = (i: number, patch: Partial<PastWedding>) => setList((l) => l.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const filled = list.filter((w) => w.couple.trim() && w.date.trim());
  return (
    <Sheet visible onClose={onClose} ne="पहिलेका बिहे" title="Three past weddings" sub="Couples you worked for, and when. We may call one of them." footer={<PrimaryButton label={`Save ${filled.length} of 3`} onPress={() => { setVerification({ pastWeddings: filled }); onClose(); }} style={styles.flex} />}>
      {list.map((w, i) => (
        <View key={i} style={styles.past}>
          <AppText size={13} weight="bold" color={colors.muted}>{`Wedding ${i + 1}`}</AppText>
          <TextInput value={w.couple} onChangeText={(t) => set(i, { couple: t })} placeholder="Couple, e.g. Sita & Nabin" placeholderTextColor={colors.placeholder} style={styles.input} accessibilityLabel={`Wedding ${i + 1} couple`} />
          <TextInput value={w.date} onChangeText={(t) => set(i, { date: t })} placeholder="Date, e.g. Mangsir 12, 2082" placeholderTextColor={colors.placeholder} style={styles.input} accessibilityLabel={`Wedding ${i + 1} date`} />
        </View>
      ))}
      {list.length < 3 ? (
        <Pressable accessibilityRole="button" onPress={() => setList((l) => [...l, { couple: '', date: '', photos: 0 }])} style={styles.add}>
          <Icon name="add-01" size={18} color={colors.sindoor} strokeWidth={2} />
          <AppText size={14.5} weight="semibold">
            Add another wedding
          </AppText>
        </Pressable>
      ) : null}
    </Sheet>
  );
}

function OneFieldSheet({ field, title, ne, placeholder, onClose }: { field: 'website' | 'registration'; title: string; ne: string; placeholder: string; onClose: () => void }) {
  const { verification: v, setVerification } = useBusiness();
  const [value, setValue] = useState(v[field]);
  return (
    <Sheet visible onClose={onClose} ne={ne} title={title} footer={<PrimaryButton label="Save" onPress={() => { setVerification({ [field]: value.trim() }); onClose(); }} style={styles.flex} />}>
      <TextField label={title} value={value} onChangeText={setValue} placeholder={placeholder} autoCapitalize="none" />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { marginTop: 16, gap: 8 },
  item: { minHeight: 64, paddingHorizontal: 14, paddingVertical: 10, borderRadius: radius.lg, backgroundColor: colors.white, borderWidth: 1.5, borderColor: colors.line, flexDirection: 'row', alignItems: 'center', gap: 12 },
  well: { width: 38, height: 38, borderRadius: 12, backgroundColor: colors.lokta, alignItems: 'center', justifyContent: 'center' },
  wellDone: { backgroundColor: colors.greenBg },
  note: { marginTop: 8, flexDirection: 'row', gap: 8 },
  field: { marginTop: 14 },
  past: { marginBottom: 14, gap: 6 },
  input: { height: 48, paddingHorizontal: 14, borderWidth: 1, borderColor: colors.lineStrong, borderRadius: radius.md, backgroundColor: colors.white, color: colors.ink, fontFamily: fonts.body.regular, fontSize: 15, outlineWidth: 0 },
  add: { height: 48, borderRadius: radius.md, borderWidth: 1.2, borderStyle: 'dashed', borderColor: colors.lineStrong, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
});
