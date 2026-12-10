// Saving a plan by email (G2, D-194). Off unless /api/planner/status says saving is on; off, nothing here sends anything.
// The server decides whether a save needs a confirmation email. This file only sends the session token when the person is saving to their
// own signed-in address; no flag or field it sends can choose the path.
import { S, iso, esc, trip, planId, save as persist } from './state.js';
import { airName, resolveCountry } from './places.js';
import { CANONICAL_TOPIC_IDS, isValidAnswerId } from './plan-answers.js';
import { PLAN_STEPS } from './plan-steps.js';
import { COUNTRY_NAMES, LEAVE_BY_DESTINATIONS, LEAVE_BY_RULES } from '../leave-by-rules.js';
import { signedInEmail, sessionToken } from './auth.js';

// Mirrors the Worker's lists (src/tripPlans.js); a test compares them. Anything not listed is dropped rather than sent.
export const PET_KINDS = ['dog', 'cat', 'bird', 'fish', 'rabbit', 'hamster', 'ferret', 'chinchilla', 'hedgehog', 'turtle', 'iguana', 'lizard', 'snake', 'frog', 'tarantula', 'chicken', 'goat', 'horse', 'pig'];
export const EXTRAS = ['bags', 'sump', 'pipes', 'rx', 'pool', 'mow', 'pkg', 'hoa', 'ac'];
const MODES = ['plane', 'car', 'bus', 'boat'];
const STEP_IDS = new Set([...PLAN_STEPS.map((s) => s.id), ...LEAVE_BY_RULES.map((r) => r.id)]);

const OFF = { saving: false, reminders: false, fareWatch: false, resumeBar: false, returnSheet: false };
let status = OFF;
let result = null; // what happened to the last save, for the plan it was made from
let busy = false;

export const savingOn = () => status.saving;
export const resumeBarOn = () => status.resumeBar;
export const returnSheetOn = () => status.returnSheet;
export function setSaveStatus(s) { status = { saving: s?.saving === true, reminders: s?.reminders === true, fareWatch: s?.fareWatch === true, resumeBar: s?.resumeBar === true, returnSheet: s?.returnSheet === true }; result = null; busy = false; }

export async function loadSaveStatus(afterLoad) {
  if (typeof fetch === 'undefined') return;
  try {
    const r = await fetch('/api/planner/status', { headers: { Accept: 'application/json' } });
    if (!r.ok) return;
    setSaveStatus(await r.json());
    if ((status.saving || status.resumeBar) && typeof afterLoad === 'function') afterLoad();
  } catch { /* offline or blocked: saving stays off */ }
}

// Only the fields the privacy paragraph lists. No trip text, booking paste, pet or helper names, passport expiry or police city.
export function planPayload() {
  const t = trip();
  const abroad = typeof S.abroad === 'boolean' ? S.abroad : null;
  const found = abroad === false ? 'US' : S.country || resolveCountry(S.where, true);
  const country = found === 'US' || (found && COUNTRY_NAMES[found]) ? found : null;
  const worries = CANONICAL_TOPIC_IDS.filter((id) => S.w?.[id] || S.said?.[id] || S.added?.[id]);
  const context = { abroad, nights: S.nights || null, mode: S.mode || null };
  const answers = {};
  for (const [k, v] of Object.entries(S.ch || {})) if (typeof v === 'string' && CANONICAL_TOPIC_IDS.includes(k) && isValidAnswerId(k, v, context)) answers[k] = v;
  const conf = {};
  for (const [k, v] of Object.entries(S.conf || {})) if (CANONICAL_TOPIC_IDS.includes(k)) conf[k] = !!v;
  return {
    v: 1,
    trip: {
      where: S.where || null,
      country,
      abroad,
      leave: t.leave ? iso(t.leave) : null,
      nights: S.nights || null,
      month: Number.isInteger(S.month) ? S.month + 1 : null,
      mode: MODES.includes(S.mode) ? S.mode : null,
      home: S.home || null,
      trav: Math.min(9, Math.max(1, Math.round(S.trav || 1))),
      kids: !!S.kids,
      family: !!S.family,
    },
    worries,
    answers,
    pet: { kinds: (S.pet?.kinds || (S.pet?.kind ? [S.pet.kind] : [])).filter((k) => PET_KINDS.includes(k)), diet: !!S.pet?.diet },
    extras: (S.extras || []).filter((x) => EXTRAS.includes(x)),
    remind: false, // reminders are their own opt-in with their own confirmation email; saving a plan never turns them on
    renter: !!S.renter,
    lawn: !!S.lawn,
    done: (Array.isArray(S.done) ? S.done : []).filter((id) => STEP_IDS.has(id)),
    conf,
  };
}

// Ticking a step off does not make a saved plan "unsaved", so ticks are left out.
const planKey = (p) => JSON.stringify([p.trip, p.worries, p.answers, p.pet, p.extras, p.renter, p.lawn]);

const listedPlace = () => {
  const w = String(S.where || '').toLowerCase();
  return w ? LEAVE_BY_DESTINATIONS.find((d) => d.toLowerCase() === w || d.split(',')[0].toLowerCase() === w) || null : null;
};
const canRemind = () => status.reminders && !!listedPlace() && !!trip().leave;
const canWatch = () => status.fareWatch && !!listedPlace() && !!S.home && S.abroad !== false;

async function post(url, body, token) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = 'Bearer ' + token;
  const r = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body) });
  let data = {};
  try { data = await r.json(); } catch { /* no body */ }
  return { status: r.status, data };
}

