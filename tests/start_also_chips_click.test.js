// D-189: a tap on an "Also needs sorting" chip adds the topic to the plan. These drive the planner's real click listener
// against a small stand-in for the page, not only the render functions.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { S, resetState, setToday, D } from '../planner/state.js';
import { readWords, finishPlanState } from '../planner/reader.js';
import { W, counts } from '../planner/topics.js';

const els = {};
const listeners = {};
const el = (id) => (els[id] = els[id] || {
  id, innerHTML: '', textContent: '', value: '', hidden: false, style: {}, dataset: {},
  classList: { add() {}, remove() {}, toggle() {}, contains: (c) => c === 'inplan' },
  setAttribute() {}, getAttribute: () => null, appendChild() {}, addEventListener() {}, focus() {}, scrollIntoView() {},
  querySelector: () => null, querySelectorAll: () => [],
});
globalThis.document = {
  getElementById: el, querySelector: () => null, querySelectorAll: () => [], createElement: () => el('_new'),
  addEventListener: (type, fn) => { listeners[type] = listeners[type] || fn; },
  body: el('_body'), documentElement: el('_root'),
};
globalThis.window = { scrollTo() {}, matchMedia: () => ({ matches: false }), addEventListener() {}, pageYOffset: 0 };
const store = new Map();
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
globalThis.fetch = async () => ({ ok: false, status: 404, json: async () => ({}) });
globalThis.setTimeout = ((real) => (fn, ms) => { const t = real(fn, ms); if (t && t.unref) t.unref(); return t; })(globalThis.setTimeout);

setToday(D(2026, 11, 10));
await import('../planner/main.js'); // wires the click listener

const click = (action, data = {}) => {
  const node = { dataset: { action, ...data } };
  listeners.click({ target: { closest: () => node }, preventDefault() {}, stopPropagation() {} });
};
const understood = (sentence) => {
  resetState();
  readWords(sentence);
  S.text = sentence; S.home = 'SEA'; finishPlanState(true);
  S.made = true; S.view = 'plan'; S.qmore = true;
  click('go', { view: 'plan' });
};
const page = () => el('planIn').innerHTML;
const alsoBlock = () => { const h = page(); const i = h.indexOf('<h2>Also needs sorting</h2>'); return i < 0 ? '' : h.slice(i, h.indexOf('</div></div>', i)); };
const chipIds = () => [...alsoBlock().matchAll(/data-action="also-add" data-id="([a-z]+)"/g)].map((m) => m[1]);
const laterLine = () => (page().match(/<p class="later">.*?<\/p>/) || [''])[0];
const sorted = () => +page().match(/\d+ of (\d+) sorted/)[1];
const open = () => +page().match(/(\d+) still open/)[1];
const toDecide = () => +(page().match(/<span class="ntdc">1 of (\d+)</) || [0, 1])[1];

test('tapping "Mail & packages" adds its card, raises both counts, removes the chip and the "come later" mention', () => {
  understood('Lisbon in April for 8 nights. The dog stays with my sister.');
  assert.ok(chipIds().includes('mail'));
  assert.doesNotMatch(page(), /id="card-mail"/);
  const [total, left] = [sorted(), open()];
  click('also-add', { id: 'mail' });
  assert.match(page(), /id="card-mail"/);
  assert.equal(sorted(), total + 1);
  assert.equal(open(), left + 1);
  assert.ok(!chipIds().includes('mail'));
  assert.doesNotMatch(laterLine(), /Mail/);
});

test('the added topic carries into the plan after "Build my plan"', () => {
  understood('Lisbon in April for 8 nights.');
  click('to-pass');
  const before = toDecide();
  assert.doesNotMatch(page(), /id="card-mail"/);
  click('go', { view: 'plan' });
  click('also-add', { id: 'mail' });
  click('to-pass');
  assert.match(page(), /id="ntd"[\s\S]*id="card-mail"/, 'it is the next thing to decide');
  assert.equal(toDecide(), before + 1);
  assert.equal(S.w.mail, true, 'the plan steps and trip kit read S.w');
});

for (const sentence of ['Lisbon in April for 8 nights.', 'Mexico City for a long weekend, flying from Chicago.', 'Driving to Denver for a week.']) {
  test('every chip offered adds a card and one to the total: ' + sentence, () => {
    understood(sentence);
    const offered = chipIds();
    assert.ok(offered.length > 0);
    for (const id of offered) {
      understood(sentence);
      const total = counts().app;
      click('also-add', { id });
      assert.match(page(), new RegExp('id="card-' + id + '"'), id + ' has a card');
      assert.equal(counts().app, total + 1, id + ' raises the total');
      assert.ok(!chipIds().includes(id), id + ' chip is gone');
    }
  });
}

test('a domestic trip offers no chip for an abroad-only topic', () => {
  understood('Driving to Denver for a week.');
  S.abroad = false; click('go', { view: 'plan' });
  for (const id of ['papers', 'visa', 'phone']) assert.ok(!chipIds().includes(id), id);
});

test('the home-page chips still only switch the worry on and off', () => {
  resetState();
  click('tap-q', { id: 'mail' });
  assert.equal(S.w.mail, true);
  assert.ok(!(S.added || {}).mail);
  assert.match(el('quick').innerHTML, new RegExp('aria-pressed="true" data-action="tap-q" data-id="mail"'));
  click('tap-q', { id: 'mail' });
  assert.equal(S.w.mail, false);
  assert.ok(W.some((w) => w.id === 'mail'));
});

test('the click handler has no case written twice (only the first one would run)', () => {
  const cases = [...fs.readFileSync('planner/main.js', 'utf8').match(/function handleAction\([\s\S]*?\n\}\r?\n/)[0].matchAll(/^    case '([^']+)'/gm)].map((m) => m[1]);
  assert.ok(cases.length > 30);
  assert.deepEqual(cases.filter((c, i) => cases.indexOf(c) !== i), []);
});
