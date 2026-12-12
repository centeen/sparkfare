// D-201 PR A: the "Keep your plan" sheet. Dark behind ENABLE_PLAN_SIGNIN_GATE.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import worker from '../src/index.js';
import { keepBody, keepSheetHTML, KEEP } from '../planner/keep-sheet.js';
import { setSaveStatus, signinGateOn } from '../planner/save.js';
import { signedInEmail, setSignedInEmail, setSession, sessionToken } from '../planner/auth.js';

const read = (f) => fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
const status = async (env) => (await (await worker.fetch(new Request('https://sparkfare.com/api/planner/status'), env, { waitUntil() {} })).json());

test('the flag ships off', () => {
  assert.match(read('wrangler.jsonc'), /"ENABLE_PLAN_SIGNIN_GATE":\s*"false"/);
});

test('the status route offers the sheet only when saving is on and the gate flag is exactly "true"', async () => {
  const on = { ENABLE_PLANNER_V11: 'true', ENABLE_PLAN_SIGNIN_GATE: 'true' };
  assert.equal((await status(on)).signinGate, true);
  assert.equal((await status({ ENABLE_PLANNER_V11: 'true' })).signinGate, false);
  assert.equal((await status({ ENABLE_PLANNER_V11: 'true', ENABLE_PLAN_SIGNIN_GATE: 'yes' })).signinGate, false);
  assert.equal((await status({ ENABLE_PLANNER_START: 'true', ENABLE_PLAN_SIGNIN_GATE: 'true' })).signinGate, false, 'the /start-only shadow has no saving, so no sheet');
});

test('the page opens the sheet only when saving and the gate are both on; otherwise "Sign in" is the old hosted sheet', () => {
  setSaveStatus({ saving: true, signinGate: true }); assert.equal(signinGateOn(), true);
  setSaveStatus({ saving: true, signinGate: false }); assert.equal(signinGateOn(), false);
  setSaveStatus({ saving: false, signinGate: true }); assert.equal(signinGateOn(), false);
  setSaveStatus({ saving: false });
  const main = read('planner/main.js');
  assert.match(main, /case 'need-acct': if \(signinGateOn\(\)\) openKeepSheet\([^\n]*else signSheet\(\);/);
});

test('the sheet says only what is true: a body that names only live actions', () => {
  assert.equal(keepBody(), 'Sign in once and your plan is saved. Then print it and open it on any device.');
  assert.equal(keepBody({ calendar: true }), 'Sign in once and your plan is saved. Then print it, add it to your calendar, and open it on any device.');
  assert.equal(keepBody({ calendar: true, wallet: true }), 'Sign in once and your plan is saved. Then print it, add it to your calendar or Wallet, and open it on any device.');
  assert.doesNotMatch(keepBody(), /calendar|Wallet/);
});

test('the sheet text is the proposed text: title, small line, "Not now"', () => {
  const h = keepSheetHTML();
  assert.match(h, /<h2[^>]*>Keep your plan<\/h2>/);
  assert.ok(h.includes("Signing in doesn't sign you up for fare emails."));
  assert.match(h, /data-action="close-rv">Not now<\/button>/);
  assert.match(h, /id="keepClerk"/);
  assert.equal(KEEP.notNow, 'Not now');
});

test('nothing about the plan or the action is in any address the sheet uses', () => {
  for (const u of [KEEP.returnUrl, KEEP.hostedUrl]) {
    const url = new URL(u);
    assert.deepEqual([...url.searchParams.keys()].filter((k) => k !== 'redirect_url'), []);
    assert.doesNotMatch(decodeURIComponent(u), /[?&](date|leave|back|email|action|plan|token)=/i);
  }
  assert.equal(KEEP.returnUrl, 'https://sparkfare.com/start');
  const src = read('planner/keep-sheet.js');
  assert.match(src, /routing: 'virtual'/, 'the embedded form keeps its steps out of the address bar');
  assert.ok(!/location\.(href|search|hash)\s*=/.test(src), 'the sheet never navigates the page itself');
});

test('the sheet makes no Sparkfare request: no subscription, consent or users row is possible from it', () => {
  const src = read('planner/keep-sheet.js');
  assert.ok(!/fetch\(|\/api\//.test(src));
});

test('a session handed over by the sheet is used for the next save, and a missing one is not invented', async () => {
  assert.equal(await sessionToken(), null);
  setSession({ getToken: async () => 'tok' });
  setSignedInEmail('a@example.com');
  assert.equal(await sessionToken(), 'tok');
  assert.equal(signedInEmail(), 'a@example.com');
  setSession(null); setSignedInEmail('');
  assert.equal(await sessionToken(), null);
});

test('the sheet reuses the shared sheet: Esc, backdrop and focus trap come from showSheet', () => {
  const src = read('planner/keep-sheet.js');
  assert.match(src, /import \{ showSheet, closeRv \} from '\.\/dialogs\.js'/);
  const d = read('planner/dialogs.js');
  assert.match(d, /e\.key === 'Escape'/);
  assert.match(d, /addEventListener\('click', closeRv\)/);
});
