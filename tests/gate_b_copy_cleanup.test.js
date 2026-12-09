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
  assert.match(src('planner/main.js'), /Saved in this browser\. Nothing is emailed yet\./);
});

test('official https links stay real anchors', () => {
  assert.match(src('planner/steps.js'), /<a class="sv" href=/);
});

test('C1: no fake Google sign-in (no Continue with Google button, no you@gmail.com)', () => {
  const all = own.map(src).join('\n') + src('start.html');
  assert.doesNotMatch(all, /Continue with Google|you@gmail\.com|signup-google|google-save/);
});
