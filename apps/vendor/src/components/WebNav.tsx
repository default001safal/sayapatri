import { usePathname, router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Icon, type IconName } from '@/components/Icon';
import { Mark } from '@/components/Mark';
import { useSession } from '@/data/sync';
import { goToTab, type TabHref } from '@/lib/navigation';
import { useBusiness } from '@/store/business';
import { colors, festive, layout, radius } from '@/theme/tokens';

/**
 * The desktop navigation: a column down the left, in place of the bottom bar. It stays put while
 * the page changes, which is the whole difference between a website and an app in a browser —
 * a vendor at a desk can see where everything is without going back first.
 */
export function WebNav() {
  const path = usePathname();
  const b = useBusiness();
  const fresh = b.requests.filter((r) => r.unread).length;
  const admin = useSession((s) => s.status === 'signedIn' && s.role === 'admin');
  const verified = b.verification.status === 'approved';

  return (
    <View style={styles.nav}>
      <View style={styles.brand}>
        <Mark size={30} />
        <View style={styles.flex}>
          <AppText size={14.5} lineHeight={18} weight="bold" numberOfLines={1}>
            {b.name || 'Your business'}
          </AppText>
          <AppText size={12} lineHeight={16} color={verified ? colors.green : colors.sindoor} weight="semibold" numberOfLines={1}>
            {verified ? 'Verified' : b.live ? 'Up, not verified' : 'Not verified yet'}
          </AppText>
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.items}>
        <NavItem href="/" icon="sun-horizon" label="Today" path={path} />
        <NavItem href="/requests" icon="tray" label="Requests" count={fresh} path={path} />
        <NavItem href="/calendar" icon="calendar-dots" label="Calendar" path={path} />
        <NavItem href="/business" icon="storefront" label="Business" path={path} />

        <View style={styles.rule} />

        <NavLink to="/photos" icon="image-add-01" label="Photos" path={path} />
        <NavLink to="/prices" icon="wallet-01" label="Packages and prices" path={path} />
        <NavLink to="/reviews" icon="star" label="Reviews" path={path} />
        <NavLink to="/preview" icon="view" label="As couples see it" path={path} />
        {admin ? <NavLink to="/admin" icon="checkmark-badge-01" label="Review queue" path={path} /> : null}

        <View style={styles.rule} />

        <NavLink to="/settings" icon="settings-02" label="Settings" path={path} />
        <NavLink to="/legal" icon="file-01" label="Terms and privacy" path={path} />
      </ScrollView>

      <AppText size={11.5} lineHeight={15} color={colors.placeholder} style={styles.foot}>
        सयपत्री · for vendors
      </AppText>
    </View>
  );
}

/** One of the four main destinations. Tabs are switched to, not stacked. */
function NavItem({ href, icon, label, count, path }: { href: TabHref; icon: 'sun-horizon' | 'tray' | 'calendar-dots' | 'storefront'; label: string; count?: number; path: string }) {
  const on = path === href || (href !== '/' && path.startsWith(href));
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={count ? `${label}, ${count} new` : label}
      aria-current={on ? 'page' : undefined}
      onPress={() => goToTab(href)}
      style={({ pressed }) => [styles.item, on && styles.itemOn, pressed && !on && styles.itemPressed]}>
      <Icon name={`ph-${icon}${on ? '-fill' : ''}` as IconName} size={21} color={on ? festive.maroon : festive.barMuted} />
      <AppText size={14.5} lineHeight={19} weight={on ? 'bold' : 'semibold'} color={on ? festive.maroon : colors.ink} style={styles.flex}>
        {label}
      </AppText>
      {count ? (
        <View style={styles.count}>
          <AppText size={11} lineHeight={14} weight="bold" color={colors.white}>
            {String(count)}
          </AppText>
        </View>
      ) : null}
    </Pressable>
  );
}

/** A screen that would be pushed on a phone. On a desktop it's just another place to go. */
function NavLink({ to, icon, label, path }: { to: string; icon: IconName; label: string; path: string }) {
  const on = path === to;
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={label}
      aria-current={on ? 'page' : undefined}
      onPress={() => (on ? undefined : router.push(to as '/photos'))}
      style={({ pressed }) => [styles.link, on && styles.itemOn, pressed && !on && styles.itemPressed]}>
      <Icon name={icon} size={17} color={on ? festive.maroon : colors.muted} strokeWidth={1.7} />
      <AppText size={13.5} lineHeight={18} weight={on ? 'bold' : 'medium'} color={on ? festive.maroon : colors.muted} numberOfLines={1} style={styles.flex}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  nav: {
    width: 248,
    backgroundColor: festive.bar,
    borderRightWidth: 1.5,
    borderRightColor: festive.border,
    paddingTop: 22,
    paddingBottom: 16,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 18, paddingBottom: 18 },
  flex: { flex: 1 },
  items: { paddingHorizontal: 12, gap: 2, paddingBottom: 10 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 11, minHeight: layout.touch, paddingHorizontal: 12, borderRadius: radius.md },
  link: { flexDirection: 'row', alignItems: 'center', gap: 11, minHeight: 38, paddingHorizontal: 13, borderRadius: radius.md },
  itemOn: { backgroundColor: colors.white },
  itemPressed: { backgroundColor: colors.loktaDeep },
  rule: { height: 1, backgroundColor: festive.border, marginVertical: 10, marginHorizontal: 12 },
  count: { minWidth: 20, height: 20, paddingHorizontal: 6, borderRadius: 10, backgroundColor: colors.sindoor, alignItems: 'center', justifyContent: 'center' },
  foot: { paddingHorizontal: 18, paddingTop: 10 },
});
