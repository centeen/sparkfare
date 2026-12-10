import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { makeSqliteD1 } from './helpers/sqliteD1.js';
import { POLICE_CHECKS, policeRowProblems, validPoliceChecks, policeRules, findPoliceCheck, toPlannerProgram } from '../src/data/policeChecks.js';
import { WATCHED_RULES, collectWatchUrls, runRuleWatcher } from '../src/ruleWatcher.js';
import { ALL_WATCHED_RULES } from '../src/data/leaveByRules.js';
import { polFind } from '../planner/places.js';

// Addendum T, T3.3 (ROADMAP step 220, Q5 (a)): a sourced police vacation-check table, watched by the rule watcher. The rows themselves wait for T3.4.
const ROW = { id: 'testville-xx', city: 'Testville', state: 'XX'.replace('XX', 'TX'), keywords: ['testville'], summary: 'Officers check the outside of your home.',
  limits: ['City residents only', 'Up to 30 days'], quote: 'Residents may request a vacation check for up to 30 days.', lead: 7, min: 2, max: 30,
  officialUrl: 'https://police.testville.example/vacation-check', asOf: '2026-12-09' };

test('the table ships empty: no row is entered from memory before the owner-verified research (T3.4)', () => {
  assert.deepEqual(POLICE_CHECKS, []);
  assert.deepEqual(policeRules(), []);
});
test('a complete row is accepted; each missing or bad field is reported', () => {
  assert.deepEqual(policeRowProblems(ROW), []);
  for (const [k, v] of [['officialUrl', 'http://insecure.example/x'], ['officialUrl', ''], ['asOf', 'last week'], ['quote', 'short'], ['limits', []], ['keywords', ['Mixed Case']], ['state', 'Texas'], ['min', 40], ['id', 'X']]) {
    assert.ok(policeRowProblems({ ...ROW, [k]: v }).length > 0, k + '=' + JSON.stringify(v));
  }
  assert.ok(policeRowProblems({ ...ROW, min: 30, max: 3 }).includes('min>max'));
  assert.deepEqual(validPoliceChecks([ROW, { ...ROW, id: 'bad-one', asOf: '' }]).map((r) => r.id), ['testville-xx']);
});
test('every row becomes a watched rule using its official page, and the watcher collects that page', () => {
  const rules = policeRules([ROW]);
  assert.equal(rules[0].id, 'police-testville-xx');
  assert.equal(rules[0].officialUrl, ROW.officialUrl);
  const urls = collectWatchUrls([...ALL_WATCHED_RULES, ...rules]);
  assert.ok(urls.get(ROW.officialUrl).has('police-testville-xx'));
  assert.ok(WATCHED_RULES.length >= ALL_WATCHED_RULES.length);
});
test('the weekly watcher holds a police row when its page changes', async () => {
  const DB = makeSqliteD1([]);
  const rules = policeRules([ROW]);
  let body = 'Residents may request a vacation check for up to 30 days. '.repeat(8);
  const fetchPage = async () => new Response('<html><body><main>' + body + '</main></body></html>', { status: 200 });
  const env = { DB, ENABLE_RULE_WATCHER: 'true' };
  const orig = globalThis.fetch; globalThis.fetch = fetchPage;
  try {
    await runRuleWatcher(env, { rules });
    body = 'This program has been discontinued. '.repeat(10);
    const out = await runRuleWatcher(env, { rules });
    assert.ok(JSON.stringify(out).includes('police-testville-xx'), JSON.stringify(out).slice(0, 200));
    const held = await DB.prepare("SELECT status FROM rule_status_overrides WHERE rule_id = ?").bind('police-testville-xx').first();
    assert.equal(held && held.status, 'held');
  } finally { globalThis.fetch = orig; }
});
test('a city not in the table is not matched, and a held row is not matched', () => {
  assert.equal(findPoliceCheck('Springfield', [ROW]), null);
  assert.equal(findPoliceCheck('', [ROW]), null);
  assert.equal(findPoliceCheck('I live in Testville', [ROW]).id, 'testville-xx');
  assert.equal(findPoliceCheck('Testville', [ROW], ['police-testville-xx']), null);
  assert.equal(findPoliceCheck('Testville', [{ ...ROW, asOf: '' }]), null);
});
test('a sourced row reaches the plan with its official page and source; the unsourced older cities are no longer shown (K9)', () => {
  const p = toPlannerProgram(ROW);
  assert.equal(p.url, ROW.officialUrl); assert.equal(p.source.quote, ROW.quote); assert.equal(p.max, 30); assert.equal(p.sourced, true);
  assert.equal(polFind('San Diego'), false); // legacy row has no source or date: "Not in our list yet"
  assert.equal(polFind('Nowhereville'), false); // "Not in our list yet" path
});
test('the browser copy matches the source and the status route passes police holds through', () => {
  assert.equal(fs.readFileSync('planner/police-checks.js', 'utf8').replace(/\r\n/g, '\n'), fs.readFileSync('src/data/policeChecks.js', 'utf8').replace(/\r\n/g, '\n'));
  assert.match(fs.readFileSync('src/index.js', 'utf8'), /id\.startsWith\('police-'\)/);
  assert.match(fs.readFileSync('planner/partners.js', 'utf8'), /setHeldPolice\(held\)/);
});
