import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

import worker from '../src/index.js';
import { makeSqliteD1 } from './helpers/sqliteD1.js';
import {
  LEAVE_BY_RULES,
  PASSPORT_RULES,
  ALL_WATCHED_RULES,
  ETIAS_COUNTRIES,
  PASSPORT_URGENT_URL,
  checkPassport,
  stateDeptCountryUrl,
} from '../src/data/leaveByRules.js';
import { PLAN_STEPS, buildPlanSteps } from '../src/data/planSteps.js';
import { collectWatchUrls, runRuleWatcher, getRuleOverrides } from '../src/ruleWatcher.js';
import { S, D, setToday, resetState, save } from '../planner/state.js';
import { Q, ppCheckForState, entryLinesForState, ppHTML } from '../planner/questions.js';
import { stepsOut } from '../planner/steps.js';
import { tcard } from '../planner/render-checklist.js';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n');

const TODAY_DATE = D(2026, 11, 8); // 2026-12-08
const TODAY_ISO = '2026-12-08';

function withStubbedNetwork(fn, resendHandler = null) {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, opts = {}) => {
    const u = String(url);
    if (resendHandler && u.includes('resend.com')) {
      return resendHandler(u, opts);
    }
    throw new Error(`Unexpected real network call in test: ${u}`);
  };
  return Promise.resolve()
    .then(fn)
    .finally(() => {
      globalThis.fetch = originalFetch;
    });
}

