import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// sign-in.html takes redirect_to from the address bar. These tests run the page's own inline script with a fake DOM and a fake Clerk, and check where
// it actually sends the browser (signed in) and what it hands Clerk (signed out).

const html = fs.readFileSync(new URL('../sign-in.html', import.meta.url), 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
const ORIGIN = 'https://sparkfare.com';
const FALLBACK = '/account.html';

async function visit(search, { signedIn }) {
  const seen = { href: null, redirectUrl: null };
  const appended = [];
  const clerk = {
    user: signedIn ? {} : null,
    load: async () => {},
    mountSignIn: (_el, options) => { seen.redirectUrl = options.redirectUrl; },
  };
  const element = () => ({ setAttribute() {}, textContent: '', className: '' });
  const context = {
    URL,
    URLSearchParams,
    console,
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
    MutationObserver: class { observe() {} },
    document: {
      createElement: element,
      getElementById: (id) => (id === 'page-heading' ? null : element()),
      querySelector: () => null,
      documentElement: {},
      body: { appendChild: (el) => appended.push(el) },
    },
    window: {
      Clerk: clerk,
      location: {
        origin: ORIGIN,
        search,
        get href() { return `${ORIGIN}/sign-in${search}`; },
        set href(value) { seen.href = value; },
      },
    },
  };
  vm.createContext(context);
  vm.runInContext(script, context);
  appended[0].onload(); // the Clerk UI bundle
  await appended[1].onload(); // clerk-js
  return seen;
}

// What the browser would end up loading for a value assigned to location.href on the sign-in page.
const lands = (value) => new URL(value, `${ORIGIN}/sign-in`).href;
const query = (value) => `?redirect_to=${encodeURIComponent(value)}`;

const BAD = [
  'javascript:alert(document.cookie)',
  'JavaScript:alert(1)',
  '  javascript:alert(1)',
  'java\tscript:alert(1)',
  'data:text/html,<script>alert(1)</script>',
  'vbscript:msgbox(1)',
  `blob:${ORIGIN}/0b1c2d3e`,
  '//evil.example',
  '//evil.example/account.html',
  'https://evil.example/',
  'http://evil.example/',
  'https://sparkfare.com.evil.example/',
  'https://sparkfare.com@evil.example/',
  'https://accounts.sparkfare.com/user',
  'http://sparkfare.com/account.html',
  'https://sparkfare.com:8443/',
  '\\\\evil.example',
  '/\\evil.example',
  '\\/evil.example',
  '/\t/evil.example',
  'https:\\\\evil.example',
  'http://[',
];

for (const value of BAD) {
  test(`redirect_to ${JSON.stringify(value)} falls back to the account page`, async () => {
    assert.equal((await visit(query(value), { signedIn: true })).href, FALLBACK);
    assert.equal((await visit(query(value), { signedIn: false })).redirectUrl, FALLBACK);
  });
}

const GOOD = [
  '/account.html',
  '/hub',
  '/watchlists?origin=LAX&dest=Lisbon%2C+Portugal',
  '/flight/JFK/Bali%2C%20Indonesia',
  '/?ref=abc123#deals',
  '/blog/how-we-rank-deals',
  `${ORIGIN}/trips`,
];

for (const value of GOOD) {
  test(`redirect_to ${JSON.stringify(value)} is kept`, async () => {
    assert.equal(lands((await visit(query(value), { signedIn: true })).href), lands(value));
    assert.equal(lands((await visit(query(value), { signedIn: false })).redirectUrl), lands(value));
  });
}

test('no redirect_to goes to the account page', async () => {
  assert.equal((await visit('', { signedIn: true })).href, FALLBACK);
});

test('a same-origin address whose path starts with // never turns into another host', async () => {
  for (const value of [`${ORIGIN}//evil.example/x`, '/.//evil.example', '/a/..//evil.example']) {
    assert.equal(new URL(lands((await visit(query(value), { signedIn: true })).href)).origin, ORIGIN, value);
  }
});

test('the links the site builds (nav-auth.js, index.html, hub.html) come back to the same page', async () => {
  const location = { pathname: '/flight/JFK/Bali%2C%20Indonesia', search: '?a=1&b=two%20words' };
  const here = location.pathname + location.search;
  const built = '?redirect_to=' + encodeURIComponent(here); // the expression both scripts use
  assert.equal((await visit(built, { signedIn: true })).href, ORIGIN + here);
  assert.equal((await visit('?redirect_to=%2Fhub', { signedIn: true })).href, `${ORIGIN}/hub`);
});
