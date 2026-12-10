import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import worker from '../src/index.js';
import { renderTimeOffIndex } from '../src/ptoPages.js';

// Addendum T, T4.4 (ROADMAP step 222): "My plan" in the header and entry links from route pages, /away-mode, /leave and /time-off. Dark until the
// planner status route says the planner is on. The shared header script has no other dependency.
const SRC = fs.readFileSync('brand/header.js', 'utf8');
const T44 = SRC.slice(SRC.indexOf('// T4.4:'));

function run({ plan, blocks = 1, statusOk, enabled, cache }) {
  const blockEls = Array.from({ length: blocks }, () => ({ hidden: true }));
  const inserted = [];
  const checkLink = { parentNode: { insertBefore: (el, ref) => inserted.push(el) } };
  const nav = { querySelector: (q) => (q === 'a[data-my-plan]' ? null : q === 'a[href="/check"]' ? checkLink : null) };
  const calls = [];
  const store = {}; if (cache) store.sparkfare_planner_status = JSON.stringify(cache);
  const ctx = {
    document: { querySelectorAll: (q) => (q === '[data-planner-entry]' ? blockEls : []), querySelector: (q) => (q === 'nav.sf-nav' ? nav : null), createElement: () => ({ setAttribute() {}, set href(v) { this._h = v; }, get href() { return this._h; } }) },
    localStorage: { getItem: (k) => (k === 'sparkfare_v13_plan' && plan !== undefined ? JSON.stringify(plan) : null) },
    sessionStorage: { getItem: (k) => store[k] || null, setItem: (k, v) => { store[k] = v; } },
    fetch: async (u) => { calls.push(u); return { ok: statusOk !== false, json: async () => ({ enabled }) }; },
    Date, JSON, Boolean,
  };
  vm.createContext(ctx); vm.runInContext(T44, ctx);
  return { blockEls, inserted, calls, settle: () => new Promise((r) => setTimeout(r, 5)) };
}

test('no saved plan and no entry block on the page: no request is made at all', async () => {
  const r = run({ plan: undefined, blocks: 0, enabled: true }); await r.settle();
  assert.equal(r.calls.length, 0);
});
test('planner off (status 404): blocks stay hidden and "My plan" is not added', async () => {
  const r = run({ plan: { made: true }, blocks: 2, statusOk: false }); await r.settle();
  assert.deepEqual(r.calls, ['/api/planner/status']);
  assert.ok(r.blockEls.every((b) => b.hidden === true)); assert.equal(r.inserted.length, 0);
});
test('planner on: blocks are shown, and "My plan" appears only for a browser with a saved plan', async () => {
  const a = run({ plan: { made: true }, blocks: 2, enabled: true }); await a.settle();
  assert.ok(a.blockEls.every((b) => b.hidden === false)); assert.equal(a.inserted.length, 1); assert.equal(a.inserted[0].href, '/start');
  const b = run({ plan: undefined, blocks: 1, enabled: true }); await b.settle();
  assert.equal(b.blockEls[0].hidden, false); assert.equal(b.inserted.length, 0);
  const c = run({ plan: { made: false }, blocks: 0, enabled: true }); await c.settle();
  assert.equal(c.calls.length, 0, 'an unfinished plan is not a plan');
});
test('the answer is remembered for ten minutes, and an expired one is asked again', async () => {
  const fresh = run({ plan: { made: true }, blocks: 1, cache: { enabled: true, t: Date.now() - 60000 } }); await fresh.settle();
  assert.equal(fresh.calls.length, 0); assert.equal(fresh.blockEls[0].hidden, false);
  const old = run({ plan: { made: true }, blocks: 1, enabled: false, cache: { enabled: true, t: Date.now() - 11 * 60000 } }); await old.settle();
  assert.equal(old.calls.length, 1);
});
test('the status route is 404 with the planner off; the start-only flag turns on `enabled` and nothing else (no saving, reminders, Home card or fare watch)', async () => {
  const get = (env) => worker.fetch(new Request('https://sparkfare.com/api/planner/status'), env, { waitUntil() {} });
  assert.equal((await get({})).status, 404);
  assert.equal((await get({ ENABLE_PLANNER_START: 'false' })).status, 404);
  const only = await (await get({ ENABLE_PLANNER_START: 'true', ENABLE_PLAN_REMINDERS: 'true', ENABLE_LEAVE_BY_PLAN: 'true', ENABLE_HOME_CARD: 'true', ENABLE_TRIP_FARE_WATCH: 'true' })).json();
  assert.deepEqual(only, { ok: true, enabled: true, passportCheck: false, plainLinks: false, resumeBar: false, returnSheet: false, saving: false, reminders: false, homeCard: false, fareWatch: false });
  const full = await (await get({ ENABLE_PLANNER_V11: 'true', ENABLE_PLAN_REMINDERS: 'true', ENABLE_LEAVE_BY_PLAN: 'true' })).json();
  assert.equal(full.reminders, true);
});
test('every entry page carries a hidden block linking to /start: /away-mode, /leave, /time-off and a route page', async () => {
  for (const f of ['away-mode.html', 'leave.html']) {
    const h = fs.readFileSync(f, 'utf8'); const i = h.indexOf('data-planner-entry');
    assert.ok(i > 0, f); assert.match(h.slice(i - 40, i + 40), /data-planner-entry hidden/); assert.match(h.slice(i, i + 900), /href="\/start"/); assert.match(h, /\/brand\/header\.js/);
  }
  const pto = renderTimeOffIndex({ appUrl: 'https://sparkfare.com', now: new Date('2026-12-09T12:00:00Z') });
  assert.match(pto, /data-planner-entry hidden[^>]*>[^<]*<a href="\/start">/);
  const src = fs.readFileSync('src/index.js', 'utf8');
  assert.match(src, /planner-entry" data-planner-entry hidden[^`]*href="\/start"/);
  assert.doesNotMatch(fs.readFileSync('away-mode.html', 'utf8') + fs.readFileSync('leave.html', 'utf8'), /\bbook\b/i);
});
