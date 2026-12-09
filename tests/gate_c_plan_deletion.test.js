import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { makeSqliteD1 } from './helpers/sqliteD1.js';
import worker from '../src/index.js';
import { handleTripPlanSave, purgeTripPlans, deleteTripPlan } from '../src/tripPlans.js';
import { runTripReminders } from '../src/tripReminders.js';
import { _resetSendingGuardForTests } from '../src/email.js';

// Gate C (D-188): every deletion promise has a route for every user, retention matches the code for every plan shape, and deleting a plan
// deletes every row that carries or implies its dates. Real in-memory SQLite.
const NOW = new Date('2026-12-09T09:00:00Z');
let sent;
beforeEach(() => {
  _resetSendingGuardForTests(); sent = [];
  globalThis.fetch = async (url, o = {}) => {
    if (String(url).includes('resend.com')) { sent.push(JSON.parse(o.body)); return new Response(JSON.stringify({ id: 'e' }), { status: 200 }); }
    return new Response('{}', { status: 200 });
  };
});
const mkEnv = (x = {}) => ({ DB: makeSqliteD1(['migrations/0034_reconcile_runtime_tables.sql', 'migrations/0048_trip_plans.sql', 'migrations/0049_home_cards_v2.sql', 'migrations/0050_trip_plan_reminders.sql']), UNSUBSCRIBE_SECRET: 's3cret', RESEND_API_KEY: 'k', ENABLE_PLANNER_V11: 'true', ENABLE_PLAN_REMINDERS: 'true', ...x });
const plan = (o = {}) => ({
  v: 1, remind: o.remind ?? false,
  trip: { where: 'Lisbon', country: 'PT', abroad: true, leave: '2027-04-03', nights: 8, mode: 'plane', home: 'SEA', trav: 2, ...(o.trip || {}) },
  worries: ['mail', 'papers'], answers: { mail: 'hold', papers: 'ok' }, pet: { kinds: [] }, extras: [], done: [],
});
const post = (p, b) => new Request('https://sparkfare.com' + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) });
async function saved(e, p, email = 'a@example.com') {
  await handleTripPlanSave(post('/api/plan', { email, plan: p }), e, { now: NOW });
  const token = sent.pop().html.match(/\/p\/([0-9a-f]{48})/)[1];
  await e.DB.prepare('UPDATE trip_plans SET confirmed_at = ? WHERE email = ?').bind(NOW.toISOString(), email).run();
  return token;
}
const count = async (e, t) => (await e.DB.prepare('SELECT COUNT(*) AS n FROM ' + t).first()).n;
const view = (e, t) => worker.fetch(new Request('https://sparkfare.com/p/' + t), e, { waitUntil() {} });
const deleteAction = (html) => html.match(/action="(\/api\/plan\/stop\?token=[^"]+)"/)?.[1];

test('the plan page has a delete button for every plan, including one saved with reminders off (no email, so no other route)', async () => {
  const e = mkEnv(); const t = await saved(e, plan({ remind: false }));
  assert.equal(sent.length, 0);
  const html = await (await view(e, t)).text();
  assert.match(html, /Delete this plan/);
  assert.ok(deleteAction(html));
  assert.match(html, /Deleting removes the plan, its reminders and any helper pages made for it/);
});

