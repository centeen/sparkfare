// D-202 PR 1: the planner links to no Google search and no Google Maps, from any question, step or kit tile.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { resolveLink, KIT_LINKS, FREE_SEARCH, PLANNER_PARTNERS } from '../src/data/planLinks.js';

const read = (f) => fs.readFileSync(f, 'utf8');
const FILES = ['planner/questions.js', 'planner/plan-steps.js', 'src/data/planSteps.js', 'planner/kit.js', 'planner/plan-links.js', 'src/data/planLinks.js', 'planner/render-pass.js', 'planner/render-checklist.js'];

test('no planner source names a Google search or Maps address', () => {
  for (const f of FILES) {
    const code = read(f).split('\n').filter((l) => !l.trim().startsWith('//')).join('\n');
    assert.doesNotMatch(code, /google\.[a-z.]+\/(maps|search)|maps\.google|goo\.gl\/maps|google\.com\/search/i, f);
  }
});

test('every search: target used by a question, step or kit tile resolves to a plain site or nothing, never a Google host', () => {
  const targets = new Set();
  for (const f of ['planner/questions.js', 'planner/plan-steps.js', 'planner/kit.js']) for (const m of read(f).matchAll(/search:[a-z-]+/g)) targets.add(m[0]);
  for (const t of targets) {
    const r = resolveLink({ type: 'free', target: t });
    if (r) assert.doesNotMatch(r.href, /google\./i, t);
  }
  assert.deepEqual(FREE_SEARCH, {});
});

test('every kit link resolves to a partner link, a plain site, or nothing, with every partner live and with none live', () => {
  for (const live of [PLANNER_PARTNERS, []]) {
    for (const [k, l] of Object.entries(KIT_LINKS)) {
      const r = resolveLink(l, { livePartners: live });
      if (r && r.href) assert.doesNotMatch(r.href, /google\./i, k);
    }
  }
  assert.equal(KIT_LINKS.housecheck, undefined, 'the house-check tile is gone (D-202)');
  assert.equal(KIT_LINKS.parking.fallback, undefined, 'no Google fallback behind the parking tile');
});

test('the five old targets are gone and the boarding answer and step go to Rover as a plain site link', () => {
  for (const t of ['search:pet-boarding', 'search:house-check-services', 'search:smart-plugs', 'search:airport-parking', 'search:port-parking']) {
    assert.equal(resolveLink({ type: 'free', target: t }), null, t);
    for (const f of ['planner/questions.js', 'planner/plan-steps.js', 'src/data/planSteps.js', 'planner/kit.js']) assert.ok(!read(f).includes(t), t + ' still used in ' + f);
  }
  assert.match(read('planner/questions.js'), /\['Boarding on Rover', 'f', 'search:pet-sitters'\]/);
  assert.equal(resolveLink({ type: 'free', target: 'search:pet-sitters' }).href, 'https://www.rover.com');
  assert.ok(!/house-check service'/.test(read('planner/kit.js')), 'the house-check kit tile is removed');
});

test('the house-check option, the lights answer and the port answer stay, with no link', () => {
  const q = read('planner/questions.js');
  assert.match(q, /\['check', 'Pay someone to check in', 'A local house-check service', "Meet or call them first\. Sparkfare doesn't vet them\."\]/);
  assert.match(q, /\['lights', 'Lights on timers', 'So the house looks lived-in', 'Two lamps on timers, in rooms you use in the evening\.'\]/);
  assert.match(q, /\['park', 'Park at the port', 'Compare lots nearby', 'Line it up ahead on busy weeks\.'\]/);
});
