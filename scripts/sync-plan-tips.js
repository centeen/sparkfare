// The planner destination tips run in the Worker (src/data/planTips.js) and in the browser (planner/plan-tips.js). The browser copy is the
// source plus PLAN_TIPS, built from the APPROVED country guides. After editing planTips.js or a guide, run:
//   node scripts/sync-plan-tips.js
// Use --check to verify the copy is current without writing.
import fs from 'node:fs';
import { COUNTRY_GUIDES } from '../src/data/countryGuides.js';
import { buildTipsBundle } from '../src/data/planTips.js';

const from = new URL('../src/data/planTips.js', import.meta.url);
const to = new URL('../planner/plan-tips.js', import.meta.url);
const want = fs.readFileSync(from, 'utf8').replace(/\r\n/g, '\n')
  + '\n// Generated from the approved country guides. Do not edit by hand.\nexport const PLAN_TIPS = ' + JSON.stringify(buildTipsBundle(COUNTRY_GUIDES), null, 1) + ';\n';
if (process.argv.includes('--check')) {
  const have = fs.existsSync(to) ? fs.readFileSync(to, 'utf8').replace(/\r\n/g, '\n') : '';
  if (have !== want) { console.error('planner/plan-tips.js is out of date. Run: node scripts/sync-plan-tips.js'); process.exit(1); }
  console.log('planner/plan-tips.js is in sync');
} else { fs.writeFileSync(to, want); console.log('wrote planner/plan-tips.js'); }
