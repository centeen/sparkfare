import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import worker from '../src/index.js';
import { PARTNER_TARGETS, resolvePartnerTarget } from '../src/partnerTargets.js';

// Deep-link targets (handoff 2026-12-12, A2). Only Tiqets "paris", a link the owner generated and confirmed.
const TIQETS_DEFAULT = 'https://tiqets.tpo.lu/p0pwNloI';
const TIQETS_PARIS = 'https://tiqets.tpo.lu/K9JG3bBo';

async function out(path, env = { DB: null }) {
  return worker.fetch(new Request('https://sparkfare.com' + path), env, { waitUntil: () => {} });
}

// A D1 stand-in with one partner row and a log of every INSERT into events.
function dbWith(row) {
  const inserts = [];
  const db = {
    prepare: (query) => ({
      bind: (...args) => ({
        first: async () => (query.includes('FROM partners WHERE slug = ?') && args[0] === row.slug ? row : null),
        run: async () => { if (/INSERT INTO events/.test(query)) inserts.push(args); return { success: true }; },
      }),
      run: async () => ({ success: true }),
    }),
  };
  return { db, inserts };
}

test('targets: the only stored target is the owner-confirmed Tiqets Paris link', () => {
  assert.deepEqual(PARTNER_TARGETS, { tiqets: { paris: TIQETS_PARIS } });
});

test('targets: a partner with no target parameter behaves exactly as today', async () => {
  const res = await out('/out/tiqets');
  assert.equal(res.status, 302);
  assert.equal(res.headers.get('Location'), TIQETS_DEFAULT);
});

test('targets: ?target=paris redirects Tiqets to the stored link, unchanged', async () => {
  const res = await out('/out/tiqets?target=paris&src=plan');
  assert.equal(res.status, 302);
  assert.equal(res.headers.get('Location'), TIQETS_PARIS);
});

test('targets: /go/ alias resolves targets the same way', async () => {
  const res = await out('/go/tiqets?target=paris');
  assert.equal(res.headers.get('Location'), TIQETS_PARIS);
});

test('targets: an unknown target, a prototype name or a bad name falls back to the default link', async () => {
  for (const name of ['rome', 'constructor', '__proto__', 'Paris', 'paris%20', '../x', '']) {
    const res = await out('/out/tiqets?target=' + name);
    assert.equal(res.headers.get('Location'), TIQETS_DEFAULT, name);
  }
});

test('targets: a target for a partner that has none keeps that partner\'s default link', async () => {
  const res = await out('/out/qeeq?target=paris');
  assert.equal(res.headers.get('Location'), 'https://qeeq.tpo.lu/UjZTOlwU');
});

test('targets: a pending or blocked partner never redirects, even with a valid target', async () => {
  for (const status of ['pending', 'blocked_legal', 'declined']) {
    const { db, inserts } = dbWith({ slug: 'tiqets', status, url_template: TIQETS_DEFAULT });
    const res = await out('/out/tiqets?target=paris', { DB: db });
    assert.equal(res.status, 403, status);
    assert.equal(res.headers.get('Location'), null, status);
    assert.equal(inserts.length, 0, `${status} must log no click`);
  }
});

test('targets: a live click logs the target name, and the redirect still uses the stored link', async () => {
  const { db, inserts } = dbWith({ slug: 'tiqets', status: 'live', url_template: TIQETS_DEFAULT });
  const res = await out('/out/tiqets?target=paris&src=plan', { DB: db });
  assert.equal(res.headers.get('Location'), TIQETS_PARIS);
  assert.equal(inserts.length, 1);
  const meta = JSON.parse(inserts[0][6]);
  assert.equal(meta.target, 'paris');
});

test('targets: a click with no or an unknown target logs no target field', async () => {
  for (const q of ['', '?target=rome']) {
    const { db, inserts } = dbWith({ slug: 'tiqets', status: 'live', url_template: TIQETS_DEFAULT });
    const res = await out('/out/tiqets' + q, { DB: db });
    assert.equal(res.headers.get('Location'), TIQETS_DEFAULT);
    assert.equal(JSON.parse(inserts[0][6]).target, undefined);
  }
});

test('targets: resolvePartnerTarget returns null for any non-string input', () => {
  assert.equal(resolvePartnerTarget('tiqets', null), null);
  assert.equal(resolvePartnerTarget(undefined, 'paris'), null);
  assert.equal(resolvePartnerTarget('nope', 'paris'), null);
  assert.deepEqual(resolvePartnerTarget('tiqets', 'paris'), { name: 'paris', url: TIQETS_PARIS });
});

test('targets: nothing in the site links to a target yet (dark)', () => {
  const files = ['index.html', 'away-mode.html', 'plan.html', 'src/email.js', 'src/data/planLinks.js'];
  for (const f of files) {
    assert.ok(!/[?&]target=/.test(fs.readFileSync(f, 'utf8')), `${f} must not link ?target= yet`);
  }
});
