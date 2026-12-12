// D-196: the planner page has the "Sign up" link and the email alert form before it can become the homepage.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { renderHomePage } from '../src/homePage.js';

const start = fs.readFileSync('start.html', 'utf8');
const index = fs.readFileSync('index.html', 'utf8');
const src = fs.readFileSync('planner-signup.js', 'utf8');

test('the header has the same Sign up link as the deal board, and the homepage keeps it', () => {
  const href = index.match(/id="sign-up-nav-link" href="([^"]+)"/)[1];
  // D-203: the planner uses the shared header, so its Sign up link is the shared one.
  assert.ok(start.includes('class="sign-up-link sf-signed-out-only sf-menu-phone" id="sign-up-nav-link" href="' + href + '">Sign up</a>'));
  assert.ok(start.includes('class="sign-in-link" id="sign-in-nav-link" href="/sign-in">Sign in</a>'));
  assert.ok(renderHomePage(start).includes('id="sign-up-nav-link"'));
});

test('the alert form sits after the fares, with the board\'s wording, and is hidden once a plan is showing', () => {
  assert.ok(start.indexOf('id="signup-form"') > start.indexOf('id="fgrid"') && start.indexOf('id="signup-form"') < start.indexOf('id="days"'));
  for (const line of ['At most one fare email a day, with fares from your home airport.', 'Get daily alerts for', 'Create alert']) {
    assert.ok(index.includes(line) && start.includes(line), line);
  }
  assert.match(fs.readFileSync('planner/planner.css', 'utf8'), /body\.inplan #alerts/);
  const order = ['/nav-auth.js', '/planner-signup.js', '/alert-via-signup.js'].map((s) => start.indexOf('src="' + s + '"'));
  assert.ok(order.every((n) => n > 0) && order[0] < order[1] && order[1] < order[2], 'alert-via-signup swaps what alert-form sets up');
});

function load({ search = '', cookie = '', session = false, response = { ok: true, user: { id: 'u1' } } } = {}) {
  const posts = [];
  const synced = [];
  const make = () => ({ value: '', textContent: '', className: '', hidden: false, href: '', handlers: {}, addEventListener(t, fn) { this.handlers[t] = fn; }, append() {}, reset() {}, scrollIntoView() {} });
  const els = {};
  const document = { cookie, getElementById: (id) => (els[id] = els[id] || make()), createElement: make };
  const window = { location: { search, hash: '' }, addEventListener() {} };
  vm.runInNewContext(src, {
    window, document, URLSearchParams, localStorage: { setItem() {} }, hasClerkSessionHint: () => session, syncNavAuthState: (c) => synced.push(c),
    loadClerkLight: async () => (session ? { session: null, marker: 'clerk' } : null), MutationObserver: class { observe() {} },
    FormData: class { get(k) { return k === 'email' ? 'qa@example.com' : els.origin_iata.value; } },
    fetch: async (url, init) => { posts.push([url, JSON.parse(init.body)]); return { ok: true, json: async () => response }; },
  });
  return { els, window, posts, synced };
}

test('submitting posts to /api/signup with the airport above the fares, and a referral code when there is one', async () => {
  const { els, window, posts } = load({ search: '?ref=XY1' });
  els.dealFrom.value = 'BOS';
  els.dealFrom.handlers.change();
  assert.equal(els['signup-origin-label'].textContent, 'BOS');
  await window.sparkfareHomeSignup({ email: 'qa@example.com', origin: els.origin_iata.value, source: 'home', statusEl: els['signup-status'], form: els['signup-form'] });
  assert.equal(posts[0][0], '/api/signup');
  assert.equal(posts[0][1].origin_iata, 'BOS');
  assert.equal(posts[0][1].ref, 'XY1');
  assert.equal(posts[0][1].subscription_tier, 'free');
  assert.match(els['signup-status'].textContent, /Alert created for BOS\. Check your email to verify/);
});

test('the header link follows the session: Clerk is loaded only when there may be one', async () => {
  assert.deepEqual(load().synced, [null]);
  const s = load({ session: true });
  await new Promise((r) => setImmediate(r));
  assert.equal(s.synced[0].marker, 'clerk');
});

test('a refused signup shows the reason', async () => {
  const { els, window } = load({ session: true, response: { ok: false, error: 'Try again later' } });
  await window.sparkfareHomeSignup({ email: 'qa@example.com', origin: 'JFK', source: 'home', statusEl: els['signup-status'], form: els['signup-form'] });
  assert.equal(els['signup-status'].textContent, 'Try again later');
});
