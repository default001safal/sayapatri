import { Image } from 'expo-image';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Linking, ScrollView, Share, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Chip, PrimaryButton, SecondaryButton, TextButton } from '@/components/buttons';
import { TextField } from '@/components/fields';
import { Dialog } from '@/components/sheet';
import { BackHeader, ListCard, TikaChip } from '@/components/ui';
import { AREAS, CATEGORIES, type CategoryId } from '@/data/categories';
import { ALL_COUNTRIES, countryByCode } from '@/data/world';
import * as api from '@/data/api';
import { dateLabel, monthLabel, todayBs, type DateKey } from '@/lib/bs-calendar';
import { page } from '@/lib/web';
import { useBusiness, type PastWedding } from '@/store/business';
import { colors, layout, radius } from '@/theme/tokens';

type Decision = { item: api.ReviewItem; kind: 'needs_more' | 'rejected' };

/**
 * The review team's queue: vendors who sent their work, oldest first. Approve (they go live with
 * this month's badge), ask for more (say what), or reject. Only admins get here; the database
 * refuses everyone else regardless.
 */
export default function AdminScreen() {
  const [tab, setTab] = useState<Tab>('queue');
  const tabs = <Tabs tab={tab} onTab={setTab} />;
  return tab === 'queue' ? (
    <ReviewQueue tabs={tabs} />
  ) : tab === 'invites' ? (
    <Invites tabs={tabs} />
  ) : tab === 'asks' ? (
    <Outreach tabs={tabs} />
  ) : tab === 'health' ? (
    <Health tabs={tabs} />
  ) : tab === 'prelaunch' ? (
    <Prelaunch tabs={tabs} />
  ) : tab === 'reports' ? (
    <Reports tabs={tabs} />
  ) : (
    <HelpQueue tabs={tabs} />
  );
}

type Tab = 'queue' | 'invites' | 'asks' | 'health' | 'prelaunch' | 'reports' | 'help';
function Tabs({ tab, onTab }: { tab: Tab; onTab: (t: Tab) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.hscroll} contentContainerStyle={[styles.hrow, styles.tabs]}>
      <TikaChip label="Verification" on={tab === 'queue'} onPress={() => onTab('queue')} />
      <TikaChip label="Invite vendors" on={tab === 'invites'} onPress={() => onTab('invites')} />
      <TikaChip label="Families asking" on={tab === 'asks'} onPress={() => onTab('asks')} />
      <TikaChip label="Pre-launch" on={tab === 'prelaunch'} onPress={() => onTab('prelaunch')} />
      <TikaChip label="Categories" on={tab === 'health'} onPress={() => onTab('health')} />
      <TikaChip label="Reports" on={tab === 'reports'} onPress={() => onTab('reports')} />
      <TikaChip label="Help" on={tab === 'help'} onPress={() => onTab('help')} />
    </ScrollView>
  );
}

const PLAN_SAID: Record<string, string> = { free: 'Free', pro: 'Pro', premium: 'Premium', business: 'Business', unsure: 'Not sure', unsaid: 'Didn’t say' };
/**
 * The pre-launch: vendors who pre-enrolled and families on the waitlist, by day, trade, city, the
 * plan vendors would consider and where their work comes from today. The traction read.
 */
