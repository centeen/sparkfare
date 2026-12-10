import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { makeSqliteD1 } from './helpers/sqliteD1.js';
import { handleTripPlanSave } from '../src/tripPlans.js';
import { _resetSendingGuardForTests } from '../src/email.js';

// G2 / D-194: a signed-in person whose address Clerk reports as verified saves with no confirmation click. Only the server chooses that path.
const NOW = new Date('2026-12-10T09:00:00Z');
let sent; let realFetch;
beforeEach(() => {
  _resetSendingGuardForTests(); sent = [];
  if (!realFetch) realFetch = globalThis.fetch;
  globalThis.fetch = async (url, o = {}) => {
    if (String(url).includes('resend.com')) { sent.push(JSON.parse(o.body)); return new Response(JSON.stringify({ id: 'e' + sent.length }), { status: 200 }); }
    return new Response('{}', { status: 200 });
  };
});
const mkEnv = () => ({ DB: makeSqliteD1(['migrations/0048_trip_plans.sql']), UNSUBSCRIBE_SECRET: 's', RESEND_API_KEY: 'k', ENABLE_PLANNER_V11: 'true' });
const PLAN = () => ({ v: 1, trip: { where: 'Lisbon', country: 'PT', abroad: true, leave: '2027-04-03', nights: 8, mode: 'plane', home: 'SEA', trav: 2 }, worries: ['pet'], answers: { pet: 'known' }, pet: { kinds: ['dog'] } });
const authFor = ({ email = 'Maya@Example.com', verified = true, authed = true, throwVerified = false } = {}) => ({
  getSession: async () => (authed ? { authenticated: true, user: { id: 'user_1', email: null } } : { authenticated: false, user: null }),
  lookupEmail: async () => email,
  lookupVerified: async () => { if (throwVerified) throw new Error('clerk down'); return verified; },
});
const mkReq = (b, bearer = true) => new Request('https://sparkfare.com/api/plan', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(bearer ? { Authorization: 'Bearer tok' } : {}) }, body: JSON.stringify(b) });
const run = (e, b, auth, { bearer = true, now = NOW } = {}) => handleTripPlanSave(mkReq(b, bearer), e, { now, auth }).then(async (r) => ({ status: r.status, j: await r.json() }));
const rows = (e) => e.DB.prepare('SELECT * FROM trip_plans').all().then((r) => r.results);

test('verified signed-in save: confirmed at once, email is the Clerk address, one "Your plan" email, no confirm link', async () => {
  const e = mkEnv();
  const { j } = await run(e, { plan: PLAN() }, authFor());
  assert.equal(j.saved, true);
  const [r] = await rows(e);
  assert.equal(r.email, 'maya@example.com');
  assert.ok(r.confirmed_at);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].to, 'maya@example.com');
  assert.equal(sent[0].subject, 'Your trip plan');
  assert.doesNotMatch(sent[0].html, /api\/plan\/confirm/);
  assert.match(sent[0].html, /\/p\/[0-9a-f]{48}/);
  assert.match(sent[0].html, /api\/plan\/stop\?token=/);
});

test('the same address typed in another case still takes the verified path', async () => {
  const e = mkEnv();
  const { j } = await run(e, { email: 'MAYA@example.com', plan: PLAN() }, authFor());
  assert.equal(j.saved, true);
});

test('a forged signedIn flag with no session takes the confirmation path', async () => {
  const e = mkEnv();
  const { j } = await run(e, { email: 'x@example.com', signedIn: true, verified: true, plan: PLAN() }, authFor({ authed: false }));
  assert.equal(j.saved, undefined);
  assert.match(j.message, /confirmation/);
  assert.equal((await rows(e))[0].confirmed_at, null);
  assert.match(sent[0].subject, /Keep your trip plan/);
});

test('no Authorization header: the session is never consulted', async () => {
  const e = mkEnv();
  const auth = authFor(); auth.getSession = async () => { throw new Error('should not be called'); };
  const { j } = await run(e, { email: 'maya@example.com', plan: PLAN() }, auth, { bearer: false });
  assert.match(j.message, /confirmation/);
  assert.equal((await rows(e))[0].confirmed_at, null);
});

test('a session for A with a typed address B takes the confirmation path for B', async () => {
  const e = mkEnv();
  const { j } = await run(e, { email: 'other@example.com', plan: PLAN() }, authFor());
  assert.match(j.message, /confirmation/);
  const [r] = await rows(e);
  assert.equal(r.email, 'other@example.com');
  assert.equal(r.confirmed_at, null);
  assert.equal(sent[0].to, 'other@example.com');
});

test('unverified address, or a Clerk error, falls back to the confirmation path', async () => {
  for (const a of [authFor({ verified: false }), authFor({ throwVerified: true })]) {
    const e = mkEnv(); sent.length = 0;
    const { j } = await run(e, { email: 'maya@example.com', plan: PLAN() }, a);
    assert.match(j.message, /confirmation/);
    assert.equal((await rows(e))[0].confirmed_at, null);
  }
});

