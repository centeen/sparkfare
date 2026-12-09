import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { makeSqliteD1 } from './helpers/sqliteD1.js';
import worker from '../src/index.js';
import { handleTripPlanSave } from '../src/tripPlans.js';
import { runTripReminders, reminderOffsets, tripPlanCoversTrip, tripRemindersEnabled } from '../src/tripReminders.js';
import { _resetSendingGuardForTests } from '../src/email.js';

// Addendum T, T2.4 (ROADMAP step 214, Q4a): 1 to 3 reminders by trip length from saved plans. Real in-memory SQLite, Resend stubbed, mocked clock.
const SAVED = new Date('2026-12-09T09:00:00Z');
let sent;
beforeEach(() => {
  _resetSendingGuardForTests(); sent = [];
  globalThis.fetch = async (url, o = {}) => {
    if (String(url).includes('resend.com')) { sent.push(JSON.parse(o.body)); return new Response(JSON.stringify({ id: 'e' }), { status: 200 }); }
    return new Response('{}', { status: 200 });
  };
});
const mkEnv = (x = {}) => ({ DB: makeSqliteD1(['migrations/0048_trip_plans.sql']), UNSUBSCRIBE_SECRET: 's3cret', RESEND_API_KEY: 'k', ENABLE_PLANNER_V11: 'true', ENABLE_PLAN_REMINDERS: 'true', ...x });
const plan = (o = {}) => ({
  v: 1, remind: true,
  trip: { where: 'Lisbon', country: 'PT', abroad: true, leave: '2027-04-03', nights: 8, mode: 'plane', home: 'SEA', trav: 2, ...(o.trip || {}) },
  worries: ['pet', 'house', 'mail', 'papers'],
  answers: { pet: 'known', house: 'known', mail: 'hold', papers: 'ok' },
  pet: { kinds: ['dog'] }, extras: [], done: [], ...(o.top || {}),
});
const post = (p, b) => new Request('https://sparkfare.com' + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) });
// Saves and confirms a plan at `at` (the confirm time decides which slots are already behind us).
async function savedPlan(e, p, { confirm = true, at = SAVED, email = 'a@example.com' } = {}) {
  await handleTripPlanSave(post('/api/plan', { email, plan: p }), e, { now: at });
  const html = sent.pop().html;
  const row = await e.DB.prepare('SELECT id FROM trip_plans WHERE email = ?').bind(email).first();
  if (confirm) await e.DB.prepare('UPDATE trip_plans SET confirmed_at = ? WHERE id = ?').bind(at.toISOString(), row.id).run();
  return { id: row.id, html };
}
const day = (iso) => new Date(iso + 'T09:00:00Z');
const run = (e, iso) => runTripReminders(e, { now: day(iso) });

test('cadence by trip length: 1 under 8 nights, 2 for 8 to 29, 3 for 30+', () => {
  assert.deepEqual(reminderOffsets(5), [7]);
  assert.deepEqual(reminderOffsets(7), [7]);
  assert.deepEqual(reminderOffsets(8), [7, 1]);
  assert.deepEqual(reminderOffsets(29), [7, 1]);
  assert.deepEqual(reminderOffsets(30), [35, 7, 1]);
  assert.deepEqual(reminderOffsets(null), []);
});

test('flags: dark unless both the planner and the reminder flag are exactly "true"', async () => {
  assert.equal(tripRemindersEnabled(mkEnv({ ENABLE_PLANNER_V11: 'false' })), false);
  assert.equal(tripRemindersEnabled(mkEnv({ ENABLE_PLAN_REMINDERS: 'false' })), false);
  assert.equal(tripRemindersEnabled(mkEnv({ ENABLE_PLAN_REMINDERS: undefined })), false);
  const e = mkEnv({ ENABLE_PLAN_REMINDERS: 'false' });
  await savedPlan(e, plan());
  assert.deepEqual(await run(e, '2027-03-27'), { ok: true, skipped: true });
  assert.equal(sent.length, 0);
});

