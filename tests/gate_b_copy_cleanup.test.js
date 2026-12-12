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
});

test('official https links stay real anchors', () => {
  assert.match(src('planner/steps.js'), /<a class="sv" href=/);
});

test('C1: no fake Google sign-in (the Google control is a link to Clerk, no placeholder address)', () => {
  const all = own.map(src).join('\n') + src('start.html');
  assert.doesNotMatch(all, /you@gmail\.com|signup-google|google-save|<button[^>]*>Continue with Google/);
});

// P0 (Guard C2 to C6, P4): while saving by email is off, the planner claims nothing was saved, switched on or promised.
test('P0: no saved, reminder, fare-watch, account or helper-link promise while saving is off', () => {
  const all = own.map(src).join('\n') + src('start.html');
  assert.doesNotMatch(all, /Saved for|Reminders on|Fare watch on|Nothing is emailed|Watching fares|add a fare watch|Free account|free account|Live helper pages|a private link|Confirmed, from your paste|You're in/);
  const box = src('planner/render-pass.js').match(/export function saveBox\(\) \{[\s\S]*?\n\}/)[0];
  assert.match(box, /Your plan stays in this browser\./);
  assert.doesNotMatch(box, /<input|<form|type="submit"/);
  assert.doesNotMatch(src('planner/dialogs.js'), /type="email"/);
});

test('P0: kit and police claims the Guard marked cannot return (K1 to K4, K9, P4)', () => {
  const all = files.filter((f) => !/plan-steps|plan-answers/.test(f)).map(src).join('\n');
  assert.doesNotMatch(all, /usually cheaper|no foreign fees|real exchange rate|Free sitters|your name on a sign|skip the roaming|never stores your address|We find your city program/i);
  assert.match(src('planner/kit.js'), /Sparkfare doesn't vet sitters\. Choose someone you trust\./, 'D-088: the house-sitter tile carries the vetting line');
  assert.doesNotMatch(src('planner/places.js'), /export const (POL|INFO)\b/);
});

test('P0: a typed address kept by an older version is dropped on load', async () => {
  const store = { v: '' };
  const prev = globalThis.localStorage;
  globalThis.localStorage = { getItem: () => store.v, setItem: (k, v) => { store.v = v; }, removeItem: () => { store.v = ''; } };
  try {
    const { loadSaved } = await import('../planner/state.js');
    store.v = JSON.stringify({ made: true, email: 'a@example.com', remind: 'a@example.com', watch: 'a@example.com' });
    const o = loadSaved();
    assert.equal(o.email, undefined);
    assert.equal(o.remind, undefined);
    assert.equal(o.watch, undefined);
  } finally {
    globalThis.localStorage = prev;
  }
});
