// Planner events (T1.10). Fire and forget: a failed send never touches the page. Only tokens, ids and small numbers leave the
// browser (the Worker validates the same shapes in src/planEvents.js): no dates, names, places typed by the visitor, messages or addresses.
import { S, trip } from './state.js';
import { resolveCountry } from './places.js';
import { bucketForDays } from '../leave-by-rules.js';

function send(event_type, meta) {
  try {
    if (typeof fetch !== 'function') return;
    fetch('/api/events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event_type, meta }),
      keepalive: true,
    }).catch(() => {});
  } catch (e) { /* never break the page */ }
}

// Where the visitor came from, as a token: the path of the page on our own site, nothing else.
export function entrySource(referrer, host) {
  try {
    if (!referrer) return 'direct';
    const u = new URL(referrer);
    if (u.host !== host) return 'other';
    const p = u.pathname;
    if (p === '/' || p === '') return 'home';
    if (p.startsWith('/away-mode')) return 'away-mode';
    if (p.startsWith('/flight/')) return 'route';
    if (p.startsWith('/check')) return 'check';
    if (p.startsWith('/time-off')) return 'time-off';
    return 'other';
  } catch (e) { return 'other'; }
}

export function planEventShape() {
  const abroad = S.abroad !== false;
  const t = trip();
  return {
    trip_length_bucket: bucketForDays(t.nights),
    country: abroad ? (S.country || resolveCountry(S.where, true) || null) : null,
    worries_count: Object.keys(S.w || {}).filter((k) => S.w[k]).length,
    abroad,
  };
}

export const planner = {
  start() { send('planner_start', { src: entrySource(typeof document !== 'undefined' ? document.referrer : '', typeof location !== 'undefined' ? location.host : '') }); },
  question(worry, answer) { send('planner_question', { worry, answer }); },
  plan() { send('planner_plan', planEventShape()); },
  ask(worry, tone) { send('planner_ask', { worry, tone }); },
  print() { send('planner_print', {}); },
  // D-201: the sign-in sheet. A fixed word for the action (save or print) and, once signed in, how: google, email or other. Nothing else.
  gate(type, action, method) { send(type, method ? { action, method } : { action }); },
};
