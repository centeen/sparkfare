import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { S, resetState, setToday, D } from '../planner/state.js';
import { readWords, finishPlanState } from '../planner/reader.js';
import { renderChecklist } from '../planner/render-checklist.js';
import { W } from '../planner/topics.js';

const css = fs.readFileSync('planner/planner.css', 'utf8');
const html = fs.readFileSync('start.html', 'utf8');
setToday(D(2026, 11, 10));

test('"How it works" is the hero column and the example plan is the section after the plan', () => {
  const hero = html.slice(html.indexOf('<div class="hero'), html.indexOf('<section id="plan">'));
  assert.match(hero, /<aside id="how" class="howcol"/);
  assert.doesNotMatch(hero, /class="ex"|class="ex glance"/);
  assert.ok(html.indexOf('<section id="plan">') < html.indexOf('<section id="example"'));
  assert.ok(html.indexOf('<section id="example"') < html.indexOf('<section id="deals"'));
  assert.match(css, /body\.inplan #example/, 'the example plan is hidden once a plan exists, like the old how-it-works section');
  assert.match(css, /\.howcol \.hw-l\{display:none!important\}\.howcol \.hw-p\{display:block!important/);
});

test('"Also needs sorting" lists every service not yet picked, as the home page chips, and nothing already picked', () => {
  resetState();
  readWords('Lisbon in April for 8 nights. The dog stays with my sister.');
  S.text = 'x'; S.home = 'SEA'; finishPlanState(true);
  const h = renderChecklist();
  const i = h.indexOf('<h2>Also needs sorting</h2>');
  assert.ok(i > h.indexOf('From what you told us'), 'below the "From what you told us" section');
  assert.ok(i < h.indexOf('data-action="to-pass"'), 'above the Build my plan button');
  const block = h.slice(i, h.indexOf('</div></div>', i));
  const ids = [...block.matchAll(/data-action="tap-q" data-id="([a-z]+)"/g)].map((m) => m[1]);
  const open = W.filter((w) => !S.w[w.id]).map((w) => w.id);
  assert.deepEqual(ids, open);
  assert.ok(ids.length > 4 && !ids.includes('pet'), 'the dog is already picked');
  assert.match(block, /<button class="chip" aria-pressed="false" data-action="tap-q"/);
});

test('with every service picked the block is not shown', () => {
  resetState();
  readWords('Lisbon in April.'); S.text = 'x'; S.home = 'SEA'; W.forEach((w) => { S.w[w.id] = true; }); finishPlanState(true);
  assert.doesNotMatch(renderChecklist(), /Also needs sorting/);
});
