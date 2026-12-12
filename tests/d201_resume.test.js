// D-201 PR B: the pressed action is remembered in this tab, and after sign-in the plan is saved and the action runs once.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { rememberAction, takePendingAction, afterSignInRun, PAGE_ID } from '../planner/resume.js';

const mem = new Map();
globalThis.sessionStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
beforeEach(() => mem.clear());
const read = (f) => fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');

test('a pressed action is remembered once and cleared when read', () => {
  assert.equal(rememberAction('print'), true);
  assert.equal(takePendingAction(), 'print');
  assert.equal(takePendingAction(), null, 'a second read (a reload, a second sign-in event) gets nothing');
});

test('only known actions are stored, and the note holds a word and an id, nothing about the plan', () => {
  assert.equal(rememberAction('delete-everything'), false);
  assert.equal(mem.size, 0);
  rememberAction('save');
  const v = JSON.parse([...mem.values()][0]);
  assert.deepEqual(Object.keys(v).sort(), ['action', 'planId']);
  assert.equal(v.planId, PAGE_ID);
});

test('a note left by another page load is dropped: the plan it belonged to is gone', () => {
  mem.set('sparkfare_pending_action', JSON.stringify({ action: 'print', planId: 'someone-else' }));
  assert.equal(takePendingAction(), null);
  assert.equal(mem.size, 0);
});

test('sign-in saves first, then runs the action once', async () => {
  const order = [];
  rememberAction('print');
  const r = await afterSignInRun({ email: 'a@example.com', save: async (e) => { order.push('save:' + e); }, handlers: { print: () => order.push('print') } });
  assert.deepEqual(order, ['save:a@example.com', 'print']);
  assert.deepEqual(r, { action: 'print', saved: true });
  const again = await afterSignInRun({ email: 'a@example.com', save: async () => order.push('save2'), handlers: { print: () => order.push('print2') } });
  assert.deepEqual(order, ['save:a@example.com', 'print', 'save2'], 'the action does not run a second time');
  assert.equal(again.action, null);
});

test('a refused save does not stop an action that needs no server', async () => {
  const ran = [];
  rememberAction('print');
  await afterSignInRun({ email: 'a@example.com', save: async () => { ran.push('save-refused'); }, handlers: { print: () => ran.push('print') } });
  assert.deepEqual(ran, ['save-refused', 'print']);
});

test('no plan on the page: nothing is saved and nothing runs, and the note is still cleared', async () => {
  const ran = [];
  rememberAction('print');
  const r = await afterSignInRun({ email: 'a@example.com', hasPlan: () => false, save: async () => ran.push('save'), handlers: { print: () => ran.push('print') } });
  assert.deepEqual(ran, []);
  assert.equal(r.saved, false);
  assert.equal(takePendingAction(), null);
});

test('a signed-in visitor: the named action runs directly; only "save" saves', async () => {
  const ran = [];
  await afterSignInRun({ email: 'a@example.com', direct: 'print', save: async () => ran.push('save'), handlers: { print: () => ran.push('print') } });
  assert.deepEqual(ran, ['print']);
  await afterSignInRun({ email: 'a@example.com', direct: 'save', save: async () => ran.push('save'), handlers: {} });
  assert.deepEqual(ran, ['print', 'save']);
});

test('wiring: a signed-out press remembers the action and opens the sheet; sign-in runs it; no address carries it', () => {
  const m = read('planner/main.js');
  assert.match(m, /function openGate\(action\) \{\s*if \(signedInEmail\(\)\) \{ runGated\(signedInEmail\(\), action\); return; \}\s*rememberAction\(action\);\s*planner\.gate\('gate_shown\', action\);\s*openKeepSheet\(\{\}, \(email, method\) => \{ planner\.gate\('signin_done\', action, method\); runGated\(email, null, action\); \}/);
  const r = read('planner/resume.js');
  assert.ok(!/location|history\.|URLSearchParams|fetch\(/.test(r), 'the resume code touches no address and sends nothing itself');
});

test('the save after sign-in uses the verified path: the session token goes with the request', () => {
  const s = read('planner/save.js');
  assert.match(s, /const token = mine && to\.toLowerCase\(\) === mine\.toLowerCase\(\) \? await sessionToken\(\) : null;/);
  assert.match(s, /if \(token\) headers\.Authorization = 'Bearer ' \+ token;/);
});
