import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import worker from '../src/index.js';
import { makeSqliteD1 } from './helpers/sqliteD1.js';
import {
  S, D, setToday, resetState,
} from '../planner/state.js';
import {
  readTrip, readWords, finishPlanState, homeCtx,
} from '../planner/reader.js';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), '..');
const CORPUS_PATH = path.join(ROOT, 'tests', 'fixtures', 'planner', 'sentences.json');
const corpus = JSON.parse(fs.readFileSync(CORPUS_PATH, 'utf8'));

const FROZEN_TODAY = D(2026, 11, 7);

function stableEqual(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

function fullPatchMatch(got, exp) {
  for (const k of ['where', 'stops', 'country', 'abroad', 'leave', 'nights', 'month', 'mode', 'home', 'trav', 'kids', 'family', 'occ']) {
    if (!stableEqual(got.trip[k], exp.trip[k])) return false;
  }
  for (const k of ['party', 'said', 'worries', 'answers', 'pet', 'helpers', 'renter', 'lawn']) {
    if (!stableEqual(got[k], exp[k])) return false;
  }
  if (!stableEqual(got.extras, exp.extras.slice().sort())) return false;
  return true;
}

test('readTrip() is pure: does not read or mutate global S and works offline', () => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => {
    throw new Error('Unexpected network call in pure readTrip()');
  };

  try {
    resetState({
      where: 'SentinelCity',
      home: 'TLV',
      trav: 9,
      w: { pool: true },
      ch: { pool: 'service' },
      made: true,
    });
    const before = JSON.stringify(S);

    const p1 = readTrip('Lisbon in April for 8 nights. The dog stays with my sister.', { today: FROZEN_TODAY });
    const after = JSON.stringify(S);
    assert.equal(after, before, 'readTrip() must never mutate global S');

    resetState();
    const p2 = readTrip('Lisbon in April for 8 nights. The dog stays with my sister.', { today: FROZEN_TODAY });
    assert.deepEqual(p1, p2, 'readTrip() must not depend on global S');
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('T1.1 reader meets >= 90% per-field/overall accuracy and >= 95% said accuracy on T0.3 corpus', () => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => {
    throw new Error('Unexpected network call during corpus run');
  };

  try {
    const fields = [
      'where', 'stops', 'country', 'abroad', 'leave', 'nights', 'month',
      'mode', 'home', 'trav', 'kids', 'family', 'occ',
      'party', 'said', 'worries', 'answers', 'pet', 'helpers', 'extras', 'renter', 'lawn',
    ];
    const hits = Object.fromEntries(fields.map((f) => [f, 0]));
    let fullExact = 0;
    const total = corpus.sentences.length;

    for (const entry of corpus.sentences) {
      const got = readTrip(entry.text, { today: FROZEN_TODAY });
      const exp = entry.expected;

      for (const f of ['where', 'stops', 'country', 'abroad', 'leave', 'nights', 'month', 'mode', 'home', 'trav', 'kids', 'family', 'occ']) {
        if (stableEqual(got.trip[f], exp.trip[f])) hits[f]++;
      }
      for (const f of ['party', 'said', 'worries', 'answers', 'pet', 'helpers', 'renter', 'lawn']) {
        if (stableEqual(got[f], exp[f])) hits[f]++;
      }
      if (stableEqual(got.extras, exp.extras.slice().sort())) hits.extras++;
      if (fullPatchMatch(got, exp)) fullExact++;
    }

    console.log('\n[T1.1] Pure readTrip() Accuracy on T0.3 Corpus (175 sentences, asOf 2026-12-07):');
    for (const f of fields) {
      const pct = (hits[f] / total) * 100;
      console.log(`  ${f.padEnd(10)} ${hits[f]}/${total} (${pct.toFixed(1)}%)`);
      assert.ok(pct >= 90, `Field '${f}' accuracy ${pct.toFixed(1)}% must be >= 90%`);
    }
    const saidPct = (hits.said / total) * 100;
    const fullPct = (fullExact / total) * 100;
    console.log(`  FULL EXACT ${fullExact}/${total} (${fullPct.toFixed(1)}%)`);

    assert.ok(saidPct >= 95, `said accuracy ${saidPct.toFixed(1)}% must be >= 95% (Amendment 1 §3)`);
    assert.ok(fullPct >= 90, `Overall exact corpus accuracy ${fullPct.toFixed(1)}% must be >= 90% (Addendum T §6 T1.1)`);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('T1.1 safety invariants are 100%: no invented pets, no pets negation, homeCtx, no defaults in said, modal may guard', () => {
  // 1. No pet invented when expected.pet.kinds is empty (includes cat café, Pig Beach, bird watching, etc.)
  const noPetEntries = corpus.sentences.filter((e) => e.expected.pet.kinds.length === 0);
  assert.ok(noPetEntries.length >= 130);
  for (const entry of noPetEntries) {
    const got = readTrip(entry.text, { today: FROZEN_TODAY });
    assert.deepEqual(got.pet.kinds, [], `${entry.id} must not invent a pet: "${entry.text}"`);
    assert.ok(!got.said.includes('pet'), `${entry.id} must not put pet in said`);
    assert.ok(!got.worries.includes('pet'), `${entry.id} must not put pet in worries`);
  }

  // 2. "no pets" / "no dogs or cats" / "no animals" / "don't have any pets" never sets a pet
  const negPetEntries = corpus.sentences.filter((e) => /\bno\s+(?:pets?|animals?|dogs?|cats?)\b|\bdon'?t\s+have\s+any\s+pets\b/i.test(e.text));
  assert.ok(negPetEntries.length >= 5);
  for (const entry of negPetEntries) {
    const got = readTrip(entry.text, { today: FROZEN_TODAY });
    assert.deepEqual(got.pet.kinds, [], `${entry.id} negation must never set a pet`);
  }

  // 3. homeCtx safety: home city in live in / based in / from / out of / home is / renting ... in never becomes trip.where
  const homeCtxEntries = corpus.sentences.filter((e) => e.tags.includes('home-context') || e.tags.includes('renter'));
  assert.ok(homeCtxEntries.length >= 10);
  assert.equal(homeCtx('we live in boston and are flying', 11), true, 'homeCtx recognizes "live in "');
  for (const entry of homeCtxEntries) {
    const got = readTrip(entry.text, { today: FROZEN_TODAY });
    assert.equal(got.trip.where, entry.expected.trip.where, `${entry.id} home-context destination mismatch: "${entry.text}"`);
  }

  // 4. Safety rule (Amendment 1 §3): defaults (house, papers, fallback mail, unmentioned getting) never reported in said
  for (const entry of corpus.sentences) {
    const got = readTrip(entry.text, { today: FROZEN_TODAY });
    for (const d of ['house', 'papers', 'mail', 'getting']) {
      if (!entry.expected.said.includes(d)) {
        assert.ok(!got.said.includes(d), `${entry.id} leaked default '${d}' into said: got=${JSON.stringify(got.said)}, exp=${JSON.stringify(entry.expected.said)}`);
      }
    }
  }

  // 5. Modal "may" without month preposition never triggers May (month 4)
  for (const modalText of [
    'We may visit Athens in October for 8 nights and need someone for the mail.',
    'I might go to Madrid for 6 nights, dog stays with mom.',
    'She may board the cat in November for 5 nights.',
  ]) {
    const got = readTrip(modalText, { today: FROZEN_TODAY });
    assert.notEqual(got.trip.month, 4, `Modal "may" must not trigger May (4) in: "${modalText}"`);
  }
});

test('readWords + finishPlanState syncs Amendment 1 §6 test sentences onto S (incl. flying from Chicago)', () => {
  setToday(FROZEN_TODAY);

  // Sentence 3: "Long weekend in Mexico City, flying from Chicago."
  resetState();
  const text3 = 'Long weekend in Mexico City, flying from Chicago.';
  readWords(text3);
  S.text = text3;
  finishPlanState(true);
  assert.equal(S.where, 'Mexico City');
  assert.equal(S.home, 'ORD');
  assert.equal(S.nights, 3);
  assert.equal(S.mode, 'plane');
  assert.equal(S.said.flights, 1);
  assert.equal(S.said.getting, 1);
  assert.equal(S.said.house, undefined);
  assert.equal(S.said.papers, undefined);
});

test('planner/reader.js and /start stay 404 when ENABLE_PLANNER_V11 is off (real SQLite D1)', async () => {
  const db = makeSqliteD1(['migrations/0000_base_schema.sql']);
  const ctx = { waitUntil: () => {} };
  const fakeAssets = {
    fetch: async () => new Response('Not found', { status: 404 }),
  };
  const env = { DB: db, ASSETS: fakeAssets, ENABLE_PLANNER_V11: 'false' };

  for (const p of ['/start', '/planner/reader.js', '/planner/people.js']) {
    const res = await worker.fetch(new Request(`https://sparkfare.com${p}`), env, ctx);
    assert.equal(res.status, 404, `${p} must return 404 when flag is off`);
  }
});
