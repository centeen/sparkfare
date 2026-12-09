import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

import worker from '../src/index.js';
import { makeSqliteD1 } from './helpers/sqliteD1.js';
import { LEAVE_BY_RULES } from '../src/data/leaveByRules.js';
import {
  LATE_PLAN_DAYS,
  FASTEST_ROUTE_LINE,
  PASSPORT_URGENT_URL,
  ETIAS_COUNTRIES,
  ADVICE_ALLOWLIST,
  PLAN_STEPS,
  buildPlanSteps,
  validatePlanSteps,
  daysBetweenIso,
  addDaysIso,
} from '../src/data/planSteps.js';
import { S, D, setToday, resetState } from '../planner/state.js';
import { stepsOut, phase, dLabel, railDate, railGroup } from '../planner/steps.js';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n');

const TODAY = '2026-12-07';
const DEP_FAR = '2027-04-01';

// Concrete trigger cases ensuring every single step in PLAN_STEPS is exercised.
const TRIGGER_CASES = [
  // Legacy passport-check + entry rules + STEP + IDP
  {
    destination: 'Thailand',
    country: 'TH',
    abroad: true,
    departureDate: DEP_FAR,
    nights: 10,
    mode: 'plane',
    worries: { papers: true, pet: true, house: true, mail: true, flights: true },
    answers: { driving: 'yes', mail: 'hold', house: 'known', pet: 'known', papers: 'renew' },
    helpers: { pet: 'your sister', house: 'Bob' },
    extras: ['bags', 'sump', 'rx', 'pool', 'hoa', 'pkg', 'pipes', 'ac'],
    includeLegacyLeaveBy: true,
  },
  {
    destination: 'Sydney, Australia',
    country: 'AU',
    abroad: true,
    departureDate: DEP_FAR,
    nights: 14,
    mode: 'plane',
    worries: { house: true },
    answers: { papers: 'unsure', house: 'police', pet: 'paid', money: 'wise', getting: 'park', phone: 'esim', plants: 'self' },
    extras: ['mow'],
    lawn: true,
    coldHome: true,
    hotHome: true,
    policeProgram: { c: 'Salem, OR', lim: ['City residents only'], lead: 14 },
  },
  {
    destination: 'Rio de Janeiro, Brazil',
    country: 'BR',
    abroad: true,
    departureDate: DEP_FAR,
    nights: 35,
    mode: 'plane',
    answers: { papers: 'ok', visa: 'need', mail: 'scan', house: 'check', pet: 'usual', money: 'usual', getting: 'pick', car: 'garage' },
    helpers: { pet: 'Alex' },
  },
  {
    destination: 'Bali, Indonesia',
    country: 'ID',
    abroad: true,
    departureDate: DEP_FAR,
    nights: 16,
    mode: 'plane',
    answers: { visa: 'checked', house: 'nobody', pet: 'board', mail: 'grab', getting: 'ride', security: 'alarm', pool: 'service' },
    helpers: { pet: 'Maya' },
  },
  {
    destination: 'Lisbon, Portugal',
    country: 'PT',
    abroad: true,
    departureDate: DEP_FAR,
    nights: 10,
    mode: 'plane',
    answers: { visa: 'applied', pet: 'with', house: 'find', getting: 'drop', security: 'lights', pool: 'someone', car: 'drive', plants: 'grab' },
    helpers: { house: 'Sam' },
    extras: ['mow'],
  },
  {
    destination: 'Asheville',
    country: 'US',
    abroad: false,
    departureDate: DEP_FAR,
    nights: 5,
    mode: 'car',
    answers: { papers: 'kid', house: 'paid', money: 'bills', getting: 'chk', pool: 'self' },
  },
  {
    destination: 'Chicago',
    country: 'US',
    abroad: false,
    departureDate: DEP_FAR,
    nights: 5,
    mode: 'bus',
    answers: { getting: 'need' },
  },
  {
    destination: 'London',
    country: 'GB',
    abroad: true,
    departureDate: DEP_FAR,
    nights: 7,
    mode: 'plane',
    answers: { visa: 'need', papers: 'ok' },
  },
  {
    destination: 'Tokyo, Japan',
    country: 'JP',
    abroad: true,
    departureDate: DEP_FAR,
    nights: 10,
    mode: 'plane',
    worries: { papers: true, pet: true, house: true, mail: true },
    answers: {},
    extras: ['mow'],
  },
  {
    destination: 'London',
    country: 'GB',
    abroad: true,
    departureDate: DEP_FAR,
    nights: 7,
    mode: 'plane',
    answers: { visa: 'need', papers: 'ok' },
  },
  {
    destination: 'Tokyo, Japan',
    country: 'JP',
    abroad: true,
    departureDate: DEP_FAR,
    nights: 10,
    mode: 'plane',
    answers: { mail: 'grab', house: 'known' },
    helpers: { house: 'Sam' },
  },
];

