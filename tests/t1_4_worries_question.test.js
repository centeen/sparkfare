import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

import worker from '../src/index.js';
import { makeSqliteD1 } from './helpers/sqliteD1.js';
import {
  TOPIC_GROUPS,
  TOPICS,
  CANONICAL_TOPIC_IDS,
  ABROAD_ONLY_TOPICS,
  ANSWER_TABLE,
  isValidTopicId,
  allowedAnswerIds,
  isValidAnswerId,
  validateAnswers,
  validateTopicState,
} from '../src/data/planAnswers.js';
import * as browserAnswers from '../planner/plan-answers.js';
import { S, D, P, setToday, resetState } from '../planner/state.js';
import { readTrip, readWords, finishPlanState } from '../planner/reader.js';
import {
  W,
  GROUPS,
  fits,
  topicsAll,
  inPlan,
  laterTopics,
  counts,
  decisionsOpen,
  firstScreenTopics,
} from '../planner/topics.js';
import { Q, optByKey, handled, status } from '../planner/questions.js';
import { needsMore, tcard, renderChecklist } from '../planner/render-checklist.js';
import { decLater, addTopic } from '../planner/render-next.js';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n');

const CORPUS_PATH = path.join(ROOT, 'tests', 'fixtures', 'planner', 'sentences.json');
const corpus = JSON.parse(fs.readFileSync(CORPUS_PATH, 'utf8'));

function patchToPlannerState(patch) {
  const saidMap = {};
  for (const id of patch.said) saidMap[id] = 1;
  const wMap = {};
  for (const id of patch.worries) wMap[id] = true;
  const helper = {};
  if (patch.helpers && patch.helpers.pet) helper.pet = patch.helpers.pet.label;
  if (patch.helpers && patch.helpers.house) helper.house = patch.helpers.house.label;
  return {
    where: patch.trip.where || '',
    stops: patch.trip.stops || [],
    abroad: patch.trip.abroad,
    home: patch.trip.home,
    nights: patch.trip.nights,
    month: patch.trip.month,
    leave: patch.trip.leave ? P(patch.trip.leave) : null,
    mode: patch.trip.mode,
    trav: patch.trip.trav,
    w: wMap,
    said: saidMap,
    ch: Object.assign({}, patch.answers || {}),
    helper,
    pet: { kinds: patch.pet.kinds, kind: patch.pet.kinds[0] || null, diet: patch.pet.diet },
    renter: patch.renter,
    lawn: patch.lawn,
  };
}

