import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Chip } from '@/components/buttons';
import { Segmented } from '@/components/controls';
import { TextField } from '@/components/fields';
import * as api from '@/data/api';
import { DEMO } from '@/lib/mode';
import { RequestRow } from '@/components/requests';
import { DateNumeral, TabTitle } from '@/components/ui';
import { CalendarKey, VendorCalendar } from '@/components/VendorCalendar';
import { adLongLabel, adShort, dateLabel, fromKey, toAD, todayBs, toKey, toNepaliDigits, weekdayLong, type DateKey } from '@/lib/bs-calendar';
import { page } from '@/lib/web';
import { plural } from '@/lib/format';
import { saaitDays } from '@/lib/saait';
import { isClosed, packageFor, sayDay, useBusiness, type DayState } from '@/store/business';
import { useExtras } from '@/store/extras';
import { colors, layout, radius } from '@/theme/tokens';

const STATES: { value: DayState; label: string }[] = [
  { value: 'free', label: 'Free' },
  { value: 'held', label: 'Held' },
  { value: 'booked', label: 'Booked' },
  { value: 'closed', label: 'Closed' },
];

const SAID: Record<DayState, string> = {
  free: 'is free again. Couples can ask for it.',
  held: 'is held. Couples see it as taken for now.',
  booked: 'is booked. Couples see it as taken.',
  closed: 'is closed. Couples won’t be able to ask for it.',
};

/**
 * Your patro: tap a day to see who asked for it and set it free, held, booked or closed. A
 * business with halls or teams (Business) switches between their calendars at the top.
 */
