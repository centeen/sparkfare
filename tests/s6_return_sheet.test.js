// S6 (D-190): the return sheet, dark behind ENABLE_PLAN_RETURN_SHEET.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import worker from '../src/index.js';
import { noteClick, shouldShow, sheetHTML, surfaceOf, MIN_AWAY_MS } from '../planner/return.js';
import { setSaveStatus } from '../planner/save.js';
import { setSignedInEmail } from '../planner/auth.js';
import { resetState, S, D } from '../planner/state.js';
import { planEventMeta } from '../src/planEvents.js';

const store = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), m }; };
const ready = () => { setSignedInEmail(''); resetState(); Object.assign(S, { made: true, where: 'Lisbon', leave: D(2027, 3, 3) }); setSaveStatus({ saving: true, returnSheet: true }); };
const T = 1000000;

test('the flag is off; the status route needs it and saving', async () => {
  assert.match(fs.readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8'), /"ENABLE_PLAN_RETURN_SHEET": "false"/);
  const st = async (env) => (await (await worker.fetch(new Request('https://sparkfare.com/api/planner/status'), { ENABLE_PLANNER_START: 'true', ...env }, { waitUntil() {} })).json()).returnSheet;
  assert.equal(await st({ ENABLE_PLAN_RETURN_SHEET: 'true' }), false, 'no sheet while saving is off');
  assert.equal(await st({ ENABLE_PLAN_RETURN_SHEET: 'true', ENABLE_PLANNER_V11: 'true' }), true);
  assert.equal(await st({ ENABLE_PLANNER_V11: 'true' }), false);
});

test('only partner and fare links count', () => {
  assert.equal(surfaceOf('/out/wise?src=planner'), 'partner');
  assert.equal(surfaceOf('https://www.aviasales.com/search/X?marker=1'), 'fare');
  assert.equal(surfaceOf('/out/aviasales?url=x'), 'fare');
  for (const h of ['https://www.usps.com/', '/privacy', 'https://evil.example/aviasales.com/', '']) assert.equal(surfaceOf(h), null, h);
});

test('shows once, after 10 seconds away, per plan per session; never without a click', () => {
  ready();
  const s = store();
  assert.equal(shouldShow(s, T), false);
  noteClick('/out/wise', s, T);
  assert.equal(shouldShow(s, T + MIN_AWAY_MS - 1), false, 'too soon');
  assert.equal(shouldShow(s, T + 60000), false, 'the click is used up');
  noteClick('/out/wise', s, T);
  assert.equal(shouldShow(s, T + MIN_AWAY_MS), true);
  noteClick('/out/wise', s, T);
  assert.equal(shouldShow(s, T + MIN_AWAY_MS), false, 'once per plan');
  S.where = 'Tokyo';
  noteClick('/out/wise', s, T);
  assert.equal(shouldShow(s, T + MIN_AWAY_MS), true, 'another plan');
});

test('not for a saved plan, not while saving or the flag is off, and storage holds no email', () => {
  for (const tweak of [() => { S.savedFor = 'Lisbon|2027-04-03'; }, () => setSaveStatus({ saving: false, returnSheet: true }), () => setSaveStatus({ saving: true })]) {
    ready();
    const s = store();
    noteClick('/out/wise', s, T);
    tweak();
    assert.equal(shouldShow(s, T + MIN_AWAY_MS), false);
  }
  ready();
  setSignedInEmail('me@example.com');
  const s = store();
  noteClick('/out/wise?src=planner', s, T);
  assert.doesNotMatch([...s.m.values()].join(), /@|wise/);
  const blocked = { getItem() { throw new Error('no'); }, setItem() { throw new Error('no'); }, removeItem() { throw new Error('no'); } };
  assert.doesNotThrow(() => { noteClick('/out/wise', blocked, T); shouldShow(blocked, T); });
});

test('the strings, signed in and not, and an event that carries only the action', () => {
  ready();
  assert.match(sheetHTML(), /Welcome back\. Want a link to this plan\?.*Email me the link.*Not now/);
  setSignedInEmail('me@example.com');
  assert.match(sheetHTML(), /Save this plan to me@example\.com/);
  assert.deepEqual(planEventMeta('planner_return', { action: 'shown', email: 'a@b.co', date: '2027-04-03' }), { action: 'shown' });
  assert.equal(planEventMeta('planner_return', { action: 'x' }), null);
});
