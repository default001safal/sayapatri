import { usePathname, router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Icon, type IconName } from '@/components/Icon';
import { Mark } from '@/components/Mark';
import { goToTab, type TabHref } from '@/lib/navigation';
import { startPlan, usePlanning } from '@/lib/gate';
import { usePlanner } from '@/store/planner';
import { colors, festive, layout, radius } from '@/theme/tokens';

/**
 * The desktop navigation: a column down the left in place of the bottom bar. It stays put while
 * the page changes, and carries the screens a phone has to push — the shortlist, the dates, the
 * family — so planning doesn't mean going back first.
 */
export function WebNav() {
  const path = usePathname();
  const ne = usePlanner((s) => s.lang === 'ne');
  const planning = usePlanning();
  const unread = usePlanner((s) => planning && Object.values(s.threads).some((t) => t.unread));
  const shortlisted = usePlanner((s) => (planning ? s.shortlist.length : 0));
  // Whoever the plan is for: both names at a wedding, the one being celebrated otherwise.
  const who = usePlanner((s) => {
    const names = s.kind === 'wedding' ? [s.brideName, s.groomName] : [s.subjectName];
    const joined = names.map((n) => n?.trim()).filter(Boolean).join(ne ? ' र ' : ' & ');
    return joined || (ne ? 'तपाईंको योजना' : 'Your plan');
  });
  const city = usePlanner((s) => s.city);
  // Someone just looking has no plan to name yet.
  const title = planning ? who : 'Sayapatri';
  const where = planning ? city : ne ? 'हरेक कार्यक्रमका लागि' : 'For every ceremony';

  return (
    <View style={styles.nav}>
      <View style={styles.brand}>
        <Mark size={34} />
        <View style={styles.flex}>
          <AppText font={ne ? 'neBody' : 'body'} size={14.5} lineHeight={18} weight="bold" numberOfLines={1}>
            {title}
          </AppText>
          {where ? (
            <AppText size={12} lineHeight={16} color={colors.muted} numberOfLines={1}>
              {where}
            </AppText>
          ) : null}
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.items}>
        <NavItem href="/" icon="house-simple" label={ne ? 'घर' : 'Home'} ne={ne} path={path} />
        <NavItem href="/discover" icon="compass" label={ne ? 'हेरौं' : 'Discover'} ne={ne} path={path} />
        <NavItem href="/mala" label={ne ? 'माला' : 'Mala'} ne={ne} path={path} />
        <NavItem href="/inbox" icon="chat-circle-dots" label={ne ? 'सन्देश' : 'Inbox'} ne={ne} dot={unread} path={path} />
        <NavItem href="/profile" icon="user-circle" label={ne ? 'प्रोफाइल' : 'Profile'} ne={ne} path={path} />

        <View style={styles.rule} />

        <NavLink to="/categories" icon="search-01" label={ne ? 'सबै खोज्नुहोस्' : 'Browse everyone'} ne={ne} path={path} />
        {planning ? (
          <>
            <NavLink to="/shortlist" icon="favourite" label={ne ? 'छानिएका' : 'Shortlist'} ne={ne} count={shortlisted} path={path} />
            <NavLink to="/lagan" icon="calendar-03" label={ne ? 'साइत' : 'Your dates'} ne={ne} path={path} />
            <NavLink to="/family" icon="user-group" label={ne ? 'परिवार' : 'Family'} ne={ne} path={path} />
          </>
        ) : null}
        <NavLink to="/events" icon="calendar-heart" label={ne ? 'कार्यक्रमहरू' : 'Every ceremony'} ne={ne} path={path} />

        <View style={styles.rule} />

        {planning ? (
          <NavLink to="/settings" icon="settings-02" label={ne ? 'सेटिङ' : 'Settings'} ne={ne} path={path} />
        ) : (
          <Pressable accessibilityRole="button" onPress={startPlan} style={({ pressed }) => [styles.startPlan, pressed && { opacity: 0.85 }]}>
            <AppText size={14} weight="bold" color={colors.white}>
              {ne ? 'योजना सुरु गरौं' : 'Start your plan'}
            </AppText>
          </Pressable>
        )}
        <NavLink to="/help" icon="bubble-chat" label={ne ? 'सहयोग' : 'Help'} ne={ne} path={path} />
        <NavLink to="/legal" icon="file-01" label={ne ? 'सर्त र गोपनीयता' : 'Terms and privacy'} ne={ne} path={path} />
      </ScrollView>

      <AppText font="neBody" size={12} lineHeight={16} color={colors.placeholder} style={styles.foot}>
        सयपत्री
      </AppText>
    </View>
  );
}