test('verified path reports the real cooldown and the five-plan limit', async () => {
  const e = mkEnv();
  assert.equal((await run(e, { plan: PLAN() }, authFor())).j.saved, true);
  assert.equal((await run(e, { plan: PLAN() }, authFor(), { now: new Date(NOW.getTime() + 60000) })).j.reason, 'cooldown');
  for (let i = 1; i < 5; i++) assert.equal((await run(e, { plan: PLAN() }, authFor(), { now: new Date(NOW.getTime() + i * 3600000) })).j.saved, true);
  assert.equal((await run(e, { plan: PLAN() }, authFor(), { now: new Date(NOW.getTime() + 9 * 3600000) })).j.reason, 'limit');
});

test('a planner sign-in and save leaves no users, consent or subscription table behind', async () => {
  const e = mkEnv();
  await run(e, { plan: PLAN() }, authFor());
  const t = (await e.DB.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all()).results.map((x) => x.name);
  for (const n of ['users', 'consent_log', 'subscriptions', 'daily_alert_deliveries']) assert.ok(!t.includes(n), n);
});

// ---- client side (G1/G2) ----
import { storedPlan } from '../planner/stored-plan.js';
import { createEmptyState, D, saving } from '../planner/state.js';
import { validateTripPlan, PET_KINDS, EXTRAS } from '../src/tripPlans.js';
import { saveBox } from '../planner/render-pass.js';
import { account } from '../planner/account.js';
import fs from 'node:fs';

test('the stored plan built from page state passes the server validator and carries no private fields', () => {
  const st = createEmptyState({ where: 'Lisbon', stops: ['Lisbon', 'Porto'], abroad: true, leave: D(2027, 4, 3), nights: 8, home: 'SEA', trav: 2,
    w: { pet: true, house: true }, ch: { pet: 'known', house: 'police', papers: 'ok' }, pet: { kind: 'dog', name: 'Biscuit', helper: 'sister Maya' },
    extras: ['pkg', 'nope'], done: ['usps-hold-mail', 'not-a-step'], email: 'x@example.com', text: 'my trip sentence', pp: { m: 5, y: 2029 }, polCity: 'salem' });
  const p = storedPlan(st);
  const v = validateTripPlan({ email: 'a@example.com', plan: p }, '2026-12-10');
  assert.equal(v.ok, true, JSON.stringify(v));
  assert.doesNotMatch(JSON.stringify(p), /Biscuit|Maya|my trip sentence|2029|salem|x@example|Porto|nope|not-a-step/);
});