test('T1.4 single source of truth: planAnswers mirrors, matches T0.3 table, and covers every Q() option', () => {
  assert.equal(read('src/data/planAnswers.js'), read('planner/plan-answers.js'));
  assert.deepEqual(browserAnswers.ANSWER_TABLE, ANSWER_TABLE);
  assert.deepEqual(browserAnswers.TOPIC_GROUPS, TOPIC_GROUPS);

  assert.deepEqual(ANSWER_TABLE, corpus.answerTable);
  assert.deepEqual(CANONICAL_TOPIC_IDS, corpus.topics);
  assert.deepEqual(GROUPS, TOPIC_GROUPS);
  assert.equal(W.length, 13);
  assert.equal(TOPICS.length, 13);
  assert.deepEqual(W.map((x) => x.id), TOPICS.map((x) => x.id));

  // Every option key returned by Q(id, state) across all contexts is present in ANSWER_TABLE
  setToday(D(2026, 11, 7));
  const contexts = [
    { abroad: true, nights: 7, mode: null, lawn: false, renter: false, trav: 2, where: 'Lisbon', stops: ['Lisbon'] },
    { abroad: true, nights: 35, mode: 'plane', lawn: true, renter: true, trav: 1, where: 'Tokyo', stops: ['Tokyo'] },
    { abroad: false, nights: 10, mode: 'car', lawn: false, renter: false, trav: 2, where: 'Asheville', stops: ['Asheville'] },
    { abroad: false, nights: 14, mode: 'bus', lawn: true, renter: true, trav: 3, where: 'Chicago', stops: ['Chicago'] },
    { abroad: true, nights: 7, mode: 'boat', lawn: false, renter: false, trav: 2, where: 'Bahamas', stops: ['Bahamas'] },
  ];
  for (const ctx of contexts) {
    for (const id of CANONICAL_TOPIC_IDS) {
      if (id === 'flights') continue;
      const q = Q(id, ctx);
      assert.ok(q && Array.isArray(q.o), `Q(${id}) returned options`);
      for (const opt of q.o) {
        assert.ok(
          isValidAnswerId(id, opt[0]),
          `Option '${opt[0]}' from Q('${id}') must be in ANSWER_TABLE`
        );
      }
    }
  }

  // Validation helpers reject unknown topics, unknown answers, and context mismatches
  assert.equal(isValidTopicId('pet'), true);
  assert.equal(isValidTopicId('bogus'), false);
  assert.equal(isValidAnswerId('pet', 'known'), true);
  assert.equal(isValidAnswerId('pet', 'bogus'), false);

  assert.equal(validateAnswers({ pet: 'known', visa: 'need' }, { abroad: true, nights: 7 }).ok, true);
  assert.equal(validateAnswers({ bogus: 'known' }).ok, false);
  assert.equal(validateAnswers({ pet: 'bogus' }).ok, false);
  assert.equal(validateAnswers({ mail: 'scan' }, { abroad: true, nights: 10 }).ok, false);
  assert.equal(validateAnswers({ mail: 'scan' }, { abroad: true, nights: 35 }).ok, true);
  assert.equal(validateAnswers({ visa: 'need' }, { abroad: false, nights: 7 }).ok, false);
  assert.equal(validateAnswers({ money: 'wise' }, { abroad: false, nights: 7 }).ok, false);
  assert.equal(validateAnswers({ money: 'bills' }, { abroad: false, nights: 7 }).ok, true);

  assert.equal(validateTopicState({ said: ['pet'], added: ['pool'], decLater: ['dates', 'mail'] }).ok, true);
  assert.equal(validateTopicState({ said: ['unknown'] }).ok, false);
  assert.equal(validateTopicState({ decLater: ['bogus'] }).ok, false);
});

