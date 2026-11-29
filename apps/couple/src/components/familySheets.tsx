import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Chip, PrimaryButton, SecondaryButton, TextButton } from '@/components/buttons';
import { Toggle } from '@/components/controls';
import { AccessPill, Face, RadioRow, shareInvite, VIA_LABEL, type Via } from '@/components/family';
import { Icon } from '@/components/Icon';
import { Dialog, Sheet, SheetLabel } from '@/components/sheet';
import { VendorPhoto } from '@/components/vendors';
import {
  ACCESS_OPTIONS, CALLED, canLine, hoursToTonight, maskPhone, RELATIONS, SIDE_LABEL, sideFor, whoLine,
  type Access, type JoinAsk, type Member, type Relation, type Side,
} from '@/data/family';
import { DIAL_CODES } from '@/data/places';
import { CATEGORIES, ESSENTIALS, getCategory, getVendor, useVendors, type CategoryId } from '@/data/vendors';
import { dateLabel } from '@/lib/bs-calendar';
import { useAccess } from '@/store/access';
import { useFamily, useMe, useMembers } from '@/store/family';
import { usePlanner } from '@/store/planner';
import { colors, festive, fonts, radius } from '@/theme/tokens';

// ---------- A · Invite someone to plan ----------

/** The partner, when the person inviting is the bride or groom and the partner isn't on yet. */
function usePartner(): { name: string; relation: 'Bride' | 'Groom' } | undefined {
  const { role, brideName, groomName } = usePlanner();
  const members = useMembers();
  const invites = useFamily((s) => s.invites);
  const relation = role === 'Bride' ? 'Groom' : role === 'Groom' ? 'Bride' : undefined;
  const name = (relation === 'Groom' ? groomName : brideName).trim();
  if (!relation || !name) return undefined;
  if (members.some((m) => m.relation === relation) || invites.some((i) => i.relation === relation)) return undefined;
  return { name, relation };
}

