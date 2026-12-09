// The police-check table runs in the Worker (src/data/policeChecks.js) and in the browser (planner/police-checks.js). Edit the source,
// then run: node scripts/sync-police-checks.js   (--check verifies without writing)
import fs from 'node:fs';
const from = new URL('../src/data/policeChecks.js', import.meta.url);
const to = new URL('../planner/police-checks.js', import.meta.url);
const want = fs.readFileSync(from, 'utf8').replace(/\r\n/g, '\n');
if (process.argv.includes('--check')) {
  const have = fs.existsSync(to) ? fs.readFileSync(to, 'utf8').replace(/\r\n/g, '\n') : '';
  if (have !== want) { console.error('planner/police-checks.js is out of date. Run: node scripts/sync-police-checks.js'); process.exit(1); }
  console.log('planner/police-checks.js is in sync');
} else { fs.writeFileSync(to, want); console.log('wrote planner/police-checks.js'); }
