// S2: only "Plan this trip" starts a plan, and the stepper never leaves the section.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const main = fs.readFileSync(new URL('../planner/main.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const page = fs.readFileSync(new URL('../start.html', import.meta.url), 'utf8');

test('the holiday card is not a button; its "Plan this trip" button is the only way in', () => {
  assert.match(main, /return '<div class="wc2">/);
  assert.doesNotMatch(main, /<button class="wc2"/);
  assert.equal(main.split('data-action="use-break"').length - 1, 1);
  assert.match(main, /<button type="button" class="go4" data-action="use-break" data-idx="' \+ i \+ '">Plan this trip →<\/button>/);
});

test('the stepper only redraws the suggestions, and says when they did not change', () => {
  assert.match(main, /case 'bump': setPto\(getPto\(\) \+ \(\+el\.dataset\.delta\)\); renderWins\(\); break;/);
  assert.match(main, /'Same suggestions at ' \+ pto \+ ' days off\.'/);
  assert.match(page, /id="winsNote" class="tiny" role="status"/);
});
