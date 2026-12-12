// D-202 PR 2: affiliate-led answers on "Here's what I understood".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Q, status, cardHTML } from '../planner/questions.js';
import { S, resetState } from '../planner/state.js';
import { allowedAnswerIds } from '../src/data/planAnswers.js';
import { resolveLink, PLANNER_PARTNERS } from '../src/data/planLinks.js';
import { livePartners } from '../planner/partners.js';
const setLivePartners = (list) => { livePartners.clear(); list.forEach((s) => livePartners.add(s)); };

const read = (f) => fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
const flying = { abroad: true, mode: 'plane', nights: 8, home: 'JFK', w: { pet: true }, pet: { kinds: ['dog'] }, ch: {} };
const ids = (q) => q.o.map((o) => o[0]);
const link = (q, id) => (q.o.find((o) => o[0] === id) || [])[4] || null;

test('the new partners are in the planner list, and a not-live one resolves to no link', () => {
  for (const s of ['qeeq', 'getrentacar', 'gettransfer', 'petcube', 'discountfilterstore']) {
    assert.ok(PLANNER_PARTNERS.includes(s), s);
    assert.equal(resolveLink({ type: 'partner', target: s }, { livePartners: [] }), null, s + ' shows nothing while not live');
    assert.match(resolveLink({ type: 'partner', target: s }, { livePartners: [s], ruleId: 'x', bucket: '1-7' }).href, new RegExp('^/out/' + s + '\\?src=planner'));
  }
  assert.equal(resolveLink({ type: 'partner', target: 'getrentacar', fallback: { type: 'partner', target: 'qeeq' } }, { livePartners: ['qeeq'] }).slug, 'qeeq');
});

test('pool: the self answer comes first and carries the filter link; the others are unchanged and visible', () => {
  const q = Q('pool', flying);
  assert.equal(q.q, 'Pool or hot tub: what needs doing before you go?');
  assert.deepEqual(ids(q), ['self', 'service', 'someone']);
  assert.deepEqual(link(q, 'self'), ['Pool and hot-tub filters', 'p', 'discountfilterstore']);
  assert.equal(link(q, 'service'), null); assert.equal(link(q, 'someone'), null);
  assert.deepEqual(status('pool', 'self', flying), ['todo', 'Filter, water and timer to do']);
  const steps = read('planner/plan-steps.js');
  assert.match(steps, /id: 'pool-self'[\s\S]*?title: 'Clean or swap the filter, balance the water, set the pump timer'[\s\S]*?link: \{ type: 'partner', label: 'Pool and hot-tub filters', target: 'discountfilterstore' \}/);
  assert.equal(steps, read('src/data/planSteps.js'));
});