test('an 8-night trip gets exactly two emails: a week before and the day before', async () => {
  const e = mkEnv(); await savedPlan(e, plan());
  assert.equal((await run(e, '2027-03-26')).sent, 0);
  assert.equal((await run(e, '2027-03-27')).sent, 1);
  assert.equal((await run(e, '2027-03-28')).sent, 0);
  assert.equal((await run(e, '2027-04-02')).sent, 1);
  assert.equal(sent.length, 2);
  assert.equal((await run(e, '2027-04-02')).sent, 0, 'a second run the same day sends nothing');
  assert.equal(sent.length, 2);
});

test('a short trip gets one email; a long trip gets three', async () => {
  const s = mkEnv(); await savedPlan(s, plan({ trip: { nights: 5 } }));
  for (const d of ['2027-03-27', '2027-04-02']) await run(s, d);
  assert.equal(sent.length, 1);
  sent = [];
  const l = mkEnv(); await savedPlan(l, plan({ trip: { nights: 40 } }));
  for (const d of ['2027-02-27', '2027-03-27', '2027-04-02']) await run(l, d);
  assert.equal(sent.length, 3);
});

test('a plan without "Remind me", unconfirmed or stopped is never emailed', async () => {
  const a = mkEnv(); await savedPlan(a, plan({ top: { remind: false } }));
  const b = mkEnv(); await savedPlan(b, plan(), { confirm: false });
  const c = mkEnv(); const { id } = await savedPlan(c, plan());
  await c.DB.prepare('UPDATE trip_plans SET stopped_at = ? WHERE id = ?').bind(SAVED.toISOString(), id).run();
  for (const e of [a, b, c]) await run(e, '2027-03-27');
  assert.equal(sent.length, 0);
});

test('a slot already behind us when the plan was confirmed is not sent late', async () => {
  const e = mkEnv();
  // confirmed 2 days after the week-before date (inside the catch-up window): that slot is gone, the day-before slot remains
  await savedPlan(e, plan(), { at: day('2027-03-29') });
  assert.equal((await run(e, '2027-03-29')).sent, 0);
  assert.equal(sent.length, 0);
  assert.equal((await run(e, '2027-04-02')).sent, 1);
});

test('each email lists only open steps: a step ticked done is left out, and nothing is sent when all are done', async () => {
  const e = mkEnv(); const { id } = await savedPlan(e, plan());
  await run(e, '2027-03-27');
  const first = sent[0];
  const doneId = decodeURIComponent(first.html.match(/\/api\/plan\/done\?step=([^&]+)&/)[1]);
  const st = JSON.parse((await e.DB.prepare('SELECT state_json FROM trip_plans WHERE id = ?').bind(id).first()).state_json);
  st.done = [doneId];
  await e.DB.prepare('UPDATE trip_plans SET state_json = ? WHERE id = ?').bind(JSON.stringify(st), id).run();
  await run(e, '2027-04-02');
  assert.ok(!sent[1].html.includes('step=' + encodeURIComponent(doneId) + '&'), 'the done step is not offered again');
  // everything done: skipped, not sent
  const e2 = mkEnv(); const p2 = await savedPlan(e2, plan());
  await run(e2, '2027-03-27'); // learn the ids
  const ids = [...sent.at(-1).html.matchAll(/\/api\/plan\/done\?step=([^&]+)&/g)].map((m) => decodeURIComponent(m[1]));
  const st2 = JSON.parse((await e2.DB.prepare('SELECT state_json FROM trip_plans WHERE id = ?').bind(p2.id).first()).state_json);
  st2.done = ids;
  await e2.DB.prepare('UPDATE trip_plans SET state_json = ? WHERE id = ?').bind(JSON.stringify(st2), p2.id).run();
  const n = sent.length;
  const r = await run(e2, '2027-04-02');
  assert.equal(r.sent, 0); assert.equal(sent.length, n);
});

