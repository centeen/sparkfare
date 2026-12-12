import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import worker from '../src/index.js';
import { looksLikeSecret } from '../src/homeCard.js';
import { makeSqliteD1 } from './helpers/sqliteD1.js';
import { S, D, setToday, resetState } from '../planner/state.js';
import { readWords, finishPlanState } from '../planner/reader.js';
import { AIR } from '../planner/places.js';
import { GROUPS, W } from '../planner/topics.js';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), '..');
const CORPUS_PATH = path.join(ROOT, 'tests', 'fixtures', 'planner', 'sentences.json');
const corpus = JSON.parse(fs.readFileSync(CORPUS_PATH, 'utf8'));

const VALID_SOURCES = new Set([
  'amendment-1-s6',
  'prototype-v13',
  'persona-flow',
  'tester-log',
  'panel-ai-deep-dive',
]);

const CANONICAL_TOPICS = GROUPS.flatMap(([, ids]) => ids);
const VALID_HOMES = new Set([...AIR.map(([code]) => code), 'TLV']);
const VALID_EXTRAS = new Set(['bags', 'sump', 'pipes', 'rx', 'pool', 'mow', 'pkg', 'hoa', 'ac']);
const VALID_MODES = new Set(['plane', 'car', 'bus', 'boat']);
const VALID_HELPER_LABELS = new Set([
  'sister', 'brother', 'mom', 'dad', 'parents', 'neighbor', 'friend', 'cousin',
  'daughter', 'son', 'aunt', 'uncle', 'grandma', 'grandpa', 'in-laws', 'helper',
]);

const CANONICAL_ANSWER_TABLE = {
  pet: ['known', 'usual', 'paid', 'board', 'with'],
  house: ['police', 'known', 'find', 'check', 'paid', 'nobody'],
  mail: ['hold', 'grab', 'scan'],
  plants: ['grab', 'self'],
  money: ['wise', 'usual', 'bills', 'set'],
  getting: ['m:plane', 'm:car', 'm:bus', 'm:boat', 'park', 'ride', 'drop', 'pick', 'ok', 'chk', 'need'],
  papers: ['ok', 'renew', 'unsure', 'kid'],
  phone: ['esim', 'carrier', 'wifi'],
  flights: ['search', 'have'],
  visa: ['need', 'checked', 'applied'],
  security: ['alarm', 'lights', 'basic'],
  pool: ['service', 'someone', 'self'],
  car: ['drive', 'garage', 'airport', 'rent'], // D-202: renting when we land (flying only)
};

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const ISO_COUNTRY_RE = /^[A-Z]{2}$/;
const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;

// Helper to normalize T0.2 planner state into a corpus-comparable patch
function extractT02Patch(text) {
  resetState();
  readWords(text);
  S.text = text;
  finishPlanState(true);

  const said = CANONICAL_TOPICS.filter((id) => !!(S.said && S.said[id]));
  const worries = CANONICAL_TOPICS.filter((id) => !!(S.w && S.w[id]));
  const petKinds = S.pet && Array.isArray(S.pet.kinds)
    ? S.pet.kinds
    : (S.pet && S.pet.kind && S.pet.kind !== 'pet' ? [S.pet.kind] : S.pet && S.pet.kind === 'pet' ? ['pet'] : []);

  const normHelper = (raw) => {
    if (!raw) return null;
    const clean = String(raw).replace(/^your\s+/i, '').toLowerCase().trim();
    for (const lbl of VALID_HELPER_LABELS) {
      if (clean === lbl || clean.includes(lbl)) return lbl;
    }
    return 'helper';
  };

  const kidsAges = Array.isArray(S.kidAges) ? S.kidAges.slice() : [];
  const nKids = S.nKids || kidsAges.length || 0;
  const paddedKids = kidsAges.length === nKids
    ? kidsAges
    : Array.from({ length: nKids }, (_, i) => (kidsAges[i] != null ? kidsAges[i] : null));
  const trav = S.trav || 1;

  return {
    trip: {
      where: S.where || null,
      stops: Array.isArray(S.stops) ? S.stops : (S.where ? [S.where] : []),
      abroad: S.abroad ?? null,
      leave: S.leave ? S.leave.toISOString().slice(0, 10) : null,
      nights: S.nights ?? null,
      month: S.month ?? null,
      mode: S.mode || null,
      home: S.home || null,
      trav,
      kids: !!S.kids,
      family: !!S.family,
      occ: S.occ || null,
    },
    party: {
      adults: Math.max(1, trav - paddedKids.length),
      kids: paddedKids,
      check: !!S.travGuess,
    },
    said,
    worries,
    answers: Object.assign({}, S.ch || {}),
    pet: {
      kinds: petKinds,
      diet: !!(S.pet && S.pet.diet),
    },
    helpers: {
      pet: S.helper && S.helper.pet ? { label: normHelper(S.helper.pet) } : null,
      house: S.helper && S.helper.house ? { label: normHelper(S.helper.house) } : null,
    },
    extras: Array.isArray(S.extras) ? S.extras.slice().sort() : [],
    renter: !!S.renter,
    lawn: !!S.lawn,
  };
}

