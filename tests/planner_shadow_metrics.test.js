import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

// The /start shadow readout (Addendum T section 12.1): docs/planner_shadow_metrics.sql, run on synthetic events.
const sql = fs.readFileSync('docs/planner_shadow_metrics.sql', 'utf8');
function db() {
  const d = new DatabaseSync(':memory:');
  d.exec('CREATE TABLE events (id INTEGER PRIMARY KEY, event_type TEXT, source TEXT, meta TEXT, ts TEXT)');
  const add = (type, source, meta = {}, ts = '2026-12-10 12:00:00') => d.prepare('INSERT INTO events (event_type, source, meta, ts) VALUES (?, ?, ?, ?)').run(type, source, JSON.stringify(meta), ts);
  return { d, add };
}
const run = (d, from = '2026-12-09') => Object.fromEntries(d.prepare(sql).all({ from }).map((r) => [r.metric, r]));

test('counts and per-100-plan ratios from the planner events, bots and earlier events left out', () => {
  const { d, add } = db();
  for (let i = 0; i < 8; i++) add('planner_start', 'planner', { src: i < 5 ? 'direct' : 'home', ua_class: 'human' });
  add('planner_start', 'planner', { src: 'direct', ua_class: 'bot' });
  add('planner_start', 'planner', { src: 'direct', ua_class: 'human' }, '2026-12-01 00:00:00'); // before the shadow
  for (let i = 0; i < 4; i++) add('planner_plan', 'planner', { trip_length_bucket: '7-10', ua_class: 'human' });
  add('planner_plan', 'planner', { ua_class: 'bot' });
  for (let i = 0; i < 10; i++) add('planner_question', 'planner', { worry: 'pet', answer: 'known', ua_class: 'human' });
  for (let i = 0; i < 2; i++) add('planner_ask', 'planner', { worry: 'pet', tone: 'warm', ua_class: 'human' });
  add('planner_print', 'planner', { ua_class: 'human' });
  for (let i = 0; i < 3; i++) add('outbound_click', 'planner', { ua_class: 'human', rule_id: 'kit-esim' });
  add('outbound_click', 'away_mode', { ua_class: 'human' }); // a different source, not counted
  add('outbound_click', 'planner', { ua_class: 'bot' });
  const r = run(d);
  assert.equal(r.starts.n, 8); assert.equal(r.plans.n, 4); assert.equal(r.plans_per_100_starts.n, 50);
  assert.equal(r.questions.n, 10); assert.equal(r.questions.per_100_plans, 250);
  assert.equal(r.asks.per_100_plans, 50); assert.equal(r.prints.per_100_plans, 25);
  assert.equal(r.partner_clicks.n, 3); assert.equal(r.partner_clicks.per_100_plans, 75);
  assert.equal(r.reminder_optins.n, 0);
  assert.equal(r.starts_from_direct.n, 5); assert.equal(r.starts_from_home.n, 3);
});
test('an empty shadow reads zeros and no ratios, never a divide-by-zero', () => {
  const { d } = db(); const r = run(d);
  assert.equal(r.starts.n, 0); assert.equal(r.plans.n, 0); assert.equal(r.plans_per_100_starts.n, null); assert.equal(r.partner_clicks.per_100_plans, null);
});
test('a click counts only from the planner source, and the older away-plan source is not mixed in', () => {
  const { d, add } = db();
  add('planner_plan', 'planner', { ua_class: 'human' }); add('outbound_click', 'away-plan', { ua_class: 'human' }); add('outbound_click', 'planner', { ua_class: 'human' });
  assert.equal(run(d).partner_clicks.n, 1);
});
test('the file is read-only, states its limits and names the shadow start', () => {
  const code = sql.split('\n').filter((l) => !l.trim().startsWith('--')).join('\n');
  assert.doesNotMatch(code, /\b(INSERT|UPDATE|DELETE|DROP|ALTER|CREATE)\b/i);
  assert.match(sql, /Read-only/); assert.match(sql, /2026-12-09/); assert.match(sql, /not recorded/); assert.match(sql, /no visitor or session id/);
});
