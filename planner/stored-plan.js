// The plan as the server stores it (Addendum T section 5.3, src/tripPlans.js validateTripPlan). Only these fields ever leave the page when a
// person saves: never the typed trip text, a booking paste, pet or helper names, a passport expiry or the police-check city.
// Every value is checked here against the same tables the server uses, so one bad field drops that field instead of failing the whole save.
import { S, iso } from './state.js';
import { CANONICAL_TOPIC_IDS, validateAnswers } from './plan-answers.js';
import { resolveCountry } from './places.js';
import { PLAN_STEPS } from './plan-steps.js';
import { LEAVE_BY_RULES, COUNTRY_NAMES } from '../leave-by-rules.js';

export const PET_KINDS = ['dog', 'cat', 'bird', 'fish', 'rabbit', 'hamster', 'ferret', 'chinchilla', 'hedgehog', 'turtle', 'iguana', 'lizard', 'snake', 'frog', 'tarantula', 'chicken', 'goat', 'horse', 'pig'];
export const EXTRAS = ['bags', 'sump', 'pipes', 'rx', 'pool', 'mow', 'pkg', 'hoa', 'ac'];
const MODES = ['plane', 'car', 'bus', 'boat'];
const PLACE = /^[\p{L}\p{M}][\p{L}\p{M}' .,\-\/]{0,58}$/u;
const STEP_IDS = new Set([...PLAN_STEPS.map((s) => s.id), ...LEAVE_BY_RULES.map((r) => r.id)]);

export function storedPlan(state = S) {
  const abroad = typeof state.abroad === 'boolean' ? state.abroad : null;
  const where = state.where && PLACE.test(state.where) ? state.where : null;
  const guess = abroad === false ? 'US' : (resolveCountry(state.where, abroad) || null);
  const country = guess === 'US' || (guess && Object.prototype.hasOwnProperty.call(COUNTRY_NAMES, guess)) ? guess : null;
  const leave = state.leave ? iso(state.leave) : null;
  const nights = Number.isInteger(state.nights) && state.nights >= 1 && state.nights <= 365 ? state.nights : null;
  const month = Number.isInteger(state.month) ? state.month + 1 : null;
  const mode = MODES.includes(state.mode) ? state.mode : null;
  const home = typeof state.home === 'string' && state.home ? state.home : null;
  const trav = Number.isInteger(state.trav) && state.trav >= 1 && state.trav <= 9 ? state.trav : 1;

  const worries = CANONICAL_TOPIC_IDS.filter((id) => (state.w || {})[id] || (state.ch || {})[id]);
  const picked = {};
  for (const id of CANONICAL_TOPIC_IDS) if (typeof (state.ch || {})[id] === 'string') picked[id] = state.ch[id];
  // Drop an answer the server would reject for this trip, rather than failing the whole save.
  const ctx = { abroad, nights, mode };
  const answers = {};
  for (const [id, a] of Object.entries(picked)) if (validateAnswers({ [id]: a }, ctx).ok) answers[id] = a;

  const kinds = [...new Set((state.pet && Array.isArray(state.pet.kinds) ? state.pet.kinds : [state.pet && state.pet.kind]).filter((k) => PET_KINDS.includes(k)))];
  return {
    v: 1,
    trip: { where, country, abroad, leave, nights, month, mode, home, trav, kids: !!state.kids, family: !!state.family },
    worries: worries.filter((id) => !(abroad === false && ['papers', 'visa', 'phone'].includes(id))),
    answers,
    pet: { kinds, diet: false },
    extras: [...new Set((state.extras || []).filter((x) => EXTRAS.includes(x)))],
    remind: false,
    renter: !!state.renter,
    lawn: !!state.lawn,
    done: [...new Set((state.done || []).filter((id) => STEP_IDS.has(id)))].slice(0, 80),
    conf: {},
  };
}