test('pets: family and usual sitter carry Petcube; boarding goes to Rover; nobody is pre-picked', () => {
  const q = Q('pet', flying);
  assert.match(q.q, /^Who's looking after /);
  assert.deepEqual(link(q, 'known'), ['Pet cameras', 'p', 'petcube']);
  assert.deepEqual(link(q, 'usual'), ['Pet cameras', 'p', 'petcube']);
  assert.deepEqual(link(q, 'board'), ['Boarding on Rover', 'f', 'search:pet-sitters']);
  assert.deepEqual(link(q, 'paid'), ['Sitters on Rover', 'f', 'search:pet-sitters'], 'the new-sitter link says where it goes (Guard N5)');
  assert.notEqual((link(q, 'with') || [])[1], 'p', 'coming with us carries no partner link');
  assert.match(q.o.find((o) => o[0] === 'board')[2], /^Overnight stays with a local host$/);
});

test('car: flying offers rent first (qeeq behind getrentacar), then airport parking; not flying has no rent', () => {
  const q = Q('car', flying);
  assert.equal(q.q, 'Any cars to sort for this trip?');
  assert.deepEqual(ids(q), ['rent', 'airport', 'drive', 'garage']);
  assert.deepEqual(link(q, 'rent'), ['Rental cars', 'p', 'getrentacar', 'qeeq']);
  assert.deepEqual(link(q, 'airport'), ['Airport parking', 'p', 'parking-access']);
  const d = Q('car', { ...flying, mode: 'car', abroad: false });
  assert.deepEqual(ids(d), ['drive', 'garage', 'airport']);
  assert.deepEqual(status('car', 'rent', flying), ['todo', 'Rental car to compare']);
  assert.deepEqual(status('car', 'airport', flying), ['todo', 'Parking to line up']);
  assert.ok(allowedAnswerIds('car', { mode: 'plane' }).includes('rent'));
  assert.ok(!allowedAnswerIds('car', { mode: 'car' }).includes('rent'));
  assert.ok(!allowedAnswerIds('car', { mode: null, abroad: true }).includes('rent'), 'rent needs flying to be known');
});

test('getting there: the ride waiting on landing falls back to GetTransfer; the driving rent answer is not offered yet', () => {
  const q = Q('getting', { ...flying, mode: 'plane' });
  assert.deepEqual(link(q, 'pick'), ['Welcome Pickups', 'p', 'welcome-pickups', 'gettransfer']);
  const car = Q('getting', { ...flying, mode: 'car', abroad: false });
  assert.deepEqual(ids(car), ['ok', 'chk'], 'US coverage of the rental partners is not confirmed, so no rent answer on a drive');
  const boat = Q('getting', { ...flying, mode: 'boat' });
  assert.equal(link(boat, 'park'), null);
});

test('phone and money: eSIM, then Wi-Fi with a VPN, then carrier; Wise leads with the new wording', () => {
  const q = Q('phone', flying);
  assert.deepEqual(ids(q), ['esim', 'wifi', 'carrier']);
  assert.deepEqual(link(q, 'wifi'), ['NordVPN', 'p', 'nordvpn']);
  assert.equal(q.o[0][2], 'Data when you land. Needs a phone that takes eSIMs.');
  assert.equal(q.o[2][2], 'Uses the plan you already have', 'no price comparison on the one answer with no partner link (Guard G1)');
  assert.equal(q.o[1][2], 'Plus a VPN for hotel and airport Wi-Fi');
  const m = Q('money', flying);
  assert.equal(m.o[0][0], 'wise');
  assert.equal(m.o[0][1], 'A card made for spending abroad');
  assert.equal(m.o[0][2], 'Check the fees and rate before you pick');
});

test('mail: the scan answer starts at 14 nights, first, and the hold answer keeps "Free, up to 30 days"', () => {
  const short = Q('mail', { ...flying, nights: 13 });
  assert.deepEqual(ids(short), ['hold', 'grab']);
  const mid = Q('mail', { ...flying, nights: 14 });
  assert.deepEqual(ids(mid), ['scan', 'hold', 'grab']);
  assert.deepEqual(link(mid, 'scan'), ['Mail scanning', 'p', 'us-global-mail']);
  assert.equal(mid.o[0][1], 'Read it online while away');
  assert.equal(mid.o[1][2], 'Free, up to 30 days');
  assert.ok(allowedAnswerIds('mail', { nights: 13 }).indexOf('scan') < 0);
  assert.ok(allowedAnswerIds('mail', { nights: 14 }).includes('scan'));
});

test('no answer text names a brand, says "recommended" or "popular", or promises protection', () => {
  const state = { ...flying, nights: 20, renter: false, lawn: true };
  const BANNED = /\b(recommended|popular|most people|best|cheapest|secure|protects?|deters?|burglars?|urgent|hurry|last chance|save)\b/i;
  const BRANDS = /\b(Petcube|Rover|NordVPN|Wise|Yesim|QEEQ|GetRentacar|GetTransfer|DiscountFilterStore|Parking Access|Welcome Pickups|US Global Mail)\b/i;
  for (const id of ['pet', 'house', 'mail', 'plants', 'money', 'getting', 'phone', 'pool', 'car', 'security', 'visa', 'papers']) {
    const q = Q(id, state);
    if (!q) continue;
    for (const o of q.o) {
      const text = [q.q, o[1], o[2], o[3]].filter(Boolean).join(' | ');
      assert.doesNotMatch(text, BANNED, id + '.' + o[0]);
      assert.doesNotMatch(text, BRANDS, id + '.' + o[0] + ': a brand is named only in the link label');
    }
  }
});

test('every answer on a question card is an enabled button and none is pre-selected', () => {
  resetState();
  Object.assign(S, { abroad: true, mode: 'plane', nights: 20, home: 'JFK', where: 'Lisbon, Portugal' });
  S.w = { pet: true, pool: true, car: true, mail: true, phone: true, money: true };
  S.pet = { kinds: ['dog'], kind: 'dog' };
  for (const id of ['pet', 'pool', 'car', 'mail', 'phone', 'money']) {
    const h = cardHTML(id);
    const buttons = [...h.matchAll(/<button class="an"[^>]*>/g)].map((m) => m[0]);
    assert.ok(buttons.length >= 2, id);
    for (const b of buttons) assert.doesNotMatch(b, /disabled|aria-pressed="true"|aria-disabled/, id);
  }
});

test('the tag "Comes with a link" shows only on an answer whose partner is live', () => {
  resetState();
  Object.assign(S, { abroad: true, mode: 'plane', nights: 20, home: 'JFK', where: 'Lisbon, Portugal' });
  S.w = { phone: true };
  setLivePartners([]);
  assert.doesNotMatch(cardHTML('phone'), /Comes with a link/);
  setLivePartners(['yesim', 'nordvpn']);
  const h = cardHTML('phone');
  assert.equal([...h.matchAll(/Comes with a link/g)].length, 2);
  setLivePartners([]);
});

test('the links copies stay in step', () => {
  assert.equal(read('src/data/planLinks.js'), read('planner/plan-links.js'));
  assert.equal(read('src/data/planAnswers.js'), read('planner/plan-answers.js'));
});

test('Guard G3: the pet card shows all five answers, so the one without a partner link is not behind a tap', () => {
  resetState();
  Object.assign(S, { abroad: true, mode: 'plane', nights: 8, home: 'JFK', where: 'Lisbon, Portugal' });
  S.w = { pet: true }; S.pet = { kinds: ['dog'], kind: 'dog' };
  const h = cardHTML('pet');
  assert.equal([...h.matchAll(/<button class="an"/g)].length, 5);
  assert.doesNotMatch(h, /Other options/);
  assert.ok(h.indexOf('data-key="board"') < h.indexOf('data-key="paid"'), 'order stays known, usual, board, paid, with');
  S.w = { house: true };
  assert.match(cardHTML('house'), /Other options/, 'other cards keep four visible');
});

test('Guard G4: after a choice the sponsored line sits beside the partner link, and the link carries no traveler data', () => {
  resetState();
  Object.assign(S, { abroad: true, mode: 'plane', nights: 8, home: 'JFK', where: 'Lisbon, Portugal', leave: new Date(Date.UTC(2027, 3, 10)) });
  S.w = { pet: true }; S.pet = { kinds: ['dog'], kind: 'dog', name: 'Biscuit' };
  setLivePartners(['petcube']);
  S.ch = { pet: 'known' };
  const h = cardHTML('pet');
  const svc = h.match(/<div class="svc">([\s\S]*?)<\/div>/)[1];
  assert.match(svc, /Sponsored links here: Sparkfare may earn a commission/);
  const href = svc.match(/href="([^"]+)"/)[1];
  assert.match(href.replace(/&amp;/g, '&'), /^\/out\/petcube\?src=planner&rule=[a-z0-9-]*&bucket=[0-9a-z+-]*$/);
  assert.doesNotMatch(href, /Biscuit|JFK|Lisbon|2027|04-10/i);
  S.ch = { pet: 'board' };
  assert.doesNotMatch(cardHTML('pet'), /Sponsored links here/, 'a plain Rover link is not sponsored, so no sponsored line');
  setLivePartners([]);
});

test('Guard notes N1 to N3 applied: softer holiday line, rental checklist caveat, no repeated parking or garage wording', () => {
  const pet = Q('pet', flying).o.find((o) => o[0] === 'usual');
  assert.match(pet[3], /^Ask early, especially around holidays\./);
  const rent = Q('car', flying).o.find((o) => o[0] === 'rent');
  assert.match(rent[3], /Check what the rental company asks for\.$/);
  const car = Q('car', flying);
  const getting = Q('getting', flying);
  assert.notEqual(car.o.find((o) => o[0] === 'airport')[3], getting.o.find((o) => o[0] === 'park')[3]);
  const g = car.o.find((o) => o[0] === 'garage');
  assert.notEqual(g[2], g[3]);
  assert.ok(!g[3].startsWith(g[2]));
});
