import { TabList, Tabs, TabSlot, TabTrigger } from 'expo-router/ui';
import { StyleSheet } from 'react-native';

import { TabBar, TabButton } from '@/components/TabBar';
import { useWide } from '@/lib/web';
import { usePlanning } from '@/lib/gate';
import { usePlanner } from '@/store/planner';
import { festive } from '@/theme/tokens';

export default function TabsLayout() {
  const planning = usePlanning();
  const unread = usePlanner((s) => planning && Object.values(s.threads).some((t) => t.unread));
  const ne = usePlanner((s) => s.lang === 'ne');
  // On a desktop the same five live in the sidebar, which is on every screen rather than these
  // five. TabList still has to be here for the router; it just has nothing to show.
  const wide = useWide();
  return (
    <Tabs style={styles.tabs}>
      <TabSlot style={styles.slot} />
      <TabList asChild style={wide ? styles.hidden : undefined}>
        <TabBar>
          <TabTrigger name="index" href="/" asChild>
            <TabButton icon="house-simple" label={ne ? 'घर' : 'Home'} ne={ne} />
          </TabTrigger>
          <TabTrigger name="discover" href="/discover" asChild>
            <TabButton icon="compass" label={ne ? 'हेरौं' : 'Discover'} ne={ne} />
          </TabTrigger>
          <TabTrigger name="mala" href="/mala" asChild>
            <TabButton label={ne ? 'माला' : 'Mala'} ne={ne} />
          </TabTrigger>
          <TabTrigger name="inbox" href="/inbox" asChild>
            <TabButton icon="chat-circle-dots" label={ne ? 'सन्देश' : 'Inbox'} ne={ne} badge={unread} />
          </TabTrigger>
          <TabTrigger name="profile" href="/profile" asChild>
            <TabButton icon="user-circle" label={ne ? 'प्रोफाइल' : 'Profile'} ne={ne} />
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