function Prelaunch({ tabs }: { tabs: ReactNode }) {
  const toast = useBusiness((s) => s.showToast);
  const [s, setS] = useState<api.PrelaunchStats | null>(null);
  const load = useCallback(() => {
    api.loadPrelaunch().then(setS).catch((err: unknown) => toast({ text: err instanceof Error ? err.message : 'Couldn’t load.', icon: 'information-circle' }));
  }, [toast]);
  useEffect(load, [load]);
  const top = (m: Record<string, number> | undefined, label: (k: string) => string = (k) => k) =>
    Object.entries(m ?? {}).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${label(k)} ${n}`).join(' · ') || 'None yet';
  const week = (s?.by_day ?? []).slice(-7);
  const paying = Object.entries(s?.plan_interest ?? {}).filter(([k]) => ['pro', 'premium', 'business'].includes(k)).reduce((n, [, v]) => n + v, 0);
  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <View style={[styles.head, page]}>
        <BackHeader title="Pre-launch" ne="पूर्व-दर्ता" sub={s ? `${s.vendors} vendors · ${s.families} families` : 'Loading…'} right={<TextButton label="Refresh" onPress={load} size={14} />} />
        {tabs}
      </View>
      {s ? (
        <ScrollView contentContainerStyle={[styles.content, page]} showsVerticalScrollIndicator={false}>
          {[
            ['Founding places', `${s.held} held by pre-enrolments · ${s.left} left`],
            ['Would pay after the free months', `${paying} of ${s.vendors}${s.vendors ? ` (${Math.round((paying / s.vendors) * 100)}%)` : ''} · ${top(s.plan_interest, (k) => PLAN_SAID[k] ?? k)}`],
            ['Last 7 days', week.map((d) => `${d.day.slice(5)}: ${d.vendors}v ${d.families}f`).join(' · ') || 'None yet'],
            ['Vendors by trade', top(s.by_trade, (k) => CATEGORIES.find((c) => c.id === k)?.label ?? k)],
            ['Vendors by city', top(s.by_city)],
            ['Where their bookings come from', top(s.work_from)],
            ['Families by city', top(s.family_city)],
            ['Families by ceremony', top(s.family_ceremony)],
            ['Families by month', top(s.family_month)],
          ].map(([title, line]) => (
            <View key={title} style={styles.healthRow}>
              <AppText size={13} weight="semibold" color={colors.muted}>{title}</AppText>
              <AppText size={14.5} lineHeight={21}>{line}</AppText>
            </View>
          ))}
        </ScrollView>
      ) : null}
    </SafeAreaView>
  );
}

const TARGET = 3;
/**
 * Category health: claimed vendors in each of the 27 trades in each of the ten launch cities,
 * against the target of three per slot before families open. Weakest trades first, so the week's
 * outreach goes where it's needed.
 */
function Health({ tabs }: { tabs: ReactNode }) {
  const toast = useBusiness((s) => s.showToast);
  const [rows, setRows] = useState<api.HealthRow[] | null>(null);
  const [city, setCity] = useState<string | null>(null);
  const load = useCallback(() => {
    api.loadCategoryHealth().then(setRows).catch((err: unknown) => toast({ text: err instanceof Error ? err.message : 'Couldn’t load.', icon: 'information-circle' }));
  }, [toast]);
  useEffect(load, [load]);
  const cities = [...new Set((rows ?? []).map((r) => r.city))];
  const shown = (rows ?? []).filter((r) => !city || r.city === city);
  const slots = shown.length;
  const full = shown.filter((r) => r.claimed >= TARGET).length;
  const byCat = CATEGORIES.map((c) => {
    const mine = shown.filter((r) => r.category === c.id);
    return { c, claimed: mine.reduce((n, r) => n + Math.min(r.claimed, TARGET), 0), need: mine.length * TARGET, empty: mine.filter((r) => r.claimed === 0).map((r) => r.city) };
  }).sort((a, b) => a.claimed / (a.need || 1) - b.claimed / (b.need || 1));
  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <View style={[styles.head, page]}>
        <BackHeader title="Categories" ne="पेशा" sub={rows ? `${full} of ${slots} slots have ${TARGET}` : 'Loading…'} right={<TextButton label="Refresh" onPress={load} size={14} />} />
        {tabs}
      </View>
      <ScrollView contentContainerStyle={[styles.content, page]} showsVerticalScrollIndicator={false}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hrow}>
          <Chip label="All cities" selected={!city} onPress={() => setCity(null)} height={38} size={14} />
          {cities.map((c) => <Chip key={c} label={c} selected={city === c} onPress={() => setCity(c)} height={38} size={14} />)}
        </ScrollView>
        {byCat.map(({ c, claimed, need, empty }, i) => (
          <View key={c.id} style={[styles.healthRow, i < 3 && styles.healthWeak]}>
            <View style={styles.flexRow}>
              <AppText size={15} weight="bold" style={{ flex: 1 }}>{c.label}</AppText>
              <AppText size={14} weight="semibold" color={claimed >= need ? colors.green : colors.ink}>{`${claimed} / ${need}`}</AppText>
            </View>
            <View style={styles.bar}><View style={[styles.barFill, { width: `${Math.round((claimed / (need || 1)) * 100)}%` }]} /></View>
            {empty.length ? <AppText size={12.5} color={colors.muted}>{`None yet: ${empty.join(', ')}`}</AppText> : null}
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

/** Listings families reported from vendor pages: newest first. Done takes it off the list. */
function Reports({ tabs }: { tabs: ReactNode }) {
  const toast = useBusiness((s) => s.showToast);
  const [items, setItems] = useState<api.ListingReport[] | null>(null);
  const load = useCallback(() => {
    api.loadReports().then(setItems).catch((err: unknown) => toast({ text: err instanceof Error ? err.message : 'Couldn’t load.', icon: 'information-circle' }));
  }, [toast]);
  useEffect(load, [load]);
  const REASON: Record<string, string> = { fake: 'Not a real business', scam: 'Money asked in a way that felt wrong', wrong: 'Something isn’t true', rude: 'Rude or unsafe', other: 'Something else' };
  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <View style={[styles.head, page]}>
        <BackHeader title="Reports" ne="उजुरी" sub={items ? `${items.length} open` : 'Loading…'} right={<TextButton label="Refresh" onPress={load} size={14} />} />
        {tabs}
      </View>
      <ScrollView contentContainerStyle={[styles.content, page]} showsVerticalScrollIndicator={false}>
        {items?.length === 0 ? <AppText size={15} color={colors.muted} align="center" style={styles.empty}>Nothing reported.</AppText> : null}
        {items?.map((r) => (
          <ListCard key={r.id}>
            <View style={styles.invite}>
              <AppText size={13} weight="bold" color={r.reason === 'scam' || r.reason === 'fake' ? colors.sindoor : colors.muted}>
                {`${REASON[r.reason] ?? r.reason} · ${new Date(r.at).toLocaleString('en-GB', { day: 'numeric', month: 'short' })}`}
              </AppText>
              <AppText size={16} weight="bold">{r.vendorName}</AppText>
              {r.note ? <AppText size={14.5} lineHeight={21}>{r.note}</AppText> : null}
              <View style={styles.inviteActions}>
                <TextButton label="Done" size={14} color={colors.muted} onPress={() => api.handleReport(r.id).then(load).catch(() => undefined)} />
              </View>
            </View>
          </ListCard>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

/**
 * Businesses families have asked for, oldest first — the one queue that matters while we're still
 * getting vendors on. Each row has the ask, how to reach them, and the message to send. Marking it
 * sent takes it off the list; the ask itself stays, and the business sees it when they claim.
 */
function Outreach({ tabs }: { tabs: ReactNode }) {
  const toast = useBusiness((s) => s.showToast);
  const [items, setItems] = useState<api.OpenAsk[] | null>(null);
  const [ne, setNe] = useState(true);
  const load = useCallback(
    () =>
      api.openAsks().then(setItems, (err: unknown) => {
        toast({ text: err instanceof Error ? err.message : 'Couldn’t load the queue.', icon: 'information-circle' });
        setItems([]);
      }),
    [toast],
  );
  useEffect(() => {
    load();
  }, [load]);

  const sent = async (id: string) => {
    try {
      await api.askSent(id);
      await load();
    } catch (err) {
      toast({ text: err instanceof Error ? err.message : 'That didn’t save.', icon: 'information-circle' });
    }
  };

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <View style={[styles.head, page]}>
        <BackHeader
          title="Families asking"
          ne="सोधपुछ"
          sub={items ? `${items.length} to take to them` : 'Loading…'}
          right={<TextButton label={ne ? 'नेपाली' : 'English'} size={14} onPress={() => setNe(!ne)} />}
        />
        {tabs}
      </View>
      <ScrollView contentContainerStyle={[styles.content, page]} showsVerticalScrollIndicator={false}>
        {items?.length === 0 ? (
          <AppText size={15} color={colors.muted} align="center" style={styles.empty}>
            Nothing waiting. When a family asks for a business that hasn’t joined, it shows up here with the message to send.
          </AppText>
        ) : null}
        {items?.map((i) => {
          const reach = i.contact_phone ?? i.contact_handle;
          const message = askMessage(i, ne);
          return (
            <ListCard key={i.ask_id}>
              <View style={styles.invite}>
                <AppText size={13} weight="bold" color={colors.sindoor}>
                  {`${i.asks_so_far ?? 1} ${(i.asks_so_far ?? 1) === 1 ? 'family' : 'families'} · asked ${new Date(i.asked_at!).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`}
                </AppText>
                <AppText size={16} weight="bold">{i.business}</AppText>
                <AppText size={13} color={colors.muted}>
                  {`${CATEGORIES.find((c) => c.id === i.category)?.label ?? i.category} · ${i.area}${reach ? ` · ${reach}` : ' · no way to reach them yet'}`}
                </AppText>
                <AppText size={13.5} lineHeight={19} style={styles.gap}>
                  {[i.date_bs ? `For ${dateLabel(i.date_bs as DateKey)}` : 'Date not fixed', i.guests ? `${i.guests} guests` : null, i.note ? `“${i.note}”` : null].filter(Boolean).join(' · ')}
                </AppText>
                <AppText size={13} lineHeight={19} color={colors.muted} style={styles.gap}>
                  {message}
                </AppText>
                <View style={styles.inviteActions}>
                  {i.contact_phone ? (
                    <TextButton label="Send on WhatsApp" size={14} color={colors.sindoor} onPress={() => openWhatsApp(i.contact_phone!, message)} />
                  ) : null}
                  <TextButton label="Copy / share" size={14} onPress={() => Share.share({ message }).catch(() => undefined)} />
                  <TextButton label="Marked sent" size={14} color={colors.muted} onPress={() => sent(i.ask_id!)} />
                </View>
              </View>
            </ListCard>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}

/** wa.me wants the number bare: no plus, no spaces, no brackets. */
const openWhatsApp = (phone: string, text: string) =>
  Linking.openURL(`https://wa.me/${phone.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(text)}`).catch(() => undefined);

/**
 * What we send a business families have asked for. Nepali by default, because most of them read
 * it more easily — written the way somebody would actually say it, not translated word for word.
 */
function askMessage(i: api.OpenAsk, ne: boolean): string {
  const n = i.asks_so_far ?? 1;
  const name = i.business ?? '';
  const code = i.code ?? '';
  if (ne) {
    return (
      `नमस्ते! सयपत्री एपमा ${n} ${n === 1 ? 'परिवारले' : 'परिवारले'} ${name} खोज्नुभएको छ। ` +
      `सयपत्री त्यो एप हो जहाँ परिवारले बिहे, पास्नी, ब्रतबन्ध वा पूजाको लागि मान्छे खोज्छन्। ` +
      `तपाईंको व्यवसाय हामीले नै राखिदिएका छौँ, उनीहरूले भेट्न सकून् भनेर — लिस्टिङ तपाईंको हो, चाहनुहुन्छ भने। ` +
      `“Sayapatri for vendors” एप हाल्नुहोस्, “I have an invite code” थिच्नुहोस् र ${code} राख्नुहोस्; कसले सोधेको छ तुरुन्तै देख्नुहुन्छ। ` +
      `राख्न मन छैन भने यही म्यासेजमा भन्नुहोस्, हटाइदिन्छौँ।`
    );
  }
  return (
    `Namaste! ${n} ${n === 1 ? 'family' : 'families'} on Sayapatri asked for ${name}. ` +
    `Sayapatri is the app where families find people for a wedding, pasni, bratabandha or puja. ` +
    `We listed your business ourselves so they could find you — the listing is yours whenever you want it. ` +
    `Install “Sayapatri for vendors”, tap “I have an invite code” and enter ${code}, and you’ll see who’s asking. ` +
    `If you’d rather not be listed, just reply here and we’ll take it down.`
  );
}

/** Messages and call-back requests from Help in both apps, oldest first, with the number to call. */
function HelpQueue({ tabs }: { tabs: ReactNode }) {
  const toast = useBusiness((s) => s.showToast);
  const [items, setItems] = useState<api.HelpItem[] | null>(null);
  const fetchItems = useCallback(
    () =>
      api.loadHelpQueue().catch((err: unknown) => {
        toast({ text: err instanceof Error ? err.message : 'Couldn’t load messages.', icon: 'information-circle' });
        return [];
      }),
    [toast],
  );
  const load = useCallback(() => fetchItems().then(setItems), [fetchItems]);
  useEffect(() => {
    fetchItems().then(setItems);
  }, [fetchItems]);
  const done = async (id: string) => {
    try {
      await api.helpDone(id);
      await load();
    } catch (err) {
      toast({ text: err instanceof Error ? err.message : 'That didn’t save.', icon: 'information-circle' });
    }
  };
  const KIND = { call: 'Call me back', chat: 'Message', note: 'Feedback' } as Record<string, string>;
  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <View style={[styles.head, page]}>
        <BackHeader title="Help" ne="सहयोग" sub={items ? `${items.length} waiting` : 'Loading…'} right={<TextButton label="Refresh" onPress={load} size={14} />} />
        {tabs}
      </View>
      <ScrollView contentContainerStyle={[styles.content, page]} showsVerticalScrollIndicator={false}>
        {items?.length === 0 ? (
          <AppText size={15} color={colors.muted} align="center" style={styles.empty}>
            Nothing waiting. Messages from Help in both apps show up here.
          </AppText>
        ) : null}
        {items?.map((i) => (
          <ListCard key={i.id}>
            <View style={styles.invite}>
              <AppText size={13} weight="bold" color={i.kind === 'call' ? colors.sindoor : colors.muted}>
                {`${KIND[i.kind ?? 'note'] ?? i.kind} · ${i.app === 'vendor' ? 'Vendor' : 'Couple'} · ${new Date(i.at!).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}`}
              </AppText>
              <AppText size={16} weight="bold">{i.name || 'No name yet'}</AppText>
              {i.body ? <AppText size={14.5} lineHeight={21}>{i.body}</AppText> : null}
              <View style={styles.inviteActions}>
                {i.phone ? <TextButton label={`Call ${i.phone}`} size={14} color={colors.sindoor} onPress={() => Linking.openURL(`tel:${i.phone}`)} /> : null}
                <TextButton label="Done" size={14} color={colors.muted} onPress={() => done(i.id!)} />
              </View>
            </View>
          </ListCard>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

function ReviewQueue({ tabs }: { tabs: ReactNode }) {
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
      <View style={[styles.head, page]}>
        <BackHeader title="Review vendors" ne="जाँच" sub={items ? `${items.length} waiting` : 'Loading…'} right={<TextButton label="Refresh" onPress={load} size={14} />} />
        {tabs}
      </View>
      <ScrollView contentContainerStyle={[styles.content, page]} showsVerticalScrollIndicator={false}>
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
                  {`${cat} · ${item.area}${item.country && item.country !== 'NP' ? `, ${countryByCode(item.country).name}` : ''}${item.owner_phone ? ` · ${item.owner_phone}` : ''}`}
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

                <AppText size={13.5} weight="semibold" style={styles.gap}>{`Past work (${past.length})`}</AppText>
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

/** What we send a vendor: what Sayapatri is, and how to claim their listing. */
const inviteMessage = (name: string, code: string) =>
  `Namaste! We’ve added ${name} to Sayapatri, the app where families find vendors for a wedding, a pasni, a bratabandha or a puja and ask for their dates. ` +
  `To make the listing yours: install “Sayapatri for vendors”, tap “I have an invite code”, and enter ${code}. ` +
  `Then add your photos and prices, and we’ll verify you.`;

const share = (name: string, code: string) => Share.share({ message: inviteMessage(name, code) }).catch(() => undefined);

/**
 * Adding the first vendors by hand: a listing for a business that isn't on the app yet, hidden
 * until its owner claims it with the code and passes review. Codes last 60 days; a new one
 * replaces the old.
 */
function Invites({ tabs }: { tabs: ReactNode }) {
  const toast = useBusiness((s) => s.showToast);
  const [open, setOpen] = useState<api.OpenInvite[] | null>(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<CategoryId>('venue');
  const [country, setCountry] = useState('NP');
  const [area, setArea] = useState('Kathmandu');
  const [note, setNote] = useState('');
  const [contact, setContact] = useState('');
  const [busy, setBusy] = useState(false);
  const [made, setMade] = useState<{ name: string; code: string } | null>(null);
  const areas = country === 'NP' ? AREAS : countryByCode(country).metros;

  const load = useCallback(
    () =>
      api.openInvites().then(setOpen, (err: unknown) => {
        toast({ text: err instanceof Error ? err.message : 'Couldn’t load invites.', icon: 'information-circle' });
        setOpen([]);
      }),
    [toast],
  );
  useEffect(() => {
    load();
  }, [load]);

  const add = async () => {
    setBusy(true);
    try {
      const { code } = await api.addListing({ name: name.trim(), category, area, country, note: note.trim(), contact: contact.trim() });
      setMade({ name: name.trim(), code });
      setName('');
      setNote('');
      setContact('');
      await load();
    } catch (err) {
      toast({ text: err instanceof Error ? err.message : 'That didn’t save. Try again.', icon: 'information-circle' });
    } finally {
      setBusy(false);
    }
  };
  const resend = async (i: api.OpenInvite) => {
    try {
      const code = await api.resendInvite(i.vendor_id!, i.note ?? undefined);
      setMade({ name: i.vendor_name ?? '', code });
      await load();
    } catch (err) {
      toast({ text: err instanceof Error ? err.message : 'That didn’t work. Try again.', icon: 'information-circle' });
    }
  };

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <View style={[styles.head, page]}>
        <BackHeader title="Invite vendors" ne="निम्तो" sub={open ? `${open.length} codes not used yet` : 'Loading…'} />
        {tabs}
      </View>
      <ScrollView contentContainerStyle={[styles.content, page]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <ListCard>
          <View style={styles.pad}>
            <AppText size={17} weight="bold">Add a business</AppText>
            <AppText size={13.5} lineHeight={19} color={colors.muted}>
              It goes up straight away, marked as not signed up yet — families can find them and ask them to join. Send the owner the code and the listing becomes theirs.
            </AppText>
            <TextField label="Business name" value={name} onChangeText={setName} placeholder="e.g. Himalayan Lens Studio" style={styles.gap} />
            <AppText size={14} weight="semibold" style={styles.label}>What they do</AppText>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.hscroll} contentContainerStyle={styles.hrow}>
              {CATEGORIES.map((c) => (
                <Chip key={c.id} label={c.label} selected={category === c.id} height={36} size={13.5} onPress={() => setCategory(c.id)} />
              ))}
            </ScrollView>
            <AppText size={14} weight="semibold" style={styles.label}>Country</AppText>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.hscroll} contentContainerStyle={styles.hrow}>
              {ALL_COUNTRIES.map((c) => (
                <Chip
                  key={c.code}
                  label={c.name}
                  selected={country === c.code}
                  height={36}
                  size={13.5}
                  onPress={() => {
                    setCountry(c.code);
                    setArea(c.code === 'NP' ? 'Kathmandu' : c.metros[0] ?? '');
                  }}
                />
              ))}
            </ScrollView>
            <AppText size={14} weight="semibold" style={styles.label}>{country === 'NP' ? 'City' : 'Metro'}</AppText>
            <View style={styles.chips}>
              {areas.map((a) => (
                <Chip key={a} label={a} selected={area === a} height={36} size={13.5} onPress={() => setArea(a)} />
              ))}
            </View>
            <TextField
              label="How to reach them"
              value={contact}
              onChangeText={setContact}
              placeholder="98… or @their_instagram"
              style={styles.gap}
            />
            <AppText size={12.5} lineHeight={17} color={colors.muted}>
              Ours alone — never shown in the app. A phone number lets us message them when a family asks.
            </AppText>
            <TextField label="Note for us (optional)" value={note} onChangeText={setNote} placeholder="Where you found them" style={styles.gap} />
            <View style={styles.actions}>
              <PrimaryButton label={busy ? 'Adding…' : 'Add and get a code'} disabled={!name.trim() || !area || busy} onPress={add} />
            </View>
          </View>
        </ListCard>

        {open?.map((i) => (
          <ListCard key={i.code}>
            <View style={styles.invite}>
              <AppText size={16} weight="bold">{i.vendor_name}</AppText>
              <AppText size={13} color={colors.muted}>
                {`${CATEGORIES.find((c) => c.id === i.category)?.label ?? i.category} · ${i.area}${i.country && i.country !== 'NP' ? `, ${i.country}` : ''}${i.note ? ` · ${i.note}` : ''}`}
              </AppText>
              <AppText size={18} weight="bold" style={{ letterSpacing: 2 }}>{i.code}</AppText>
              <AppText size={12.5} color={colors.muted}>{`Works until ${new Date(i.expires_at!).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`}</AppText>
              <View style={styles.inviteActions}>
                <TextButton label="Send" size={14} color={colors.sindoor} onPress={() => share(i.vendor_name ?? '', i.code!)} />
                <TextButton label="New code" size={14} color={colors.muted} onPress={() => resend(i)} />
              </View>
            </View>
          </ListCard>
        ))}
      </ScrollView>

      <Dialog visible={made !== null} onClose={() => setMade(null)} title={`${made?.name ?? ''} is listed`} body="They're up now. Send them this code when you reach out — it works once, for 60 days.">
        <View style={styles.code}>
          <AppText size={28} weight="bold" style={{ letterSpacing: 4 }} accessibilityLabel={`Invite code ${made?.code ?? ''}`}>
            {made?.code ?? ''}
          </AppText>
        </View>
        <PrimaryButton label="Send the invite" onPress={() => made && share(made.name, made.code)} />
        <SecondaryButton label="Done" onPress={() => setMade(null)} />
      </Dialog>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flexRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  healthRow: { marginTop: 10, padding: 12, borderRadius: radius.lg, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, gap: 6 },
  healthWeak: { borderColor: colors.sindoor },
  bar: { height: 6, borderRadius: 3, backgroundColor: colors.fill, overflow: 'hidden' },
  barFill: { height: '100%', backgroundColor: colors.marigoldDeep },
  screen: { flex: 1, backgroundColor: colors.canvas },
  head: { paddingHorizontal: layout.gutter },
  content: { paddingHorizontal: layout.gutter, paddingBottom: 40, gap: 14 },
  empty: { marginTop: 60 },
  card: { marginTop: 4 },
  pad: { padding: 16 },
  gap: { marginTop: 10 },
  photos: { marginVertical: 10 },
  photo: { width: 84, height: 84, borderRadius: radius.md, marginRight: 6, backgroundColor: colors.lokta },
  actions: { marginTop: 16, gap: 8 },
  tabs: { flexDirection: 'row', gap: 8, paddingBottom: 12 },
  label: { marginTop: 14, marginBottom: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  hscroll: { marginHorizontal: -layout.gutter },
  hrow: { paddingHorizontal: layout.gutter, gap: 6 },
  code: { marginTop: 6, paddingVertical: 14, borderRadius: radius.md, backgroundColor: colors.fill, alignItems: 'center' },
  invite: { padding: 16, gap: 4 },
  inviteActions: { flexDirection: 'row', gap: 18, marginTop: 6 },
});