test('T1.4 175-sentence T0.3 corpus: valid answers, first-screen topics, laterTopics, counts, and decisionsOpen', () => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => {
    throw new Error('Unexpected network call during T1.4 corpus check');
  };
  try {
    const today = D(2026, 11, 7);
    setToday(today);

    for (const entry of corpus.sentences) {
      const patch = readTrip(entry.text, { today });
      const st = patchToPlannerState(patch);

      const ansCheck = validateAnswers(patch.answers, {
        abroad: patch.trip.abroad,
        nights: patch.trip.nights,
        mode: patch.trip.mode,
      });
      assert.equal(ansCheck.ok, true, `${entry.id} answers invalid: ${ansCheck.errors.join('; ')}`);

      const stateCheck = validateTopicState({ said: patch.said });
      assert.equal(stateCheck.ok, true, `${entry.id} said invalid: ${stateCheck.errors.join('; ')}`);

      const fs = firstScreenTopics(st);
      assert.equal(fs.showDates, !st.leave, `${entry.id}: showDates matches !leave`);

      // First screen contains only mentioned (said) or pre-answered topics that fit
      for (const topicId of fs.topics) {
        assert.ok(
          patch.said.includes(topicId) || handled(topicId, st),
          `${entry.id}: unexpected unmentioned topic '${topicId}' on first screen`
        );
      }

      // Unmentioned defaults (house, papers) never appear in first-screen topics
      for (const defTopic of ['house', 'papers']) {
        if (!patch.said.includes(defTopic) && !handled(defTopic, st)) {
          assert.ok(!fs.topics.includes(defTopic), `${entry.id}: default '${defTopic}' leaked onto first screen`);
        }
      }

      // laterTopics is exact complement of inPlan within topicsAll
      const all = topicsAll(st);
      const laterSet = new Set(fs.later);
      for (const id of all) {
        assert.equal(laterSet.has(id), !inPlan(id, st), `${entry.id}: laterTopics complement mismatch for ${id}`);
      }

      // counts covers first-screen topics + open Dates only
      const doneCount = fs.topics.filter((id) => handled(id, st)).length;
      const expectedApp = fs.topics.length + (st.leave ? 0 : 1);
      assert.deepEqual(fs.counts, {
        app: expectedApp,
        done: doneCount,
        na: 0,
        left: expectedApp - doneCount,
      }, `${entry.id}: counts mismatch`);

      // decisionsOpen starts with 'dates' when no exact leave date, followed by open in-plan topics
      const dec = decisionsOpen(st);
      if (!st.leave) {
        assert.equal(dec[0], 'dates', `${entry.id}: 'dates' must be first decision when leave is unset`);
      } else {
        assert.ok(!dec.includes('dates'), `${entry.id}: 'dates' must not be open when leave is set`);
      }
      for (const d of dec) {
        if (d !== 'dates') {
          assert.equal(handled(d, st), false, `${entry.id}: handled topic '${d}' in decisionsOpen`);
        }
      }
    }
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('T1.4 Amendment 1 §6 three test sentences match first-screen and Next-to-decide rules', () => {
  setToday(D(2026, 11, 7));

  // 1. Lisbon in April for 8 nights. The dog stays with my sister.
  resetState();
  readWords('Lisbon in April for 8 nights. The dog stays with my sister.');
  finishPlanState(true);
  const f1 = firstScreenTopics();
  assert.equal(f1.showDates, true);
  assert.deepEqual(f1.topics, ['pet']);
  assert.equal(handled('pet'), true);
  assert.equal(needsMore('pet'), false);
  assert.match(tcard('pet'), /^<div class="tk fd"/);
  assert.deepEqual(decisionsOpen(), ['dates']);
  assert.ok(!f1.topics.includes('house') && !f1.topics.includes('papers'));
  const html1 = renderChecklist();
  assert.match(html1, /come later, on your plan\. Add only what fits your trip\./);

  // 2. 2 weeks in Japan in May with my wife and our 2 kids. The cat stays home, need someone for the mail.
  resetState();
  readWords('2 weeks in Japan in May with my wife and our 2 kids. The cat stays home, need someone for the mail.');
  finishPlanState(true);
  const f2 = firstScreenTopics();
  assert.equal(f2.showDates, true);
  assert.deepEqual(f2.topics, ['pet', 'mail']);
  assert.deepEqual(decisionsOpen(), ['dates', 'pet', 'mail']);
  assert.equal(f2.counts.app, 3);

  // 3. Long weekend in Mexico City, flying from Chicago.
  resetState();
  readWords('Long weekend in Mexico City, flying from Chicago.');
  finishPlanState(true);
  const f3 = firstScreenTopics();
  assert.equal(f3.showDates, true);
  assert.deepEqual(f3.topics, ['flights', 'getting']);
  assert.deepEqual(decisionsOpen(), ['dates', 'flights', 'getting']);
  assert.equal(f3.counts.app, 3);
});

test('T1.4 Next to decide, Decide later, Anything else to sort, needsMore(), and domestic gating', () => {
  setToday(D(2026, 11, 7));
  resetState();
  readWords('2 weeks in Japan in May with my wife and our 2 kids. The cat stays home, need someone for the mail.');
  finishPlanState(true);

  assert.deepEqual(decisionsOpen(), ['dates', 'pet', 'mail']);
  decLater('dates');
  assert.deepEqual(decisionsOpen(), ['pet', 'mail', 'dates']);

  // Adding a topic from "Anything else to sort?" promotes it to first decision and removes from laterTopics & decLater
  decLater('pool');
  addTopic('pool');
  assert.equal(decisionsOpen()[0], 'pool');
  assert.ok(!laterTopics().includes('pool'));
  assert.ok(!S.decLater.includes('pool'));

  // Helper follow-up keeps pet card open until helper name is provided
  S.ch.pet = 'known';
  S.helper.pet = '';
  assert.equal(needsMore('pet'), true);
  assert.doesNotMatch(tcard('pet'), /^<div class="tk fd"/);
  S.helper.pet = 'Sister';
  assert.equal(needsMore('pet'), false);
  assert.match(tcard('pet'), /^<div class="tk fd"/);

  // Domestic gating hides papers, visa, phone; mail scan only appears > 30 nights
  resetState({ abroad: false, nights: 10, where: 'Asheville', w: { house: true, mail: true }, said: { mail: 1 } });
  assert.equal(fits('papers'), false);
  assert.equal(fits('visa'), false);
  assert.equal(fits('phone'), false);
  assert.ok(!topicsAll().includes('visa'));
  assert.equal(optByKey('mail', 'scan'), null);

  S.nights = 35;
  assert.ok(optByKey('mail', 'scan'));
  assert.equal(status('visa', 'need')[1], 'Entry rules to check');
});

test('T1.4 copy rules, inline script parsing, and dark-mode SQLite D1 gating', async () => {
  const bannedCopy = /\b(book|booked|booking|reserve|reserved|reserving|rover|trustedhousesitters|miso)\b/i;
  const bannedAi = /\bAI\b/;
  for (const rel of ['src/data/planAnswers.js', 'planner/topics.js', 'planner/questions.js', 'planner/render-next.js']) {
    const content = read(rel);
    // D-202: the boarding answer's link label is "Boarding on Rover", a plain unsponsored link the owner approved; no other brand name is allowed.
    assert.doesNotMatch(content.split('Boarding on Rover').join('').split('Sitters on Rover').join(''), bannedCopy, `Banned copy found in ${rel}`);
    assert.doesNotMatch(content, bannedAi, `"AI" copy found in ${rel}`);
  }
  const checklistSrc = read('planner/render-checklist.js');
  assert.doesNotMatch(checklistSrc, /Booked, from your confirmation/);
  assert.match(checklistSrc, /From your confirmation/);
  assert.doesNotMatch(checklistSrc, /\b(reserve|reserved|reserving|rover|trustedhousesitters|miso)\b/i);
  assert.doesNotMatch(checklistSrc, bannedAi);

  // Every inline script in start.html parses cleanly
  const html = read('start.html');
  const scriptRe = /<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi;
  let m;
  let count = 0;
  while ((m = scriptRe.exec(html))) {
    count++;
    new vm.Script(m[1], { filename: `start.html#inline-${count}` });
  }

  // Real in-memory SQLite D1 + Worker dark-mode gating
  const db = makeSqliteD1(['migrations/0000_base_schema.sql']);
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

  const darkEnv = { DB: db, ASSETS: fakeAssets, ENABLE_PLANNER_V11: 'false' };
  for (const p of ['/start', '/planner/plan-answers.js', '/planner/topics.js', '/planner/questions.js', '/planner/render-next.js']) {
    const res = await worker.fetch(new Request(`https://sparkfare.com${p}`), darkEnv, ctx);
    assert.equal(res.status, 404, `${p} must stay 404 while ENABLE_PLANNER_V11 is false`);
  }

  const onEnv = { DB: db, ASSETS: fakeAssets, ENABLE_PLANNER_V11: 'true' };
  const ansRes = await worker.fetch(new Request('https://sparkfare.com/planner/plan-answers.js'), onEnv, ctx);
  assert.equal(ansRes.status, 200);
});
