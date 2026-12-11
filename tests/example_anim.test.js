import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const js = readFileSync('planner/main.js', 'utf8');
const css = readFileSync('planner/planner.css', 'utf8');

test('example plan animation starts once 30% of the card is visible', () => {
  const m = js.match(/function renderEx[\s\S]*?IntersectionObserver[\s\S]*?threshold:\s*([\d.]+)/);
  assert.ok(m, 'renderEx uses an IntersectionObserver');
  assert.ok(Number(m[1]) <= 0.3, 'threshold must be 0.3 or lower so short screens still start it');
});

test('example plan ticks and ring animate smoothly', () => {
  assert.match(css, /#exRing\{transition:stroke-dasharray/);
  assert.match(css, /\.exi\.ok \.ic\{animation:tickpop/);
  assert.match(css, /@keyframes tickpop/);
});
