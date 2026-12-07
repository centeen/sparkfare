import { S, trip, wantsFlights } from './state.js';
import { handled } from './questions.js';

export const W = [
  { id: 'pet', l: 'Pets', ic: 'paw' },
  { id: 'house', l: 'The house', ic: 'home' },
  { id: 'mail', l: 'Mail & packages', ic: 'mail' },
  { id: 'plants', l: 'Plants & garden', ic: 'plant' },
  { id: 'money', l: 'Money', ic: 'card' },
  { id: 'getting', l: 'Getting there', ic: 'car' },
  { id: 'papers', l: 'Passports', ic: 'pass' },
  { id: 'phone', l: 'Phone abroad', ic: 'sim' },
  { id: 'visa', l: 'Visa & entry', ic: 'globe' },
  { id: 'security', l: 'Home security', ic: 'shield' },
  { id: 'pool', l: 'Pool or hot tub', ic: 'pool' },
  { id: 'car', l: 'Car at home', ic: 'key' },
  { id: 'flights', l: 'Flights', ic: 'plane' },
];

export const TID = {
  paw: 'pet',
  home: 'house',
  lock: 'house',
  mail: 'mail',
  plant: 'plants',
  card: 'money',
  car: 'getting',
  pass: 'papers',
  sim: 'phone',
  plane: 'flights',
  shield: 'security',
  pool: 'pool',
  key: 'car',
  globe: 'visa',
};

export const GROUPS = [
  ['Getting there', ['flights', 'getting']],
  ['Papers, money and phone', ['papers', 'visa', 'money', 'phone']],
  ['At home', ['pet', 'house', 'security', 'mail', 'plants', 'pool', 'car']],
];

export function wById(id) {
  for (let i = 0; i < W.length; i++) if (W[i].id === id) return W[i];
  return null;
}

export function sel() {
  return W.filter((w) => S.w[w.id]).map((w) => w.id);
}

export function fits(id) {
  if (S.abroad === false && (id === 'papers' || id === 'phone')) return false;
  return true;
}

export function topicsAll() {
  const ab = S.abroad !== false;
  const out = [];
  GROUPS.forEach((g) => {
    g[1].forEach((id) => {
      if (id === 'flights' && !wantsFlights()) return;
      if (!ab && (id === 'papers' || id === 'phone' || id === 'visa')) return;
      out.push(id);
    });
  });
  return out;
}

export function inPlan(id) {
  return !!((S.said || {})[id] || (S.added || {})[id] || handled(id));
}

export function laterTopics() {
  return topicsAll().filter((i) => !inPlan(i));
}

export function mention(id) {
  if (S.said) return !!S.said[id];
  return !!S.w[id] && !(S.ansW || {})[id];
}

export function counts() {
  const t = trip();
  const tops = topicsAll().filter(inPlan);
  const app = tops.length + (t.leave ? 0 : 1);
  const done = tops.filter(handled).length;
  return { app, done, na: 0, left: app - done };
}

export function decisionsOpen() {
  const t = trip();
  const out = topicsAll().filter((i) => inPlan(i) && fits(i) && !handled(i));
  if (!t.leave) out.unshift('dates');
  const lt = S.decLater || [];
  out.sort((a, b) => {
    if (a === S.decFirst) return -1;
    if (b === S.decFirst) return 1;
    return lt.indexOf(a) - lt.indexOf(b);
  });
  return out;
}

export function allIds() {
  const L = S.late || [];
  const ids0 = sel().filter((i) => i !== 'flights' && fits(i));
  const base = ids0.filter((i) => L.indexOf(i) < 0);
  const wf = wantsFlights();
  if (wf && L.indexOf('flights') < 0) {
    if (S.fromDeal) base.unshift('flights');
    else base.push('flights');
  }
  return base.concat(L.filter((i) => (i === 'flights' ? wf : ids0.indexOf(i) >= 0)));
}

export function cardIds() {
  const A = S.ask || {};
  const O = S.open || {};
  return allIds().filter((i) => A[i] || O[i] || handled(i) || (i === 'flights' && S.fromDeal));
}

export function laterIds() {
  const v = cardIds();
  const a = allIds().filter((i) => v.indexOf(i) < 0);
  const r = W.filter((w) => !S.w[w.id] && !(w.id === 'flights' && wantsFlights()) && fits(w.id) && v.indexOf(w.id) < 0 && a.indexOf(w.id) < 0).map((w) => w.id);
  return a.concat(r);
}
