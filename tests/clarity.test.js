// Microsoft Clarity loads only on public pages of the live site, never where personal details or private tokens appear.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const code = fs.readFileSync(new URL('../clarity.js', import.meta.url), 'utf8');

function loads(url, nav = {}) {
  const added = [];
  const first = { parentNode: { insertBefore: (el) => added.push(el.src) } };
  const document = { createElement: () => ({}), getElementsByTagName: () => [first] };
  const window = { location: new URL(url) };
  vm.runInNewContext(code, { window, document, navigator: nav, URLSearchParams });
  return added[0] === 'https://www.clarity.ms/tag/zrbttkxeso';
}

test('public pages of the live site are measured', () => {
  for (const p of ['/', '/start', '/deals', '/check', '/blog/', '/data/jfk-to-bali-indonesia', '/flight/JFK/Bali', '/time-off/jfk?budget=5', '/?origin=LAX&utm_source=x', '/privacy.html'])
    assert.equal(loads('https://sparkfare.com' + p), true, p);
});

test('personal, private-link and unknown pages are not', () => {
  for (const p of ['/account', '/account.html', '/trips', '/watchlists', '/hub', '/sign-in', '/plan', '/passport', '/home-card', '/card/abc', '/p/abc', '/departing/1', '/prefs', '/welcome', '/admin/rules', '/some-new-page', '/?token=abc', '/start?plan=abc', '/check?email=a%40b.co', '/?ref=xyz'])
    assert.equal(loads('https://sparkfare.com' + p), false, p);
});

test('not on previews or local copies, and not under Global Privacy Control', () => {
  assert.equal(loads('http://localhost:8917/'), false);
  assert.equal(loads('https://abc-sparkfare-app.workers.dev/'), false);
  assert.equal(loads('https://sparkfare.com/', { globalPrivacyControl: true }), false);
});

test('the shared header and the planner page load it, with planner text masked, and the privacy page says so', () => {
  const read = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
  assert.match(read('brand/header.js'), /'\/clarity\.js'/);
  assert.match(read('start.html'), /<script src="\/clarity\.js" async><\/script>/);
  assert.match(read('start.html'), /<body data-clarity-mask="true">/);
  assert.match(read('privacy.html'), /Microsoft Clarity/);
});
