import { TabList, Tabs, TabSlot, TabTrigger } from 'expo-router/ui';
import { StyleSheet } from 'react-native';

import { TabBar, TabButton } from '@/components/TabBar';
import { useBusiness } from '@/store/business';
import { festive } from '@/theme/tokens';

export default function TabsLayout() {
  const fresh = useBusiness((s) => s.requests.filter((r) => r.unread).length);
  return (
    <Tabs style={styles.tabs}>
      <TabSlot style={styles.slot} />
      <TabList asChild>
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
});
