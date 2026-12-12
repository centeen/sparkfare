import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import worker from '../src/index.js';
import { makeSqliteD1 } from './helpers/sqliteD1.js';
import {
  planEventMeta, PLANNER_CLIENT_EVENTS, CLIENT_PLAN_EVENTS, PLANNER_SOURCE, PLANNER_ENTRY_SOURCES, ASK_TONES,
} from '../src/planEvents.js';
import { isRegistered } from '../src/events/registry.js';
import { CANONICAL_TOPIC_IDS, ANSWER_TABLE } from '../src/data/planAnswers.js';
import { S, D, setToday, resetState } from '../planner/state.js';
import { planner, entrySource, planEventShape } from '../planner/events.js';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n');
const HUMAN = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36' };
setToday(D(2026, 11, 9));

const db = () => makeSqliteD1(['migrations/0000_base_schema.sql']);
const ctxOf = () => { const p = []; return { p, waitUntil: (x) => p.push(x) }; };
async function post(env, body, headers = HUMAN) {
  const ctx = ctxOf();
  const r = await worker.fetch(new Request('https://sparkfare.com/api/events', { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) }), env, ctx);
  await Promise.all(ctx.p);
  return r;
}
const rows = (d, type) => d.raw.prepare('SELECT * FROM events WHERE event_type = ?').all(type).map((r) => ({ ...r, meta: JSON.parse(r.meta || '{}') }));
const count = (d) => { try { return d.raw.prepare('SELECT COUNT(*) AS n FROM events').get().n; } catch { return 0; } };

test('five planner events are registered and listed as the only ones a browser may send to the planner', () => {
  assert.deepEqual(PLANNER_CLIENT_EVENTS, ['planner_start', 'planner_question', 'planner_plan', 'planner_ask', 'planner_print']);
  PLANNER_CLIENT_EVENTS.forEach((n) => assert.ok(isRegistered(n), n));
  assert.equal(PLANNER_SOURCE, 'planner');
  PLANNER_CLIENT_EVENTS.forEach((n) => assert.ok(!CLIENT_PLAN_EVENTS.includes(n)));
});

test('shapes: planner_start takes a token and nothing else', () => {
  assert.deepEqual(planEventMeta('planner_start', { src: 'home', date: '2026-12-20', note: 'x' }), { src: 'home' });
  assert.deepEqual(planEventMeta('planner_start', { src: 'https://evil.example/?e=a@b.co' }), { src: 'other' });
  assert.deepEqual(planEventMeta('planner_start', null), { src: 'other' });
  PLANNER_ENTRY_SOURCES.forEach((s) => assert.equal(planEventMeta('planner_start', { src: s }).src, s));
});

test('shapes: planner_question takes only a worry and an answer from the fixed table', () => {
  assert.deepEqual(planEventMeta('planner_question', { worry: 'pet', answer: ANSWER_TABLE.pet[0], name: 'Miso', date: '2026-12-20' }), { worry: 'pet', answer: ANSWER_TABLE.pet[0] });
  for (const topic of CANONICAL_TOPIC_IDS) for (const a of ANSWER_TABLE[topic]) assert.ok(planEventMeta('planner_question', { worry: topic, answer: a }), `${topic}/${a}`);
  for (const bad of [
    { worry: 'pet', answer: 'my own words' }, { worry: 'pet', answer: '' }, { worry: 'Miso', answer: 'ok' }, { worry: '__proto__', answer: 'ok' },
    { worry: 'pet' }, { answer: 'ok' }, { worry: ['pet'], answer: 'ok' }, { worry: 'pet', answer: { a: 1 } },
  ]) assert.equal(planEventMeta('planner_question', bad), null, JSON.stringify(bad));
  assert.equal(planEventMeta('planner_question', undefined), null);
});

test('shapes: planner_plan is a bucket, a country code, a count and a flag, with the count clamped and domestic carrying no country', () => {
  assert.deepEqual(planEventMeta('planner_plan', { trip_length_bucket: '7-10', country: 'JP', worries_count: 5, abroad: true, where: 'Tokyo', leave: '2026-12-20', email: 'a@b.co' }),
    { trip_length_bucket: '7-10', country: 'JP', worries_count: 5, abroad: true });
  assert.deepEqual(planEventMeta('planner_plan', { trip_length_bucket: '30_plus', country: 'ZZ', worries_count: 99, abroad: true }),
    { trip_length_bucket: '30_plus', country: null, worries_count: CANONICAL_TOPIC_IDS.length, abroad: true });
  assert.deepEqual(planEventMeta('planner_plan', { trip_length_bucket: 'a week', country: 'JP', worries_count: -3, abroad: false }),
    { trip_length_bucket: null, country: null, worries_count: 0, abroad: false });
  assert.deepEqual(planEventMeta('planner_plan', { country: 'JP', worries_count: 'many', abroad: 'yes' }), { trip_length_bucket: null, country: null, worries_count: null, abroad: false });
});