test('table test: every step in PLAN_STEPS is valid and triggered by concrete inputs', () => {
  assert.deepEqual(validatePlanSteps(PLAN_STEPS, ADVICE_ALLOWLIST), []);
  assert.ok(PLAN_STEPS.length >= 60, `Expected unified library to hold all ported steps, got ${PLAN_STEPS.length}`);

  const triggeredIds = new Set();
  for (const input of TRIGGER_CASES) {
    const res = buildPlanSteps({ today: TODAY, ...input });
    for (const s of res.steps) triggeredIds.add(s.id);
    for (const s of res.pastItems) triggeredIds.add(s.id);
  }

  const missing = PLAN_STEPS.map((s) => s.id).filter((id) => !triggeredIds.has(id));
  assert.deepEqual(missing, [], `Every PLAN_STEPS entry must be triggered; untriggered: ${missing.join(', ')}`);
});

test('every factual why-line with a number has a complete source or is in ADVICE_ALLOWLIST, and banned copy is absent', () => {
  for (const step of PLAN_STEPS) {
    if (typeof step.why === 'string' && (/\d/.test(step.why) || /\{nights\}/.test(step.why))) {
      const hasSource = Boolean(
        step.source && step.source.url && step.source.name && step.source.quote && step.source.asOf
      );
      assert.ok(
        hasSource || ADVICE_ALLOWLIST.has(step.id),
        `Step ${step.id} has numeric/duration claim "${step.why}" without source or ADVICE_ALLOWLIST`
      );
    }
  }

  // Negative test: a factual why-line containing a digit without source fails validation.
  const bad = [{
    id: 'bad-unsourced-rule',
    worry: 'entry',
    icon: 'globe',
    when: { abroad: true },
    actBy: { daysBefore: 5 },
    title: 'Bad unsourced rule',
    why: 'Submit the form 48 hours before arrival.',
    who: 'you',
    link: null,
    ask: null,
    share: null,
    source: null,
    status: 'active',
  }];
  const errs = validatePlanSteps(bad, ADVICE_ALLOWLIST);
  assert.equal(errs.length, 1);
  assert.match(errs[0], /without source or ADVICE_ALLOWLIST/);

  // Banned words must never appear in static titles or why-lines.
  const bannedRe = /\b(book|booked|booking|bookings|reserve|reserved|reservation|reservations|secured?|locked in|rover|trustedhousesitters|miso)\b|\bAI\b/i;
  for (const step of PLAN_STEPS) {
    assert.doesNotMatch(step.title || '', bannedRe, `Banned word in title of ${step.id}`);
    assert.doesNotMatch(step.why || '', bannedRe, `Banned word in why of ${step.id}`);
  }
});

test('LEAVE_BY_RULES parity: all 19 LEAVE_BY_RULES IDs exist in PLAN_STEPS with matching source and status', () => {
  assert.equal(LEAVE_BY_RULES.length, 19);
  const byId = new Map(PLAN_STEPS.map((s) => [s.id, s]));

  for (const legacy of LEAVE_BY_RULES) {
    const unified = byId.get(legacy.id);
    assert.ok(unified, `Missing LEAVE_BY_RULES id "${legacy.id}" in PLAN_STEPS`);
    assert.equal(unified.status, legacy.status, `Status mismatch for ${legacy.id}`);
    if (legacy.sourceUrl && legacy.quote) {
      assert.ok(unified.source, `Unified step ${legacy.id} must carry source`);
      assert.equal(unified.source.url, legacy.sourceUrl, `source.url mismatch for ${legacy.id}`);
      assert.equal(unified.source.quote, legacy.quote, `source.quote mismatch for ${legacy.id}`);
      assert.equal(unified.source.asOf, legacy.asOf, `source.asOf mismatch for ${legacy.id}`);
    }
  }
});

