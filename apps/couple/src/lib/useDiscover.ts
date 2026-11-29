import { buildDiscover, weekNumber } from '@/data/discover';
import { useVendors } from '@/data/vendors';
import { todayBs, toKey } from '@/lib/bs-calendar';
import { usePlace } from '@/lib/place';
import { usePlanner } from '@/store/planner';

/** Everything the Discover tab shows, for the ceremony and place being planned. */
export function useDiscover() {
  const place = usePlace();
  const guests = usePlanner((s) => s.guests);
  const needs = usePlanner((s) => s.needs);
  const booked = usePlanner((s) => s.booked);
  const all = useVendors();
  const kind = usePlanner((s) => s.kind);
  return buildDiscover({ all, place, guests, needs, booked, today: toKey(todayBs()), week: weekNumber(), kind });
}
