// Events for the leave-by plan (Addendum G, task G6). Every event has a FIXED shape built from a short list of tokens and small numbers.
// Nothing here ever carries a travel date, a passport detail, an email address or anything a visitor typed: a field that is not in the
// shape for its event is dropped, and a value that is not on its list becomes null (or the event is refused).
import { COUNTRY_NAMES, LEAVE_BY_RULES } from './data/leaveByRules.js';
import { isValidTopicId, isValidAnswerId, CANONICAL_TOPIC_IDS } from './data/planAnswers.js';

export const PLAN_SOURCE = 'away-plan';
export const TRIP_BUCKETS = ['weekend', '4-6', '7-10', '11-14', '2+ weeks', '30_plus'];
export const PLAN_ENTRY_SOURCES = ['nav', 'home', 'away-mode', 'route', 'other'];
export const TASK_COUNT_BUCKETS = ['1-3', '4-9', '10+'];

// What the browser may send to POST /api/events while ENABLE_LEAVE_BY_PLAN is on.
export const CLIENT_PLAN_EVENTS = ['plan_start', 'plan_complete', 'item_done', 'away_mode_view'];
// Logged only by the Worker, when those features exist (reminders: G7, the Home card: G9). A browser can never send them.
export const SERVER_PLAN_EVENTS = ['reminder_optin', 'homecard_created', 'homecard_open'];

// The planner (Addendum T, T1.10). What the browser may send to POST /api/events while ENABLE_PLANNER_V11 is on. Same rules as above:
// a fixed shape, tokens and small numbers only, never a date, a name, a place the visitor typed, a message or an address.
export const PLANNER_SOURCE = 'planner';
export const PLANNER_CLIENT_EVENTS = ['planner_start', 'planner_question', 'planner_plan', 'planner_ask', 'planner_print'];
// D-201: the sign-in sheet's four events. A fixed word for the action and, for signin_done, how the visitor signed in. Only logged while
// ENABLE_PLAN_SIGNIN_GATE is on (see /api/events). No address, no plan, no account id.
export const GATE_EVENTS = ['gate_shown', 'gate_dismissed', 'signin_done', 'action_done'];
export const GATE_ACTIONS = ['save', 'print'];
export const GATE_METHODS = ['google', 'email', 'other'];
export const PLANNER_ENTRY_SOURCES = ['direct', 'home', 'away-mode', 'route', 'check', 'time-off', 'other'];
export const ASK_TONES = ['short', 'warm'];

const RULE_IDS = new Set(LEAVE_BY_RULES.map((r) => r.id));

const bucketOrNull = (v) => (TRIP_BUCKETS.includes(v) ? v : null);
const countryOrNull = (v) => (typeof v === 'string' && Object.prototype.hasOwnProperty.call(COUNTRY_NAMES, v) ? v : null);

// Returns the meta to store, or null when the event must not be logged. `m` is whatever the caller sent; it is never copied as is.
export function planEventMeta(type, m) {
  const x = m && typeof m === 'object' ? m : {};
  switch (type) {
    case 'plan_start': // a visit to /plan and the entry point it came from
      return { src: PLAN_ENTRY_SOURCES.includes(x.src) ? x.src : 'other' };
    case 'plan_complete': {
      const country = countryOrNull(x.country);
      if (!country) return null;
      const n = Number(x.items_shown);
      return { country, trip_length_bucket: bucketOrNull(x.trip_length_bucket), items_shown: Number.isInteger(n) ? Math.min(60, Math.max(0, n)) : null };
    }
    case 'item_done': {
      const country = countryOrNull(x.country);
      if (!country || !RULE_IDS.has(x.rule_id)) return null;
      return { rule_id: x.rule_id, country, trip_length_bucket: bucketOrNull(x.trip_length_bucket) };
    }
    case 'planner_start': // opened /start; where the visitor came from, as a token
      return { src: PLANNER_ENTRY_SOURCES.includes(x.src) ? x.src : 'other' };
    case 'planner_question': { // answered one worry's question: the worry and the answer, both from the fixed table
      if (!isValidTopicId(x.worry) || !isValidAnswerId(x.worry, x.answer)) return null;
      return { worry: x.worry, answer: x.answer };
    }
    case 'planner_plan': { // made a plan: trip-length bucket, country code, how many worries, abroad or not
      const n = Number(x.worries_count);
      const abroad = x.abroad === true;
      return {
        trip_length_bucket: bucketOrNull(x.trip_length_bucket),
        country: abroad ? countryOrNull(x.country) : null,
        worries_count: Number.isInteger(n) ? Math.min(CANONICAL_TOPIC_IDS.length, Math.max(0, n)) : null,
        abroad,
      };
    }
    case 'planner_ask': { // opened or used the ask-someone draft: which worry and the tone, never the message or the helper's name
      if (!isValidTopicId(x.worry) || !ASK_TONES.includes(x.tone)) return null;
      return { worry: x.worry, tone: x.tone };
    }
    case 'planner_print': // a count only
      return {};
    case 'gate_shown':
    case 'gate_dismissed':
    case 'action_done':
      return GATE_ACTIONS.includes(x.action) ? { action: x.action } : null;
    case 'signin_done':
      return GATE_ACTIONS.includes(x.action) ? { action: x.action, method: GATE_METHODS.includes(x.method) ? x.method : 'other' } : null;
    case 'away_mode_view': // a visit to /away-mode, counted so partner clicks can be compared per 100 views
      return {};
    case 'reminder_optin':
      return { trip_length_bucket: bucketOrNull(x.trip_length_bucket) };
    case 'homecard_created':
      return { tasks_bucket: TASK_COUNT_BUCKETS.includes(x.tasks_bucket) ? x.tasks_bucket : null };
    case 'homecard_open': // a count only: no token, no address, nothing about the card
      return {};
    default:
      return null;
  }
}

// Plan clicks arrive on /out/<partner>?src=away-plan&rule=<id>&bucket=<bucket>. Only a known rule id and a known bucket are kept.
export function planClickMeta(searchParams) {
  // T3.1: a click from the planner (src=planner) keeps the step id (plain token only) and the bucket.
  if (searchParams.get('src') === 'planner') {
    const r = searchParams.get('rule') || '';
    return { rule_id: /^[a-z0-9-]{1,60}$/.test(r) ? r : null, trip_length_bucket: bucketOrNull(searchParams.get('bucket')) };
  }
  if (searchParams.get('src') !== PLAN_SOURCE) return {};
  const rule = searchParams.get('rule');
  const bucket = searchParams.get('bucket');
  return { rule_id: RULE_IDS.has(rule) ? rule : null, trip_length_bucket: bucketOrNull(bucket) };
}