function stableEqual(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

test('T0.3 sentence corpus size, metadata, and uniqueness', () => {
  assert.equal(corpus.version, 1);
  assert.equal(corpus.package, 'T0.3');
  assert.equal(corpus.asOf, '2026-12-07');
  assert.deepEqual(corpus.topics, CANONICAL_TOPICS);
  assert.deepEqual(corpus.answerTable, CANONICAL_ANSWER_TABLE);

  const n = corpus.sentences.length;
  assert.ok(n >= 150 && n <= 200, `Corpus size must be 150-200, got ${n}`);
  assert.equal(W.length, CANONICAL_TOPICS.length, 'Canonical topics must cover all 13 v13 worries');

  const ids = new Set();
  const texts = new Set();
  corpus.sentences.forEach((entry, idx) => {
    const expectedId = `s${String(idx + 1).padStart(3, '0')}`;
    assert.equal(entry.id, expectedId, `Expected sequential id ${expectedId}`);
    assert.ok(!ids.has(entry.id), `Duplicate id ${entry.id}`);
    ids.add(entry.id);

    assert.ok(VALID_SOURCES.has(entry.source), `Invalid source ${entry.source} on ${entry.id}`);
    assert.ok(Array.isArray(entry.tags) && entry.tags.length > 0, `Missing tags on ${entry.id}`);
    assert.equal(typeof entry.text, 'string');
    assert.ok(entry.text.trim().length >= 10, `Sentence too short on ${entry.id}`);
    assert.ok(!texts.has(entry.text), `Duplicate sentence text on ${entry.id}: ${entry.text}`);
    texts.add(entry.text);
  });
});

test('T0.3 corpus obeys canonical state schema, 13-topic answer table, and privacy/copy rules', () => {
  assert.doesNotMatch(JSON.stringify(corpus), /\bmiso\b/i, 'Never use "Miso" anywhere in corpus');

  for (const entry of corpus.sentences) {
    const { id, text, expected } = entry;
    assert.equal(looksLikeSecret(text), false, `${id} must not trigger looksLikeSecret()`);
    assert.doesNotMatch(text, EMAIL_RE, `${id} must not contain email addresses`);

    const { trip, party, said, worries, answers, pet, helpers, extras, renter, lawn } = expected;

    // Trip shape
    if (trip.where !== null) {
      assert.equal(typeof trip.where, 'string', `${id}: trip.where must be string or null`);
      assert.ok(Array.isArray(trip.stops) && trip.stops.length >= 1 && trip.stops.length <= 2, `${id}: stops length`);
      assert.equal(trip.stops[0], trip.where, `${id}: stops[0] must equal where`);
    } else {
      assert.deepEqual(trip.stops, [], `${id}: stops must be [] when where is null`);
    }

    if (trip.country !== null) {
      assert.match(trip.country, ISO_COUNTRY_RE, `${id}: invalid ISO country ${trip.country}`);
      if (trip.abroad === false) assert.equal(trip.country, 'US', `${id}: domestic country must be US`);
      if (trip.abroad === true) assert.notEqual(trip.country, 'US', `${id}: abroad trip cannot have country US`);
    }
    assert.ok(trip.abroad === true || trip.abroad === false || trip.abroad === null, `${id}: abroad boolean|null`);

    if (trip.leave !== null) {
      assert.match(trip.leave, ISO_DATE_RE, `${id}: invalid leave date ${trip.leave}`);
      assert.equal(trip.month, null, `${id}: month must be null when leave is set`);
    }
    if (trip.month !== null) {
      assert.ok(Number.isInteger(trip.month) && trip.month >= 0 && trip.month <= 11, `${id}: month 0..11`);
    }
    if (trip.nights !== null) {
      assert.ok(Number.isInteger(trip.nights) && trip.nights >= 1, `${id}: nights >= 1`);
    }
    if (trip.mode !== null) {
      assert.ok(VALID_MODES.has(trip.mode), `${id}: invalid mode ${trip.mode}`);
    }
    if (trip.home !== null) {
      assert.ok(VALID_HOMES.has(trip.home), `${id}: invalid home airport ${trip.home}`);
    }
    assert.ok(Number.isInteger(trip.trav) && trip.trav >= 1, `${id}: trav >= 1`);
    assert.equal(typeof trip.kids, 'boolean');
    assert.equal(typeof trip.family, 'boolean');

    // Party: counts & numeric/null ages only, never names
    assert.ok(Number.isInteger(party.adults) && party.adults >= 1, `${id}: party.adults >= 1`);
    assert.ok(Array.isArray(party.kids), `${id}: party.kids must be array`);
    for (const age of party.kids) {
      assert.ok(age === null || (Number.isInteger(age) && age >= 0 && age <= 17), `${id}: invalid kid age ${age}`);
    }
    if (party.kids.length > 0) {
      assert.equal(party.adults + party.kids.length, trip.trav, `${id}: adults + kids.length must equal trav`);
      assert.equal(trip.kids, true, `${id}: trip.kids must be true when party.kids non-empty`);
    }
    assert.equal(typeof party.check, 'boolean');

    // Said & worries order and default-safety rules
    assert.ok(Array.isArray(said) && Array.isArray(worries), `${id}: said & worries arrays`);
    const checkOrder = (arr, name) => {
      for (let i = 0; i < arr.length; i++) {
        assert.ok(CANONICAL_TOPICS.includes(arr[i]), `${id}: unknown ${name} topic ${arr[i]}`);
        if (i > 0) {
          assert.ok(
            CANONICAL_TOPICS.indexOf(arr[i - 1]) < CANONICAL_TOPICS.indexOf(arr[i]),
            `${id}: ${name} must follow canonical GROUPS order`
          );
        }
      }
    };
    checkOrder(said, 'said');
    checkOrder(worries, 'worries');
    for (const sTopic of said) {
      assert.ok(worries.includes(sTopic), `${id}: said topic ${sTopic} must appear in worries`);
    }
    assert.ok(worries.includes('house'), `${id}: default 'house' must appear in worries`);
    if (trip.abroad === true) {
      assert.ok(worries.includes('papers'), `${id}: abroad trip must include 'papers' in worries`);
    }
    if (trip.abroad === false) {
      for (const abroadOnly of ['papers', 'visa', 'phone']) {
        assert.ok(!worries.includes(abroadOnly), `${id}: domestic trip must exclude ${abroadOnly}`);
        assert.ok(!said.includes(abroadOnly), `${id}: domestic trip said must exclude ${abroadOnly}`);
      }
    }

    // Answer table validation (single source of truth)
    for (const [worryId, answerId] of Object.entries(answers)) {
      assert.ok(CANONICAL_ANSWER_TABLE[worryId], `${id}: unknown answer worry ${worryId}`);
      assert.ok(
        CANONICAL_ANSWER_TABLE[worryId].includes(answerId),
        `${id}: unknown answer id '${answerId}' for '${worryId}'`
      );
    }

    // Pet & helper privacy: no pet names, no personal helper names
    assert.equal('name' in pet, false, `${id}: pet must not contain name`);
    assert.ok(Array.isArray(pet.kinds), `${id}: pet.kinds array`);
    assert.equal(typeof pet.diet, 'boolean');
    for (const role of ['pet', 'house']) {
      if (helpers[role] !== null) {
        assert.deepEqual(Object.keys(helpers[role]), ['label'], `${id}: helpers.${role} only has label`);
        assert.ok(
          VALID_HELPER_LABELS.has(helpers[role].label),
          `${id}: helper label '${helpers[role].label}' must be generic role, not a personal name`
        );
      }
    }

    // Extras & booleans
    for (const ex of extras) assert.ok(VALID_EXTRAS.has(ex), `${id}: invalid extra ${ex}`);
    assert.equal(typeof renter, 'boolean');
    assert.equal(typeof lawn, 'boolean');
  }
});

test('T0.3 corpus covers Amendment 1 §3/§6 cases, all 13 topics, and required edge categories', () => {
  // Amendment 1 §6 test sentences
  const s1 = corpus.sentences.find((x) => x.text === 'Lisbon in April for 8 nights. The dog stays with my sister.');
  assert.ok(s1, 'Amendment 1 §6 sentence 1 present');
  assert.deepEqual(s1.expected.said, ['pet']);
  assert.equal(s1.expected.answers.pet, 'known');
  assert.equal(s1.expected.helpers.pet.label, 'sister');

  const s2 = corpus.sentences.find((x) => x.text === '2 weeks in Japan in May with my wife and our 2 kids. The cat stays home, need someone for the mail.');
  assert.ok(s2, 'Amendment 1 §6 sentence 2 present');
  assert.deepEqual(s2.expected.said, ['pet', 'mail']);
  assert.equal(s2.expected.trip.trav, 4);
  assert.deepEqual(s2.expected.party, { adults: 2, kids: [null, null], check: false });

  const s3 = corpus.sentences.find((x) => x.text === 'Long weekend in Mexico City, flying from Chicago.');
  assert.ok(s3, 'Amendment 1 §6 sentence 3 present');
  assert.deepEqual(s3.expected.said, ['flights', 'getting']);
  assert.equal(s3.expected.trip.home, 'ORD');

  // Required category tags
  const tagCounts = {};
  const saidCounts = Object.fromEntries(CANONICAL_TOPICS.map((t) => [t, 0]));
  for (const s of corpus.sentences) {
    for (const t of s.tags) tagCounts[t] = (tagCounts[t] || 0) + 1;
    for (const topic of s.expected.said) saidCounts[topic]++;
  }

  for (const [tag, min] of [
    ['people', 15],
    ['helper', 12],
    ['ambiguous-place', 12],
    ['two-stops', 12],
    ['relative-date', 10],
    ['or-choice', 8],
    ['maybe', 8],
    ['not-booked-yet', 6],
    ['negation', 12],
    ['renter', 4],
    ['domestic', 20],
    ['kids', 10],
    ['long-trip', 6],
    ['misspelling', 10],
    ['home-context', 6],
    ['safety', 15],
    ['new-topics', 15],
  ]) {
    assert.ok((tagCounts[tag] || 0) >= min, `Expected >= ${min} sentences tagged '${tag}', got ${tagCounts[tag] || 0}`);
  }

  for (const topic of CANONICAL_TOPICS) {
    assert.ok(saidCounts[topic] >= 4, `Expected >= 4 sentences with '${topic}' in said, got ${saidCounts[topic]}`);
  }
});

test('T0.2 reader baseline evaluation on T0.3 corpus (mocked clock 2026-12-07, network stubbed)', () => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => {
    throw new Error('Unexpected network call during offline reader baseline');
  };

  try {
    setToday(D(2026, 11, 7));

    const metrics = {
      where: 0,
      stops: 0,
      abroad: 0,
      leave: 0,
      nights: 0,
      month: 0,
      mode: 0,
      home: 0,
      trav: 0,
      kids: 0,
      party: 0,
      said: 0,
      answers: 0,
      'pet.kinds': 0,
      helpers: 0,
      extras: 0,
      renter: 0,
      lawn: 0,
      safety_no_pet_invented: 0,
      safety_no_pet_total: 0,
      safety_no_default_in_said: 0,
    };

    const total = corpus.sentences.length;
    const byId = {};

    for (const entry of corpus.sentences) {
      const got = extractT02Patch(entry.text);
      const exp = entry.expected;
      byId[entry.id] = got;

      if (got.trip.where === exp.trip.where) metrics.where++;
      if (stableEqual(got.trip.stops, exp.trip.stops)) metrics.stops++;
      if (got.trip.abroad === exp.trip.abroad) metrics.abroad++;
      if (got.trip.leave === exp.trip.leave) metrics.leave++;
      if (got.trip.nights === exp.trip.nights) metrics.nights++;
      if (got.trip.month === exp.trip.month) metrics.month++;
      if (got.trip.mode === exp.trip.mode) metrics.mode++;
      if (got.trip.home === exp.trip.home) metrics.home++;
      if (got.trip.trav === exp.trip.trav) metrics.trav++;
      if (got.trip.kids === exp.trip.kids) metrics.kids++;
      if (stableEqual(got.party, exp.party)) metrics.party++;
      if (stableEqual(got.said, exp.said)) metrics.said++;
      if (stableEqual(got.answers, exp.answers)) metrics.answers++;
      if (stableEqual(got.pet.kinds, exp.pet.kinds)) metrics['pet.kinds']++;
      if (stableEqual(got.helpers, exp.helpers)) metrics.helpers++;
      if (stableEqual(got.extras, exp.extras.slice().sort())) metrics.extras++;
      if (got.renter === exp.renter) metrics.renter++;
      if (got.lawn === exp.lawn) metrics.lawn++;

      if (exp.pet.kinds.length === 0) {
        metrics.safety_no_pet_total++;
        if (got.pet.kinds.length === 0) metrics.safety_no_pet_invented++;
      }
      // Defaults (house/papers) must never leak into said when unmentioned in exp.said
      const leakedDefault = ['house', 'papers'].some((d) => !exp.said.includes(d) && got.said.includes(d));
      if (!leakedDefault) metrics.safety_no_default_in_said++;
    }

    // Print per-field accuracy summary for CI logs (Addendum T §11)
    const pct = (hit, den) => `${hit}/${den} (${((hit / den) * 100).toFixed(1)}%)`;
    console.log('\n[T0.3] Planner Reader Accuracy on T0.3 Corpus (asOf 2026-12-07):');
    for (const [field, hit] of Object.entries(metrics)) {
      if (field === 'safety_no_pet_total') continue;
      const den = field === 'safety_no_pet_invented' ? metrics.safety_no_pet_total : total;
      console.log(`  ${field.padEnd(26)} ${pct(hit, den)}`);
    }

    // Deterministic mocked-clock assertions on relative-date sentences
    assert.equal(byId.s033.trip.month, 0, '"next month" resolves to Jan (0) under 2026-12-07');
    assert.equal(byId.s109.trip.leave, '2026-12-28', '"in 3 weeks" resolves to 2026-12-28 under 2026-12-07');
    assert.equal(byId.s111.trip.month, 2, '"spring break" resolves to Mar (2)');
    assert.equal(byId.s117.trip.leave, '2026-12-11', '"this weekend" resolves to Fri 2026-12-11');
    assert.equal(byId.s118.trip.leave, '2026-12-18', '"next weekend" resolves to Fri 2026-12-18');

    // Amendment 1 §3 & §6: T1.1 fixes "flying from Chicago" so flights & getting appear in said
    assert.deepEqual(byId.s003.said, ['flights', 'getting'], 'T1.1 fixes flights/getting in said for "flying from Chicago"');
    assert.deepEqual(corpus.sentences.find((x) => x.id === 's003').expected.said, ['flights', 'getting']);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('corpus fixture stays dark (excluded by .assetsignore, 404 on Worker) with real SQLite D1', async () => {
  const db = makeSqliteD1(['migrations/0000_base_schema.sql']);
  const assetsIgnore = fs.readFileSync(path.join(ROOT, '.assetsignore'), 'utf8');
  assert.match(assetsIgnore, /^tests\/$/m, '.assetsignore must ignore tests/');

  const ctx = { waitUntil: () => {} };
  const fakeAssets = {
    fetch: async () => new Response('Not found', { status: 404 }),
  };
  const env = { DB: db, ASSETS: fakeAssets, ENABLE_PLANNER_V11: 'false' };

  for (const p of ['/start', '/tests/fixtures/planner/sentences.json']) {
    const res = await worker.fetch(new Request(`https://sparkfare.com${p}`), env, ctx);
    assert.equal(res.status, 404, `${p} must return 404`);
  }
});
