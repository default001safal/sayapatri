// The parts of the notify function that don't need the network. From the repo root:
//   npx -y tsx supabase/functions/notify/notify.test.ts
import { chunks, plan, readTickets, type Outgoing } from './expo.ts';

let failures = 0;
const ok = (name: string, cond: boolean, got?: unknown) => {
  if (cond) console.log(`  ok  ${name}`);
  else { failures++; console.log(`FAIL  ${name}${got === undefined ? '' : `\n      got: ${JSON.stringify(got)}`}`); }
};

const n = (id: string, user: string, push = true): Outgoing => ({ id, user_id: user, title: 't', body: 'b', data: { request_id: 'r' }, push });

const p = plan([n('a', 'aasha'), n('b', 'rohan'), n('c', 'aasha', false), n('d', 'nobody')],
  [{ token: 'T1', user_id: 'aasha' }, { token: 'T2', user_id: 'aasha' }, { token: 'T3', user_id: 'rohan' }]);
ok('one push per device', p.messages.map((m) => m.to).join() === 'T1,T2,T3', p.messages.map((m) => m.to));
ok('each push knows its notification', p.sentFor.join() === 'a,a,b', p.sentFor);
ok('in-app only and no device are settled without sending', p.nothingToSend.join() === 'c,d', p.nothingToSend);
ok('a tap can find the notification', p.messages[0].data.notification_id === 'a' && p.messages[0].data.request_id === 'r');

const r = readTickets(p.messages, p.sentFor, [
  { status: 'error', details: { error: 'DeviceNotRegistered' } },
  { status: 'ok', id: 'x' },
  { status: 'error', message: 'rate limited' },
]);
ok('delivered if any device took it', r.delivered.join() === 'a', r.delivered);
ok('a gone device is forgotten', r.deadTokens.join() === 'T1', r.deadTokens);
ok('a failure is kept for a retry', JSON.stringify(r.failed) === JSON.stringify([{ id: 'b', error: 'rate limited' }]), r.failed);
ok('missing tickets count as failures', readTickets(p.messages, p.sentFor, []).failed.length === 2);
ok('chunks of a hundred', chunks(Array(250).fill(0), 100).map((c) => c.length).join() === '100,100,50');

console.log(failures ? `\n${failures} failing\n` : '\nall passing\n');
process.exit(failures ? 1 : 0);
