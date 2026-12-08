// The unified step library runs in the Worker (src/data/planSteps.js) and in the browser (planner/plan-steps.js).
// They must remain identical: edit src/data/planSteps.js, then run
//   node scripts/sync-plan-steps.js
// Use --check to verify both files match without modifying disk.
import fs from 'node:fs';

const from = new URL('../src/data/planSteps.js', import.meta.url);
const to = new URL('../planner/plan-steps.js', import.meta.url);
const checkOnly = process.argv.includes('--check');

if (checkOnly) {
  const srcText = fs.readFileSync(from, 'utf8').replace(/\r\n/g, '\n');
  const dstText = fs.existsSync(to) ? fs.readFileSync(to, 'utf8').replace(/\r\n/g, '\n') : '';
  if (srcText !== dstText) {
    console.error('planner/plan-steps.js is out of sync with src/data/planSteps.js. Run: node scripts/sync-plan-steps.js');
    process.exit(1);
  }
  console.log('planner/plan-steps.js is in sync with src/data/planSteps.js');
} else {
  fs.copyFileSync(from, to);
  console.log('copied src/data/planSteps.js to planner/plan-steps.js');
}