test('domestic trips NEVER emit passport, entry, visa, or phone-abroad steps, and kids ID stays advice', () => {
  const res = buildPlanSteps({
    destination: 'Asheville',
    country: 'TH', // Even if a stray country were passed, abroad: false enforces US domestic guard.
    abroad: false,
    departureDate: DEP_FAR,
    nights: 7,
    mode: 'plane',
    worries: { papers: true, visa: true, phone: true, house: true, mail: true, pet: true },
    answers: { papers: 'renew', visa: 'need', phone: 'esim', driving: 'yes', mail: 'hold', house: 'known', pet: 'known' },
    includeLegacyLeaveBy: true,
    today: TODAY,
  });

  const ids = res.steps.map((s) => s.id);
  for (const forbidden of ['passport-check', 'papers-renew', 'papers-check-expiry', 'papers-entry-rules', 'visa-need', 'thailand-arrival-card', 'etias', 'idp', 'step', 'destination-phone-data', 'flights-delay-check', 'pet-travel-abroad']) {
    assert.ok(!ids.includes(forbidden), `Domestic trip must never include ${forbidden}`);
  }

  // Domestic kids ID answer emits advice-only step.
  const kidRes = buildPlanSteps({
    destination: 'Chicago',
    abroad: false,
    departureDate: DEP_FAR,
    nights: 4,
    answers: { papers: 'kid' },
    today: TODAY,
  });
  const kidStep = kidRes.steps.find((s) => s.id === 'papers-kids-id');
  assert.ok(kidStep, 'Domestic trip with papers: kid should include advice-only papers-kids-id');
  assert.equal(kidStep.source, null);
});

test('held and not_yet_required steps never carry actByDate/actByText and never move to pastItems', () => {
  const depLate = addDaysIso(TODAY, 5);
  const res = buildPlanSteps({
    destination: 'Lisbon, Portugal',
    country: 'PT',
    abroad: true,
    departureDate: depLate,
    nights: 8,
    answers: { mail: 'hold' },
    overrides: { 'usps-hold-mail': { status: 'held' } },
    includeLegacyLeaveBy: true,
    today: TODAY,
  });

  const passport = res.steps.find((s) => s.id === 'passport-check');
  assert.ok(passport);
  assert.equal(passport.status, 'held');
  assert.equal(passport.actByDate, null);
  assert.equal(passport.actByText, null);

  const etias = res.steps.find((s) => s.id === 'etias');
  assert.ok(etias);
  assert.equal(etias.status, 'not_yet_required');
  assert.equal(etias.actByDate, null);
  assert.equal(etias.actByText, null);
  assert.ok(ETIAS_COUNTRIES.includes('PT'));

  const heldMail = res.steps.find((s) => s.id === 'usps-hold-mail');
  assert.ok(heldMail);
  assert.equal(heldMail.status, 'held');
  assert.equal(heldMail.heldNotice, 'This changed recently. Check the official page:');
  assert.equal(heldMail.why, null);
  assert.equal(heldMail.source, null);
  assert.equal(heldMail.actByDate, null);
  assert.equal(heldMail.actByText, null);

  const pastIds = res.pastItems.map((s) => s.id);
  assert.ok(!pastIds.includes('passport-check'));
  assert.ok(!pastIds.includes('etias'));
  assert.ok(!pastIds.includes('usps-hold-mail'));
});

