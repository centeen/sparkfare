// G2 (D-194, Guard S1 to S10): a signed-in, Clerk-verified address saves without a confirmation email; everyone else confirms as before.
// Real in-memory SQLite, Resend stubbed at the network, Clerk stubbed at the two seams the Worker uses.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/index.js';
import { makeSqliteD1 } from './helpers/sqliteD1.js';
import { handleTripPlanSave, verifiedAddress, validateTripPlan, PET_KINDS, EXTRAS, TRIP_PLANS } from '../src/tripPlans.js';
import { _resetSendingGuardForTests } from '../src/email.js';
import * as save from '../planner/save.js';
import { setSignedInEmail } from '../planner/auth.js';
import { saveBox } from '../planner/render-pass.js';
import { resetState, S, D, setToday } from '../planner/state.js';

const NOW = new Date('2026-12-10T09:00:00Z');
let sent; let realFetch = globalThis.fetch;
beforeEach(() => {
  _resetSendingGuardForTests(); sent = [];
  setSignedInEmail('');
  globalThis.fetch = async (url, o = {}) => {
    if (String(url).includes('resend.com')) { sent.push(JSON.parse(o.body)); return new Response(JSON.stringify({ id: 'e' + sent.length }), { status: 200 }); }
    return new Response('{}', { status: 200 });
  };
});
test.after(() => { globalThis.fetch = realFetch; });

