/**
 * Steps of the journey, for the funnel (the events table and funnel() in the database). Fire and
 * forget: never waits, never throws, and does nothing in demo mode. Props say what kind of thing
 * (a category, a count), never who: no names, numbers or messages.
 */
import { DEMO } from '@/lib/mode';
import { supabase } from '@/lib/supabase';
import { kv } from '@/lib/storage';

const APP = 'couple';
const KEY = 'sayapatri.device';
let device: string | undefined;

/** A random id for this install, kept on the device: it links steps, not people. */
function deviceId(): string {
  if (device) return device;
  try {
    device = kv().getItem(KEY) ?? undefined;
  } catch {
    device = undefined;
  }
  if (!device) {
    const abc = '0123456789abcdefghijklmnopqrstuvwxyz';
    device = `d-${Array.from({ length: 22 }, () => abc[Math.floor(Math.random() * abc.length)]).join('')}`;
    try {
      kv().setItem(KEY, device);
    } catch {
      // A new id next launch; the funnel just counts this device twice.
    }
  }
  return device;
}

const sent = new Set<string>();

/** Logs a step. `once`: at most once per launch (opening the app, say). */
export function track(name: string, props: Record<string, string | number | boolean> = {}, once = false) {
  if (DEMO) return;
  if (once) {
    if (sent.has(name)) return;
    sent.add(name);
  }
  supabase
    .from('events')
    .insert({ device: deviceId(), app: APP, name, props })
    .then(
      () => undefined,
      () => undefined,
    );
}
