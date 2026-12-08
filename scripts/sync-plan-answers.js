// The canonical topic and answer table runs in the Worker (src/data/planAnswers.js) and in the browser (planner/plan-answers.js).
// They must remain identical: edit src/data/planAnswers.js, then run
//   node scripts/sync-plan-answers.js
// Use --check to verify both files match without modifying disk.
import fs from 'node:fs';

const from = new URL('../src/data/planAnswers.js', import.meta.url);
const to = new URL('../planner/plan-answers.js', import.meta.url);
const checkOnly = process.argv.includes('--check');

if (checkOnly) {
  const srcText = fs.readFileSync(from, 'utf8').replace(/\r\n/g, '\n');
  const dstText = fs.existsSync(to) ? fs.readFileSync(to, 'utf8').replace(/\r\n/g, '\n') : '';
  if (srcText !== dstText) {
    console.error('planner/plan-answers.js is out of sync with src/data/planAnswers.js. Run: node scripts/sync-plan-answers.js');
    process.exit(1);
  }
  console.log('planner/plan-answers.js is in sync with src/data/planAnswers.js');
} else {
  fs.copyFileSync(from, to);
  console.log('copied src/data/planAnswers.js to planner/plan-answers.js');
}
