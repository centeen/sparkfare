import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import worker from '../src/index.js';
import { resolveLink, PLAIN_LINKS, KIT_LINKS } from '../src/data/planLinks.js';
import { S, flags, resetState } from '../planner/state.js';
import { kit, kitLink } from '../planner/kit.js';

// S3 / D-088: plain, unpaid Rover and TrustedHousesitters links. Dark behind ENABLE_PLANNER_PLAIN_LINKS until the Hub reads the strings.
const call = (path, env) => worker.fetch(new Request('https://sparkfare.com' + path), env, { waitUntil: () => {} });

test('flag off: both /out routes are 404 and the status route says plainLinks false', async () => {
  const env = { ENABLE_PLANNER_START: 'true' };
  for (const s of ['rover', 'trustedhousesitters']) assert.equal((await call('/out/' + s + '?src=planner', env)).status, 404);
  assert.equal((await (await call('/api/planner/status', env)).json()).plainLinks, false);
});

test('flag on: /out/rover and /out/trustedhousesitters redirect to the plain home page with only utm_source=sparkfare, no id of ours', async () => {
  const env = { ENABLE_PLANNER_START: 'true', ENABLE_PLANNER_PLAIN_LINKS: 'true' };
  const r = await call('/out/rover?src=planner&rule=kit-rover&bucket=7-10', env);
  assert.equal(r.status, 302);
  assert.equal(r.headers.get('location'), 'https://www.rover.com/?utm_source=sparkfare');
  const t = await call('/out/trustedhousesitters?src=planner&trip_id=abc&partner_id=p', env);
  assert.equal(t.headers.get('location'), 'https://www.trustedhousesitters.com/?utm_source=sparkfare');
  assert.equal((await (await call('/api/planner/status', env)).json()).plainLinks, true);
});

test('the flag does nothing without the planner flag itself', async () => {
  assert.equal((await call('/out/rover?src=planner', { ENABLE_PLANNER_PLAIN_LINKS: 'true' })).status, 404);
});

test('resolveLink: plain links need the caller to say they are on, carry no sponsored mark and no tag', () => {
  assert.equal(resolveLink({ type: 'plain', target: 'rover' }, {}), null);
  const r = resolveLink({ type: 'plain', target: 'rover' }, { plainLinks: true, ruleId: 'kit-rover', bucket: '7-10' });
  assert.equal(r.href, '/out/rover?src=planner&rule=kit-rover&bucket=7-10');
  assert.equal(r.sponsored, false);
  assert.doesNotMatch(r.rel, /sponsored/);
  assert.match(r.rel, /nofollow/);
  assert.equal(resolveLink({ type: 'plain', target: 'airbnb' }, { plainLinks: true }), null);
  assert.deepEqual(Object.keys(PLAIN_LINKS), ['rover', 'trustedhousesitters']);
});

test('kit tiles: hidden while the flag is off; with it on the D-088 strings and the vet line appear', () => {
  resetState({ w: { pet: true, house: true }, ch: {}, pet: { kind: 'dog' }, mode: 'plane', abroad: true, where: 'Lisbon', nights: 8, helper: {}, stops: ['Lisbon'] });
  flags.plainLinks = false;
  assert.doesNotMatch(JSON.stringify(kit()), /Rover|TrustedHousesitters/);
  flags.plainLinks = true;
  const all = JSON.stringify(kit());
  for (const s of ['Hire a local pet sitter on Rover', 'Paid visits, overnight stays or boarding.', 'Swap a free stay for pet care on TrustedHousesitters', 'A sitter lives in for free and cares for your pet. You pay a membership fee.', 'Swap a free stay for a house sitter on TrustedHousesitters', 'A sitter lives in for free and looks after your home. You pay a membership fee.']) assert.ok(all.includes(s), s);
  assert.equal((all.match(/Sparkfare doesn't vet sitters\. Choose someone you trust\./g) || []).length >= 3, true);
  const tile = kit()['At home'].find((x) => x.key === 'rover');
  const r = kitLink(tile);
  assert.equal(r.kind, 'plain');
  flags.plainLinks = false;
  assert.equal(kitLink(tile), null);
});

test('the lane line sits in the kit render and the browser copy matches the source', () => {
  assert.match(fs.readFileSync('planner/render-pass.js', 'utf8'), /hasPlain \? '<p class="tiny">' \+ esc\(PLAIN_LANE_LINE\)/);
  assert.equal(fs.readFileSync('planner/plan-links.js', 'utf8').replace(/\r\n/g, '\n'), fs.readFileSync('src/data/planLinks.js', 'utf8').replace(/\r\n/g, '\n'));
  assert.ok(KIT_LINKS.rover && KIT_LINKS.thspet && KIT_LINKS.thshouse);
});