test('shapes: planner_ask is a worry and a tone; planner_print is empty', () => {
  assert.deepEqual(planEventMeta('planner_ask', { worry: 'pet', tone: 'warm', message: 'Hi Maria', helper: 'Maria' }), { worry: 'pet', tone: 'warm' });
  ASK_TONES.forEach((t) => assert.ok(planEventMeta('planner_ask', { worry: 'house', tone: t })));
  assert.equal(planEventMeta('planner_ask', { worry: 'pet', tone: 'rude' }), null);
  assert.equal(planEventMeta('planner_ask', { worry: 'nobody', tone: 'warm' }), null);
  assert.deepEqual(planEventMeta('planner_print', { anything: 'at all' }), {});
});

test('POST /api/events: flag off logs none of them and tells the caller nothing', async () => {
  for (const flag of [undefined, 'false', 'TRUE', '1']) {
    const d = db();
    const env = { DB: d, ...(flag === undefined ? {} : { ENABLE_PLANNER_V11: flag }), ENABLE_LEAVE_BY_PLAN: 'true' };
    for (const t of PLANNER_CLIENT_EVENTS) await post(env, { event_type: t, meta: { src: 'home', worry: 'pet', answer: ANSWER_TABLE.pet[0], tone: 'warm', country: 'JP', abroad: true } });
    const n = (() => { try { return d.raw.prepare("SELECT COUNT(*) AS n FROM events WHERE event_type LIKE 'planner_%'").get().n; } catch { return 0; } })();
    assert.equal(n, 0, String(flag));
  }
});

test('POST /api/events: flag on logs fixed shapes with source "planner", the visitor class, and no identity columns', async () => {
  const d = db();
  const env = { DB: d, ENABLE_PLANNER_V11: 'true' };
  const dirty = { trip_length_bucket: '7-10', country: 'JP', worries_count: 4, abroad: true, departureDate: '2026-12-20', where: 'Tokyo', helper: 'Maria', text: 'we leave on the 20th' };
  const r = await post(env, { event_type: 'planner_plan', user_id: 'u1', origin: 'JFK', route: '/start?x', sub_id: 'zzz', partner: 'p', meta: dirty });
  assert.equal(r.status, 200);
  await post(env, { event_type: 'planner_start', meta: { src: 'check' } });
  await post(env, { event_type: 'planner_question', meta: { worry: 'pet', answer: ANSWER_TABLE.pet[0] } });
  await post(env, { event_type: 'planner_ask', meta: { worry: 'pet', tone: 'short' } });
  await post(env, { event_type: 'planner_print', meta: {} });
  const plan = rows(d, 'planner_plan');
  assert.equal(plan.length, 1);
  assert.equal(plan[0].source, PLANNER_SOURCE);
  assert.deepEqual(plan[0].meta, { trip_length_bucket: '7-10', country: 'JP', worries_count: 4, abroad: true, ua_class: 'human' });
  for (const col of ['user_id', 'anon_id', 'origin', 'route', 'partner', 'sub_id']) assert.equal(plan[0][col], null, `${col} is never taken from the request`);
  assert.doesNotMatch(JSON.stringify(plan[0]), /2026-12-20|Tokyo|Maria|20th/);
  assert.deepEqual(rows(d, 'planner_start')[0].meta, { src: 'check', ua_class: 'human' });
  assert.deepEqual(rows(d, 'planner_question')[0].meta, { worry: 'pet', answer: ANSWER_TABLE.pet[0], ua_class: 'human' });
  assert.deepEqual(rows(d, 'planner_ask')[0].meta, { worry: 'pet', tone: 'short', ua_class: 'human' });
  assert.deepEqual(rows(d, 'planner_print')[0].meta, { ua_class: 'human' });
});

test('POST /api/events: an event that does not fit answers 200 and is not logged; a bot is tagged, not dropped', async () => {
  const d = db();
  const env = { DB: d, ENABLE_PLANNER_V11: 'true' };
  const r = await post(env, { event_type: 'planner_question', meta: { worry: 'pet', answer: 'free text from the visitor' } });
  assert.equal(r.status, 200);
  await post(env, { event_type: 'planner_ask', meta: { worry: 'pet', tone: 'rude' } });
  assert.equal(count(d), 0);
  await post(env, { event_type: 'planner_print', meta: {} }, { 'User-Agent': 'Googlebot/2.1 (+http://www.google.com/bot.html)' });
  assert.equal(rows(d, 'planner_print')[0].meta.ua_class, 'bot');
});

