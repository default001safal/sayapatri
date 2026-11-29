import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Linking, Platform, Pressable, Share, StyleSheet, TextInput, View, type StyleProp, type TextInputInstance, type ViewStyle } from 'react-native';

import { AppText } from '@/components/AppText';
import { Icon } from '@/components/Icon';
import { ACCESS_LABEL, cleanCode, faceColor, initials, latestLine, unreadFamily, votesWaiting, type Access, type Invite, type Member } from '@/data/family';
import { getVendor } from '@/data/vendors';
import { plural } from '@/lib/format';
import { messageFor, useFamily, useMembers } from '@/store/family';
import { usePlanner } from '@/store/planner';
import { colors, festive, fonts, shadow } from '@/theme/tokens';

/** A person's face: two letters on their own colour. Dashed and empty for someone not joined yet. */
export function Face({ name, id, size = 40, waiting = false, ring, style }: { name: string; id?: string; size?: number; waiting?: boolean; ring?: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View
      accessible={false}
      style={[
        { width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center' },
        waiting ? styles.waiting : { backgroundColor: faceColor(id ?? name) },
        ring ? { borderWidth: 2, borderColor: ring } : null,
        style,
      ]}>
      <AppText size={Math.round(size * 0.36)} lineHeight={Math.round(size * 0.44)} weight="bold" color={waiting ? festive.soft : colors.white}>
        {initials(name)}
      </AppText>
    </View>
  );
}

/** Up to three faces overlapping, then "+2". */
export function FaceStack({ people, size = 32, max = 3, ring = festive.bg }: { people: { id: string; name: string }[]; size?: number; max?: number; ring?: string }) {
  const shown = people.slice(0, max);
  const more = people.length - shown.length;
  return (
    <View style={styles.stack} accessible={false}>
      {shown.map((p, i) => (
        <Face key={p.id} id={p.id} name={p.name} size={size} ring={ring} style={i ? { marginLeft: -size * 0.3 } : null} />
      ))}
      {more > 0 ? (
        <View style={[styles.more, { height: size, minWidth: size, borderRadius: size / 2, marginLeft: -size * 0.3, borderColor: ring }]}>
          <AppText size={Math.round(size * 0.34)} weight="bold" color={festive.maroon}>{`+${more}`}</AppText>
        </View>
      ) : null}
    </View>
  );
}

/** "Books and pays", "Plans", "Just looks". */
export function AccessPill({ access }: { access: Access }) {
  const tone = access === 'couple' || access === 'book' ? styles.pillMoney : access === 'plan' ? styles.pillPlan : styles.pillLook;
  const ink = access === 'couple' || access === 'book' ? festive.gold : access === 'plan' ? colors.green : colors.muted;
  return (
    <View style={[styles.pill, tone]}>
      <AppText size={12} lineHeight={16} weight="semibold" color={ink}>
        {ACCESS_LABEL[access]}
      </AppText>
    </View>
  );
}

/** A choice in a card: title, a line under it, a radio on the right. */
export function RadioRow({ title, sub, on, onPress, first }: { title: string; sub?: string; on: boolean; onPress: () => void; first?: boolean }) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
      accessibilityLabel={sub ? `${title}. ${sub}` : title}
      onPress={onPress}
      style={({ pressed }) => [styles.radioRow, !first && styles.radioLine, pressed && { backgroundColor: colors.fill }]}>
      <View style={styles.flex}>
        <AppText size={15.5} weight="semibold">
          {title}
        </AppText>
        {sub ? (
          <AppText size={13} lineHeight={18} color={colors.muted}>
            {sub}
          </AppText>
        ) : null}
      </View>
      <View style={[styles.radio, on && styles.radioOn]}>{on ? <View style={styles.radioDot} /> : null}</View>
    </Pressable>
  );
}

export type Via = 'whatsapp' | 'viber' | 'sms' | 'more';
export const VIA_LABEL: Record<Via, string> = { whatsapp: 'WhatsApp', viber: 'Viber', sms: 'SMS', more: 'More' };

/**
 * Sends an invite the way they picked: WhatsApp straight to the number, Viber, a text, or the
 * phone's own share sheet. Anything that can't open falls back to the share sheet (or, on the
 * web without one, the clipboard).
 */
