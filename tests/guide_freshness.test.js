// G179: monthly country guide freshness check. Reports stale facts and failing official links by email; never edits copy.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { checkGuideFreshness, runGuideFreshness, renderGuideFreshness, guideLinks, probeLink, isFirstTuesday } from '../src/guideFreshness.js';
import { COUNTRY_GUIDES } from '../src/data/countryGuides.js';
import worker from '../src/index.js';

const base = JSON.parse(fs.readFileSync(new URL('./fixtures/country_guide_sample.json', import.meta.url)));
const guide = (patch = {}) => ({ ...structuredClone(base), status: 'approved', ...patch });
const respond = (map) => async (url) => { const s = map[url] ?? 200; if (s === 'throw') throw new Error('boom'); return new Response('x', { status: s }); };

test('isFirstTuesday: only a Tuesday in the first seven days of the month', () => {
  assert.equal(isFirstTuesday(new Date('2026-12-01T09:00:00Z')), true);   // Tuesday the 1st
  assert.equal(isFirstTuesday(new Date('2026-12-08T09:00:00Z')), false);  // second Tuesday
  assert.equal(isFirstTuesday(new Date('2026-12-02T09:00:00Z')), false);  // Wednesday
  assert.equal(isFirstTuesday(new Date('2027-01-05T09:00:00Z')), true);
});

test('guideLinks lists each official and source link once, only for approved guides', () => {
  const links = guideLinks({ a: guide(), b: guide({ status: 'pending_review' }) });
  assert.ok(links.length > 5);
  assert.equal(new Set(links.map((l) => l.url)).size, links.length);
  assert.ok(links.every((l) => l.slugs.every((s) => s === 'a')));
});

test('probeLink: 2xx and redirects are ok, bot blocks are cannot_check, 404 410 5xx and network errors are broken', async () => {
  const f = respond({ 'https://x/200': 200, 'https://x/403': 403, 'https://x/406': 406, 'https://x/429': 429, 'https://x/404': 404, 'https://x/410': 410, 'https://x/500': 500, 'https://x/throw': 'throw' });
  const st = async (p) => (await probeLink('https://x/' + p, f)).state;
  assert.equal(await st('200'), 'ok');
  for (const p of ['403', '406', '429']) assert.equal(await st(p), 'cannot_check', p);
  for (const p of ['404', '410', '500', 'throw']) assert.equal(await st(p), 'broken', p);
});

test('stale facts are listed; fresh ones and pending guides are not', async () => {
  const g = guide(); g.sections.money.facts[0].asOf = '2026-04-01';
  const r = await checkGuideFreshness({}, { guides: { a: g, p: guide({ status: 'pending_review' }) }, now: new Date('2026-12-01T09:00:00Z'), fetchImpl: respond({}) });
  assert.equal(r.guides, 1);
  assert.deepEqual(r.stale.map((s) => `${s.slug}/${s.section}`), ['a/money']);
});

test('a failing link is reported with the guides that use it; a bot-blocked link is only counted as not checkable', async () => {
  const g = guide(); const bad = g.sections.money.facts[0].officialUrl; const blocked = g.sections.power.facts[0].officialUrl;
  const r = await checkGuideFreshness({}, { guides: { a: g }, now: new Date('2026-11-29T09:00:00Z'), fetchImpl: respond({ [bad]: 404, [blocked]: 403 }) });
  assert.deepEqual(r.broken.map((b) => [b.url, b.status, b.slugs.join()]), [[bad, 404, 'a']]);
  assert.ok(r.cannotCheck.some((c) => c.url === blocked));
});

test('the real registry has no stale facts the week it was written, and the report says what to do', async () => {
  const r = await checkGuideFreshness({}, { guides: COUNTRY_GUIDES, now: new Date('2026-11-30T09:00:00Z'), fetchImpl: respond({}) });
  assert.equal(r.staleCount, 0); // fixed clock on purpose: facts are dated 2026-10-16 and 2026-11-29
  assert.ok(r.guides >= 10);
  assert.match(renderGuideFreshness(r).text, /Nothing was changed/);
});

