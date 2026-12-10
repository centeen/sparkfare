import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { S, resetState, setToday, D } from '../planner/state.js';
import { readWords, finishPlanState } from '../planner/reader.js';
import { saveBox } from '../planner/render-pass.js';
import { walletButtonsHTML, WALLET_SOON } from '../planner/wallet.js';

setToday(D(2026, 11, 10));
const main = fs.readFileSync('planner/main.js', 'utf8');
const dialogs = fs.readFileSync('planner/dialogs.js', 'utf8');

test('the wallet buttons say "Coming soon" and never claim a pass was added', () => {
  const h = walletButtonsHTML();
  assert.match(h, /data-wallet="apple"[^>]*aria-label="Apple Wallet, coming soon"><span class="wl">Coming soon<\/span>Apple Wallet/);
  assert.match(h, /data-wallet="google"[^>]*aria-label="Google Wallet, coming soon"><span class="wl">Coming soon<\/span>Google Wallet/);
  for (const m of Object.values(WALLET_SOON)) { assert.match(m, /coming soon/i); assert.match(m, /Nothing was added/); assert.doesNotMatch(m, /\b(added to|saved to)\b/i); }
});
test('the buttons are on the save card (both states) and in the Away Pass, and the click only shows the message', () => {
  resetState(); readWords('Long weekend in Mexico City, flying from Chicago.'); S.text = 'x'; S.home = 'ORD'; finishPlanState(true);
  assert.match(saveBox(), /data-action="wallet-soon" data-wallet="apple"[\s\S]*data-action="wallet-soon" data-wallet="google"/);
  S.email = 'a@example.com';
  assert.match(saveBox(), /data-action="wallet-soon" data-wallet="apple"/);
  assert.match(dialogs, /walletButtonsHTML\('apw2'\) \+ '<button class="sv" data-action="print-from-pass">/);
  assert.match(main, /case 'wallet-soon': toast\(WALLET_SOON\[el\.dataset\.wallet\] \|\| WALLET_SOON\.apple\); break;/);
  assert.doesNotMatch(fs.readFileSync('planner/wallet.js', 'utf8'), /fetch\(|localStorage|window\.open|\.pkpass|pay\.google/);
});