export function InviteSheet({
  visible,
  onClose,
  via = 'whatsapp',
  partnerFirst = false,
  beforeSend,
}: {
  visible: boolean;
  onClose: () => void;
  /** How it goes out: the main button says so. */
  via?: Via;
  /** Start with the partner chosen (from the Ready screen). */
  partnerFirst?: boolean;
  /** Runs before the invite is made, e.g. to save the plan first; false stops it. */
  beforeSend?: () => Promise<boolean>;
}) {
  const me = useMe();
  const partner = usePartner();
  const invite = useFamily((s) => s.invite);
  const { livesIn, abroad } = usePlanner();
  const [dial, setDial] = useState(() => Math.max(0, DIAL_CODES.findIndex((d) => d.id === 'NP')));
  const [phone, setPhone] = useState('');
  const [relation, setRelation] = useState<Relation | undefined>(partnerFirst && partner ? partner.relation : undefined);
  const [name, setName] = useState(partnerFirst && partner ? partner.name : '');
  const [side, setSide] = useState<Side | undefined>(me?.side);
  const [access, setAccess] = useState<Exclude<Access, 'couple'>>('plan');
  const [money, setMoney] = useState(false);
  const [sending, setSending] = useState(false);
  const [phoneOn, setPhoneOn] = useState(false);
  const isPartner = !!relation && relation === partner?.relation;
  const d = DIAL_CODES[dial];
  const digits = phone.replace(/\D/g, '');

  // A fresh sheet each time it opens. Adjusting during render, rather than in an effect, so the
  // first frame of the sheet is already blank.
  const [wasOpen, setWasOpen] = useState(visible);
  if (visible !== wasOpen) {
    setWasOpen(visible);
    if (visible) reset();
  }
  function reset() {
    setPhone('');
    setRelation(partnerFirst && partner ? partner.relation : undefined);
    setName(partnerFirst && partner ? partner.name : '');
    setSide(partnerFirst && partner ? sideFor(partner.relation) : me?.side);
    setAccess('plan');
    setMoney(false);
    setSending(false);
    // Abroad, the partner's number is likely where they live too.
    const home = abroad && partnerFirst ? DIAL_CODES.findIndex((x) => x.name === livesIn) : -1;
    setDial(home >= 0 ? home : Math.max(0, DIAL_CODES.findIndex((x) => x.id === 'NP')));
  }

  const pick = (r: Relation) => {
    setRelation(r);
    if (partner && r === partner.relation) {
      setName(partner.name);
      setSide(sideFor(r));
      return;
    }
    // Fill in what they're called at home, unless something's been typed already.
    if (!name.trim() || name === partner?.name || Object.values(CALLED).includes(name)) setName(CALLED[r] ?? '');
    setSide(sideFor(r, me?.side) ?? side);
  };

  const ready = name.trim().length > 0 && (digits.length === 0 || digits.length >= 7) && !sending;
  const send = async (how: Via) => {
    if (!ready) return;
    setSending(true);
    if (beforeSend && !(await beforeSend())) return setSending(false);
    const inv = await invite({
      name: name.trim(),
      relation: relation === 'In-laws' ? 'In-law' : relation,
      side: isPartner ? sideFor(relation!) : side,
      access: isPartner ? 'couple' : access,
      seesMoney: isPartner || money,
      phone: digits ? `${d.code} ${phone.trim()}` : undefined,
    });
    setSending(false);
    if (!inv) return;
    onClose();
    await shareInvite(inv, how);
    usePlanner.getState().showToast({ text: `Invite for ${inv.name} is ready. It works for 7 days.`, icon: 'user-add-01' });
  };

  const others: Via[] = (['whatsapp', 'viber', 'sms', 'more'] as Via[]).filter((v) => v !== via);
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      ne="निम्तो"
      title="Invite someone to plan"
      footer={
        <View style={styles.flex}>
          <PrimaryButton label={sending ? 'Making the invite…' : `Send on ${VIA_LABEL[via] === 'More' ? 'your phone' : VIA_LABEL[via]}`} disabled={!ready} onPress={() => send(via)} />
          <View style={styles.or}>
            <AppText size={13.5} color={colors.muted}>
              or{' '}
            </AppText>
            {others.map((v, i) => (
              <View key={v} style={styles.orItem}>
                {i ? <AppText size={13.5} color={colors.muted}>{' · '}</AppText> : null}
                <AppText size={13.5} weight="semibold" color={festive.maroon} accessibilityRole="button" onPress={() => send(v)} style={styles.underline}>
                  {v === 'more' ? 'share another way' : VIA_LABEL[v]}
                </AppText>
              </View>
            ))}
          </View>
        </View>
      }>
      <AppText size={14} weight="semibold">
        Their mobile number
      </AppText>
      <View style={styles.phoneRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Country code: ${d.name}, ${d.code}. Change`}
          onPress={() => setDial((dial + 1) % DIAL_CODES.length)}
          style={styles.dial}>
          <AppText size={15} weight="semibold">{`${d.id} ${d.code}`}</AppText>
        </Pressable>
        <TextInput
          accessibilityLabel="Their mobile number"
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
          placeholder="984 123 4521"
          placeholderTextColor={colors.placeholder}
          onFocus={() => setPhoneOn(true)}
          onBlur={() => setPhoneOn(false)}
          style={[styles.input, (phoneOn || digits.length > 0) && styles.inputOn]}
        />
      </View>

      <SheetLabel>Who are they to you?</SheetLabel>
      <View style={styles.chips} accessibilityRole="radiogroup">
        {partner ? <Chip label={partner.name} selected={relation === partner.relation} onPress={() => pick(partner.relation)} height={40} size={14.5} /> : null}
        {RELATIONS.map((r) => (
          <Chip key={r} label={r} selected={relation === r} onPress={() => pick(r)} height={40} size={14.5} />
        ))}
      </View>

      {!isPartner ? (
        <>
          <SheetLabel>What do you call them?</SheetLabel>
          <TextInput
            accessibilityLabel="What do you call them?"
            value={name}
            onChangeText={setName}
            placeholder="Ama, Didi, Sujan…"
            placeholderTextColor={colors.placeholder}
            autoCapitalize="words"
            maxLength={60}
            style={[styles.input, styles.full, name.length > 0 && styles.inputOn]}
          />
          <View style={styles.sides} accessibilityRole="radiogroup" accessibilityLabel="Whose side">
            {(['bride', 'groom'] as Side[]).map((s) => (
              <Chip key={s} label={SIDE_LABEL[s]} selected={side === s} onPress={() => setSide(side === s ? undefined : s)} height={36} size={13.5} tika={false} />
            ))}
          </View>

          <SheetLabel>What can they do?</SheetLabel>
          <View style={styles.card}>
            {ACCESS_OPTIONS.map((o, i) => (
              <RadioRow
                key={o.value}
                first={i === 0}
                title={o.title}
                sub={o.sub}
                on={access === o.value}
                onPress={() => {
                  setAccess(o.value);
                  // Someone who pays needs to see what's owed.
                  if (o.value === 'book') setMoney(true);
                  if (o.value === 'look') setMoney(false);
                }}
              />
            ))}
          </View>
          <View style={[styles.card, styles.toggleCard]}>
            <View style={styles.flex}>
              <AppText size={15.5} weight="semibold">
                Show budget and payments
              </AppText>
              <AppText size={13} lineHeight={18} color={colors.muted}>
                {money ? 'On: they see your budget and what you’ve paid' : 'Off: they see vendors, not what you pay'}
              </AppText>
            </View>
            <Toggle value={money} onChange={() => setMoney(!money)} label="Show budget and payments" />
          </View>
        </>
      ) : (
        <View style={[styles.card, styles.partnerNote]}>
          <Icon name="user-group" size={20} color={colors.sindoor} strokeWidth={1.7} />
          <AppText size={14} lineHeight={20} style={styles.flex}>
            {`${partner?.name} plans with you as an owner: books, pays and sees everything you do.`}
          </AppText>
        </View>
      )}

      <View style={styles.note}>
        <Icon name="lock-key" size={15} color={colors.muted} strokeWidth={1.7} />
        <AppText size={13} lineHeight={18} color={colors.muted} style={styles.flex}>
          {digits.length >= 7
            ? `Only ${phone.trim()} can use this invite. It ends in 7 days, and you can cancel it any time.`
            : 'With their number, the invite is theirs alone. Without it, whoever uses the code asks to join, and you decide.'}
        </AppText>
      </View>
    </Sheet>
  );
}

// ---------- C · Someone wants to join ----------

export function ApproveSheet({ ask, onClose }: { ask: JoinAsk | undefined; onClose: () => void }) {
  const decide = useFamily((s) => s.decide);
  const members = useMembers();
  const myId = useFamily((s) => s.myId);
  const [access, setAccess] = useState<Access>(ask?.access ?? 'plan');
  const [money, setMoney] = useState(ask?.seesMoney ?? false);
  const [changing, setChanging] = useState(false);
  const [busy, setBusy] = useState(false);
  // A different person asking means a fresh set of answers.
  const [shown, setShown] = useState(ask?.id);
  if (ask?.id !== shown) {
    setShown(ask?.id);
    setAccess(ask?.access ?? 'plan');
    setMoney(ask?.seesMoney ?? false);
    setChanging(false);
    setBusy(false);
  }
  if (!ask) return null;
  const other = members.find((m) => m.access === 'couple' && m.id !== myId);
  const answer = async (yes: boolean) => {
    setBusy(true);
    const ok = await decide(ask.id, yes, { access, seesMoney: money });
    setBusy(false);
    if (!ok) return;
    onClose();
    usePlanner.getState().showToast({ text: yes ? `${ask.name} is in. Say hello in the family chat.` : `${ask.name} wasn’t let in. They never saw your plan.`, icon: yes ? 'user-add-01' : 'information-circle' });
  };
  return (
    <Sheet
      visible
      onClose={onClose}
      ne="अनुमति"
      title={`${ask.name} wants to join`}
      sub={ask.phone ? 'They used your code from a different number than you invited.' : 'They used your code. Check it’s really them before you let them in.'}
      footer={
        <>
          <SecondaryButton label="Not them" onPress={() => answer(false)} style={styles.flex} />
          <PrimaryButton label={busy ? 'One moment…' : `Let ${ask.name} in`} disabled={busy} onPress={() => answer(true)} style={styles.flex} />
        </>
      }>
      <View style={[styles.card, styles.person]}>
        <Face name={ask.name} id={ask.userId} size={48} />
        <View style={styles.flex}>
          <AppText size={16} weight="bold">
            {ask.name}
          </AppText>
          <AppText size={13.5} color={colors.muted}>
            {whoLine(ask) || 'Invited by you'}
          </AppText>
          <AppText size={13.5} color={colors.muted}>
            {maskPhone(ask.phone)}
          </AppText>
        </View>
      </View>
      <View style={[styles.card, styles.canRow]}>
        <View style={styles.flex}>
          <AppText size={15} weight="semibold">
            They can
          </AppText>
          <AppText size={13} color={colors.muted}>
            {canLine(access, money)}
          </AppText>
        </View>
        <TextButton label={changing ? 'Done' : 'Change'} color={colors.sindoor} onPress={() => setChanging(!changing)} />
      </View>
      {changing ? (
        <View style={styles.card}>
          {ACCESS_OPTIONS.map((o, i) => (
            <RadioRow key={o.value} first={i === 0} title={o.title} sub={o.sub} on={access === o.value} onPress={() => setAccess(o.value)} />
          ))}
          <View style={[styles.toggleInline]}>
            <AppText size={15} weight="semibold" style={styles.flex}>
              Show budget and payments
            </AppText>
            <Toggle value={money} onChange={() => setMoney(!money)} label="Show budget and payments" />
          </View>
        </View>
      ) : null}
      <View style={styles.note}>
        <Icon name="lock-key" size={15} color={colors.muted} strokeWidth={1.7} />
        <AppText size={13} lineHeight={18} color={colors.muted} style={styles.flex}>
          {`${other ? `${other.name} can approve too. ` : ''}Nobody sees your plan until ${other ? 'one of you says' : 'you say'} yes.`}
        </AppText>
      </View>
    </Sheet>
  );
}

// ---------- A member: what they can do, what they look after ----------

/** Kinds of vendor someone can look after: the eight on Home, then the rest. */
const JOB_CHOICES: CategoryId[] = [...ESSENTIALS, ...CATEGORIES.map((c) => c.id).filter((id) => !ESSENTIALS.includes(id))].slice(0, 14);

export function MemberSheet({ member, onClose }: { member: Member | undefined; onClose: () => void }) {
  const { isCouple } = useAccess();
  const myId = useFamily((s) => s.myId);
  const update = useFamily((s) => s.updateMember);
  const remove = useFamily((s) => s.removeMember);
  const [confirm, setConfirm] = useState(false);
  if (!member) return null;
  const self = member.id === myId;
  const editable = isCouple && member.access !== 'couple';
  const leaving = self && member.access !== 'couple';
  const go = async () => {
    setConfirm(false);
    const ok = await remove(member.id);
    if (!ok) return;
    onClose();
    if (!self) usePlanner.getState().showToast({ text: `${member.name} is off the plan. Their messages stay, with their name.`, icon: 'information-circle' });
  };
  return (
    <Sheet visible onClose={onClose} title={self ? `${member.name} (you)` : member.name} sub={whoLine(member) || undefined}>
      {member.access === 'couple' ? (
        <View style={[styles.card, styles.partnerNote]}>
          <Icon name="user-group" size={20} color={colors.sindoor} strokeWidth={1.7} />
          <AppText size={14} lineHeight={20} style={styles.flex}>
            Whoever started the plan books, pays and sees everything. Nobody can remove them from their own plan.
          </AppText>
        </View>
      ) : editable ? (
        <>
          <SheetLabel>What can they do?</SheetLabel>
          <View style={styles.card}>
            {ACCESS_OPTIONS.map((o, i) => (
              <RadioRow
                key={o.value}
                first={i === 0}
                title={o.title}
                sub={o.sub}
                on={member.access === o.value}
                onPress={() => update(member.id, { access: o.value, ...(o.value === 'book' ? { seesMoney: true } : o.value === 'look' ? { seesMoney: false } : {}) })}
              />
            ))}
          </View>
          <View style={[styles.card, styles.toggleCard]}>
            <View style={styles.flex}>
              <AppText size={15.5} weight="semibold">
                Show budget and payments
              </AppText>
              <AppText size={13} lineHeight={18} color={colors.muted}>
                {member.seesMoney ? 'On: they see your budget and what you’ve paid' : 'Off: they see vendors, not what you pay'}
              </AppText>
            </View>
            <Toggle value={member.seesMoney} onChange={() => update(member.id, { seesMoney: !member.seesMoney })} label="Show budget and payments" />
          </View>
        </>
      ) : (
        <View style={[styles.card, styles.canRow]}>
          <View style={styles.flex}>
            <AppText size={15} weight="semibold">
              {self ? 'You can' : 'They can'}
            </AppText>
            <AppText size={13} color={colors.muted}>
              {canLine(member.access, member.seesMoney)}
            </AppText>
          </View>
          <AccessPill access={member.access} />
        </View>
      )}

      <SheetLabel>{self ? 'You look after' : 'Looks after'}</SheetLabel>
      {isCouple ? (
        <>
          <View style={styles.chips}>
            {JOB_CHOICES.map((id) => {
              const on = member.jobs.includes(id);
              return (
                <Chip
                  key={id}
                  label={getCategory(id).short}
                  selected={on}
                  height={36}
                  size={13.5}
                  onPress={() => update(member.id, { jobs: on ? member.jobs.filter((j) => j !== id) : [...member.jobs, id] })}
                />
              );
            })}
          </View>
          <AppText size={13} lineHeight={18} color={colors.muted} style={styles.hint}>
            {`Replies from these vendors reach ${self ? 'you' : member.name} first, even on “My jobs and votes”.`}
          </AppText>
        </>
      ) : (
        <AppText size={14.5} color={member.jobs.length ? colors.ink : colors.muted}>
          {member.jobs.length ? member.jobs.map((j) => getCategory(j).short).join(', ') : 'Nothing handed over yet'}
        </AppText>
      )}

      {self ? (
        <Pressable accessibilityRole="link" onPress={() => { onClose(); router.push('/family/notify'); }} style={({ pressed }) => [styles.card, styles.canRow, styles.gap, pressed && { opacity: 0.8 }]}>
          <Icon name="notification-01" size={20} color={colors.sindoor} strokeWidth={1.7} />
          <AppText size={15} weight="semibold" style={styles.flex}>
            What pings you
          </AppText>
          <Icon name="arrow-right-01" size={16} color={colors.muted} strokeWidth={2} />
        </Pressable>
      ) : null}

      {editable || leaving ? (
        <TextButton label={leaving ? 'Leave this plan' : `Remove ${member.name} from the plan`} color={colors.sindoor} onPress={() => setConfirm(true)} style={styles.remove} />
      ) : null}
      <Dialog
        visible={confirm}
        onClose={() => setConfirm(false)}
        title={leaving ? 'Leave this plan?' : `Remove ${member.name}?`}
        body={leaving ? 'You’ll stop seeing the dates, vendors and chats. Your messages stay, with your name. The couple can invite you again.' : `${member.name} loses access at once. Their messages stay, with their name. You can invite them again.`}>
        <PrimaryButton label={leaving ? 'Leave' : 'Remove'} onPress={go} />
        <TextButton label="Keep" onPress={() => setConfirm(false)} style={styles.center} />
      </Dialog>
    </Sheet>
  );
}

// ---------- Ask the family: a vote ----------

const ENDS: { label: string; hours: () => number }[] = [
  { label: 'Tonight 9 pm', hours: () => hoursToTonight() },
  { label: 'Tomorrow', hours: () => hoursToTonight() + 24 },
  { label: 'In 3 days', hours: () => 72 },
];

export function VoteSheet({ visible, onClose, vendorId: initialVendor }: { visible: boolean; onClose: () => void; vendorId?: string }) {
  const start = useFamily((s) => s.startVote);
  const shortlist = usePlanner((s) => s.shortlist);
  const all = useVendors();
  const { couple } = useAccess();
  const [vendorId, setVendorId] = useState<string | undefined>(initialVendor);
  const [question, setQuestion] = useState('');
  const [ends, setEnds] = useState(0);
  const [busy, setBusy] = useState(false);
  const vendor = vendorId ? getVendor(vendorId) : undefined;
  const [voteOpen, setVoteOpen] = useState(visible);
  if (visible !== voteOpen) {
    setVoteOpen(visible);
    if (visible) {
      setVendorId(initialVendor);
      const v = initialVendor ? getVendor(initialVendor) : undefined;
      setQuestion(v ? `Book ${v.name}?` : '');
      setEnds(0);
      setBusy(false);
    }
  }
  const choices = [...new Set([...(initialVendor ? [initialVendor] : []), ...shortlist])].map((id) => all.find((v) => v.id === id)).filter(Boolean).slice(0, 12);
  const go = async () => {
    setBusy(true);
    const ok = await start(question, vendorId, ENDS[ends].hours());
    setBusy(false);
    if (!ok) return;
    onClose();
    usePlanner.getState().showToast({ text: 'Vote started. Everyone planning can answer.', icon: 'tick-02' });
  };
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      ne="सबैको राय"
      title="Ask the family"
      sub={`Everyone planning votes. ${couple} make the final call.`}
      footer={<PrimaryButton label={busy ? 'Starting…' : 'Start the vote'} disabled={busy || !question.trim()} onPress={go} style={styles.flex} />}>
      <AppText size={14} weight="semibold">
        Your question
      </AppText>
      <TextInput
        accessibilityLabel="Your question"
        value={question}
        onChangeText={setQuestion}
        placeholder="Book this photographer?"
        placeholderTextColor={colors.placeholder}
        maxLength={200}
        style={[styles.input, styles.full, question.length > 0 && styles.inputOn]}
      />
      {choices.length ? (
        <>
          <SheetLabel>About a vendor (if it is)</SheetLabel>
          <View style={styles.chips}>
            {choices.map((v) => (
              <Chip
                key={v!.id}
                label={v!.name}
                selected={vendorId === v!.id}
                height={36}
                size={13.5}
                onPress={() => {
                  const next = vendorId === v!.id ? undefined : v!.id;
                  setVendorId(next);
                  // Keep their own words; only swap our suggestion.
                  if (!question.trim() || (vendor && question === `Book ${vendor.name}?`)) setQuestion(next ? `Book ${v!.name}?` : '');
                }}
              />
            ))}
          </View>
        </>
      ) : null}
      <SheetLabel>Voting ends</SheetLabel>
      <View style={styles.chips} accessibilityRole="radiogroup">
        {ENDS.map((e, i) => (
          <Chip key={e.label} label={e.label} selected={ends === i} onPress={() => setEnds(i)} height={38} size={14} />
        ))}
      </View>
    </Sheet>
  );
}

// ---------- Share a vendor into the family chat ----------

export function ShareVendorSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const share = useFamily((s) => s.shareVendor);
  const shortlist = usePlanner((s) => s.shortlist);
  const all = useVendors();
  const list = shortlist.map((id) => all.find((v) => v.id === id)).filter((v): v is NonNullable<typeof v> => !!v);
  return (
    <Sheet visible={visible} onClose={onClose} title="Share a vendor" sub="From your shortlist. Everyone sees the card and can open it.">
      {list.length ? (
        <View style={styles.card}>
          {list.map((v, i) => (
            <Pressable
              key={v.id}
              accessibilityRole="button"
              accessibilityLabel={`Share ${v.name}`}
              onPress={() => {
                share(v.id);
                onClose();
              }}
              style={({ pressed }) => [styles.vendorRow, i > 0 && styles.radioLine, pressed && { backgroundColor: colors.fill }]}>
              <VendorPhoto vendor={v} height={44} rounded={12} style={styles.thumb} />
              <View style={styles.flex}>
                <AppText size={15} weight="semibold" numberOfLines={1}>
                  {v.name}
                </AppText>
                <AppText size={13} color={colors.muted} numberOfLines={1}>
                  {`${getCategory(v.category).short} · ${v.area}`}
                </AppText>
              </View>
              <Icon name="share-08" size={18} color={festive.maroon} strokeWidth={1.8} />
            </Pressable>
          ))}
        </View>
      ) : (
        <AppText size={14.5} lineHeight={21} color={colors.muted}>
          Save a few vendors with the heart first. They’ll show up here to share.
        </AppText>
      )}
    </Sheet>
  );
}

// ---------- F · Someone already asked this vendor ----------

export function AlreadyAskedSheet({
  visible,
  onClose,
  vendorId,
  askedBy,
  otherDate,
  onOtherDate,
}: {
  visible: boolean;
  onClose: () => void;
  vendorId: string;
  /** Who in the family asked. */
  askedBy: string;
  /** A lagan date the chat isn't about, to offer asking about instead. */
  otherDate?: string;
  onOtherDate?: () => void;
}) {
  const thread = usePlanner((s) => s.threads[vendorId]);
  const held = usePlanner((s) => s.holds[vendorId]);
  const vendor = getVendor(vendorId);
  if (!thread) return null;
  const last = [...thread.messages].reverse().find((m) => m.from === 'vendor') ?? thread.messages[thread.messages.length - 1];
  const pkg = vendor?.packages?.find((p) => p.id === thread.packageId);
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      ne="पहिले नै सोधियो"
      title={`${askedBy} already asked them`}
      sub="One chat per vendor, so they hear one voice from your family."
      footer={
        <View style={styles.flex}>
          <PrimaryButton
            label="Open that chat"
            onPress={() => {
              onClose();
              router.push({ pathname: '/chat/[id]', params: { id: vendorId } });
            }}
          />
          {otherDate && onOtherDate ? (
            <View style={styles.or}>
              <AppText size={13.5} color={colors.muted}>
                {'Different date? '}
              </AppText>
              <AppText size={13.5} weight="semibold" color={festive.maroon} accessibilityRole="button" onPress={onOtherDate} style={styles.underline}>
                {`Ask about ${dateLabel(otherDate)}`}
              </AppText>
            </View>
          ) : null}
        </View>
      }>
      <View style={[styles.card, styles.quote]}>
        <View style={styles.quoteHead}>
          <Face name={askedBy} size={28} />
          <AppText size={14} weight="semibold" style={styles.flex} numberOfLines={2}>
            {[askedBy, dateLabel(thread.dateKey), pkg ? `${pkg.name} package` : undefined].filter(Boolean).join(' · ')}
          </AppText>
          {held ? (
            <View style={styles.held}>
              <AppText size={12} weight="semibold" color={festive.gold}>
                Held
              </AppText>
            </View>
          ) : null}
        </View>
        {last ? (
          <>
            <AppText size={15} lineHeight={22}>
              {`“${last.text}”`}
            </AppText>
            <AppText size={12.5} color={colors.muted}>
              {`${last.from === 'vendor' ? vendor?.name ?? 'The vendor' : last.by ?? askedBy} · ${last.time}`}
            </AppText>
          </>
        ) : null}
      </View>
    </Sheet>
  );
}

// ---------- H · How sharing works ----------

export function RulesSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { couple } = useAccess();
  const rules: [string, string][] = [
    ['An invite belongs to one number', `Anyone else who uses it has to be let in by ${couple}.`],
    ['Whoever started the plan books and pays', 'They can share that with someone else, but nobody can remove them.'],
    ['Money stays private', 'Budget and what you’ve paid are hidden unless they switch them on for a person.'],
    ['One chat per vendor', 'If someone already asked a vendor, you open their chat instead of starting a second one.'],
    ['Votes help, the couple decides', 'Votes end at a set time; nothing is booked until one of the couple taps Book.'],
    ['One plan per family', 'Everyone sees the same dates, saved vendors and replies.'],
    ['Each person picks their pings', 'Bookings, holds running out and people asking to join always come through.'],
  ];
  return (
    <Sheet visible={visible} onClose={onClose} ne="नियम" title="How planning together works" footer={<PrimaryButton label="Got it" onPress={onClose} style={styles.flex} />}>
      {rules.map(([title, body], i) => (
        <View key={title} style={styles.rule}>
          <View style={styles.ruleNum}>
            <AppText size={13} weight="bold" color={colors.white}>
              {String(i + 1)}
            </AppText>
          </View>
          <View style={styles.flex}>
            <AppText size={15} weight="semibold">
              {title}
            </AppText>
            <AppText size={13.5} lineHeight={19} color={colors.muted}>
              {body}
            </AppText>
          </View>
        </View>
      ))}
      <View style={[styles.card, styles.vendorsSee]}>
        <AppText size={13.5} lineHeight={19}>
          <AppText size={13.5} weight="bold">
            Vendors see{' '}
          </AppText>
          who wrote each message. They never see the family chat, votes or your budget.
        </AppText>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { alignSelf: 'center' },
  phoneRow: { marginTop: 8, flexDirection: 'row', gap: 8 },
  dial: { height: 50, paddingHorizontal: 12, borderRadius: radius.md, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.lineStrong, justifyContent: 'center' },
  input: {
    flex: 1,
    minWidth: 0,
    height: 50,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    borderRadius: radius.md,
    backgroundColor: colors.white,
    color: colors.ink,
    fontFamily: fonts.body.regular,
    fontSize: 16,
    outlineWidth: 0,
  },
  inputOn: { borderWidth: 1.5, borderColor: colors.sindoor, paddingHorizontal: 15.5 },
  full: { flexGrow: 0, flexShrink: 0, flexBasis: 'auto', marginTop: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  sides: { marginTop: 10, flexDirection: 'row', gap: 8 },
  card: { borderRadius: radius.md, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, overflow: 'hidden' },
  toggleCard: { marginTop: 10, paddingHorizontal: 16, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 12 },
  toggleInline: { paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.lineSoft, flexDirection: 'row', alignItems: 'center', gap: 12 },
  partnerNote: { marginTop: 18, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  note: { marginTop: 14, flexDirection: 'row', alignItems: 'flex-start', gap: 7 },
  or: { marginTop: 10, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center' },
  orItem: { flexDirection: 'row', alignItems: 'center' },
  underline: { textDecorationLine: 'underline' },
  person: { padding: 14, flexDirection: 'row', alignItems: 'center', gap: 14 },
  canRow: { marginTop: 10, paddingHorizontal: 16, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 12 },
  gap: { marginTop: 18 },
  hint: { marginTop: 8 },
  remove: { marginTop: 18, alignSelf: 'flex-start' },
  radioLine: { borderTopWidth: 1, borderTopColor: colors.lineSoft },
  vendorRow: { minHeight: 64, paddingHorizontal: 14, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 12 },
  thumb: { width: 44 },
  quote: { padding: 14, gap: 10 },
  quoteHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  held: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999, backgroundColor: festive.petal },
  rule: { flexDirection: 'row', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.lineSoft },
  ruleNum: { width: 24, height: 24, borderRadius: 12, backgroundColor: colors.sindoor, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  vendorsSee: { marginTop: 16, padding: 14 },
});