test('the email carries the saved plan stop link and one-click headers, and no date or address in its links', async () => {
  const e = mkEnv(); await savedPlan(e, plan());
  await run(e, '2027-03-27');
  const m = sent[0];
  assert.match(m.headers['List-Unsubscribe'], /\/api\/plan\/stop\?token=/);
  assert.equal(m.headers['List-Unsubscribe-Post'], 'List-Unsubscribe=One-Click');
  const links = (m.html.match(/https:\/\/sparkfare\.com\/[^"'\s<]+/g) || []).join(' ');
  assert.doesNotMatch(links, /2027|a%40example|a@example/);
  assert.equal([].concat(m.to)[0], 'a@example.com');
  assert.match(m.subject, /^Due: /);
});

test('a missed day is made up for two days, then dropped', async () => {
  const e = mkEnv(); await savedPlan(e, plan());
  assert.equal((await run(e, '2027-03-29')).sent, 1, 'two days late still sends');
  const e2 = mkEnv(); await savedPlan(e2, plan());
  const r = await run(e2, '2027-03-31');
  assert.equal(r.sent, 0);
  const row = await e2.DB.prepare('SELECT status FROM trip_plan_reminders WHERE slot = 0').first();
  assert.equal(row.status, 'missed');
});

test('a plan with no dates is never scheduled', async () => {
  const e = mkEnv(); await savedPlan(e, plan({ trip: { leave: null, nights: null } }));
  assert.equal((await run(e, '2027-03-27')).sent, 0);
});

test('tripPlanCoversTrip: only a confirmed plan with reminders on, for the same country and leaving day', async () => {
  const e = mkEnv(); await savedPlan(e, plan());
  assert.equal(await tripPlanCoversTrip(e, 'a@example.com', 'PT', '2027-04-03'), true);
  assert.equal(await tripPlanCoversTrip(e, 'a@example.com', 'PT', '2027-04-04'), false);
  assert.equal(await tripPlanCoversTrip(e, 'a@example.com', 'FR', '2027-04-03'), false);
  const off = mkEnv(); await savedPlan(off, plan({ top: { remind: false } }));
  assert.equal(await tripPlanCoversTrip(off, 'a@example.com', 'PT', '2027-04-03'), false);
});

test('the daily Worker run sends the reminder when the flags are on, and nothing when they are off', async () => {
  // runGeneralJobs reads the real clock, so this one plan is dated relative to today: leaving in 7 days, a 5-night trip (one email, a week before).
  const real = new Date();
  const leave = new Date(real.getTime() + 7 * 86400000).toISOString().slice(0, 10);
  const p = plan({ trip: { leave, nights: 5 } });
  const on = mkEnv(); await savedPlan(on, p, { at: new Date(real.getTime() - 86400000) });
  await worker.scheduled({ cron: '0 8 * * *', scheduledTime: real.getTime() }, on, { waitUntil() {} });
  assert.equal(sent.filter((m) => /^Due: /.test(m.subject)).length, 1);
  sent = [];
  const off = mkEnv({ ENABLE_PLAN_REMINDERS: 'false' }); await savedPlan(off, p, { at: new Date(real.getTime() - 86400000) });
  await worker.scheduled({ cron: '0 8 * * *', scheduledTime: real.getTime() }, off, { waitUntil() {} });
  assert.equal(sent.filter((m) => /^Due: /.test(m.subject)).length, 0);
});

test('saving keeps the "Remind me" choice as a plain boolean', async () => {
  const e = mkEnv();
  await savedPlan(e, plan({ top: { remind: 'yes' } }), { email: 'b@example.com' });
  const st = JSON.parse((await e.DB.prepare('SELECT state_json FROM trip_plans').first()).state_json);
  assert.equal(st.remind, false);
});