test('the client tables match the server tables (pet kinds, extras)', async () => {
  const src = fs.readFileSync('planner/stored-plan.js', 'utf8');
  const grab = (n) => JSON.parse(src.match(new RegExp(`export const ${n} = (\\[.*?\\]);`))[1].replace(/'/g, '"'));
  assert.deepEqual(grab('PET_KINDS'), PET_KINDS);
  assert.deepEqual(grab('EXTRAS'), EXTRAS);
});

test('save box states: signed in offers one button to the Clerk address; signed out says it will email first', () => {
  saving.on = true; saving.result = null; saving.other = false;
  account.signedIn = true; account.email = 'maya@example.com';
  let h = saveBox();
  assert.match(h, /Save this plan to maya@example\.com/);
  assert.doesNotMatch(h, /type="email"/);
  saving.other = true;
  h = saveBox();
  assert.match(h, /We'll email that address first to confirm\./);
  account.signedIn = false; account.email = ''; saving.other = false;
  h = saveBox();
  assert.match(h, /type="email"/);
  assert.match(h, /We'll email you first to confirm\. Nothing is saved until you do\./);
  assert.match(h, /href="\/sign-in\?redirect_to=%2Fstart"/);
  saving.result = { kind: 'confirm', message: 'Check your email to confirm this plan. Nothing is saved until you do.' };
  assert.doesNotMatch(saveBox(), /✓|<form/);
  saving.result = { kind: 'saved', message: "Saved. We've emailed you the link to this plan." };
  assert.match(saveBox(), /✓ Saved\./);
  saving.on = false; saving.result = null;
});

test('the browser never sends a signed-in flag or email with the verified path', () => {
  const src = fs.readFileSync('planner/account.js', 'utf8');
  assert.doesNotMatch(src, /body\.(signedIn|verified)|JSON\.stringify\(\{[^}]*(signedIn|verified)/);
  assert.doesNotMatch(src, /localStorage/); // nothing about the session is kept by this file
});

// ---- S2: the days-off stepper ----
import { breaksSig, winsNote } from '../planner/questions.js';
test('S2: the stepper note says when the breaks did not change, and never starts a plan', () => {
  const a = breaksSig([{ b: new Date(Date.UTC(2027, 4, 29)), len: 5 }]);
  const b = breaksSig([{ b: new Date(Date.UTC(2027, 4, 29)), len: 9 }]);
  assert.match(winsNote(a, a, 11), /Nothing better fits 11 days off/);
  assert.match(winsNote(a, b, 14), /Showing the best breaks for up to 14 days off/);
  assert.match(winsNote(null, a, 10), /Showing the best breaks/);
  assert.match(winsNote(a, '', 2), /No breaks fit 2 days off/);
  const main = fs.readFileSync('planner/main.js', 'utf8');
  const bump = main.match(/case 'bump':[^\n]*\n/)[0];
  assert.doesNotMatch(bump, /S\.leave|use-break|go\(|made/);
});

// ---- S4: the calendar file ----
import { calendarFile, calendarItems, scrubText } from '../planner/calendar.js';
test('S4: calendar file holds only dated, open step titles, no links and no helper or pet names', () => {
  const steps = [
    { id: 'usps-hold-mail', t: 'Hold your mail', why: 'Free on the USPS site: https://www.usps.com/manage/hold-mail.htm', actByDate: '2027-03-20', status: 'active' },
    { id: 'pet-brief', t: 'Brief Maya about Biscuit', why: "Maya's number goes on the fridge.", actByDate: '2027-03-30', status: 'active' },
    { id: 'done-one', t: 'Already done', why: '', actByDate: '2027-03-10', status: 'active' },
    { id: 'undated', t: 'No date', why: '', actByDate: null, status: 'active' },
    { id: 'held-one', t: 'Held', why: '', actByDate: '2027-03-11', status: 'held' },
    { id: 'code', t: 'Alarm code 4821', why: '', actByDate: '2027-03-12', status: 'active' },
  ];
  const ics = calendarFile(steps, { done: { 'done-one': true }, names: ['Maya', 'Biscuit'] });
  assert.match(ics, /^BEGIN:VCALENDAR/);
  assert.equal((ics.match(/BEGIN:VEVENT/g) || []).length, 2);
  assert.match(ics, /SUMMARY:Hold your mail/);
  assert.doesNotMatch(ics, /http|Maya|Biscuit|Already done|No date|Held|4821/);
  assert.equal(calendarFile([], {}), null);
});

// ---- S5 / S6 ----
import { shouldOfferReturn, MIN_AWAY_MS } from '../planner/return-sheet.js';
const base = { out: { t: 1000, s: 'kit' }, now: 1000 + MIN_AWAY_MS, shown: false, made: true, saveOn: true, flagOn: true, alreadySaved: false };
test('S6: the return sheet is offered only after a click, at least 10 s away, once, with the plan made, saving on, flag on and nothing saved', () => {
  assert.equal(shouldOfferReturn(base), true);
  assert.equal(shouldOfferReturn({ ...base, now: 1000 + MIN_AWAY_MS - 1 }), false);
  assert.equal(shouldOfferReturn({ ...base, out: null }), false); // never before a click
  for (const k of ['shown', 'alreadySaved']) assert.equal(shouldOfferReturn({ ...base, [k]: true }), false, k);
  for (const k of ['made', 'saveOn', 'flagOn']) assert.equal(shouldOfferReturn({ ...base, [k]: false }), false, k);
});
test('S5/S6 flags: both default off in wrangler, the status route reads them, and the sheet never blocks the click', () => {
  const w = fs.readFileSync('wrangler.jsonc', 'utf8');
  assert.match(w, /"ENABLE_PLAN_RESUME_BAR": "false"/);
  assert.match(w, /"ENABLE_PLAN_RETURN_SHEET": "false"/);
  const src = fs.readFileSync('planner/return-sheet.js', 'utf8');
  assert.match(src, /addEventListener\('click'[\s\S]*?true\);/); // capture phase, records only: no preventDefault
  assert.doesNotMatch(src, /preventDefault|stopPropagation/);
  assert.doesNotMatch(src, /fetch\(|sendBeacon/); // nothing leaves the page
});

// ---- S7 (D-189) ----
import { addTopic } from '../planner/render-next.js';
import { laterTopics, inPlan } from '../planner/topics.js';
import { resetState as reset2 } from '../planner/state.js';
test('S7: the "Add something" row lists the topics not yet in the plan, and a tap adds one as an open item', () => {
  const src = fs.readFileSync('planner/render-checklist.js', 'utf8');
  assert.match(src, /<summary>Add something<\/summary>/);
  assert.match(src, /Also need to sort any of these\?/);
  assert.match(src, /data-action="add-topic" data-id="' \+ i \+ '"/);
  assert.match(src, /come later, on your plan/); // the existing line stays
  reset2({ w: { pet: true }, ch: {}, abroad: true, where: 'Lisbon' });
  const before = laterTopics();
  assert.ok(before.includes('mail'));
  assert.equal(inPlan('mail'), false);
  addTopic('mail');
  assert.equal(inPlan('mail'), true);
  assert.equal(laterTopics().length, before.length - 1);
});