const mkEnv = (extra = {}) => ({ DB: makeSqliteD1(['migrations/0048_trip_plans.sql']), UNSUBSCRIBE_SECRET: 's', RESEND_API_KEY: 'k', EMAIL_POSTAL_ADDRESS: '1 Test St', ENABLE_PLANNER_V11: 'true', ...extra });
const PLAN = () => ({ v: 1, trip: { where: 'Lisbon', country: 'PT', abroad: true, leave: '2027-04-03', nights: 8, month: null, mode: 'plane', home: 'SEA', trav: 2, kids: false, family: false }, worries: ['pet'], answers: { pet: 'known' }, pet: { kinds: ['dog'], diet: false }, extras: [], remind: false, renter: false, lawn: false, done: [], conf: {} });
const req = (b, headers = {}) => new Request('https://sparkfare.com/api/plan', { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(b) });
const mine = async (e, b, own = 'me@example.com', now = NOW) => { const r = await handleTripPlanSave(req(b), e, { now, ownAddress: async () => own }); return { status: r.status, data: await r.json() }; };
const rows = async (e) => (await e.DB.prepare('SELECT * FROM trip_plans ORDER BY created_at').all()).results;
const tables = async (e) => (await e.DB.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite%'").all()).results.map((t) => t.name);
const later = (m) => new Date(NOW.getTime() + m * 60000);

test('verified own address: kept at once, one "Your plan" email with the private link and a stop link, no click', async () => {
  const e = mkEnv();
  const r = await mine(e, { plan: PLAN() }); // no email in the body: the verified one is used
  assert.equal(r.status, 200);
  assert.equal(r.data.saved, true);
  assert.equal(r.data.emailed, true);
  const [row] = await rows(e);
  assert.equal(row.email, 'me@example.com');
  assert.equal(row.confirmed_at, NOW.toISOString());
  assert.equal(row.delete_after, '2027-05-11'); // 30 days after the back date, as for any plan
  assert.equal(sent.length, 1);
  assert.equal(sent[0].subject, 'Your plan');
  assert.ok(sent[0].html.includes(r.data.viewUrl) && sent[0].html.includes(r.data.stopUrl));
  assert.doesNotMatch(sent[0].html, /confirm/i);
  const view = await worker.fetch(new Request(r.data.viewUrl), e, { waitUntil() {} });
  assert.equal(view.status, 200);
  const stop = await worker.fetch(new Request(r.data.stopUrl, { method: 'POST' }), e, { waitUntil() {} });
  assert.equal(stop.status, 200);
  assert.equal((await rows(e)).length, 0);
});

test('no users, subscription or consent row: only the planner\'s own tables and the send log are touched', async () => {
  const e = mkEnv();
  await mine(e, { plan: PLAN() });
  const names = await tables(e);
  for (const t of ['users', 'consent_log', 'subscriptions']) assert.ok(!names.includes(t), t);
});

test('another address typed while signed in takes the confirmation path for that address', async () => {
  const e = mkEnv();
  const r = await mine(e, { email: 'Other@example.com', plan: PLAN() });
  assert.equal(r.data.saved, undefined);
  assert.equal(r.data.viewUrl, undefined);
  const [row] = await rows(e);
  assert.equal(row.email, 'other@example.com');
  assert.equal(row.confirmed_at, null);
  assert.match(sent[0].subject, /Keep your trip plan/);
});

test('a forged flag, a forged header or a bad token cannot switch the path (real route)', async () => {
  for (const [env, headers] of [[mkEnv(), {}], [mkEnv({ CLERK_SECRET_KEY: 'sk_test_x', CLERK_JWT_KEY: 'x' }), { Authorization: 'Bearer not.a.token' }]]) {
    const r = await worker.fetch(req({ email: 'victim@example.com', signedIn: true, verified: true, plan: PLAN() }, headers), env, { waitUntil() {} });
    const data = await r.json();
    assert.equal(data.saved, undefined);
    const [row] = await rows(env);
    assert.equal(row.confirmed_at, null);
  }
});

test('the address comes from Clerk only when its primary is verified; anything else is null', async () => {
  const session = async () => ({ authenticated: true, user: { id: 'u1', email: 'claim@example.com' } });
  const user = (status) => async () => ({ primaryEmailAddressId: 'p', emailAddresses: [{ id: 'o', emailAddress: 'old@example.com', verification: { status: 'verified' } }, { id: 'p', emailAddress: 'Me@Example.com', verification: { status } }] });
  assert.equal(await verifiedAddress(null, {}, { getSession: session, getUser: user('verified') }), 'me@example.com');
  assert.equal(await verifiedAddress(null, {}, { getSession: session, getUser: user('unverified') }), null);
  assert.equal(await verifiedAddress(null, {}, { getSession: session, getUser: async () => { throw new Error('clerk down'); } }), null);
  assert.equal(await verifiedAddress(null, {}, { getSession: async () => ({ authenticated: false }), getUser: user('verified') }), null);
});

test('the cooldown and the five-plan limit still apply, and are said plainly to the owner of the address', async () => {
  const e = mkEnv();
  await mine(e, { plan: PLAN() });
  const again = await mine(e, { plan: PLAN() }, 'me@example.com', later(1));
  assert.deepEqual([again.status, again.data.error], [429, 'cooldown']);
  for (let i = 1; i < TRIP_PLANS.MAX_OPEN_PER_EMAIL; i++) await mine(e, { plan: PLAN() }, 'me@example.com', later(20 * i));
  const sixth = await mine(e, { plan: PLAN() }, 'me@example.com', later(300));
  assert.deepEqual([sixth.status, sixth.data.error], [409, 'limit']);
  assert.equal((await rows(e)).length, 5);
});

test('a database failure on the verified path never says saved; a failed email says so', async () => {
  const broken = mkEnv({ DB: { prepare() { throw new Error('down'); } } });
  const r = await mine(broken, { plan: PLAN() });
  assert.deepEqual([r.status, r.data.ok, r.data.saved], [503, false, undefined]);
  globalThis.fetch = async () => new Response(JSON.stringify({ message: 'no' }), { status: 422 });
  const m = await mine(mkEnv(), { plan: PLAN() });
  assert.deepEqual([m.data.saved, m.data.emailed], [true, false]);
});

// ---- the page ----------------------------------------------------------------------------------------------------------------------
function planState() {
  setToday(D(2026, 12, 10));
  resetState();
  Object.assign(S, { made: true, where: 'Lisbon', abroad: true, leave: D(2027, 4, 3), nights: 8, mode: 'plane', home: 'SEA', trav: 2, w: { pet: true, house: true }, ch: { pet: 'known', house: 'police', bogus: 'x' }, polCity: 'salem', pp: { m: 5, y: 2029 }, text: 'my private sentence', helper: { pet: 'your sister Maya' }, done: ['o1abc', 'nope'] });
  S.pet = { kinds: ['dog', 'pet'], name: 'Biscuit', diet: true };
}

test('the page sends only the listed fields, in a shape the Worker accepts, and never reminders-on', () => {
  planState();
  const p = save.planPayload();
  assert.equal(validateTripPlan({ email: 'a@example.com', plan: p }, '2026-12-10').ok, true, JSON.stringify(p));
  assert.doesNotMatch(JSON.stringify(p), /Biscuit|Maya|salem|2029|private sentence|bogus|nope/);
  assert.equal(p.remind, false);
  save.setSaveStatus({ saving: true, reminders: true });
  assert.equal(save.planPayload({ remind: true }).remind, true);
  assert.equal(validateTripPlan({ email: 'a@example.com', plan: save.planPayload({ remind: true }) }, '2026-12-10').ok, true);
  save.setSaveStatus({ saving: true, reminders: false });
  assert.equal(save.planPayload({ remind: true }).remind, false, 'reminders off: never sent as on');
  save.setSaveStatus({ saving: false });
  assert.deepEqual(save.PET_KINDS, PET_KINDS);
  assert.deepEqual(save.EXTRAS, EXTRAS);
});

test('saving off: no form, and no request leaves the page', async () => {
  planState();
  save.setSaveStatus({ saving: false });
  let calls = 0; globalThis.fetch = async () => { calls++; return new Response('{}'); };
  await save.savePlan('a@example.com', { remind: true, watch: true });
  assert.equal(calls, 0);
  assert.doesNotMatch(saveBox(), /<form|<input|Save this plan/);
});

test('saving on: the box says only what happened, in each state', async () => {
  planState();
  const calls = [];
  const reply = (status, data) => { globalThis.fetch = async (url, o) => { calls.push({ url, o }); return new Response(JSON.stringify(data), { status }); }; };

  save.setSaveStatus({ saving: true });
  assert.match(saveBox(), /data-submit="save-plan"/);
  assert.doesNotMatch(saveBox(), /kRem|kFw|checked|Signed in/);
  reply(200, { ok: true, message: 'sent' });
  await save.savePlan('a@example.com');
  assert.match(saveBox(), /Check your email to confirm this plan\. Nothing is saved until you do\./);
  assert.equal(calls[0].o.headers.Authorization, undefined);

  setSignedInEmail('me@example.com');
  save.setSaveStatus({ saving: true });
  assert.match(saveBox(), /Save this plan to me@example\.com/);
  assert.match(saveBox(), /We'll email that address first to confirm\./);
  reply(200, { ok: true, saved: true, emailed: true, viewUrl: 'https://sparkfare.com/p/abc', stopUrl: 'https://sparkfare.com/api/plan/stop?token=t' });
  await save.savePlan('me@example.com');
  assert.match(saveBox(), /Saved\. We've emailed you the link to this plan\./);
  assert.match(saveBox(), /Delete this plan/);
  reply(200, {});
  await save.deleteSaved();
  assert.equal(calls.at(-1).url, '/api/plan/stop?token=t');
  assert.match(saveBox(), /Deleted\./);

  S.nights = 9; // the plan changed: what was said about the old one no longer applies
  assert.doesNotMatch(saveBox(), /Saved\.|Deleted/);
  reply(429, { ok: false, error: 'cooldown' });
  await save.savePlan('me@example.com');
  assert.match(saveBox(), /Try again in 10 minutes/);
});

test('reminders and fare watch: hidden unless on, unticked; reminders ride on the saved plan, the fare watch has its own confirmation route', async () => {
  planState();
  save.setSaveStatus({ saving: true, reminders: true, fareWatch: true });
  assert.match(saveBox(), /id="kRem">[\s\S]*id="kFw">/);
  assert.doesNotMatch(saveBox(), /checked/);
  const urls = [];
  globalThis.fetch = async (url) => { urls.push(url); return new Response(JSON.stringify({ ok: true }), { status: 200 }); };
  await save.savePlan('a@example.com');
  assert.deepEqual(urls, ['/api/plan']);
  S.nights = 9; urls.length = 0;
  await save.savePlan('a@example.com', { remind: true, watch: true });
  assert.deepEqual(urls, ['/api/plan', '/api/trip-fare-watch'], 'reminders ride on the saved plan; the older six-email opt-in is never called');
  save.setSaveStatus({ saving: false });
});

test('the planner status offers reminders from the saved-plan flags alone, without ENABLE_LEAVE_BY_PLAN', async () => {
  const { default: worker } = await import('../src/index.js');
  const ask = async (env) => (await (await worker.fetch(new Request('https://sparkfare.com/api/planner/status'), env, { waitUntil() {} })).json());
  assert.equal((await ask({ ENABLE_PLANNER_V11: 'true', ENABLE_PLAN_REMINDERS: 'true' })).reminders, true);
  assert.equal((await ask({ ENABLE_PLANNER_V11: 'true', ENABLE_PLAN_REMINDERS: 'false' })).reminders, false);
  assert.equal((await ask({ ENABLE_PLANNER_V11: 'false', ENABLE_PLANNER_START: 'true', ENABLE_PLAN_REMINDERS: 'true' })).reminders, false);
});