function envWithDb(rows = []) {
  const inserted = [];
  return { inserted, env: { ENABLE_COUNTRY_GUIDES: 'true', DB: { prepare: (sql) => ({ bind: (...a) => ({
    first: async () => ({ n: rows.some((r) => sql.includes('SELECT') && r === a[0]) ? 1 : 0 }),
    run: async () => { inserted.push(a); return {}; } }) }) } } };
}

test('email is sent only when something needs attention, and the check is recorded once per month', async () => {
  const sent = [];
  const send = async (_e, m) => { sent.push(m); return { ok: true, mocked: false }; };
  const g = guide(); g.sections.money.facts[0].asOf = '2026-01-01';
  const { env, inserted } = envWithDb();
  const stale = await runGuideFreshness(env, { guides: { a: g }, now: new Date('2026-12-01T09:00:00Z'), fetchImpl: respond({}), send });
  assert.equal(stale.sent, true); assert.equal(sent.length, 1); assert.match(sent[0].subject, /1 stale fact/); assert.equal(inserted.length, 1);
  const clean = await runGuideFreshness(env, { guides: { a: guide() }, now: new Date('2026-12-01T09:00:00Z'), fetchImpl: respond({}), send });
  assert.equal(clean.sent, false); assert.equal(sent.length, 1, 'a clean month sends nothing'); assert.equal(inserted.length, 2, 'but is still recorded');
});

test('already checked this month: nothing runs; flag off: nothing runs; dry run records and sends nothing', async () => {
  const send = async () => { throw new Error('must not send'); };
  const { env, inserted } = envWithDb(['2026-12']);
  assert.equal((await runGuideFreshness(env, { guides: { a: guide() }, now: new Date('2026-12-01T09:00:00Z'), fetchImpl: respond({}), send })).reason, 'already checked for 2026-12');
  assert.equal((await runGuideFreshness({ ...env, ENABLE_COUNTRY_GUIDES: 'false' }, { guides: { a: guide() }, send })).ran, false);
  const g = guide(); g.sections.money.facts[0].asOf = '2026-01-01';
  const dry = await runGuideFreshness(envWithDb().env, { guides: { a: g }, now: new Date('2026-12-01T09:00:00Z'), fetchImpl: respond({}), send, dryRun: true });
  assert.equal(dry.dryRun, true); assert.equal(inserted.length, 0);
});

test('it never changes a guide', async () => {
  const g = guide(); g.sections.money.facts[0].asOf = '2026-01-01';
  const before = JSON.stringify(g);
  await runGuideFreshness(envWithDb().env, { guides: { a: g }, now: new Date('2026-12-01T09:00:00Z'), fetchImpl: respond({}), send: async () => ({ ok: true }) });
  assert.equal(JSON.stringify(g), before);
});

test('POST /api/check-country-guides is admin only and dry runs report without emailing', async () => {
  const env = { ADMIN_SECRET: 's3cret', ENABLE_COUNTRY_GUIDES: 'true' };
  const orig = globalThis.fetch; globalThis.fetch = async () => new Response('x', { status: 200 });
  try {
    const no = await worker.fetch(new Request('https://sparkfare.com/api/check-country-guides', { method: 'POST' }), env, { waitUntil() {} });
    assert.equal(no.status, 401);
    const yes = await worker.fetch(new Request('https://sparkfare.com/api/check-country-guides?dry=1', { method: 'POST', headers: { Authorization: 'Bearer s3cret' } }), env, { waitUntil() {} });
    assert.equal(yes.status, 200);
    const body = await yes.json();
    assert.equal(body.dryRun, true); assert.ok(body.guides >= 10); assert.equal(typeof body.staleCount, 'number');
  } finally { globalThis.fetch = orig; }
});

test('the scheduled weekly trigger runs the check, failure-isolated, on first Tuesdays only', () => {
  const src = fs.readFileSync(new URL('../src/index.js', import.meta.url), 'utf8');
  assert.match(src, /if \(isFirstTuesday\(new Date\(\)\)\) await runCountryGuideFreshness\(env\);/);
  assert.match(src, /Scheduled country guide freshness check failed/);
});