export async function shareInvite(inv: Invite, via: Via): Promise<void> {
  const text = messageFor(inv);
  const digits = (inv.phone ?? '').replace(/\D/g, '');
  const sheet = async () => {
    const nav = typeof navigator !== 'undefined' ? (navigator as { share?: unknown; clipboard?: { writeText: (t: string) => Promise<void> } }) : undefined;
    if (Platform.OS === 'web' && nav && !nav.share) {
      await nav.clipboard?.writeText(text);
      usePlanner.getState().showToast({ text: 'Invite copied. Paste it to them.', icon: 'tick-02' });
      return;
    }
    await Share.share({ message: text });
  };
  try {
    if (via === 'whatsapp') await Linking.openURL(`https://wa.me/${digits}?text=${encodeURIComponent(text)}`);
    else if (via === 'viber') await Linking.openURL(`viber://forward?text=${encodeURIComponent(text)}`);
    else if (via === 'sms') await Linking.openURL(`sms:${digits ? `+${digits}` : ''}${Platform.OS === 'ios' ? '&' : '?'}body=${encodeURIComponent(text)}`);
    else await sheet();
  } catch {
    await sheet().catch(() => undefined);
  }
}

/**
 * Home, while the couple plans alone: a white strip lifted off the page, the partner's face and a
 * plus, and one line offering to bring the family in. Dismissed, it's gone (Profile still has it).
 */
export function InviteStrip({ partner, onInvite }: { partner?: string; onInvite: () => void }) {
  const dismiss = useFamily((s) => s.dismissStrip);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Invite friends and family to help plan, on their own phones"
      onPress={onInvite}
      style={({ pressed }) => [styles.strip, pressed && styles.stripPressed]}>
      <View style={styles.pair}>
        {partner ? <Face name={partner} id="partner" size={28} /> : null}
        <View style={[styles.plus, partner ? styles.plusAfter : null]}>
          <Icon name="plus-sign" size={14} color={festive.maroon} strokeWidth={2.2} />
        </View>
      </View>
      <AppText size={14.5} lineHeight={19} weight="bold" color={festive.maroon} numberOfLines={1} style={styles.flex}>
        Invite friends and family
      </AppText>
      <Pressable accessibilityRole="button" accessibilityLabel="Hide this" hitSlop={10} onPress={dismiss} style={styles.close}>
        <Icon name="cancel-01" size={18} color={colors.muted} strokeWidth={2} />
      </Pressable>
    </Pressable>
  );
}

/** Home, planning together: the latest thing someone else did, and what's waiting for you. */
export function TogetherStrip() {
  const myId = useFamily((s) => s.myId);
  const messages = useFamily((s) => s.messages);
  const votes = useFamily((s) => s.votes);
  const readAt = useFamily((s) => s.readAt);
  const asks = useFamily((s) => s.asks);
  const members = useMembers();
  const line = latestLine(messages, myId, (id) => getVendor(id)?.name);
  const waiting = votesWaiting(votes, myId).length;
  const unread = unreadFamily(messages, myId, readAt);
  const who = members.find((m) => m.name === line?.who);
  const todo = [
    asks.length ? `${asks.length} ${plural(asks.length, 'person')} asking to join` : '',
    waiting ? `${waiting} ${plural(waiting, 'vote')} waiting for you` : '',
    !waiting && unread ? `${unread} new in the family chat` : '',
  ].filter(Boolean);
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`Family. ${line?.text ?? ''} ${todo.join(', ')}`}
      onPress={() => router.push(asks.length && !waiting ? '/family' : '/family/chat')}
      style={({ pressed }) => [styles.together, pressed && styles.stripPressed]}>
      <View style={styles.togetherTop}>
        {who ? <Face id={who.id} name={who.name} size={30} /> : <FaceStack people={members.filter((m) => m.id !== myId)} size={30} max={2} ring={colors.white} />}
        <AppText size={14} lineHeight={19} weight="medium" numberOfLines={2} style={styles.flex}>
          {line?.text ?? 'Everyone sees the same dates, vendors and replies.'}
        </AppText>
      </View>
      <View style={styles.togetherFoot}>
        <AppText size={13.5} weight="semibold" color={todo.length ? colors.sindoor : colors.muted} numberOfLines={1} style={styles.flex}>
          {todo[0] ?? 'Family chat'}
        </AppText>
        <AppText size={13.5} weight="semibold" color={festive.maroon}>
          Family
        </AppText>
        <Icon name="arrow-right-01" size={16} color={festive.maroon} strokeWidth={2} />
      </View>
    </Pressable>
  );
}

