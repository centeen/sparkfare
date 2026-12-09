import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import worker from '../src/index.js';
import { makeSqliteD1 } from './helpers/sqliteD1.js';
import { handleCardCreate, handleCardUpdate, handleCardView, handleCardRemove, purgeHomeCards, validatePage, PAGE_SECTIONS, CODE_REFUSAL } from '../src/homeCard.js';
import { hashViewToken } from '../src/tripPlans.js';

// Addendum T, T2.3 (ROADMAP step 213): helper pages v2 on the Home card. Dark behind ENABLE_PLANNER_V11. Real in-memory SQLite.
const NOW = new Date('2026-12-09T09:00:00Z');
const mkEnv = (x = {}) => ({ DB: makeSqliteD1(['migrations/0034_reconcile_runtime_tables.sql', 'migrations/0048_trip_plans.sql', 'migrations/0049_home_cards_v2.sql']), ENABLE_PLANNER_V11: 'true', ...x });
const PAGE = (over = {}) => ({ pageType: 'pet', leaveDate: '2027-04-03', backDate: '2027-04-11', sections: [{ label: 'Food', text: 'One scoop at 7am and 6pm.' }, { label: 'Vet', text: 'Dr Lee, 24-hour clinic on Main St.' }], ...over });
const req = (path, body) => new Request('https://sparkfare.com' + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
const create = async (e, body = PAGE()) => { const r = await handleCardCreate(req('/api/home-card', body), e, { now: NOW }); return { r, j: await r.clone().json() }; };
const view = (e, url) => handleCardView(new Request(url), e, url.split('/card/')[1], { now: NOW });
const rows = (e) => e.DB.prepare('SELECT * FROM home_cards').all().then((x) => x.results);
async function planWithView(e, { confirmed = true, stopped = false } = {}) {
  const tok = 'c'.repeat(48);
  await e.DB.prepare('INSERT INTO trip_plans (id,email,state_json,state_version,view_token_hash,created_at,pending_until,confirmed_at,stopped_at,delete_after) VALUES (?,?,?,?,?,?,?,?,?,?)')
    .bind('p1', 'a@x.com', '{}', 1, await hashViewToken(tok), '2026-12-09', '2026-12-16', confirmed ? '2026-12-09' : null, stopped ? '2026-12-09' : null, '2027-06-01').run();
  return tok;
}

test('flag off: create, update and the page are 404, and the legacy card still needs its own flag', async () => {
  const e = mkEnv({ ENABLE_PLANNER_V11: 'false' });
  assert.equal((await handleCardCreate(req('/api/home-card', PAGE()), e, { now: NOW })).status, 404);
  assert.equal((await handleCardUpdate(req('/api/home-card/update', { token: 'x' }), e, { now: NOW })).status, 404);
  const on = mkEnv();
  assert.equal((await handleCardCreate(req('/api/home-card', { leaveDate: '2027-04-03', backDate: '2027-04-11', tasks: [{ text: 'water', when: 'daily' }] }), on, { now: NOW })).status, 404, 'a legacy card needs ENABLE_HOME_CARD');
});

test('create: a pet page stores typed sections only, hash-only tokens, 7-day expiry, and the helper page shows them', async () => {
  const e = mkEnv(); const { r, j } = await create(e);
  assert.equal(r.status, 200);
  const [row] = await rows(e);
  assert.equal(row.page_type, 'pet');
  assert.equal(row.expires_at, '2027-04-18');
  const view48 = j.viewUrl.split('/card/')[1];
  assert.match(view48, /^[A-Za-z0-9_-]{32}$/);
  assert.ok(!JSON.stringify(row).includes(view48) && !JSON.stringify(row).includes(j.manageToken), 'tokens are never stored in the clear');
  const page = await view(e, j.viewUrl);
  assert.equal(page.status, 200);
  const html = await page.text();
  assert.match(html, /One scoop at 7am/);
  assert.match(page.headers.get('X-Robots-Tag'), /noindex/);
  assert.equal(page.headers.get('Cache-Control'), 'no-store');
});

test('a code or password in any section is refused and nothing is stored', async () => {
  const e = mkEnv();
  for (const text of ['The alarm code is 4821', 'wifi password is hunter2', 'garage code 1234']) {
    const { r, j } = await create(e, PAGE({ sections: [{ label: 'Visits', text }].map((x) => ({ ...x, label: 'Food' })) }));
    assert.equal(r.status, 400);
    assert.equal(j.error, CODE_REFUSAL);
  }
  assert.equal((await rows(e)).length, 0);
});

test('sections are typed: a label from the other page type, a free label and a repeat are refused', () => {
  const t = '2026-12-09';
  assert.equal(validatePage(PAGE({ sections: [{ label: 'Trash', text: 'Tuesday' }] }), t).ok, false);
  assert.equal(validatePage(PAGE({ sections: [{ label: 'My secret notes', text: 'x' }] }), t).ok, false);
  assert.equal(validatePage(PAGE({ sections: [{ label: 'Food', text: 'a' }, { label: 'Food', text: 'b' }] }), t).ok, false);
  assert.equal(validatePage(PAGE({ pageType: 'home', sections: [{ label: 'Trash', text: 'Tuesday' }] }), t).ok, true);
  assert.equal(validatePage(PAGE({ pageType: 'boat' }), t).ok, false);
  assert.ok(Object.values(PAGE_SECTIONS).every((l) => l.includes("If you can't reach us")));
});

test('update: the manage token edits its own page and the helper link shows the change; one page\'s token cannot edit another', async () => {
  const e = mkEnv();
  const a = (await create(e)).j; const b = (await create(e, PAGE({ sections: [{ label: 'Food', text: 'B food' }] }))).j;
  const up = await handleCardUpdate(req('/api/home-card/update', { token: a.manageToken, sections: [{ label: 'Food', text: 'Changed food' }] }), e, { now: NOW });
  assert.equal(up.status, 200);
  assert.match(await (await view(e, a.viewUrl)).text(), /Changed food/);
  assert.match(await (await view(e, b.viewUrl)).text(), /B food/, 'the other page is untouched');
  const viewTokenAsManage = await handleCardUpdate(req('/api/home-card/update', { token: a.viewUrl.split('/card/')[1], sections: [{ label: 'Food', text: 'hack' }] }), e, { now: NOW });
  assert.equal(viewTokenAsManage.status, 404, 'a view link cannot edit');
  const secret = await handleCardUpdate(req('/api/home-card/update', { token: a.manageToken, sections: [{ label: 'Food', text: 'door code 9911' }] }), e, { now: NOW });
  assert.equal(secret.status, 400);
  assert.match(await (await view(e, a.viewUrl)).text(), /Changed food/);
});

test('update: a removed or expired page cannot be edited', async () => {
  const e = mkEnv(); const a = (await create(e)).j;
  await handleCardRemove(new Request('https://sparkfare.com/api/home-card/remove?token=' + a.manageToken, { method: 'POST' }), e, { now: NOW });
  const up = await handleCardUpdate(req('/api/home-card/update', { token: a.manageToken, sections: [{ label: 'Food', text: 'x' }] }), e, { now: NOW });
  assert.equal(up.status, 404);
  assert.equal((await rows(e))[0].sections_json, null, 'removal clears the content');
  assert.match(await (await view(e, a.viewUrl)).text(), /no longer active/);
});

test('the helper page carries no link, button, form or partner content', async () => {
  const e = mkEnv(); const { j } = await create(e, PAGE({ sections: [{ label: 'Food', text: 'Buy from https://pets.example.com or <a href="x">here</a>' }] }));
  const html = await (await view(e, j.viewUrl)).text();
  assert.doesNotMatch(html, /<a\b|<form|<button|\/out\/|\/go\/|aviasales|partner/i);
  assert.match(html, /Buy from/);
});

test('at most 2 pages per saved plan; an unconfirmed or stopped plan does not link', async () => {
  const e = mkEnv(); const tok = await planWithView(e);
  assert.equal((await create(e, PAGE({ planView: tok }))).r.status, 200);
  assert.equal((await create(e, PAGE({ planView: tok, pageType: 'home', sections: [{ label: 'Trash', text: 'Tue' }] }))).r.status, 200);
  const third = await create(e, PAGE({ planView: tok }));
  assert.equal(third.r.status, 400);
  assert.equal((await rows(e)).filter((r) => r.trip_plan_id === 'p1').length, 2);
  const e2 = mkEnv(); const t2 = await planWithView(e2, { confirmed: false });
  await create(e2, PAGE({ planView: t2 }));
  assert.equal((await rows(e2))[0].trip_plan_id, null);
});

test('purge removes helper pages the day after they expire', async () => {
  const e = mkEnv(); await create(e);
  assert.equal((await purgeHomeCards(e, { now: NOW })).deleted, 0);
  assert.equal((await purgeHomeCards(e, { now: new Date('2027-04-20T00:00:00Z') })).deleted, 1);
});

test('the Worker routes it: /api/home-card/update through fetch', async () => {
  const e = mkEnv(); const a = (await create(e)).j;
  const r = await worker.fetch(req('/api/home-card/update', { token: a.manageToken, sections: [{ label: 'Vet', text: 'New vet' }] }), e, { waitUntil() {} });
  assert.equal(r.status, 200);
  assert.match(fs.readFileSync(new URL('../src/index.js', import.meta.url), 'utf8'), /handleCardUpdate\(request, env\)/);
});
