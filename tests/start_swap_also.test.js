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

test('"Also needs sorting" shows four not-yet-picked services and a More chip; More shows the rest, as on the home page', () => {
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
  assert.deepEqual(ids, open.slice(0, 4));
  assert.ok(open.length > 4 && !open.includes('pet'), 'the dog is already picked');
  assert.match(block, /<button class="chip" aria-pressed="false" data-action="tap-q"/);
  assert.match(block, /<button class="chip" data-action="q-more">More…<\/button>/);
  S.qmore = true;
  const all = renderChecklist();
  const b2 = all.slice(all.indexOf('<h2>Also needs sorting</h2>'), all.indexOf('</div></div>', all.indexOf('<h2>Also needs sorting</h2>')));
  assert.deepEqual([...b2.matchAll(/data-action="tap-q" data-id="([a-z]+)"/g)].map((m) => m[1]), open);
  assert.doesNotMatch(b2, /q-more/);
  S.qmore = false;
});
test('four or fewer left: no More chip', () => {
  resetState(); readWords('Lisbon in April.'); S.text = 'x'; S.home = 'SEA';
  W.slice(0, W.length - 3).forEach((w) => { S.w[w.id] = true; }); finishPlanState(true);
  const h = renderChecklist();
  assert.equal((h.match(/data-action="tap-q" data-id/g) || []).length >= 1, true);
  assert.doesNotMatch(h.slice(h.indexOf('Also needs sorting')), /q-more/);
});

test('the More chip on the plan page re-renders the plan', () => {
  assert.match(fs.readFileSync('planner/main.js', 'utf8'), /case 'q-more': S\.qmore = true; renderQuick\(\); if \(S\.made && document\.body\.classList\.contains\('inplan'\)\) renderPlan\(\); break;/);
});
test('with every service picked the block is not shown', () => {
  resetState();
  readWords('Lisbon in April.'); S.text = 'x'; S.home = 'SEA'; W.forEach((w) => { S.w[w.id] = true; }); finishPlanState(true);
  assert.doesNotMatch(renderChecklist(), /Also needs sorting/);
});

test('the flights fields stack on phones so "Chicago (ORD)" and a full date fit', () => {
  assert.match(css, /@media\(max-width:520px\)\{\.fform\{grid-template-columns:minmax\(0,1fr\)\}\}\s*$/);
});
