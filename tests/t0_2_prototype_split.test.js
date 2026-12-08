import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { pathToFileURL } from 'node:url';

import worker from '../src/index.js';
import {
  S, D, setToday, resetState, trip,
} from '../planner/state.js';
import { readWords, finishPlanState } from '../planner/reader.js';
import { parseBooking, SAMPLE as BOOKING_SAMPLE } from '../planner/booking.js';
import {
  topicsAll, inPlan, laterTopics, counts, decisionsOpen,
} from '../planner/topics.js';
import { status } from '../planner/questions.js';
import { stepsOut, phase, dLabel } from '../planner/steps.js';
import { noteSecs } from '../planner/notes.js';
import { askDraft } from '../planner/ask.js';
import { kit } from '../planner/kit.js';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n');

const PLANNER_JS_FILES = fs.readdirSync(path.join(ROOT, 'planner'))
  .filter((f) => f.endsWith('.js'))
  .sort()
  .map((f) => `planner/${f}`);

function createV13Sandbox() {
  const html = read('docs/prototypes/sparkfare_prototype_v13.html');
  const scriptStart = html.indexOf('<script>');
  const scriptEnd = html.lastIndexOf('</script>');
  assert.ok(scriptStart > 0 && scriptEnd > scriptStart, 'v13 <script> block found');
  let js = html.slice(scriptStart + 8, scriptEnd);
  // Expose internal function declarations and let-free var bindings onto sandbox for snapshot testing
  js = js.trim().replace(/^\{/, '');
  // Replace last lines auto-boot so sandbox only loads definitions cleanly
  const bootIdx = js.indexOf('renderEx();renderQuick();');
  assert.ok(bootIdx > 0, 'v13 boot block found');
  js = js.slice(0, bootIdx);

  const FROZEN_NOW = Date.UTC(2026, 11, 7, 12, 0, 0);
  const RealDate = Date;
  class MockDate extends RealDate {
    constructor(...args) {
      if (args.length === 0) super(FROZEN_NOW);
      else super(...args);
    }
    static now() { return FROZEN_NOW; }
  }

  const noopEl = () => ({
    innerHTML: '', textContent: '', value: '', style: {}, hidden: false,
    classList: { add() {}, remove() {}, toggle() { return false; }, contains() { return false; } },
    setAttribute() {}, getAttribute() { return null; }, focus() {}, scrollIntoView() {},
    querySelector() { return null; }, querySelectorAll() { return []; },
    addEventListener() {}, dispatchEvent() {},
  });

  const sandbox = {
    Date: MockDate,
    Math, JSON, RegExp, Array, Object, String, Number, Boolean, Error,
    encodeURIComponent, decodeURIComponent, parseInt, parseFloat, isNaN,
    setTimeout: () => 0, clearTimeout: () => {}, setInterval: () => 0, clearInterval: () => {},
    requestAnimationFrame: () => 0,
    matchMedia: () => ({ matches: true }),
    location: { hash: '' },
    navigator: {},
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    document: {
      body: { classList: { add() {}, remove() {}, contains() { return false; } }, appendChild() {} },
      documentElement: { classList: { toggle() { return false; } } },
      getElementById: () => noopEl(),
      querySelector: () => null,
      querySelectorAll: () => [],
      createElement: () => noopEl(),
    },
    addEventListener() {},
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(js, sandbox);
  // Neutralize DOM side effects in go() and renderQuick()/renderDeals()
  sandbox.renderQuick = () => {};
  sandbox.renderDeals = () => {};
  sandbox.go = () => {};
  return sandbox;
}

const TWENTY_INPUTS = [
  // 3 Dec 7 test sentences (Amendment 1 §6)
  'Lisbon in April for 8 nights. The dog stays with my sister.',
  '2 weeks in Japan in May with my wife and our 2 kids. The cat stays home, need someone for the mail.',
  'Long weekend in Mexico City, flying from Chicago.',
  // 17 diverse trip sentences covering v13 reader, people, places, relative dates, new topics
  'Family of 4 going to London July 10 to July 19 from Seattle. Need to check visas and install a security alarm.',
  'Solo trip to Nice in June for 5 nights from Boston. Leaving my car in the garage.',
  'Visiting Split next month with my husband. Pool service comes Tuesdays.',
  'Thanksgiving trip to Turkey, flying from JFK with my parents. Dog goes to boarding.',
  'Domestic road trip to Asheville with my dog Rex. Neighbor checks the house.',
  'Renting in Chicago, heading to Amsterdam in 3 weeks for 10 nights. Need an eSIM and travel card.',
  'Heading to Florence and Venice in September for 12 nights. Cat stays with Aunt Maya; check passports.',
  'Spring break in Cancún for 6 nights from Atlanta. Hot tub needs covering and need airport parking.',
  'Going to Jordan for 9 nights from Newark. Need visa and mail hold.',
  'Driving to Maine for a week with our 2 kids aged 9 and 6. Lawn needs mowing and packages piling up.',
  'Cruise to the Bahamas in October for 7 nights from Miami. Sump pump and pipes worry me.',
  'Trip to Tokyo for 40 nights with no pets, flying from SFO. Need mail forwarding and prescriptions.',
  'We are going to Costa Rica in August for 8 nights. Our usual sitter watches the bird.',
  'Flying to Dublin from Philadelphia March 14-22 with Sam and Alex. Need someone for plants.',
  'Weekend in Austin next weekend, driving from Dallas. Car stays in the driveway? No, driving.',
  'Girl\'s trip to Tulum in February for 5 nights from Houston. Alarm and lights on timers.',
  'Turkey dinner at home before driving to the beach for 4 nights.',
];

function snapshotFromV13State(sb, answers = {}) {
  setToday(D(2026, 11, 7));
  resetState({
    where: sb.S.where || '',
    stops: Array.from(sb.S.stops || []),
    abroad: sb.S.abroad,
    home: sb.S.home,
    nights: sb.S.nights,
    month: sb.S.month,
    leave: sb.S.leave ? new Date(sb.S.leave.getTime()) : null,
    trav: sb.S.trav,
    party: Array.from(sb.S.party || []),
    kids: !!sb.S.kids,
    family: !!sb.S.family,
    nKids: sb.S.nKids || 0,
    kidAges: Array.from(sb.S.kidAges || []),
    travGuess: !!sb.S.travGuess,
    mode: sb.S.mode || null,
    w: JSON.parse(JSON.stringify(sb.S.w || {})),
    said: JSON.parse(JSON.stringify(sb.S.said || {})),
    ch: Object.assign(JSON.parse(JSON.stringify(sb.S.ch || {})), answers),
    helper: JSON.parse(JSON.stringify(sb.S.helper || {})),
    pet: JSON.parse(JSON.stringify(sb.S.pet || {})),
    extras: Array.from(sb.S.extras || []),
    renter: !!sb.S.renter,
    lawn: !!sb.S.lawn,
    occ: sb.S.occ || null,
    ask: JSON.parse(JSON.stringify(sb.S.ask || {})),
    made: true,
  });

  const st = stepsOut();
  return JSON.parse(JSON.stringify({
    topicsAll: topicsAll(),
    inPlan: topicsAll().filter(inPlan),
    laterTopics: laterTopics(),
    counts: counts(),
    decisionsOpen: decisionsOpen(),
    steps: st.map((x) => ({
      off: x.off, ic: x.ic, t: x.t, why: x.why, who: x.who,
      phase: phase(x.off), dLabel: dLabel(x.off),
      link: x.link || null, ask: x.ask || null, share: x.share || null,
    })),
    noteSecsPet: noteSecs('pet'),
    noteSecsHouse: noteSecs('house'),
    askPetShort: askDraft('pet', 'short', false),
    askHouseWarm: askDraft('house', 'warm', true),
    kitKeys: Object.keys(kit()),
    visaStatus: S.ch.visa ? status('visa', S.ch.visa) : null,
    securityStatus: S.ch.security ? status('security', S.ch.security) : null,
  }));
}

function snapshotModules(text, answers = {}) {
  setToday(D(2026, 11, 7));
  resetState();
  readWords(text);
  S.text = text;
  finishPlanState(true);
  Object.entries(answers).forEach(([k, v]) => { S.ch[k] = v; });
  return JSON.parse(JSON.stringify({
    where: S.where || '',
    stops: S.stops || [],
    abroad: S.abroad,
    home: S.home,
    nights: S.nights,
    month: S.month,
    leave: S.leave ? S.leave.toISOString().slice(0, 10) : null,
    trav: S.trav,
    party: S.party || [],
    kids: !!S.kids,
    nKids: S.nKids || 0,
    kidAges: S.kidAges || [],
    travGuess: !!S.travGuess,
    w: S.w,
    said: S.said,
    ch: S.ch,
    helper: S.helper,
    pet: S.pet,
  }));
}

function snapshotV13(sb, text, answers = {}) {
  sb.S.home = null;
  sb.S.email = null;
  sb.resetPlan(true);
  sb.readWords(text);
  sb.S.text = text;
  sb.finishPlan(true);
  Object.entries(answers).forEach(([k, v]) => { sb.S.ch[k] = v; });

  const st = sb.stepsOut();
  return JSON.parse(JSON.stringify({
    topicsAll: Array.from(sb.topicsAll()),
    inPlan: Array.from(sb.topicsAll().filter(sb.inPlan)),
    laterTopics: Array.from(sb.laterTopics()),
    counts: JSON.parse(JSON.stringify(sb.counts())),
    decisionsOpen: Array.from(sb.decisionsOpen()),
    steps: st.map((x) => ({
      off: x.off, ic: x.ic, t: x.t, why: x.why, who: x.who,
      phase: sb.phase(x.off), dLabel: sb.dLabel(x.off),
      link: x.link ? Array.from(x.link) : null, ask: x.ask || null, share: x.share || null,
    })),
    noteSecsPet: Array.from(sb.noteSecs('pet')).map((r) => Array.from(r)),
    noteSecsHouse: Array.from(sb.noteSecs('house')).map((r) => Array.from(r)),
    askPetShort: sb.askDraft('pet', 'short', false),
    askHouseWarm: sb.askDraft('house', 'warm', true),
    kitKeys: Object.keys(sb.kit()),
    visaStatus: sb.S.ch.visa ? Array.from(sb.status('visa', sb.S.ch.visa)) : null,
    securityStatus: sb.S.ch.security ? Array.from(sb.status('security', sb.S.ch.security)) : null,
  }));
}

test('20-input v13 snapshot parity matches prototype v13 across topics, steps, notes, ask, and kit', () => {
  const sb = createV13Sandbox();
  assert.equal(TWENTY_INPUTS.length, 20, 'exactly 20 fixed inputs');

  TWENTY_INPUTS.forEach((sentence, idx) => {
    const extraAns = idx === 3 ? { visa: 'need', security: 'alarm' } : idx === 10 ? { pool: 'service' } : {};
    const expected = snapshotV13(sb, sentence, extraAns);
    const actual = snapshotFromV13State(sb, extraAns);
    assert.deepEqual(actual, expected, `Snapshot mismatch on input #${idx + 1}: ${sentence}`);
  });
});

test('3 Dec 7 test sentences match Amendment 1 §6 first-screen expectations', () => {
  // 1. Lisbon in April for 8 nights. The dog stays with my sister.
  const s1 = snapshotModules(TWENTY_INPUTS[0]);
  assert.equal(s1.where, 'Lisbon');
  assert.equal(s1.nights, 8);
  assert.equal(s1.said.pet, 1);
  assert.equal(s1.ch.pet, 'known');
  assert.equal(s1.helper.pet, 'your sister');
  assert.equal(s1.said.house, undefined, 'The house never tagged From what you said');
  assert.equal(s1.said.papers, undefined, 'Passports never tagged From what you said');

  // 2. 2 weeks in Japan in May with my wife and our 2 kids. The cat stays home, need someone for the mail.
  const s2 = snapshotModules(TWENTY_INPUTS[1]);
  assert.equal(s2.where, 'Japan');
  assert.equal(s2.nights, 14);
  assert.equal(s2.trav, 4);
  assert.equal(s2.nKids, 2);
  assert.equal(s2.said.pet, 1);
  assert.equal(s2.said.mail, 1);

  // 3. Long weekend in Mexico City, flying from Chicago.
  const s3 = snapshotModules(TWENTY_INPUTS[2]);
  assert.equal(s3.where, 'Mexico City');
  assert.equal(s3.home, 'ORD');
  assert.equal(s3.nights, 3);
  assert.equal(s3.leave, null);
  assert.equal(s3.said.flights, 1);
  assert.equal(s3.said.getting, 1);
});

test('parseBooking matches prototype v13 and strips 13-19 digit card numbers', () => {
  const sb = createV13Sandbox();
  setToday(D(2026, 11, 7));
  const raw = BOOKING_SAMPLE + '\nCard: 4111 2222 3333 4444\nAlt: 5500-0000-0000-0004';
  const modRes = parseBooking(raw);
  const v13Res = sb.parseBooking(raw);
  assert.deepEqual(
    {
      codes: modRes.codes,
      dates: modRes.dates.map((d) => d.toISOString()),
      trav: modRes.trav,
      flights: modRes.flights,
      stay: modRes.stay,
      home: modRes.home,
      dest: modRes.dest,
      where: modRes.where,
      abroad: modRes.abroad,
      nights: modRes.nights,
    },
    {
      codes: Array.from(v13Res.codes),
      dates: Array.from(v13Res.dates).map((d) => d.toISOString()),
      trav: v13Res.trav,
      flights: v13Res.flights,
      stay: v13Res.stay,
      home: v13Res.home,
      dest: v13Res.dest,
      where: v13Res.where,
      abroad: v13Res.abroad,
      nights: v13Res.nights,
    }
  );
  // Card number with 16 digits cannot inject bogus dates/counts
  const cardOnly = parseBooking('Paid with 4532 1212 2027 8901 for JFK to LIS');
  assert.deepEqual(cardOnly.dates, []);
  assert.equal(cardOnly.where, 'Lisbon');
});

test('zero inline event handlers remain in start.html or any planner/*.js module', () => {
  const inlineRe = /\bon(?:click|change|input|keydown|keyup|submit|toggle)\s*=/i;
  const targets = ['start.html', ...PLANNER_JS_FILES];
  for (const rel of targets) {
    assert.doesNotMatch(read(rel), inlineRe, `Inline event handler found in ${rel}`);
  }
});

test('dead v13 leftovers, hash routing, prototype banner, and .showModal() are absent', () => {
  const banned = [
    /\bsetNA\b/,
    /\bunNA\b/,
    /\bnaLine\b/,
    /\bopenRow\b/,
    /\bNAL\b/,
    /\.nab\b/,
    /\.nac\b/,
    /\.rwo\b/,
    /\.rwl\s+\.tk\.rw\b/,
    /\.showModal\(/,
    /PROTOTYPE v13/,
    /location\.hash/,
    /\bhashchange\b/,
    /Give feedback/,
  ];
  const targets = ['start.html', 'planner/planner.css', ...PLANNER_JS_FILES];
  for (const rel of targets) {
    const content = read(rel);
    for (const re of banned) {
      assert.doesNotMatch(content, re, `Banned leftover ${re} found in ${rel}`);
    }
  }
});

test('no hex colour literals, var(--spark), or Archivo font appear in start.html, planner/planner.css, or planner/*.js', () => {
  const hexRe = /(?<=[:\s(,"'])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{4}|[0-9a-fA-F]{3})\b(?![-\w])/;
  const targets = ['start.html', 'planner/planner.css', ...PLANNER_JS_FILES];
  for (const rel of targets) {
    const content = read(rel);
    assert.doesNotMatch(content, hexRe, `Hex colour literal found in ${rel}`);
    assert.doesNotMatch(content, /var\(--spark\)/i, `var(--spark) found in ${rel}`);
  }
  assert.doesNotMatch(read('planner/planner.css'), /Archivo/i, 'Archivo font must not be used in planner.css');
  assert.doesNotMatch(read('start.html'), /Archivo|fonts\.googleapis\.com/i, 'start.html must use self-hosted Space Grotesk/Inter');
});

test('every planner/*.js module imports cleanly and every inline script in start.html parses', async () => {
  for (const rel of PLANNER_JS_FILES) {
    const mod = await import(pathToFileURL(path.join(ROOT, rel)).href);
    assert.ok(mod, `${rel} imported cleanly`);
  }
  const html = read('start.html');
  const scriptRe = /<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi;
  let m;
  let count = 0;
  while ((m = scriptRe.exec(html))) {
    count++;
    new vm.Script(m[1], { filename: `start.html#inline-${count}` });
  }
  assert.ok(html.includes('<script type="module" src="/planner/main.js"></script>'), 'start.html loads /planner/main.js');
});

test('wrangler.jsonc keeps ENABLE_PLANNER_V11 dark and lists /start, /start.html, and /planner/* in run_worker_first', () => {
  const raw = read('wrangler.jsonc');
  assert.match(raw, /"ENABLE_PLANNER_V11"\s*:\s*"false"/);
  assert.match(raw, /"run_worker_first"\s*:\s*\[[^\]]*"\/start"/);
  assert.match(raw, /"run_worker_first"\s*:\s*\[[^\]]*"\/start\.html"/);
  assert.match(raw, /"run_worker_first"\s*:\s*\[[^\]]*"\/planner\/\*"/);
});

test('Worker dark-mode gating returns 404 for /start, /start.html, and /planner/* when ENABLE_PLANNER_V11 is off', async () => {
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

  for (const flag of [undefined, 'false', '0']) {
    const env = { ASSETS: fakeAssets, ...(flag !== undefined ? { ENABLE_PLANNER_V11: flag } : {}) };
    for (const p of ['/start', '/start.html', '/planner/main.js', '/planner/planner.css']) {
      const res = await worker.fetch(new Request(`https://sparkfare.com${p}`), env, ctx);
      assert.equal(res.status, 404, `${p} must return 404 when ENABLE_PLANNER_V11=${String(flag)}`);
    }
  }

  const onEnv = { ASSETS: fakeAssets, ENABLE_PLANNER_V11: 'true' };
  const startRes = await worker.fetch(new Request('https://sparkfare.com/start'), onEnv, ctx);
  assert.equal(startRes.status, 200);
  assert.equal(startRes.headers.get('X-Robots-Tag'), 'noindex');
  assert.match(await startRes.text(), /<script type="module" src="\/planner\/main\.js"><\/script>/);

  const modRes = await worker.fetch(new Request('https://sparkfare.com/planner/main.js'), onEnv, ctx);
  assert.equal(modRes.status, 200);
});
