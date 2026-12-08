import { S } from './state.js';
import { TOPIC_GROUPS, TOPICS, ABROAD_ONLY_TOPICS, isValidTopicId } from './plan-answers.js';
import { handled } from './questions.js';

export const W = TOPICS.map(({ id, l, ic }) => ({ id, l, ic }));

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

export const GROUPS = TOPIC_GROUPS;

export function wById(id) {
  for (let i = 0; i < W.length; i++) if (W[i].id === id) return W[i];
  return null;
}

const resolveState = (state) => (state && typeof state === 'object' && !Array.isArray(state) ? state : S);

export function sel(state) {
  const st = resolveState(state);
  const w = st.w || {};
  return W.filter((t) => w[t.id]).map((t) => t.id);
}

export function fits(id, state) {
  const st = resolveState(state);
  if (!isValidTopicId(id)) return false;
  if (st.abroad === false && ABROAD_ONLY_TOPICS.includes(id)) return false;
  if (id === 'flights' && !(st.mode === 'plane' || !!(st.w && st.w.flights))) return false;
  return true;
}

export function topicsAll(state) {
  const st = resolveState(state);
  const out = [];
  GROUPS.forEach((g) => {
    g[1].forEach((id) => {
      if (fits(id, st)) out.push(id);
    });
  });
  return out;
}

export function inPlan(id, state) {
  const st = resolveState(state);
  return !!((st.said || {})[id] || (st.added || {})[id] || handled(id, st));
}

export function laterTopics(state) {
  const st = resolveState(state);
  return topicsAll(st).filter((i) => !inPlan(i, st));
}

export function mention(id, state) {
  const st = resolveState(state);
  if (st.said) return !!st.said[id];
  return !!(st.w || {})[id] && !(st.ansW || {})[id];
}

export function counts(state) {
  const st = resolveState(state);
  const tops = topicsAll(st).filter((id) => inPlan(id, st));
  const app = tops.length + (st.leave ? 0 : 1);
  const done = tops.filter((id) => handled(id, st)).length;
  return { app, done, na: 0, left: app - done };
}

export function decisionsOpen(state) {
  const st = resolveState(state);
  const out = topicsAll(st).filter((i) => inPlan(i, st) && fits(i, st) && !handled(i, st));
  if (!st.leave) out.unshift('dates');
  const lt = st.decLater || [];
  out.sort((a, b) => {
    if (a === st.decFirst) return -1;
    if (b === st.decFirst) return 1;
    return lt.indexOf(a) - lt.indexOf(b);
  });
  return out;
}

export function firstScreenTopics(state) {
  const st = resolveState(state);
  return {
    showDates: !st.leave,
    topics: topicsAll(st).filter((id) => inPlan(id, st)),
    later: laterTopics(st),
    counts: counts(st),
  };
}
