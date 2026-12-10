// G1 (D-194): real Google and email sign-in on /start, through Clerk's hosted page. No flag, no fake state, nothing written.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { SIGN_IN_URL, loadSession, signedInEmail, setSignedInEmail } from '../planner/auth.js';
import { saveBox } from '../planner/render-pass.js';

const src = (f) => fs.readFileSync(f, 'utf8');
const clerk = (email) => ({ session: {}, user: { primaryEmailAddress: { emailAddress: email } } });

test('the sign-in link is Clerk\'s hosted page, returns to /start, and carries nothing about the plan', () => {
  const u = new URL(SIGN_IN_URL);
  assert.equal(u.origin + u.pathname, 'https://accounts.sparkfare.com/sign-in');
  assert.deepEqual([...u.searchParams], [['redirect_url', 'https://sparkfare.com/start']]);
  const sheet = src('planner/dialogs.js');
  assert.equal(sheet.match(/href="' \+ SIGN_IN_URL \+ '"/g).length, 2);
});

test('no session cookie: Clerk is never loaded and nobody is shown as signed in', async () => {
  setSignedInEmail('');
  let loaded = 0;
  await loadSession(null, { hasClerkSessionHint: () => false, loadClerkLight: async () => { loaded++; return clerk('a@example.com'); } });
  assert.equal(loaded, 0);
  assert.equal(signedInEmail(), '');
  assert.match(saveBox(), /data-action="need-acct">Sign in</);
  assert.doesNotMatch(saveBox(), /Signed in/);
});

test('a stale cookie, a failed load or a blocked script stays signed out', async () => {
  for (const loadClerkLight of [async () => null, async () => ({ session: null }), async () => { throw new Error('blocked'); }]) {
    setSignedInEmail('');
    await loadSession(() => assert.fail('must not report a sign-in'), { hasClerkSessionHint: () => true, loadClerkLight });
    assert.equal(signedInEmail(), '');
  }
});

test('a real session shows the Clerk email, escaped, and still claims nothing was saved', async () => {
  setSignedInEmail('');
  let told = 0;
  await loadSession(() => told++, { hasClerkSessionHint: () => true, loadClerkLight: async () => clerk('a<b@example.com') });
  assert.equal(told, 1);
  const box = saveBox();
  assert.match(box, /Signed in as a&lt;b@example\.com\./);
  assert.match(box, /Your plan stays in this browser\./);
  assert.doesNotMatch(box, /Save this plan to|Saved|data-action="need-acct"/); // the save button arrives with G2, when saving works
  setSignedInEmail('');
});

test('start.html loads the shared Clerk loader before the planner', () => {
  const html = src('start.html');
  assert.ok(html.indexOf('src="/nav-auth.js"') > 0 && html.indexOf('src="/nav-auth.js"') < html.indexOf('src="/planner/main.js"'));
});

test('signing in writes nothing: no signup, account, preferences or trip call from the planner', () => {
  for (const f of fs.readdirSync('planner').filter((x) => x.endsWith('.js'))) {
    assert.doesNotMatch(src('planner/' + f), /\/api\/(signup|verify|account|preferences|trips|session|watchlist)\b/, f);
  }
  assert.doesNotMatch(src('planner/auth.js'), /fetch\(|localStorage/);
});
