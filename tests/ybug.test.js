// The Ybug feedback button loads on the live site, but never where the screen or the address is private.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');

function loads(url) {
  const added = [];
  const first = { parentNode: { insertBefore: (el) => added.push(el.src) } };
  const document = { createElement: () => ({}), getElementsByTagName: () => [first] };
  vm.runInNewContext(read('ybug.js'), { window: { location: new URL(url) }, document, URLSearchParams });
  return added[0] === 'https://widget.ybug.io/button/y2zqdnqn8wfs95qz75kn.js';
}

test('loads on public and account pages of the live site', () => {
  for (const p of ['/', '/start', '/deals', '/data/jfk-to-bali-indonesia', '/account', '/watchlists', '/time-off/jfk?budget=5', '/privacy'])
    assert.equal(loads('https://sparkfare.com' + p), true, p);
});

test('stays off private pages, private links and local copies', () => {
  for (const u of ['/sign-in', '/plan', '/passport.html', '/home-card', '/card/abc', '/p/abc', '/departing/1', '/prefs', '/admin/rules', '/?token=a', '/start?plan=a'])
    assert.equal(loads('https://sparkfare.com' + u), false, u);
  assert.equal(loads('http://localhost:8917/'), false);
});

test('the header and the planner page load it and the privacy page says so', () => {
  assert.match(read('brand/header.js'), /'\/ybug\.js'/);
  assert.match(read('start.html'), /<script src="\/ybug\.js" async><\/script>/);
  assert.match(read('privacy.html'), /Ybug/);
});
