// Expo's push service: what we send, and what its answers mean. No network in here, so it can
// be tested; index.ts does the sending.

export type Outgoing = { id: string; user_id: string; title: string; body: string; data: Record<string, unknown>; push: boolean };
export type Device = { token: string; user_id: string };
export type ExpoMessage = { to: string; title: string; body: string; data: Record<string, unknown>; sound: 'default'; priority: 'high' };
export type Ticket = { status: 'ok'; id: string } | { status: 'error'; message?: string; details?: { error?: string } };

/** One push per device, for every notification that wants a push and has somewhere to go. */
export function plan(batch: Outgoing[], devices: Device[]) {
  const byUser = new Map<string, string[]>();
  for (const d of devices) byUser.set(d.user_id, [...(byUser.get(d.user_id) ?? []), d.token]);

  const messages: ExpoMessage[] = [];
  const sentFor: string[] = [];          // notification id for each message, in the same order
  const nothingToSend: string[] = [];    // in-app only, or nowhere to send it

  for (const n of batch) {
    const tokens = n.push ? byUser.get(n.user_id) ?? [] : [];
    if (!tokens.length) { nothingToSend.push(n.id); continue; }
    for (const to of tokens) {
      messages.push({ to, title: n.title, body: n.body, data: { ...n.data, notification_id: n.id }, sound: 'default', priority: 'high' });
      sentFor.push(n.id);
    }
  }
  return { messages, sentFor, nothingToSend };
}

/**
 * What came back. A notification counts as delivered if any of its devices took it. A device
 * Expo says is gone is forgotten; anything else is retried on the next run.
 */
export function readTickets(messages: ExpoMessage[], sentFor: string[], tickets: Ticket[]) {
  const delivered = new Set<string>();
  const failed = new Map<string, string>();
  const deadTokens: string[] = [];
  // Walk the messages, not the tickets: a short answer from Expo must not lose anything.
  messages.forEach((message, i) => {
    const ticket = tickets[i];
    const id = sentFor[i];
    if (ticket?.status === 'ok') delivered.add(id);
    else {
      if (ticket?.details?.error === 'DeviceNotRegistered') deadTokens.push(message.to);
      failed.set(id, ticket?.details?.error ?? ticket?.message ?? 'no ticket');
    }
  });
  for (const id of delivered) failed.delete(id);
  return { delivered: [...delivered], failed: [...failed].map(([id, error]) => ({ id, error })), deadTokens };
}

export const chunks = <T,>(list: T[], size: number): T[][] =>
  Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size));