test('T1.6 per-country checkPassport() verdicts in planner/questions.js replace flat 6-month rule', () => {
  setToday(TODAY_DATE);

  // Japan (stay): valid through back date (2027-04-11), NOT 6 months past return
  resetState({
    where: 'Tokyo',
    country: 'JP',
    abroad: true,
    home: 'SEA',
    leave: D(2027, 3, 1), // 2027-04-01
    nights: 10,           // back 2027-04-11
    pp: { m: 5, y: 2027 }, // 2027-05-01 >= 2027-04-11 -> fine! (flat 6m would wrongly say renew)
  });
  const jpFine = ppCheckForState(S);
  assert.equal(jpFine.ok, true);
  assert.equal(jpFine.result, 'fine');
  assert.equal(jpFine.requiredBy, '2027-04-11');
  const jpHtml = ppHTML(S);
  assert.match(jpHtml, /Fine for this trip\./);
  assert.match(jpHtml, /Valid for your whole stay\./);
  assert.match(jpHtml, /Passport must be valid for the entire stay\./);
  assert.match(jpHtml, /Checked on 2026-10-16\./);

  S.pp = { m: 4, y: 2027 }; // 2027-04-01 < 2027-04-11 -> renew
  assert.equal(ppCheckForState(S).result, 'renew');

  // Italy (departure, 3 months + 6 month recommendation)
  resetState({
    where: 'Rome',
    country: 'IT',
    abroad: true,
    home: 'BOS',
    leave: D(2027, 3, 1),
    nights: 10, // back 2027-04-11 -> requiredBy 2027-07-11
    pp: { m: 8, y: 2027 },
  });
  const itFine = ppCheckForState(S);
  assert.equal(itFine.result, 'fine');
  assert.equal(itFine.requiredBy, '2027-07-11');
  assert.match(ppHTML(S), /recommends 6 months of validity/);
  S.pp = { m: 7, y: 2027 };
  assert.equal(ppCheckForState(S).result, 'renew');

  // Indonesia (entry, 6 months from arrival date) + urgent past-due renewal link
  resetState({
    where: 'Bali',
    country: 'ID',
    abroad: true,
    home: 'LAX',
    leave: D(2027, 3, 1), // 2027-04-01 -> requiredBy 2027-10-01
    nights: 20,           // back 2027-04-21 (flat 6m from return would need 2027-10-21)
    pp: { m: 10, y: 2027 },
  });
  assert.equal(ppCheckForState(S).result, 'fine');

  // Leaving in 33 days (2027-01-10 from 2026-12-08) with expiring passport -> routine 6-week actByDate is pastDue
  resetState({
    where: 'Bali',
    country: 'ID',
    abroad: true,
    home: 'LAX',
    leave: D(2027, 0, 10), // 2027-01-10
    nights: 7,
    pp: { m: 2, y: 2027 },
  });
  const urgentHtml = ppHTML(S);
  assert.match(urgentHtml, /Renew before you go\./);
  assert.match(urgentHtml, /Suggested by 2026-11-29/);
  assert.match(urgentHtml, new RegExp(PASSPORT_URGENT_URL.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));

  // South Africa (30 days after departure) & Mexico (valid at entry)
  resetState({
    where: 'Cape Town',
    country: 'ZA',
    abroad: true,
    home: 'JFK',
    leave: D(2027, 3, 1),
    nights: 10, // back 2027-04-11 -> +30d = 2027-05-11
    pp: { m: 5, y: 2027 },
  });
  assert.equal(ppCheckForState(S).result, 'renew');
  S.pp = { m: 6, y: 2027 };
  assert.equal(ppCheckForState(S).result, 'fine');

  resetState({
    where: 'Tulum',
    country: 'MX',
    abroad: true,
    home: 'ORD',
    leave: D(2027, 3, 10),
    nights: 5,
    pp: { m: 4, y: 2027 },
  });
  assert.equal(ppCheckForState(S).result, 'renew');
  S.pp = { m: 5, y: 2027 };
  assert.equal(ppCheckForState(S).result, 'fine');

  // Egypt (held) & UK/France (unquoted in PASSPORT_RULES, linked to State Dept slug)
  resetState({
    where: 'Luxor',
    country: 'EG',
    abroad: true,
    home: 'JFK',
    leave: D(2027, 3, 1),
    nights: 7,
    pp: { m: 1, y: 2032 },
  });
  assert.equal(ppCheckForState(S).result, 'check');
  assert.match(ppHTML(S), /Check the official page\./);

  resetState({
    where: 'London',
    country: 'GB',
    abroad: true,
    home: 'BOS',
    leave: D(2027, 3, 1),
    nights: 7,
    pp: { m: 1, y: 2032 },
  });
  const gbChk = ppCheckForState(S);
  assert.equal(gbChk.result, 'check');
  assert.equal(gbChk.countryUrl, 'https://travel.state.gov/en/international-travel/travel-advisories/united-kingdom.html');
  assert.match(ppHTML(S), /united-kingdom\.html/);

  // Missing dates prompt
  resetState({ where: 'Tokyo', country: 'JP', abroad: true, home: 'SEA', pp: { m: 5, y: 2028 } });
  assert.match(ppHTML(S), /Add your dates and we'll check it against your trip/);

  // Keep papers card open when S.pp has month and year so verdict stays visible
  resetState({
    where: 'Tokyo',
    country: 'JP',
    abroad: true,
    home: 'SEA',
    leave: D(2027, 3, 1),
    nights: 10,
    w: { papers: 1 },
    said: { papers: 1 },
    ch: { papers: 'ok' },
    pp: { m: 5, y: 2027 },
  });
  const card = tcard('papers');
  assert.match(card, /Fine for this trip\./);
  assert.doesNotMatch(card, /^<div class="tk fd"/);
});

test('T1.6 uk-eta rule is sourced, watched by ruleWatcher on SQLite D1, and shown only for GB', async () => {
  await withStubbedNetwork(async () => {
    setToday(TODAY_DATE);

    const ukRule = LEAVE_BY_RULES.find((r) => r.id === 'uk-eta');
    assert.ok(ukRule, 'uk-eta present in LEAVE_BY_RULES');
    assert.equal(ukRule.officialUrl, 'https://www.gov.uk/eta');
    assert.equal(ukRule.sourceUrl, 'https://www.gov.uk/eta');
    assert.ok(ukRule.quote.length > 20);
    assert.match(ukRule.asOf, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(ALL_WATCHED_RULES.some((r) => r.id === 'uk-eta'));

    const ukStep = PLAN_STEPS.find((s) => s.id === 'uk-eta');
    assert.ok(ukStep, 'uk-eta present in PLAN_STEPS');
    assert.equal(ukStep.source.url, 'https://www.gov.uk/eta');

    const watchUrls = collectWatchUrls();
    assert.ok(watchUrls.has('https://www.gov.uk/eta'));
    assert.ok(watchUrls.get('https://www.gov.uk/eta').has('uk-eta'));

    // Planner checklist + stepsOut for London (GB) vs Paris (FR)
    resetState({ where: 'London', country: 'GB', abroad: true, home: 'BOS', leave: D(2027, 3, 1), nights: 7, made: true });
    const gbLines = entryLinesForState(S);
    assert.deepEqual(gbLines.map((l) => l.id), ['uk-eta']);
    const gbHtml = ppHTML(S);
    assert.match(gbHtml, /UK: you need an ETA before you fly/);
    assert.match(gbHtml, /href="https:\/\/www\.gov\.uk\/eta"/);
    assert.match(gbHtml, /Checked on 2026-12-08/);
    const gbSteps = stepsOut();
    const ukStepOut = gbSteps.find((s) => s.id === 'uk-eta');
    assert.ok(ukStepOut);
    assert.equal(ukStepOut.link[2], 'https://www.gov.uk/eta');

    // Run ruleWatcher on real SQLite D1: baseline then change GOV.UK ETA -> uk-eta becomes held
    const db = makeSqliteD1();
    const sent = [];
    const env = { DB: db, RESEND_API_KEY: 'test-key' };
    const longBody = 'GOV.UK electronic travel authorisation official text. '.repeat(20);
    const makeHtml = (txt) => `<html><body><main>${txt}</main></body></html>`;

    const originalFetch = globalThis.fetch;
    globalThis.fetch = async (url, opts = {}) => {
      if (String(url).includes('resend.com')) {
        sent.push(JSON.parse(opts.body));
        return new Response(JSON.stringify({ id: 'rw-1' }), { status: 200 });
      }
      throw new Error('Unexpected fetch: ' + url);
    };
    try {
      const fetchV1 = async () => new Response(makeHtml(longBody + 'v1'), { status: 200 });
      const s1 = await runRuleWatcher(env, {
        fetchImpl: fetchV1,
        now: () => new Date('2026-12-08T12:00:00Z'),
        sleep: async () => {},
      });
      assert.equal(s1.changed, 0);

      const fetchV2 = async (url) => {
        if (url === 'https://www.gov.uk/eta') {
          return new Response(makeHtml(longBody + 'updated fee or rule text'), { status: 200 });
        }
        return new Response(makeHtml(longBody + 'v1'), { status: 200 });
      };
      const s2 = await runRuleWatcher(env, {
        fetchImpl: fetchV2,
        now: () => new Date('2026-12-08T12:00:00Z'),
        sleep: async () => {},
      });
      assert.ok(s2.newlyHeld.includes('uk-eta'));
      assert.equal(sent.length, 1);

      const overrides = await getRuleOverrides(env);
      S.overrides = overrides;
      const heldHtml = ppHTML(S);
      assert.match(heldHtml, /This changed recently\. Check the official page:/);
      assert.doesNotMatch(heldHtml, /Checked on 2026-12-08/);
      const heldSteps = stepsOut();
      const heldUk = heldSteps.find((s) => s.id === 'uk-eta');
      assert.equal(heldUk.status, 'held');
      assert.equal(heldUk.actByDate, null);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});

test('T1.6 ETIAS routes through LEAVE_BY_RULES for all 30 ETIAS countries and hides elsewhere', () => {
  setToday(TODAY_DATE);
  assert.equal(ETIAS_COUNTRIES.length, 30);

  for (const code of ['FR', 'DE', 'NL', 'PT', 'CY', 'CH', 'IS']) {
    resetState({ where: code, country: code, abroad: true, home: 'JFK', leave: D(2027, 3, 1), nights: 7, made: true });
    const lines = entryLinesForState(S);
    assert.deepEqual(lines.map((l) => l.id), ['etias'], `Expected ETIAS for ${code}`);
    const html = ppHTML(S);
    assert.match(html, /Europe's ETIAS: not required yet/);
    assert.match(html, /https:\/\/travel-europe\.europa\.eu\/en\/etias/);
    assert.match(html, /Checked on 2026-10-16/);

    const st = stepsOut().find((s) => s.id === 'etias');
    assert.ok(st);
    assert.equal(st.status, 'not_yet_required');
    assert.equal(st.actByDate, null);
  }

  for (const [where, code] of [['Ireland', 'IE'], ['Japan', 'JP'], ['United Kingdom', 'GB']]) {
    resetState({ where, country: code, abroad: true, home: 'JFK', leave: D(2027, 3, 1), nights: 7, made: true });
    assert.ok(!entryLinesForState(S).some((l) => l.id === 'etias'), `No ETIAS for ${code}`);
  }
});

test('T1.6 visa topic is official-links only, and domestic or TLV origin hides passport/ETIAS/UK ETA', () => {
  setToday(TODAY_DATE);

  // Visa topic uses official State Department link and states no entry rule in Sparkfare copy
  resetState({ where: 'Japan', country: 'JP', abroad: true, home: 'JFK', leave: D(2027, 3, 1), nights: 10, ch: { visa: 'need' }, made: true });
  const vq = Q('visa', S);
  assert.equal(vq.o[0][4][2], stateDeptCountryUrl('JP'));
  assert.equal(vq.o[1][4][2], stateDeptCountryUrl('JP'));
  assert.equal(vq.o[2][4], undefined);
  const vStep = stepsOut().find((s) => s.id === 'visa-need');
  assert.ok(vStep);
  assert.equal(vStep.link[2], stateDeptCountryUrl('JP'));
  assert.doesNotMatch(vStep.why, /visa-free|90 days|e-?visa|required/i);

  // Domestic trip hides ppHTML, ppCheckForState, entryLinesForState, and entry/visa steps
  resetState({ where: 'Asheville', country: 'US', abroad: false, home: 'ATL', leave: D(2027, 3, 1), nights: 5, pp: { m: 1, y: 2027 }, made: true });
  assert.equal(ppCheckForState(S), null);
  assert.deepEqual(entryLinesForState(S), []);
  assert.equal(ppHTML(S), '');
  assert.ok(!stepsOut().some((s) => ['uk-eta', 'etias', 'visa-need', 'papers-renew'].includes(s.id)));

  // Tel Aviv origin hides ppHTML, ppCheckForState, uk-eta, etias, and US State Dept links
  for (const [where, country] of [['London', 'GB'], ['Paris', 'FR'], ['Bali', 'ID']]) {
    resetState({ where, country, abroad: true, home: 'TLV', leave: D(2027, 3, 1), nights: 7, ch: { visa: 'need', papers: 'ok' }, pp: { m: 5, y: 2027 }, made: true });
    assert.equal(ppCheckForState(S), null);
    assert.deepEqual(entryLinesForState(S), []);
    assert.equal(ppHTML(S), '');
    assert.equal(Q('visa', S).o[0][4], null);
    assert.equal(Q('papers', S).o[0][4], undefined);
    const tlvSteps = stepsOut();
    assert.ok(!tlvSteps.some((s) => s.id === 'uk-eta' || s.id === 'etias'));
    for (const s of tlvSteps) {
      assert.doesNotMatch(s.title || '', /travel\.state\.gov|State Department/i);
      assert.doesNotMatch(s.why || '', /travel\.state\.gov|State Department/i);
      if (s.link && s.link[2]) assert.doesNotMatch(s.link[2], /travel\.state\.gov/i);
    }
  }
});

test('T1.6 privacy, prototype-rule removal, dark gating, flags, and inline script parse', async () => {
  await withStubbedNetwork(async () => {
    // 1. save() never persists passport expiry (S.pp) to localStorage
    const store = new Map();
    const originalLS = globalThis.localStorage;
    globalThis.localStorage = {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => { store.set(k, v); },
      removeItem: (k) => { store.delete(k); },
    };
    try {
      resetState({ where: 'Tokyo', country: 'JP', abroad: true, home: 'SEA', pp: { m: 8, y: 2028 }, made: true });
      save();
      const raw = store.get('sparkfare_v13_plan');
      assert.ok(raw);
      const parsed = JSON.parse(raw);
      assert.equal('pp' in parsed, false, 'pp must never be saved to localStorage');
    } finally {
      if (originalLS === undefined) delete globalThis.localStorage;
      else globalThis.localStorage = originalLS;
    }

    // 2. Hardcoded UKW, SCH, ppNeed, and flat 6-month fallback string are gone from planner/
    const qSrc = read('planner/questions.js');
    const pSrc = read('planner/places.js');
    assert.doesNotMatch(pSrc, /\b(UKW|SCH)\b/);
    assert.doesNotMatch(qSrc, /\bppNeed\b/);
    assert.doesNotMatch(qSrc, /the rule many countries use/);
    assert.doesNotMatch(ppHTML({ where: 'Tokyo', country: 'JP', abroad: true, home: 'SEA', leave: D(2027, 3, 1), nights: 10 }), /In the real version/);
    assert.equal(PASSPORT_RULES.length, 34);

    // 3. wrangler.jsonc keeps flags off and Worker gates /start, /planner/*, /passport, /api/passport-check/status
    const cfg = read('wrangler.jsonc');
    assert.match(cfg, /"ENABLE_PLANNER_V11"\s*:\s*"false"/);
    assert.match(cfg, /"ENABLE_PASSPORT_CHECK"\s*:\s*"false"/);

    const ctx = { waitUntil: () => {} };
    const fakeAssets = {
      fetch: async (req) => {
        const p = new URL(req.url).pathname.replace(/^\/+/, '');
        if (fs.existsSync(path.join(ROOT, p))) {
          return new Response(fs.readFileSync(path.join(ROOT, p), 'utf8'), { status: 200 });
        }
        return new Response('Not found', { status: 404 });
      },
    };
    const offEnv = { ASSETS: fakeAssets, ENABLE_PLANNER_V11: 'false', ENABLE_PASSPORT_CHECK: 'false' };
    for (const p of ['/start', '/planner/questions.js', '/passport', '/api/passport-check/status']) {
      const res = await worker.fetch(new Request(`https://sparkfare.com${p}`), offEnv, ctx);
      assert.equal(res.status, 404, `${p} must stay 404 when flags are off`);
    }

    // 4. Inline scripts in start.html parse cleanly
    const html = read('start.html');
    const scriptRe = /<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi;
    let m;
    let count = 0;
    while ((m = scriptRe.exec(html))) {
      count++;
      new vm.Script(m[1], { filename: `start.html#inline-${count}` });
    }
  });
});
