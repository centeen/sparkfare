// The code-or-password check runs in the Worker (src/data/secretCheck.js) and in the browser (planner/secret-check.js).
// They must remain identical: edit src/data/secretCheck.js, then run
//   node scripts/sync-secret-check.js
// Use --check to verify both files match without modifying disk.
import fs from 'node:fs';

const from = new URL('../src/data/secretCheck.js', import.meta.url);
const to = new URL('../planner/secret-check.js', import.meta.url);
if (process.argv.includes('--check')) {
  const srcText = fs.readFileSync(from, 'utf8').replace(/\r\n/g, '\n');
  const dstText = fs.existsSync(to) ? fs.readFileSync(to, 'utf8').replace(/\r\n/g, '\n') : '';
  if (srcText !== dstText) {
    console.error('planner/secret-check.js is out of sync with src/data/secretCheck.js. Run: node scripts/sync-secret-check.js');
    process.exit(1);
  }
  console.log('planner/secret-check.js is in sync with src/data/secretCheck.js');
} else {
  fs.copyFileSync(from, to);
  console.log('copied src/data/secretCheck.js to planner/secret-check.js');
}