test('opening the delete link changes nothing; the button deletes the plan, its reminder rows and its helper pages at once', async () => {
  const e = mkEnv(); const t = await saved(e, plan({ remind: true }));
  const id = (await e.DB.prepare('SELECT id FROM trip_plans').first()).id;
  await e.DB.prepare("INSERT INTO trip_plan_reminders (plan_id, slot, send_on, status) VALUES (?, 0, '2027-03-27', 'sent')").bind(id).run();
  await e.DB.prepare("INSERT INTO home_cards (view_hash, manage_hash, leave_date, back_date, tasks_json, notes_json, expires_at, created_at, trip_plan_id) VALUES ('v', 'm', '2027-04-03', '2027-04-11', '[]', '[]', '2027-04-18', ?, ?)").bind(NOW.toISOString(), id).run();
  const action = deleteAction(await (await view(e, t)).text());
  await worker.fetch(new Request('https://sparkfare.com' + action.replace(/&amp;/g, '&')), e, { waitUntil() {} });
  assert.equal(await count(e, 'trip_plans'), 1, 'GET changes nothing');
  const r = await worker.fetch(new Request('https://sparkfare.com' + action.replace(/&amp;/g, '&'), { method: 'POST' }), e, { waitUntil() {} });
  assert.match(await r.text(), /Plan deleted/);
  assert.equal(await count(e, 'trip_plans'), 0);
  assert.equal(await count(e, 'trip_plan_reminders'), 0, 'a deleted plan leaves zero reminder rows');
  assert.equal(await count(e, 'home_cards'), 0, 'and zero helper pages');
  assert.equal((await view(e, t)).status, 404);
  const again = await worker.fetch(new Request('https://sparkfare.com' + action.replace(/&amp;/g, '&'), { method: 'POST' }), e, { waitUntil() {} });
  assert.match(await again.text(), /Plan deleted/, 'pressing it twice still says deleted');
});

test("deleting one plan leaves another person's plan and reminders alone", async () => {
  const e = mkEnv(); const ta = await saved(e, plan(), 'a@example.com'); await saved(e, plan(), 'b@example.com');
  const [a, b] = (await e.DB.prepare('SELECT id, email FROM trip_plans ORDER BY email').all()).results;
  for (const id of [a.id, b.id]) await e.DB.prepare("INSERT INTO trip_plan_reminders (plan_id, slot, send_on) VALUES (?, 0, '2027-03-27')").bind(id).run();
  await deleteTripPlan(e, a.id);
  assert.deepEqual((await e.DB.prepare('SELECT plan_id FROM trip_plan_reminders').all()).results.map((r) => r.plan_id), [b.id]);
  assert.equal(await count(e, 'trip_plans'), 1);
  assert.equal((await view(e, ta)).status, 404);
});

test('the daily purge removes reminder rows with their plan, and any orphan reminder row', async () => {
  const e = mkEnv(); await saved(e, plan());
  const id = (await e.DB.prepare('SELECT id FROM trip_plans').first()).id;
  await e.DB.prepare("INSERT INTO trip_plan_reminders (plan_id, slot, send_on) VALUES (?, 0, '2027-03-27'), ('orphan', 0, '2027-03-27')").bind(id).run();
  await e.DB.prepare("UPDATE trip_plans SET delete_after = '2026-12-01'").run();
  const r = await purgeTripPlans(e, { now: NOW });
  assert.equal(r.purged, 1);
  assert.equal(await count(e, 'trip_plans'), 0);
  assert.equal(await count(e, 'trip_plan_reminders'), 0);
});

test('retention matches the code for every plan shape: 30 days after the back date; 180 days after saving with no dates; 7 days unconfirmed', async () => {
  const e = mkEnv();
  await handleTripPlanSave(post('/api/plan', { email: 'a@example.com', plan: plan() }), e, { now: NOW });
  await handleTripPlanSave(post('/api/plan', { email: 'b@example.com', plan: plan({ trip: { leave: null, nights: null } }) }), e, { now: NOW });
  const rows = (await e.DB.prepare('SELECT email, back_date, delete_after, pending_until FROM trip_plans ORDER BY email').all()).results;
  assert.equal(rows[0].back_date, '2027-04-11');
  assert.equal(rows[0].delete_after, '2027-05-11', '30 days after the back date');
  assert.equal(rows[1].back_date, null);
  assert.equal(rows[1].delete_after, '2027-06-07', '180 days after saving');
  assert.equal(rows[0].pending_until, '2026-12-16', 'an unconfirmed plan: 7 days');
});

test('a deleted plan sends no more reminders', async () => {
  const e = mkEnv(); const t = await saved(e, plan({ remind: true }));
  const action = deleteAction(await (await view(e, t)).text());
  await worker.fetch(new Request('https://sparkfare.com' + action.replace(/&amp;/g, '&'), { method: 'POST' }), e, { waitUntil() {} });
  assert.equal((await runTripReminders(e, { now: new Date('2027-03-27T09:00:00Z') })).sent, 0);
  assert.equal(sent.length, 0);
});