async function optIns(email, plan, want) {
  const out = [];
  const place = listedPlace();
  if (want.remind && canRemind()) {
    const t = trip();
    const petHome = ['known', 'usual', 'paid'].includes(S.ch.pet);
    const r = await post('/api/plan-reminders/optin', {
      email, destination: place, departureDate: iso(t.leave), returnDate: iso(t.back),
      answers: { pet_home: petHome ? 'yes' : 'no', keeper: petHome || ['known', 'paid'].includes(S.ch.house) ? 'yes' : 'no', driving: 'no', airport_parking: S.ch.getting === 'park' ? 'yes' : 'no' },
      origin: S.home || null, done: plan.done,
    }).catch(() => null);
    out.push(r?.data?.ok ? 'Reminders need their own confirmation. Check your email.' : "We couldn't set up reminders.");
  }
  if (want.watch && canWatch()) {
    const t = trip();
    const month = t.leave ? t.leave.getUTCMonth() + 1 : plan.trip.month;
    const r = await post('/api/trip-fare-watch', { email, origin: S.home, destination: place, month, nights: plan.trip.nights }).catch(() => null);
    out.push(r?.data?.ok ? 'The fare watch needs its own confirmation. Check your email.' : "We couldn't set up the fare watch.");
  }
  return out;
}

const REFUSED = {
  cooldown: 'You saved a plan a few minutes ago. Try again in 10 minutes.',
  limit: 'You have 5 saved plans. Delete one to save another.',
  dates: 'Check your dates and try again.',
};

// email: where to save it. want: { remind, watch }, both off unless ticked.
export async function savePlan(email, want = {}, changed = () => {}) {
  if (!status.saving || busy) return;
  const to = String(email || '').trim();
  const plan = planPayload();
  const key = planKey(plan);
  busy = true;
  try {
    const mine = signedInEmail();
    const token = mine && to.toLowerCase() === mine.toLowerCase() ? await sessionToken() : null;
    const r = await post('/api/plan', { email: to, plan }, token);
    if (!r.data.ok) result = { key, kind: 'error', message: REFUSED[r.data.error] || "Saving didn't work. Your plan stays in this browser." };
    else {
      result = { key, kind: r.data.saved ? 'saved' : 'pending', emailed: r.data.emailed === true, viewUrl: r.data.viewUrl, stopUrl: r.data.stopUrl };
      result.extra = await optIns(to, plan, want);
      S.savedFor = planId(); // the return sheet does not ask about a plan that was just saved
      persist();
    }
  } catch {
    result = { key, kind: 'error', message: "Saving didn't work. Your plan stays in this browser." };
  }
  busy = false;
  changed();
}

export async function deleteSaved(changed = () => {}) {
  if (!result?.stopUrl) return;
  try {
    const u = new URL(result.stopUrl, 'https://sparkfare.com');
    const r = await fetch(u.pathname + u.search, { method: 'POST' });
    if (!r.ok) throw new Error('delete ' + r.status);
    result = { key: result.key, kind: 'deleted' };
  } catch {
    result = { ...result, extra: ["Deleting didn't work. Use the link in your email."] };
  }
  changed();
}

const head = '<div class="keep2 k3" id="saveBox"><h2 class="k2h">Keep this plan</h2>';
const note = (t) => '<p class="tiny" role="status">' + esc(t) + '</p>';

export function savingBox() {
  const who = signedInEmail();
  const mine = result && result.key === planKey(planPayload()) ? result : null;
  const extra = (mine?.extra || []).map(note).join('');
  if (mine?.kind === 'saved') {
    return head + '<p role="status">' + (mine.emailed ? "Saved. We've emailed you the link to this plan." : "Saved. We couldn't email the link, so keep this one.") + '</p>'
      + '<p><a class="link" href="' + esc(mine.viewUrl) + '" target="_blank" rel="noopener">Open my saved plan</a></p>'
      + '<button class="link" type="button" data-action="delete-saved">Delete this plan</button>' + extra + '</div>';
  }
  if (mine?.kind === 'pending') return head + '<p role="status">Check your email to confirm this plan. Nothing is saved until you do.</p>' + extra + '</div>';

  const opts = (canRemind() ? '<label class="k2c"><input type="checkbox" id="kRem"><span>Also email me reminders before I leave<small>A separate email asks you to confirm</small></span></label>' : '')
    + (canWatch() ? '<label class="k2c"><input type="checkbox" id="kFw"><span>Also watch round-trip fares from ' + esc(airName(S.home)) + '<small>A separate email asks you to confirm</small></span></label>' : '');
  const form = (label) => '<form data-submit="save-plan"><label class="k2l" for="kIn">' + label + '</label>'
    + '<div class="ef"><input type="email" id="kIn" autocomplete="email" required><button class="b1" type="submit">Save this plan</button></div></form>';
  const msg = mine?.kind === 'error' ? note(mine.message) : mine?.kind === 'deleted' ? note('Deleted. Your plan stays in this browser.') : '';
  if (who) {
    return head + '<p class="tiny">Signed in as ' + esc(who) + '.</p>' + opts
      + '<button class="b1 kown" type="button" data-action="save-own">Save this plan to ' + esc(who) + '</button>' + msg
      + '<details class="kother"><summary class="link">Use a different address</summary>' + form('Email address') + '<p class="tiny">We\'ll email that address first to confirm.</p></details></div>';
  }
  return head + '<p>Your plan stays in this browser until you save it.</p>' + opts + form('Your email') + msg
    + '<button class="link" type="button" data-action="need-acct">Sign in</button></div>';
}
