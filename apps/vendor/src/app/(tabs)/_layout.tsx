import { TabList, Tabs, TabSlot, TabTrigger } from 'expo-router/ui';
import { StyleSheet } from 'react-native';

import { TabBar, TabButton } from '@/components/TabBar';
import { useWide } from '@/lib/web';
import { useBusiness } from '@/store/business';
import { festive } from '@/theme/tokens';

export default function TabsLayout() {
  const fresh = useBusiness((s) => s.requests.filter((r) => r.unread).length);
  // On a desktop the same four live in the sidebar, which is on every screen rather than these
  // four. TabList still has to be here for the router; it just has nothing to show.
  const wide = useWide();
  return (
    <Tabs style={styles.tabs}>
      <TabSlot style={styles.slot} />
      <TabList asChild style={wide ? styles.hidden : undefined}>
        <TabBar>
          <TabTrigger name="index" href="/" asChild>
            <TabButton icon="sun-horizon" label="Today" />
          </TabTrigger>
          <TabTrigger name="requests" href="/requests" asChild>
            <TabButton icon="tray" label="Requests" count={fresh} />
          </TabTrigger>
          <TabTrigger name="calendar" href="/calendar" asChild>
            <TabButton icon="calendar-dots" label="Calendar" />
          </TabTrigger>
          <TabTrigger name="business" href="/business" asChild>
            <TabButton icon="storefront" label="Business" />
          </TabTrigger>
        </TabBar>
      </TabList>
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabs: { flex: 1, backgroundColor: festive.bar },
  slot: { flex: 1 },
  hidden: { display: 'none' },
});
