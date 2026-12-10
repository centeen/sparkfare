import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

// G5: the replay script must pass on a clean schema and stop when production already has a different trip_plans.
const run = (sql) => {
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'g5-')), 'schema.sql');
  fs.writeFileSync(f, sql);
  return spawnSync(process.execPath, ['scripts/replay-0048.mjs', f], { encoding: 'utf8' });
};
test('a schema without the 0048 tables applies, rolls back and re-applies cleanly', () => {
  const r = run('CREATE TABLE users (id TEXT PRIMARY KEY, email TEXT);');
  assert.equal(r.status, 0, r.stderr);
  assert.equal(JSON.parse(r.stdout).reappliedClean, true);
});
test('a production trip_plans with different columns stops the replay', () => {
  const r = run('CREATE TABLE trip_plans (id TEXT PRIMARY KEY, email TEXT);');
  assert.equal(r.status, 1);
  assert.match(r.stderr, /already exists with different columns/);
});
test('an identical trip_plans already in production is reported, not an error', () => {
  const mig = fs.readFileSync('migrations/0048_trip_plans.sql', 'utf8');
  const r = run(mig);
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(JSON.parse(r.stdout).alreadyInProduction, ['trip_plans', 'trip_fare_watches']);
});
