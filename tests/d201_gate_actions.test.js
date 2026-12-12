// D-201 PR C: with the gate on, Print and keeping the plan need a sign-in; building, viewing, ticking and links never do.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { savingBox, setSaveStatus } from '../planner/save.js';
import { setSignedInEmail } from '../planner/auth.js';

const read = (f) => fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');

test('gate on, signed out: the box offers a sign-in, with no email form and no reminder or fare-watch ticks', () => {
  setSaveStatus({ saving: true, reminders: true, fareWatch: true, signinGate: true });
  setSignedInEmail('');
  const h = savingBox();
  assert.match(h, /data-action="need-acct" data-gate="save">Sign in to keep your plan<\/button>/);
  assert.doesNotMatch(h, /type="email"|id="kRem"|id="kFw"|data-submit="save-plan"/);
  assert.match(h, /Your plan stays in this browser until you sign in\./);
});

test('gate off, signed out: the box is exactly as before (email form, no sign-in-to-keep button)', () => {
  setSaveStatus({ saving: true, reminders: true, signinGate: false });
  setSignedInEmail('');
  const h = savingBox();
  assert.match(h, /type="email"/);
  assert.match(h, /data-submit="save-plan"/);
  assert.doesNotMatch(h, /Sign in to keep your plan/);
});

test('gate on, signed in: the box saves to the verified address, as before', () => {
  setSaveStatus({ saving: true, signinGate: true });
  setSignedInEmail('a@example.com');
  const h = savingBox();
  assert.match(h, /data-action="save-own"/);
  assert.doesNotMatch(h, /Sign in to keep your plan/);
  setSignedInEmail('');
  setSaveStatus({});
});

test('both Print buttons open the sheet when signed out under the gate, and print directly otherwise', () => {
  const m = read('planner/main.js');
  assert.match(m, /case 'do-print':\n\s+if \(signinGateOn\(\) && !signedInEmail\(\)\) \{ openGate\('print'\); break; \}\n\s+doPrint\(\);/);
  assert.match(m, /case 'print-from-pass': closeRv\(\); if \(signinGateOn\(\) && !signedInEmail\(\)\) openGate\('print'\); else go\('print'\); break;/);
  assert.match(m, /print: \(\) => \{ if \(S\.view !== 'print'\) go\('print'\); doPrint\(\); \}/);
});

test('nothing else is gated: ticking, helper tab, partner and fare links, building and viewing never call the gate', () => {
  const m = read('planner/main.js');
  const uses = [...m.matchAll(/openGate\('([a-z-]+)'/g)].map((x) => x[1]);
  assert.deepEqual([...new Set(uses)].sort(), ['print']);
  assert.match(m, /openGate\(el\.dataset\.gate \|\| 'save'\)/);
  for (const a of ['case \'go\'', 'case \'open-pass\'', 'case \'open-guide\'']) {
    const line = m.split('\n').find((l) => l.includes(a));
    assert.ok(line && !/openGate/.test(line), a + ' stays ungated');
  }
});

test('browser print (Ctrl+P) is not blocked: no beforeprint or keydown handler stops it', () => {
  for (const f of ['planner/main.js', 'planner/keep-sheet.js', 'planner/resume.js']) {
    assert.doesNotMatch(read(f), /beforeprint|preventDefault\(\);[^\n]*print|key === 'p'/);
  }
});

test('Wallet stays as it is: coming-soon buttons, not gated, because nothing is built behind them', () => {
  const w = read('planner/wallet.js');
  assert.match(w, /data-action="wallet-soon"/);
  assert.doesNotMatch(read('planner/main.js'), /openGate\('wallet/);
});
