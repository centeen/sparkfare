// G3 (Guard P1 to P3, D-194): the privacy page names what the planner logs and what a saved plan keeps, and states both save paths.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { validateTripPlan } from '../src/tripPlans.js';
import { planEventMeta, PLANNER_CLIENT_EVENTS } from '../src/planEvents.js';

const page = fs.readFileSync(new URL('../privacy.html', import.meta.url), 'utf8').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ');

test('P1: both planner sentences carry the complete list, and neither stops at the old short one', () => {
  const list = 'the Sparkfare page you came from, the worry and answer you chose, a country code, whether the trip is abroad, a trip-length range, whether you wrote an ask (and in which tone) or printed the plan, whether you were shown the sign-in sheet that keeps a plan, closed it without signing in, signed in (and whether with Google or an email code) or finished the save or print you pressed, whether the visit looks automated, and counts';
  assert.equal(page.split(list).length - 1, 2);
  assert.doesNotMatch(page, /only an entry page|which pre-trip worries you chose/);
  // a new planner event type means this page needs reading again
  assert.deepEqual(PLANNER_CLIENT_EVENTS, ['planner_start', 'planner_question', 'planner_plan', 'planner_ask', 'planner_print']); // the four D-201 sheet events are GATE_EVENTS, and the list above names them
  assert.deepEqual(Object.keys(planEventMeta('planner_plan', { abroad: true })).sort(), ['abroad', 'country', 'trip_length_bucket', 'worries_count']);
});

test('P2: every trip field a saved plan keeps is accounted for on the page', () => {
  assert.match(page, /who is going \(a count, and whether children are coming\), the kinds of pet you have and whether one has a special diet, whether you rent or have a lawn/);
  assert.match(page, /and whether you asked for reminders\./);
  const { state } = validateTripPlan({ email: 'a@example.com', plan: { v: 1, trip: {}, worries: [], answers: {}, pet: {}, extras: [], done: [], conf: {} } }, '2026-12-10');
  assert.deepEqual(Object.keys(state).sort(), ['answers', 'conf', 'done', 'extras', 'lawn', 'pet', 'remind', 'renter', 'trip', 'v', 'worries']);
});

test('P3: both save paths are stated, and the one-week rule stays attached to unconfirmed plans', () => {
  assert.match(page, /If you are signed in to Sparkfare with a verified email address, we save the plan to that address straight away and email you its private link\. If you are not signed in, or you use a different address, we email you first to confirm, and nothing is kept as a plan until you do; a plan you do not confirm is deleted after a week\./);
  assert.equal(page.split('we email you first to confirm, and nothing is kept as a plan').length - 1, 1);
});