/** Home's header button when the family is planning together: their faces, which open the member list. */
export function HeaderFaces({ members, myId }: { members: Member[]; myId: string }) {
  const others = [...members.filter((m) => m.id === myId), ...members.filter((m) => m.id !== myId)];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Planning together: ${members.map((m) => m.name).join(', ')}`}
      onPress={() => router.push('/family')}
      style={({ pressed }) => [styles.faces, pressed && { opacity: 0.7 }]}>
      <FaceStack people={others} size={30} max={2} ring={colors.white} />
    </Pressable>
  );
}

/** Eight boxes for an invite code. One hidden field underneath, so typing and pasting both work. */
export function CodeBoxes({ value, onChange, autoFocus, error }: { value: string; onChange: (code: string) => void; autoFocus?: boolean; error?: boolean }) {
  const input = useRef<TextInputInstance>(null);
  const [focused, setFocused] = useState(false);
  return (
    <Pressable accessible={false} onPress={() => input.current?.focus()} style={styles.boxes}>
      {Array.from({ length: 8 }, (_, i) => {
        const ch = value[i];
        const current = focused && i === Math.min(value.length, 7);
        return (
          <View key={i} style={[styles.box, ch ? styles.boxFilled : null, current && styles.boxCurrent, error && styles.boxError, i === 4 && styles.boxGap]}>
            <AppText size={19} weight="bold" color={festive.maroon}>
              {ch ?? ''}
            </AppText>
          </View>
        );
      })}
      <TextInput
        ref={input}
        accessibilityLabel="Invite code, eight letters and numbers"
        value={value}
        onChangeText={(t) => onChange(cleanCode(t))}
        autoCapitalize="characters"
        autoCorrect={false}
        autoComplete="off"
        autoFocus={autoFocus}
        maxLength={12}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        caretHidden
        style={styles.hidden}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  stack: { flexDirection: 'row', alignItems: 'center' },
  more: { paddingHorizontal: 6, backgroundColor: festive.petal, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  waiting: { backgroundColor: colors.white, borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#D9B98A' },
  pill: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999 },
  pillMoney: { backgroundColor: festive.petal },
  pillPlan: { backgroundColor: colors.greenBg },
  pillLook: { backgroundColor: colors.loktaDeep },
  radioRow: { minHeight: 62, paddingHorizontal: 16, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 12 },
  radioLine: { borderTopWidth: 1, borderTopColor: colors.lineSoft },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, borderColor: '#D9B98A', alignItems: 'center', justifyContent: 'center' },
  radioOn: { borderColor: colors.sindoor, borderWidth: 2 },
  radioDot: { width: 11, height: 11, borderRadius: 6, backgroundColor: colors.sindoor },
  strip: { marginTop: 16, height: 48, paddingLeft: 12, paddingRight: 8, borderRadius: 16, backgroundColor: colors.white, flexDirection: 'row', alignItems: 'center', gap: 11, ...shadow.lift },
  stripPressed: { transform: [{ translateY: 1 }], ...shadow.liftPressed },
  pair: { flexDirection: 'row', alignItems: 'center' },
  plus: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.white, borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#D9B98A', alignItems: 'center', justifyContent: 'center' },
  plusAfter: { marginLeft: -7 },
  close: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  together: { marginTop: 16, paddingHorizontal: 14, paddingTop: 12, paddingBottom: 10, borderRadius: 18, backgroundColor: colors.white, gap: 8, ...shadow.lift },
  togetherTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  togetherFoot: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingTop: 8, borderTopWidth: 1, borderTopColor: colors.lineSoft },
  boxes: { flexDirection: 'row', gap: 5 },
  box: { flex: 1, maxWidth: 40, height: 46, borderRadius: 10, backgroundColor: colors.white, borderWidth: 1.5, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  boxGap: { marginLeft: 6 },
  boxFilled: { borderColor: festive.maroon },
  boxCurrent: { borderColor: colors.sindoor, borderWidth: 2 },
  boxError: { borderColor: colors.sindoor, backgroundColor: colors.sindoorSoft },
  hidden: { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, opacity: 0.011, color: 'transparent', fontFamily: fonts.body.regular, fontSize: 16 },
  faces: { height: 44, paddingHorizontal: 6, borderRadius: 22, backgroundColor: colors.white, borderWidth: 1.5, borderStyle: 'dashed', borderColor: festive.marigold, alignItems: 'center', justifyContent: 'center' },
});