test('the browser: entry source is a token, the plan shape holds no text, and a send failure never throws', async () => {
  assert.equal(entrySource('', 'sparkfare.com'), 'direct');
  assert.equal(entrySource('https://sparkfare.com/', 'sparkfare.com'), 'home');
  assert.equal(entrySource('https://sparkfare.com/away-mode', 'sparkfare.com'), 'away-mode');
  assert.equal(entrySource('https://sparkfare.com/flight/JFK/Bali', 'sparkfare.com'), 'route');
  assert.equal(entrySource('https://sparkfare.com/check?from=a@b.co', 'sparkfare.com'), 'check');
  assert.equal(entrySource('https://sparkfare.com/time-off/jfk', 'sparkfare.com'), 'time-off');
  assert.equal(entrySource('https://sparkfare.com/blog/x', 'sparkfare.com'), 'other');
  assert.equal(entrySource('https://google.com/search?q=my+name', 'sparkfare.com'), 'other');
  assert.equal(entrySource('not a url', 'sparkfare.com'), 'other');

  resetState(); setToday(D(2026, 11, 9));
  S.where = 'Lisbon'; S.abroad = true; S.country = 'PT'; S.leave = D(2027, 2, 9); S.nights = 7;
  S.helper = { pet: 'Maria' }; S.pet = { name: 'Miso', kind: 'cat', kinds: ['cat'] }; S.text = 'we leave on the 9th of March, my email is a@b.co';
  S.w = { pet: true, mail: true, house: false };
  const shape = planEventShape();
  assert.deepEqual(shape, { trip_length_bucket: '7-10', country: 'PT', worries_count: 2, abroad: true });
  S.abroad = false;
  assert.equal(planEventShape().country, null);

  const sent = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = (url, opts) => { sent.push([String(url), JSON.parse(opts.body)]); return Promise.reject(new Error('offline')); };
  try {
    S.abroad = true;
    planner.start(); planner.question('pet', ANSWER_TABLE.pet[0]); planner.plan(); planner.ask('pet', 'warm'); planner.print();
    await new Promise((r) => setTimeout(r, 10));
  } finally { globalThis.fetch = realFetch; }
  assert.deepEqual(sent.map((s) => s[1].event_type), PLANNER_CLIENT_EVENTS);
  assert.ok(sent.every((s) => s[0] === '/api/events'));
  assert.doesNotMatch(JSON.stringify(sent), /Maria|Miso|Lisbon|2027|9th|a@b\.co|2026/);
  // and every body is accepted as-is by the Worker's own validation
  sent.forEach(([, b]) => assert.notEqual(planEventMeta(b.event_type, b.meta), null, b.event_type));
});

test('the planner calls each event from the right place, and nowhere else sends anything', () => {
  const m = read('planner/main.js');
  assert.match(m, /planner\.start\(\)/);
  assert.match(m, /planner\.question\(id, k\)/);
  assert.match(m, /go\('plan'\);\s*planner\.plan\(\)/);
  assert.equal((m.match(/planner\.ask\(/g) || []).length, 2, 'copy and send both count');
  assert.match(m, /case 'do-print':[^\n]*\n(?:[^\n]*openGate[^\n]*\n)?\s*doPrint\(\)/);
  assert.match(m, /function doPrint\(\) \{\s*planner\.print\(\)/);
  assert.doesNotMatch(m, /\/api\/events/);
  const e = read('planner/events.js');
  assert.equal((e.match(/fetch\(/g) || []).length, 1);
  assert.doesNotMatch(e, /localStorage|sessionStorage|sendBeacon|document\.cookie/);
});

test('worker: still dark (real SQLite D1, stubbed network)', async () => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (u) => { throw new Error('unexpected network call: ' + u); };
  try {
    const env = { DB: makeSqliteD1(['migrations/0000_base_schema.sql']), ENABLE_PLANNER_V11: 'false', ASSETS: { fetch: async () => new Response('asset', { status: 200 }) } };
    for (const p of ['/start', '/planner/events.js', '/api/planner/status']) {
      const r = await worker.fetch(new Request('https://sparkfare.com' + p), env, { waitUntil() {} });
      assert.equal(r.status, 404, p);
    }
  } finally { globalThis.fetch = realFetch; }
});