test('G4 late mode splits past official steps into pastItems and clears dates on past non-official steps', () => {
  assert.equal(LATE_PLAN_DAYS, 7);
  assert.equal(daysBetweenIso('2026-10-31', '2026-11-01'), 1);

  const notLate = buildPlanSteps({
    destination: 'Phuket, Thailand',
    country: 'TH',
    abroad: true,
    departureDate: addDaysIso(TODAY, 8),
    nights: 10,
    answers: { driving: 'yes', pet: 'paid' },
    today: TODAY,
  });
  assert.equal(notLate.late, false);
  assert.deepEqual(notLate.pastItems, []);

  // 5 days out: idp (21d), step (14d), and pet-sitter-find (42d) are past their actBy window.
  // idp & step have official links -> pastItems; pet-sitter-find has free link -> stays in steps without actByDate.
  // thailand-arrival-card (3d) is still in the future -> stays in steps with actByDate.
  const late = buildPlanSteps({
    destination: 'Phuket, Thailand',
    country: 'TH',
    abroad: true,
    departureDate: addDaysIso(TODAY, 5),
    nights: 10,
    answers: { driving: 'yes', pet: 'paid' },
    today: TODAY,
  });
  assert.equal(late.late, true);
  assert.equal(late.daysUntil, 5);

  const pastIds = late.pastItems.map((s) => s.id);
  assert.ok(pastIds.includes('idp'));
  assert.ok(pastIds.includes('step'));
  for (const p of late.pastItems) {
    assert.equal(p.pastNote, FASTEST_ROUTE_LINE);
    assert.match(p.fastestUrl, /^https:\/\//);
    assert.equal(p.actByDate, null);
    assert.equal(p.actByText, null);
  }

  const sitter = late.steps.find((s) => s.id === 'pet-sitter-find');
  assert.ok(sitter, 'Past non-official step stays in achievable steps');
  assert.equal(sitter.actByDate, null);
  assert.equal(sitter.actByText, null);

  const tdac = late.steps.find((s) => s.id === 'thailand-arrival-card');
  assert.ok(tdac, 'Future official step stays in achievable steps');
  assert.equal(tdac.actByDate, addDaysIso(TODAY, 2));

  assert.equal(PASSPORT_URGENT_URL, 'https://travel.state.gov/en/passports/apply/get-fast.html');

  // Mail resumes skips Sunday (2026-12-07 is Monday; +5d = Sat Dec 12 leave; +7 nights = Sat Dec 19 back; +1 = Sun Dec 20 -> Mon Dec 21).
  const mailSun = buildPlanSteps({
    destination: 'Asheville',
    abroad: false,
    departureDate: '2026-12-12',
    nights: 7,
    answers: { mail: 'hold' },
    today: TODAY,
  });
  const resumes = mailSun.steps.find((s) => s.id === 'mail-resumes');
  assert.ok(resumes);
  assert.equal(resumes.actByDate, '2026-12-21');
});

test('browser mirror planner/plan-steps.js matches src/data/planSteps.js and stays dark on Worker when flag is off', async () => {
  assert.equal(read('planner/plan-steps.js'), read('src/data/planSteps.js'), 'Browser mirror must match src/data/planSteps.js byte-for-byte');

  const db = makeSqliteD1();
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => {
    throw new Error('Unexpected real network call in test');
  };

  try {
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

    const offEnv = { DB: db, ASSETS: fakeAssets, ENABLE_PLANNER_V11: 'false' };
    const offRes = await worker.fetch(new Request('https://sparkfare.com/planner/plan-steps.js'), offEnv, ctx);
    assert.equal(offRes.status, 404);

    const onEnv = { DB: db, ASSETS: fakeAssets, ENABLE_PLANNER_V11: 'true' };
    const onRes = await worker.fetch(new Request('https://sparkfare.com/planner/plan-steps.js'), onEnv, ctx);
    assert.equal(onRes.status, 200);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('browser adapter planner/steps.js handles v13 topics, domestic trips, undated rules, and start.html parses cleanly', () => {
  setToday(D(2026, 11, 7));

  // Abroad trip with new v13 topics + ETIAS (undated)
  resetState({
    where: 'Lisbon, Portugal',
    abroad: true,
    home: 'BOS',
    leave: D(2027, 3, 10),
    nights: 10,
    mode: 'plane',
    w: { visa: 1, security: 1, pool: 1, car: 1 },
    ch: { visa: 'need', security: 'alarm', pool: 'service', car: 'drive' },
    made: true,
  });
  const abSteps = stepsOut();
  assert.ok(abSteps.some((x) => x.id === 'visa-need' && x.link && x.link[1] === 'o'));
  assert.ok(abSteps.some((x) => x.id === 'security-alarm'));
  assert.ok(abSteps.some((x) => x.id === 'pool-service'));
  assert.ok(abSteps.some((x) => x.id === 'car-drive'));
  const etias = abSteps.find((x) => x.id === 'etias');
  assert.ok(etias && etias.off === null);
  assert.equal(phase(null), 'Good to know');
  assert.equal(dLabel(null), 'Anytime');
  assert.deepEqual(railDate(etias, { leave: S.leave }), ['Flex', '']);
  assert.equal(railGroup(etias, { leave: S.leave }), 'Good to know');

  // Domestic trip hides passport/entry/visa
  resetState({
    where: 'Asheville',
    abroad: false,
    home: 'ATL',
    leave: D(2027, 3, 10),
    nights: 5,
    mode: 'car',
    w: { papers: 1, visa: 1, phone: 1 },
    ch: { papers: 'kid', visa: 'need', phone: 'esim' },
    made: true,
  });
  const domSteps = stepsOut();
  assert.ok(domSteps.some((x) => x.id === 'papers-kids-id'));
  assert.ok(!domSteps.some((x) => x.id === 'visa-need' || x.id === 'destination-phone-data' || x.id === 'papers-renew'));

  // Parse every inline script in start.html
  const html = read('start.html');
  const scriptRe = /<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi;
  let m;
  let count = 0;
  while ((m = scriptRe.exec(html))) {
    count++;
    new vm.Script(m[1], { filename: `start.html#inline-${count}` });
  }
});
