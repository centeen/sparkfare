// The planner link mapping runs in the Worker (src/data/planLinks.js) and in the browser (planner/plan-links.js).
// They must remain identical: edit src/data/planLinks.js, then run
//   node scripts/sync-plan-links.js
// Use --check to verify both files match without modifying disk.
import fs from 'node:fs';

const from = new URL('../src/data/planLinks.js', import.meta.url);
const to = new URL('../planner/plan-links.js', import.meta.url);
const checkOnly = process.argv.includes('--check');

if (checkOnly) {
  const srcText = fs.readFileSync(from, 'utf8').replace(/\r\n/g, '\n');
  const dstText = fs.existsSync(to) ? fs.readFileSync(to, 'utf8').replace(/\r\n/g, '\n') : '';
  if (srcText !== dstText) {
    console.error('planner/plan-links.js is out of sync with src/data/planLinks.js. Run: node scripts/sync-plan-links.js');
    process.exit(1);
  }
  console.log('planner/plan-links.js is in sync with src/data/planLinks.js');
} else {
  fs.copyFileSync(from, to);
  console.log('copied src/data/planLinks.js to planner/plan-links.js');
}