export default function CalendarScreen() {
  const { day, space } = useLocalSearchParams<{ day?: string; space?: string }>();
  const { calendar: main, requests, packages, setDay: setMainDay, showToast, country, vendorId } = useBusiness();
  const { spaces, loaded, load, setSpaceDay } = useExtras();
  useEffect(() => {
    if (vendorId && !loaded) load();
  }, [vendorId, loaded, load]);
  const [spaceId, setSpaceId] = useState<string | undefined>(space);
  if (space && space !== spaceId && spaces.some((s) => s.id === space)) setSpaceId(space);
  const current = spaces.find((s) => s.id === spaceId);
  const calendar = current ? current.days : main;
  const setDay = (key: DateKey, next: DayState) => (current ? setSpaceDay(current.id, key, next) : setMainDay(key, next));
  // Who a day is for, when it was booked outside Sayapatri: only the team sees it.
  const [notes, setNotes] = useState<Record<DateKey, string>>({});
  useEffect(() => {
    if (!DEMO && vendorId) api.loadDayNotes().then(setNotes).catch(() => undefined);
  }, [vendorId]);
  const saveNote = (key: DateKey, text: string) => {
    if ((notes[key] ?? '') === text.trim()) return;
    setNotes((n) => ({ ...n, [key]: text.trim() }));
    if (!DEMO && vendorId) api.setDayNote(vendorId, key, text).catch(() => showToast({ text: 'The note didn’t save. Try again.', icon: 'information-circle' }));
  };
  // A vendor abroad works in Gregorian months; the days underneath are the same.
  const ad = country !== 'NP';

  const asked = useMemo(() => {
    const m: Record<DateKey, number> = {};
    requests.forEach((r) => {
      if (!isClosed(r.status)) m[r.dateKey] = (m[r.dateKey] ?? 0) + 1;
    });
    return m;
  }, [requests]);

  // Open on the day passed in, else the first date a couple asked for, else today.
  const start = useMemo<DateKey>(() => {
    if (day) return day;
    const today = toKey(todayBs());
    return Object.keys(asked).filter((k) => k >= today).sort()[0] ?? today;
  }, [day, asked]);
  const [selected, setSelected] = useState<DateKey>(start);
  const monthOf = (key: DateKey) => {
    if (ad) {
      const g = toAD(fromKey(key));
      return { year: g.getFullYear(), month: g.getMonth() + 1 };
    }
    const d = fromKey(key);
    return { year: d.year, month: d.month };
  };
  const [view, setView] = useState(() => monthOf(start));
  // A new day passed in (from Today's season strip) moves the calendar to it.
  const [shown, setShown] = useState(day);
  if (day && day !== shown) {
    setShown(day);
    setSelected(day);
    setView(monthOf(day));
  }

  const sel = fromKey(selected);
  const state = calendar[selected] ?? 'free';
  const forDay = requests.filter((r) => r.dateKey === selected && !isClosed(r.status));
  const saait = saaitDays(sel.year, sel.month).includes(sel.day);

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <ScrollView contentContainerStyle={[styles.content, page]} showsVerticalScrollIndicator={false}>
        <TabTitle title="Calendar" ne="पात्रो" />
        {spaces.length ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.spaces}>
            <Chip label="Main" selected={!current} onPress={() => setSpaceId(undefined)} height={38} size={14} />
            {spaces.map((s) => (
              <Chip key={s.id} label={s.name} selected={current?.id === s.id} onPress={() => setSpaceId(s.id)} height={38} size={14} />
            ))}
          </ScrollView>
        ) : null}
        <View style={styles.box}>
          <VendorCalendar ad={ad} view={view} onView={setView} states={calendar} requests={asked} selected={selected} onSelect={setSelected} />
          <CalendarKey />
        </View>

        <View style={styles.dayCard} accessibilityLabel={sayDay(selected, ad)}>
          <View style={styles.dayHead}>
            <DateNumeral size={26}>{ad ? String(toAD(sel).getDate()) : toNepaliDigits(sel.day)}</DateNumeral>
            <View style={styles.flex}>
              <AppText size={15} weight="bold">{ad ? `${adLongLabel(selected)} · ${dateLabel(selected)}` : `${dateLabel(selected)} · ${weekdayLong(selected).slice(0, 3)}, ${adShort(selected)}`}</AppText>
              <AppText size={12.5} color={colors.muted}>
                {[saait ? 'Saait' : 'Not a saait day', forDay.length ? `${forDay.length} ${plural(forDay.length, 'couple')} asked` : 'No requests'].join(' · ')}
              </AppText>
            </View>
          </View>
          <Segmented
            options={STATES}
            value={state}
            onChange={(next) => {
              if (next === state) return;
              setDay(selected, next);
              showToast({ text: `${current ? `${current.name}: ` : ''}${sayDay(selected, ad)} ${SAID[next]}`, icon: next === 'closed' ? 'calendar-remove-01' : 'calendar-03' });
            }}
            style={styles.segmented}
          />
          {!current && state !== 'free' && !forDay.some((r) => r.status === 'booked' || r.status === 'held') ? (
            <NoteField key={selected} value={notes[selected] ?? ''} onSave={(t) => saveNote(selected, t)} />
          ) : null}
          {forDay.length ? (
            <View style={styles.list}>
              {forDay.map((r, i) => (
                <RequestRow key={r.id} r={r} first={i === 0} showDate={false} packageName={r.packageId ? packageFor(packages, r.packageId)?.name : undefined} />
              ))}
            </View>
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

/** "Sharma family, by phone": a booking made outside Sayapatri, so the day is never double-booked. */
function NoteField({ value, onSave }: { value: string; onSave: (text: string) => void }) {
  const [text, setText] = useState(value);
  return (
    <TextField
      label="Who’s it for?"
      value={text}
      onChangeText={setText}
      onBlur={() => onSave(text)}
      onSubmitEditing={() => onSave(text)}
      maxLength={120}
      placeholder="Sharma family, booked by phone. Only your team sees this"
      style={styles.note}
    />
  );
}

const styles = StyleSheet.create({
  note: { marginTop: 12 },
  flex: { flex: 1, minWidth: 0 },
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { paddingHorizontal: layout.gutter, paddingBottom: 32 },
  spaces: { gap: 8, paddingTop: 10 },
  box: { marginTop: 10, paddingVertical: 12, paddingHorizontal: 10, borderRadius: radius.xl, backgroundColor: colors.fill },
  dayCard: { marginTop: 14, padding: 14, borderRadius: radius.xl, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white },
  dayHead: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  segmented: { marginTop: 14 },
  list: { marginTop: 6 },
});
