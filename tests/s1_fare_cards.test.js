// S1 (layout part): equal-height fare cards, and the airport list shows the airport the fares are for.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const css = fs.readFileSync(new URL('../planner/planner.css', import.meta.url), 'utf8');
const main = fs.readFileSync(new URL('../planner/main.js', import.meta.url), 'utf8');

test('fare cards are equal-height columns with a fixed picture height', () => {
  assert.match(css, /\.fgrid\{[^}]*grid-auto-rows:1fr/);
  assert.match(css, /\.fc\{[^}]*display:flex;flex-direction:column/);
  assert.match(css, /\.fc \.th\{aspect-ratio:3\/2;flex:none/);
});

test('with no home airport the list shows New York, which is what the fares show', () => {
  assert.match(main, /df\.innerHTML = airOpts\(S\.home \|\| 'JFK'\);/);
  assert.match(main, /const origin = S\.home \|\| 'JFK';/);
});
