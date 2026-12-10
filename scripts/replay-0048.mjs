// G5: replay migration 0048 against a copy of production's schema, without touching production.
//   node scripts/replay-0048.mjs prod_schema.sql
// Input: the owner's read-only export (`wrangler d1 export sparkfare-db --remote --no-data --output=prod_schema.sql`).
// It builds an in-memory SQLite from that schema, applies migrations/0048_trip_plans.sql, runs the rollback from
// docs/handoff/GATE_C_PRIVACY_DRAFT.md section 5, applies 0048 again, and reports. It stops with a clear message if trip_plans (or another
// table 0048 creates) already exists in production with different columns, because `CREATE TABLE IF NOT EXISTS` would then silently do nothing.
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const file = process.argv[2];
if (!file || !fs.existsSync(file)) { console.error('Usage: node scripts/replay-0048.mjs <prod_schema.sql>'); process.exit(2); }
const db = new DatabaseSync(':memory:');
const exec = (sql) => db.exec(sql);
const cols = (t) => db.prepare(`PRAGMA table_info(${t})`).all().map((c) => c.name);
const tablesIn = (sql) => [...sql.matchAll(/CREATE TABLE IF NOT EXISTS (\w+)/g)].map((m) => m[1]);

const schema = fs.readFileSync(file, 'utf8').split('\n').filter((l) => !/^(PRAGMA|BEGIN|COMMIT)/i.test(l.trim()) && !/sqlite_sequence|_cf_KV/i.test(l)).join('\n');
try { exec(schema); } catch (e) { console.error('Could not load the schema export:', e.message); process.exit(1); }
const mig = fs.readFileSync(new URL('../migrations/0048_trip_plans.sql', import.meta.url), 'utf8');
const mine = tablesIn(mig);
const before = Object.fromEntries(mine.map((t) => [t, cols(t)]));
const pre = mine.filter((t) => before[t].length);
const report = { tablesIn0048: mine, alreadyInProduction: pre };

// Compare any table that already exists in production with what 0048 would create, before applying (an index on a missing column would otherwise just error).
const clean0 = new DatabaseSync(':memory:'); clean0.exec(mig);
const want = Object.fromEntries(mine.map((t) => [t, clean0.prepare(`PRAGMA table_info(${t})`).all().map((c) => c.name)]));
const differing = pre.filter((t) => JSON.stringify(before[t]) !== JSON.stringify(want[t]));
if (differing.length) { console.error('STOP: a table 0048 creates already exists with different columns:', differing, report); process.exit(1); }
try { exec(mig); } catch (e) { console.error('STOP: 0048 does not apply to this schema:', e.message); process.exit(1); }
const after = Object.fromEntries(mine.map((t) => [t, cols(t)]));
// Expected columns come from a clean apply on an empty database.
const clean = new DatabaseSync(':memory:'); clean.exec(mig);
const expected = Object.fromEntries(mine.map((t) => [t, clean.prepare(`PRAGMA table_info(${t})`).all().map((c) => c.name)]));
const mismatched = mine.filter((t) => JSON.stringify(after[t]) !== JSON.stringify(expected[t]));
report.columnConflicts = mismatched;
if (mismatched.length) { console.error('STOP: a table 0048 creates already exists with different columns:', mismatched, report); process.exit(1); }

// Rollback (the three lines in GATE_C_PRIVACY_DRAFT.md section 5; the d1_migrations delete is skipped if that table is absent).
exec('DROP TABLE IF EXISTS trip_fare_watches; DROP TABLE IF EXISTS trip_plans;');
report.afterRollbackLeftover = mine.filter((t) => cols(t).length);
exec(mig);
report.reappliedClean = mine.every((t) => JSON.stringify(cols(t)) === JSON.stringify(expected[t]));
console.log(JSON.stringify(report, null, 2));
process.exit(report.afterRollbackLeftover.length || !report.reappliedClean ? 1 : 0);