/** One of the five the bottom bar carries on a phone. */
function NavItem({ href, icon, label, ne, dot, path }: { href: TabHref; icon?: 'house-simple' | 'compass' | 'chat-circle-dots' | 'user-circle'; label: string; ne: boolean; dot?: boolean; path: string }) {
  const on = path === href;
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={dot ? `${label}, new activity` : label}
      aria-current={on ? 'page' : undefined}
      onPress={() => goToTab(href)}
      style={({ pressed }) => [styles.item, on && styles.itemOn, pressed && !on && styles.itemPressed]}>
      <View style={styles.slot}>
        {icon ? (
          <Icon name={`ph-${icon}${on ? '-fill' : ''}` as IconName} size={21} color={on ? festive.maroon : festive.barMuted} />
        ) : (
          <Mark size={24} />
        )}
        {dot ? <View style={styles.dot} /> : null}
      </View>
      <AppText font={ne ? 'neBody' : 'body'} size={14.5} lineHeight={19} weight={on ? 'bold' : 'semibold'} color={on ? festive.maroon : colors.ink} style={styles.flex}>
        {label}
      </AppText>
    </Pressable>
  );
}

/** A screen a phone has to push to. On a desktop it's simply another place to go. */
function NavLink({ to, icon, label, ne, count, path }: { to: string; icon: IconName; label: string; ne: boolean; count?: number; path: string }) {
  const on = path === to || (to !== '/' && path.startsWith(`${to}/`));
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={count ? `${label}, ${count}` : label}
      aria-current={on ? 'page' : undefined}
      onPress={() => (on ? undefined : router.push(to as '/shortlist'))}
      style={({ pressed }) => [styles.link, on && styles.itemOn, pressed && !on && styles.itemPressed]}>
      <Icon name={icon} size={17} color={on ? festive.maroon : colors.muted} strokeWidth={1.7} />
      <AppText font={ne ? 'neBody' : 'body'} size={13.5} lineHeight={18} weight={on ? 'bold' : 'medium'} color={on ? festive.maroon : colors.muted} numberOfLines={1} style={styles.flex}>
        {label}
      </AppText>
      {count ? (
        <AppText size={12.5} lineHeight={16} weight="bold" color={colors.muted}>
          {String(count)}
        </AppText>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  startPlan: { marginVertical: 6, marginHorizontal: 8, height: 42, borderRadius: 21, backgroundColor: colors.sindoor, alignItems: 'center', justifyContent: 'center' },
  nav: { width: 248, backgroundColor: festive.bar, borderRightWidth: 1.5, borderRightColor: festive.border, paddingTop: 22, paddingBottom: 16 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 18, paddingBottom: 18 },
  flex: { flex: 1 },
  items: { paddingHorizontal: 12, gap: 2, paddingBottom: 10 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 11, minHeight: layout.touch, paddingHorizontal: 12, borderRadius: radius.md },
  link: { flexDirection: 'row', alignItems: 'center', gap: 11, minHeight: 38, paddingHorizontal: 13, borderRadius: radius.md },
  slot: { width: 23, height: 23, alignItems: 'center', justifyContent: 'center' },
  itemOn: { backgroundColor: colors.white },
  itemPressed: { backgroundColor: colors.lineSoft },
  rule: { height: 1, backgroundColor: festive.border, marginVertical: 10, marginHorizontal: 12 },
  dot: { position: 'absolute', top: -1, right: -2, width: 8, height: 8, borderRadius: 4, backgroundColor: colors.marigold },
  foot: { paddingHorizontal: 18, paddingTop: 10 },
});
