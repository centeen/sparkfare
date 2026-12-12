// D-201: the sign-in sheet's four events. Fixed shapes, logged only with the gate flag on, and the privacy page says so.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import worker from '../src/index.js';
import { planEventMeta, GATE_EVENTS } from '../src/planEvents.js';

const read = (f) => fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
const logged = [];
const db = () => ({ prepare: (sql) => { const q = { bind: (...a) => ({ run: async () => { if (/INSERT INTO events/i.test(sql)) logged.push(a); return {}; }, first: async () => null, all: async () => ({ results: [] }) }), run: async () => ({}), first: async () => null, all: async () => ({ results: [] }) }; return q; } });
async function post(env, body) {
  const pending = [];
  const r = await worker.fetch(new Request('https://sparkfare.com/api/events', { method: 'POST', headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' }, body: JSON.stringify(body) }), { DB: db(), ...env }, { waitUntil: (p) => pending.push(p) });
  await Promise.all(pending);
  return r;
}
const ON = { ENABLE_PLANNER_V11: 'true', ENABLE_PLAN_SIGNIN_GATE: 'true' };

test('shapes: a fixed action word, and for signin_done a method word; anything else is dropped or refused', () => {
  assert.deepEqual(planEventMeta('gate_shown', { action: 'print', email: 'a@b.c', plan: 'x' }), { action: 'print' });
  assert.deepEqual(planEventMeta('gate_dismissed', { action: 'save' }), { action: 'save' });
  assert.deepEqual(planEventMeta('action_done', { action: 'save', date: '2026-12-25' }), { action: 'save' });
  assert.deepEqual(planEventMeta('signin_done', { action: 'save', method: 'google', email: 'a@b.c' }), { action: 'save', method: 'google' });
  assert.deepEqual(planEventMeta('signin_done', { action: 'save', method: 'a@b.c' }), { action: 'save', method: 'other' });
  for (const t of GATE_EVENTS) assert.equal(planEventMeta(t, { action: 'delete everything' }), null);
  assert.equal(planEventMeta('gate_shown', null), null);
});

test('flag on: each of the four is logged once with the fixed meta, a bot class, and nothing else', async () => {
  logged.length = 0;
  for (const [t, m] of [['gate_shown', { action: 'print' }], ['gate_dismissed', { action: 'print' }], ['signin_done', { action: 'print', method: 'email', email: 'x@y.z' }], ['action_done', { action: 'print' }]]) {
    const r = await post(ON, { event_type: t, meta: m });
    assert.equal(r.status, 200);
  }
  assert.equal(logged.length, 4);
  const all = JSON.stringify(logged);
  assert.doesNotMatch(all, /x@y\.z|email":"/);
  assert.match(all, /ua_class/);
});

test('flag off (or saving off): answered 200, nothing logged', async () => {
  logged.length = 0;
  await post({ ENABLE_PLANNER_V11: 'true' }, { event_type: 'gate_shown', meta: { action: 'save' } });
  await post({ ENABLE_PLAN_SIGNIN_GATE: 'true' }, { event_type: 'gate_shown', meta: { action: 'save' } });
  await post({ ENABLE_PLANNER_V11: 'true', ENABLE_PLAN_SIGNIN_GATE: 'yes' }, { event_type: 'action_done', meta: { action: 'save' } });
  assert.equal(logged.length, 0);
});

test('a bad action is not logged even with the flag on', async () => {
  logged.length = 0;
  await post(ON, { event_type: 'gate_shown', meta: { action: 'wallet' } });
  assert.equal(logged.length, 0);
});

test('the page sends each event from the right place and nowhere else', () => {
  const m = read('planner/main.js');
  assert.equal([...m.matchAll(/planner\.gate\('gate_shown'/g)].length, 1);
  assert.equal([...m.matchAll(/planner\.gate\('gate_dismissed'/g)].length, 1);
  assert.equal([...m.matchAll(/planner\.gate\('signin_done'/g)].length, 1);
  assert.equal([...m.matchAll(/planner\.gate\('action_done'/g)].length, 1);
  assert.match(m, /rememberAction\(action\);\s*planner\.gate\('gate_shown', action\);/);
  const e = read('planner/events.js');
  assert.match(e, /gate\(type, action, method\) \{ send\(type, method \? \{ action, method \} : \{ action \}\); \}/);
  const k = read('planner/keep-sheet.js');
  assert.match(k, /if \(!signedIn\) onDismiss\(\)/);
  assert.match(k, /method = ext\.length === 0 \? 'email'/);
  assert.ok(!/email|getToken/.test(read('planner/events.js').split('gate(type')[1].split('\n')[0]), 'the send carries no address or token');
});

test('the privacy page names the sheet events in the planner sentence', () => {
  const p = read('privacy.html');
  assert.match(p, /whether you were shown the sign-in sheet that keeps a plan, closed it without signing in, signed in \(and whether with Google or an email code\) or finished the save or print you pressed/);
  assert.match(p, /these entries are not tied to your account/);
});
