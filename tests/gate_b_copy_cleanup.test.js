import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const files = fs.readdirSync('planner').filter((f) => f.endsWith('.js')).map((f) => 'planner/' + f);
const src = (f) => fs.readFileSync(f, 'utf8');
const own = files.filter((f) => !/plan-steps|plan-answers|plan-fares|pto-calendar|price-freshness|secret-check|places|leave-by/.test(f));

test('no "(prototype)" text or Countdown label in planner code or start.html', () => {
  for (const f of [...own, 'start.html']) {
    assert.doesNotMatch(src(f), /\(prototype\)|Countdown/, f);
  }
});

test('no fake toast buttons: every data-action="toast" carries real text, none say it opens a site', () => {
  for (const f of own) assert.doesNotMatch(src(f), /data-msg="Opens /, f);
});

test('unbuilt buttons are gone: calendar, notes link, perks toasts', () => {
  const all = own.map(src).join('\n');
  assert.doesNotMatch(all, /Add to calendar|Copy private link|Fill it in|Added to Wallet|Invite link copied/);
  assert.doesNotMatch(src('planner/main.js'), /Saved in this browser|function signup\(/); // the local-only "signup" is gone (P0/G1)
});

test('official https links stay real anchors', () => {
  assert.match(src('planner/steps.js'), /<a class="sv" href=/);
});

test('C1/G1: no fake Google sign-in; "Continue with Google" exists only as a real link to the Clerk sign-in page', () => {
  const all = own.map(src).join('\n') + src('start.html');
  assert.doesNotMatch(all, /you@gmail\.com|signup-google|google-save/);
  for (const f of own) {
    for (const m of src(f).matchAll(/Continue with Google/g)) {
      const before = src(f).slice(Math.max(0, m.index - 160), m.index);
      assert.match(before, /<a class="b1" href="' \+ esc\(signInHref\(\)\) \+ '">$/, f);
    }
  }
});


// P0 (handoff 2026-12-10): while saving by email is off, /start must say only what is true.
test('P0: no promise of a save, email, reminder, calendar or fare watch that the page cannot honour', () => {
  const all = own.map(src).join('\n') + src('start.html');
  for (const bad of [
    /Nothing is emailed until saving is switched on/, /Free account/, /Live helper pages and your calendar/,
    /We'll email .* if they drop/, /Confirmed, from your paste/, /never stores your address/,
    /usually cheaper/, /(?:A card|travel card) with no foreign fees/, /Free sitters/, /with your name on a sign/, /skip the roaming bill/,
  ]) assert.doesNotMatch(all, bad, String(bad));
});

test('P0: saveBox is a plain browser-only line while saving is off, and no form or email field is rendered', async () => {
  const { saving, S } = await import('../planner/state.js');
  const { saveBox } = await import('../planner/render-pass.js');
  assert.equal(saving.on, false);
  S.email = 'x@example.com'; S.remind = 'x@example.com'; S.watch = 'x@example.com';
  const h = saveBox();
  assert.match(h, /Your plan stays in this browser\./);
  assert.doesNotMatch(h, /<form|type="email"|Saved for|Reminders on|Fare watch on|x@example\.com/);
  S.email = ''; S.remind = ''; S.watch = '';
});

test('K9: legacy unsourced police rows are not returned; a city is shown only from the sourced table', async () => {
  const { polFind } = await import('../planner/places.js');
  for (const c of ['San Diego', 'Salem', 'Scottsdale', 'Takoma Park', 'Deer Park', 'Fullerton', 'Palm Desert', 'Hermosa Beach', 'Weare']) assert.equal(polFind(c), false, c);
});
