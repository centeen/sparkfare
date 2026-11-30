import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/index.js';
import { dealQuality } from '../src/dealQuality.js';
import {
  generateState, verifyState, buildAuthorizeUrl, needsRefresh, buildPinPayload,
  exchangeCodeForToken, refreshAccessToken, listBoards, createPin,
  encryptToken, decryptToken, PINTEREST_SCOPES, parseEncryptionKey,
  createBoard, pinterestApiBase, pinterestEnvName, PINTEREST_API_BASE, PINTEREST_SANDBOX_API_BASE,
} from '../src/pinterest.js';

function stubFetch(responseBody, status = 200) {
  const original = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url, init });
    return {
      ok: status >= 200 && status < 300,
      status,
      json: async () => responseBody,
    };
  };
  return { calls, restore: () => { globalThis.fetch = original; } };
}

function eligibleObservations(n = 20, basePrice = 800) {
  const now = Date.now();
  return Array.from({ length: n }, (_, i) => ({
    price: basePrice,
    date: new Date(now - (n - i) * 24 * 60 * 60 * 1000).toISOString(),
  }));
}

test('Pinterest: generateState produces distinct, non-empty values', () => {
  const a = generateState();
  const b = generateState();
  assert.ok(a && typeof a === 'string');
  assert.notEqual(a, b);
});

test('Pinterest: verifyState rejects missing/mismatched state, accepts an exact match', () => {
  assert.equal(verifyState('abc', 'abc'), true);
  assert.equal(verifyState('abc', 'def'), false);
  assert.equal(verifyState('abc', undefined), false);
  assert.equal(verifyState(undefined, 'abc'), false);
  assert.equal(verifyState('', ''), false);
});

// A departure 30 days from now (UTC date). The Pin code refuses fares that have already left or leave within 48 hours, so a fixed calendar
// date in these tests eventually turns every one of them into a refusal.
const DEP_DATE = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);

test('Pinterest: buildAuthorizeUrl includes all required OAuth params', () => {
  const url = buildAuthorizeUrl({ appId: 'app123', redirectUri: 'https://sparkfare.com/pinterest/callback', state: 'xyz' });
  const parsed = new URL(url);
  assert.equal(parsed.origin + parsed.pathname, 'https://www.pinterest.com/oauth/');
  assert.equal(parsed.searchParams.get('client_id'), 'app123');
  assert.equal(parsed.searchParams.get('redirect_uri'), 'https://sparkfare.com/pinterest/callback');
  assert.equal(parsed.searchParams.get('response_type'), 'code');
  assert.equal(parsed.searchParams.get('scope'), PINTEREST_SCOPES);
  assert.equal(parsed.searchParams.get('state'), 'xyz');
});

test('Pinterest: buildAuthorizeUrl throws without required fields', () => {
  assert.throws(() => buildAuthorizeUrl({ appId: 'a', redirectUri: 'b' }));
});

test('Pinterest: needsRefresh -- expiry logic', () => {
  const now = new Date('2026-10-01T12:00:00Z');
  assert.equal(needsRefresh(null, now), true, 'no stored expiry at all');
  assert.equal(needsRefresh('2026-10-01T12:03:00Z', now), true, 'inside the 5-minute buffer');
  assert.equal(needsRefresh('2026-10-01T13:00:00Z', now), false, 'well past the buffer, not yet expired');
  assert.equal(needsRefresh('2026-10-01T11:00:00Z', now), true, 'already expired');
});

test('Pinterest: buildPinPayload accepts a real eligible deal and never leaks the raw affiliate link', () => {
  const deal = {
    origin: 'JFK',
    display_name: 'Larnaca, Cyprus',
    price: 547,
    booking_link: 'https://www.aviasales.com/search/JFK2711LCA11121?marker=314524',
    departure_at: `${DEP_DATE}T22:35:00-05:00`,
    found_at: new Date().toISOString(),
    observations: eligibleObservations(20, 800).map((o, i) => (i === 19 ? { ...o, price: 547 } : o)),
  };
  const result = buildPinPayload(deal, {
    origin: 'JFK',
    destination: 'Larnaca, Cyprus',
    appUrl: 'https://sparkfare.com',
    boardId: 'board1',
    dealQualityFn: dealQuality,
  });
  assert.equal(result.ok, true);
  assert.equal(result.payload.board_id, 'board1');
  assert.equal(result.payload.media_source.source_type, 'image_url');
  assert.equal(result.payload.media_source.url, `https://sparkfare.com/og/JFK/Larnaca%2C%20Cyprus/${DEP_DATE}`);
  assert.equal(result.payload.link, `https://sparkfare.com/deal/JFK/Larnaca%2C%20Cyprus/${DEP_DATE}`);
  assert.ok(!JSON.stringify(result.payload).includes('aviasales.com'), 'the raw affiliate link must never appear in the Pin');
  assert.ok(result.payload.title.includes('547'));
});

test('Pinterest: buildPinPayload refuses a fare that has already left or leaves within 48 hours', () => {
  const mk = (departure_at) => ({
    origin: 'JFK', display_name: 'Larnaca, Cyprus', price: 547, departure_at, found_at: new Date().toISOString(),
    observations: eligibleObservations(20, 800).map((o, i) => (i === 19 ? { ...o, price: 547 } : o)),
  });
  const opts = { origin: 'JFK', destination: 'Larnaca, Cyprus', appUrl: 'https://sparkfare.com', boardId: 'b', dealQualityFn: dealQuality };
  const gone = buildPinPayload(mk(new Date(Date.now() - 3 * 86400000).toISOString()), opts);
  assert.equal(gone.ok, false); assert.match(gone.error, /no longer showable/);
  const soon = buildPinPayload(mk(new Date(Date.now() + 24 * 3600000).toISOString()), opts);
  assert.equal(soon.ok, false); assert.match(soon.error, /no longer showable/);
  assert.equal(buildPinPayload(mk(`${DEP_DATE}T12:00:00Z`), opts).ok, true);
});

test('Pinterest: buildPinPayload rejects a route with no record at all', () => {
  const result = buildPinPayload(null, { origin: 'JFK', destination: 'Nowhere', appUrl: 'https://sparkfare.com', boardId: 'b', dealQualityFn: dealQuality });
  assert.equal(result.ok, false);
  assert.match(result.error, /No route record found/);
});

test('Pinterest: buildPinPayload rejects a deal with insufficient history (not dealQuality-eligible)', () => {
  const deal = {
    origin: 'JFK', display_name: 'Thin Route', price: 500,
    departure_at: `${DEP_DATE}T12:00:00Z`, found_at: new Date().toISOString(),
    observations: eligibleObservations(3, 500), // well under MIN_HISTORY_POINTS (10)
  };
  const result = buildPinPayload(deal, { origin: 'JFK', destination: 'Thin Route', appUrl: 'https://sparkfare.com', boardId: 'b', dealQualityFn: dealQuality });
  assert.equal(result.ok, false);
  assert.match(result.error, /not currently eligible/);
});

test('Pinterest: buildPinPayload rejects a priced-but-not-a-deal route (eligible history, price not a rare find)', () => {
  // Oscillating (not perfectly flat -- a zero-variance series makes "price <= median" trivially
  // true, which is a dealQuality edge case, not a useful test of this rejection path) price
  // history with a real, fresh, plenty-of-observations route whose current price sits exactly at
  // the median -- nowhere near 2 MADs below it -- so dealQuality.is_rare_find stays false. Must
  // still be rejected, not pinned as if it were a genuine deal.
  const now = Date.now();
  const observations = Array.from({ length: 20 }, (_, i) => ({
    price: i % 2 === 0 ? 790 : 810,
    date: new Date(now - (20 - i) * 24 * 60 * 60 * 1000).toISOString(),
  }));
  const deal = {
    origin: 'JFK', display_name: 'Flat Route', price: 800,
    departure_at: `${DEP_DATE}T12:00:00Z`, found_at: new Date().toISOString(),
    observations,
  };
  const result = buildPinPayload(deal, { origin: 'JFK', destination: 'Flat Route', appUrl: 'https://sparkfare.com', boardId: 'b', dealQualityFn: dealQuality });
  assert.equal(result.ok, false);
});

test('Pinterest: buildPinPayload rejects when board_id or appUrl is missing', () => {
  const deal = { origin: 'JFK', display_name: 'X', price: 500, departure_at: `${DEP_DATE}T12:00:00Z`, found_at: new Date().toISOString(), observations: eligibleObservations(20, 500) };
  assert.equal(buildPinPayload(deal, { origin: 'JFK', destination: 'X', appUrl: 'https://sparkfare.com', dealQualityFn: dealQuality }).ok, false);
  assert.equal(buildPinPayload(deal, { origin: 'JFK', destination: 'X', boardId: 'b', dealQualityFn: dealQuality }).ok, false);
});

test('Pinterest: encryptToken/decryptToken round-trip, and ciphertext never contains the plaintext', async () => {
  const key = 'xeW7Lw8wQKq3n1m2p3q4r5s6t7u8v9w0'.slice(0, 32); // 32-byte-ish raw passphrase stand-in
  const keyB64 = Buffer.from(key).toString('base64');
  const plaintext = 'pina_super_secret_token_value';
  const enc = await encryptToken(plaintext, keyB64);
  assert.ok(!enc.ciphertext.includes(plaintext));
  const decrypted = await decryptToken(enc, keyB64);
  assert.equal(decrypted, plaintext);
});

test('Pinterest: exchangeCodeForToken sends Basic auth and the right grant_type, surfaces API errors', async () => {
  const stub = stubFetch({ access_token: 'at', refresh_token: 'rt', expires_in: 2592000, scope: PINTEREST_SCOPES });
  try {
    const data = await exchangeCodeForToken({ appId: 'app', appSecret: 'secret', code: 'authcode', redirectUri: 'https://sparkfare.com/pinterest/callback' });
    assert.equal(data.access_token, 'at');
    const call = stub.calls[0];
    assert.equal(call.url, 'https://api.pinterest.com/v5/oauth/token');
    assert.equal(call.init.headers.Authorization, `Basic ${Buffer.from('app:secret').toString('base64')}`);
    assert.match(call.init.body, /grant_type=authorization_code/);
    assert.match(call.init.body, /code=authcode/);
  } finally {
    stub.restore();
  }

  const failing = stubFetch({ error: 'invalid_grant' }, 400);
  try {
    await assert.rejects(
      () => exchangeCodeForToken({ appId: 'app', appSecret: 'secret', code: 'bad', redirectUri: 'https://sparkfare.com/pinterest/callback' }),
      /Pinterest token exchange failed \(400\)/
    );
  } finally {
    failing.restore();
  }
});

test('Pinterest: refreshAccessToken sends grant_type=refresh_token', async () => {
  const stub = stubFetch({ access_token: 'new_at', expires_in: 2592000 });
  try {
    await refreshAccessToken({ appId: 'app', appSecret: 'secret', refreshToken: 'pinr_refresh' });
    assert.match(stub.calls[0].init.body, /grant_type=refresh_token/);
    assert.match(stub.calls[0].init.body, /refresh_token=pinr_refresh/);
  } finally {
    stub.restore();
  }
});

test('Pinterest: listBoards and createPin call the real production API, never the sandbox domain', async () => {
  const boardsStub = stubFetch({ items: [{ id: '123', name: 'Deals', privacy: 'PUBLIC' }] });
  try {
    const boards = await listBoards({ accessToken: 'at' });
    assert.equal(boards.items[0].id, '123');
    assert.match(boardsStub.calls[0].url, /^https:\/\/api\.pinterest\.com\/v5\/boards/);
  } finally {
    boardsStub.restore();
  }

  const pinStub = stubFetch({ id: 'pin_1' });
  try {
    const result = await createPin({ accessToken: 'at', payload: { board_id: '123' } });
    assert.equal(result.ok, true);
    assert.equal(pinStub.calls[0].url, 'https://api.pinterest.com/v5/pins');
    assert.doesNotMatch(pinStub.calls[0].url, /sandbox/);
  } finally {
    pinStub.restore();
  }
});

test('Pinterest: createPin never swallows a Trial-access (or any) API error -- returns the real body', async () => {
  const stub = stubFetch({ code: 7, message: 'This endpoint is restricted for your access level.' }, 403);
  try {
    const result = await createPin({ accessToken: 'at', payload: {} });
    assert.equal(result.ok, false);
    assert.equal(result.status, 403);
    assert.match(result.data.message, /restricted/);
  } finally {
    stub.restore();
  }
});

const AUTH = { Authorization: 'Bearer shh' };

test('Pinterest: every route 404s when ENABLE_PINTEREST is off', async () => {
  const env = { ENABLE_PINTEREST: 'false', ADMIN_SECRET: 'shh' };
  const ctx = { waitUntil: () => {} };
  const paths = [
    'https://sparkfare.com/admin/pinterest/connect',
    'https://sparkfare.com/pinterest/callback?code=x&state=y',
    'https://sparkfare.com/admin/pinterest/status',
    'https://sparkfare.com/admin/pinterest/boards',
    'https://sparkfare.com/admin/pinterest/login',
  ];
  for (const path of paths) {
    const res = await worker.fetch(new Request(path, { headers: AUTH }), env, ctx);
    assert.equal(res.status, 404, path);
  }
  const pinRes = await worker.fetch(new Request('https://sparkfare.com/admin/pinterest/pin', {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...AUTH }, body: '{}',
  }), env, ctx);
  assert.equal(pinRes.status, 404);
});

test('Pinterest: admin routes reject a request with no/wrong secret even when the flag is on', async () => {
  const env = { ENABLE_PINTEREST: 'true', ADMIN_SECRET: 'shh' };
  const ctx = { waitUntil: () => {} };
  const res1 = await worker.fetch(new Request('https://sparkfare.com/admin/pinterest/connect'), env, ctx);
  assert.equal(res1.status, 401);
  const res2 = await worker.fetch(new Request('https://sparkfare.com/admin/pinterest/connect', { headers: { Authorization: 'Bearer wrong' } }), env, ctx);
  assert.equal(res2.status, 401);
});

test('Pinterest: /admin/pinterest/connect redirects to Pinterest with a state cookie, when the flag is on and authorized', async () => {
  const env = { ENABLE_PINTEREST: 'true', ADMIN_SECRET: 'shh', PINTEREST_APP_ID: 'app123', APP_URL: 'https://sparkfare.com' };
  const ctx = { waitUntil: () => {} };
  const res = await worker.fetch(new Request('https://sparkfare.com/admin/pinterest/connect', { headers: AUTH }), env, ctx);
  assert.equal(res.status, 302);
  const location = res.headers.get('Location');
  assert.match(location, /^https:\/\/www\.pinterest\.com\/oauth\//);
  assert.match(location, /client_id=app123/);
  assert.match(location, /redirect_uri=https%3A%2F%2Fsparkfare.com%2Fpinterest%2Fcallback/);
  const cookie = res.headers.get('Set-Cookie');
  assert.match(cookie, /pinterest_oauth_state=/);
  assert.match(cookie, /HttpOnly/);
});

test('Pinterest: /pinterest/callback rejects a state that does not match the cookie', async () => {
  const env = { ENABLE_PINTEREST: 'true', APP_URL: 'https://sparkfare.com' };
  const ctx = { waitUntil: () => {} };
  const res = await worker.fetch(new Request('https://sparkfare.com/pinterest/callback?code=abc&state=mismatch', {
    headers: { Cookie: 'pinterest_oauth_state=different' },
  }), env, ctx);
  assert.equal(res.status, 400);
});

test('Pinterest: full connect -> callback -> boards -> pin flow end to end, with every Pinterest/D1 call mocked', async () => {
  const stored = {};
  const env = {
    ENABLE_PINTEREST: 'true',
    ADMIN_SECRET: 'shh',
    APP_URL: 'https://sparkfare.com',
    PINTEREST_APP_ID: 'app123',
    PINTEREST_APP_SECRET: 'secret456',
    PINTEREST_TOKEN_ENCRYPTION_KEY: Buffer.from('0123456789abcdef0123456789abcdef').toString('base64').slice(0, 44),
    DB: {
      prepare: (sql) => ({
        bind: (...args) => ({
          first: async () => (sql.includes('SELECT * FROM pinterest_tokens') ? stored.row || null : null),
          run: async () => {
            if (sql.includes('INSERT INTO pinterest_tokens')) {
              const [id, accessCt, accessIv, refreshCt, refreshIv, expiresAt, scopes] = args;
              stored.row = { id, access_token_ciphertext: accessCt, access_token_iv: accessIv, refresh_token_ciphertext: refreshCt, refresh_token_iv: refreshIv, expires_at: expiresAt, scopes };
            }
            return { success: true };
          },
        }),
      }),
    },
    ASSETS: {
      fetch: async () => ({
        ok: true,
        json: async () => ({
          deals: [{
            origin: 'JFK', display_name: 'Larnaca, Cyprus', price: 547,
            booking_link: 'https://www.aviasales.com/search/x?marker=1',
            departure_at: `${DEP_DATE}T22:35:00-05:00`, found_at: new Date().toISOString(),
            observations: eligibleObservations(20, 800).map((o, i) => (i === 19 ? { ...o, price: 547 } : o)),
          }],
        }),
      }),
    },
  };
  const ctx = { waitUntil: () => {} };

  // 1. Connect: get the redirect + state cookie.
  const connectRes = await worker.fetch(new Request('https://sparkfare.com/admin/pinterest/connect', { headers: AUTH }), env, ctx);
  assert.equal(connectRes.status, 302);
  const stateCookie = connectRes.headers.get('Set-Cookie').match(/pinterest_oauth_state=([^;]+)/)[1];

  // 2. Callback: mock Pinterest's token endpoint, confirm the token gets stored (encrypted).
  const tokenStub = stubFetch({ access_token: 'at_1', refresh_token: 'pinr_1', expires_in: 2592000, scope: PINTEREST_SCOPES });
  let callbackRes;
  try {
    callbackRes = await worker.fetch(new Request(`https://sparkfare.com/pinterest/callback?code=authcode&state=${stateCookie}`, {
      headers: { Cookie: `pinterest_oauth_state=${stateCookie}` },
    }), env, ctx);
  } finally {
    tokenStub.restore();
  }
  assert.equal(callbackRes.status, 200);
  assert.ok(stored.row, 'token row should be persisted');
  assert.ok(!stored.row.access_token_ciphertext.includes('at_1'), 'the access token must not be stored in plaintext');

  // 3. Boards: mock GET /v5/boards.
  const boardsStub = stubFetch({ items: [{ id: 'board_1', name: 'Flight Deals', privacy: 'PUBLIC' }] });
  let boardsRes;
  try {
    boardsRes = await worker.fetch(new Request('https://sparkfare.com/admin/pinterest/boards', { headers: AUTH }), env, ctx);
  } finally {
    boardsStub.restore();
  }
  assert.equal(boardsRes.status, 200);
  const boardsHtml = await boardsRes.text();
  assert.match(boardsHtml, /Flight Deals/);
  assert.match(boardsStub.calls[0].init.headers.Authorization, /Bearer at_1/);

  // 4. Pin: mock POST /v5/pins, confirm the real eligible deal gets pinned with no affiliate link.
  const pinStub = stubFetch({ id: 'real_pin_id' });
  let pinRes;
  try {
    pinRes = await worker.fetch(new Request('https://sparkfare.com/admin/pinterest/pin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...AUTH },
      body: JSON.stringify({ board_id: 'board_1', origin: 'JFK', destination: 'Larnaca, Cyprus' }),
    }), env, ctx);
  } finally {
    pinStub.restore();
  }
  assert.equal(pinRes.status, 200);
  const pinJson = await pinRes.json();
  assert.equal(pinJson.ok, true);
  assert.equal(pinJson.pinterest_response.id, 'real_pin_id');
  assert.doesNotMatch(JSON.stringify(pinJson.pin_payload), /aviasales/);
  assert.match(pinStub.calls[0].url, /^https:\/\/api\.pinterest\.com\/v5\/pins$/);
});

// Admin-page hardening: board names come from Pinterest and the secret from the query string, so
// neither may be able to inject markup/script into the boards page; and no page may show the
// literal placeholder link that used to render when the admin secret wasn't in scope.
async function connectedEnv() {
  const key = Buffer.from('0123456789abcdef0123456789abcdef').toString('base64').slice(0, 44);
  const acc = await encryptToken('at_x', key);
  const ref = await encryptToken('pinr_x', key);
  const row = {
    access_token_ciphertext: acc.ciphertext, access_token_iv: acc.iv,
    refresh_token_ciphertext: ref.ciphertext, refresh_token_iv: ref.iv,
    expires_at: new Date(Date.now() + 3600 * 1000).toISOString(), scopes: PINTEREST_SCOPES, connected_at: 'now',
  };
  return {
    ENABLE_PINTEREST: 'true', ADMIN_SECRET: 'shh', PINTEREST_TOKEN_ENCRYPTION_KEY: key,
    DB: { prepare: () => ({ bind: () => ({ first: async () => row, run: async () => ({}) }) }) },
  };
}

test('Pinterest: boards page escapes board names/ids and a hostile secret', async () => {
  const env = await connectedEnv();
  env.ADMIN_SECRET = 'a</script><img src=x onerror=alert(1)>';
  const stub = stubFetch({ items: [{ id: '1"><script>alert(1)</script>', name: '<img src=x onerror=alert(1)>', privacy: 'PUBLIC' }] });
  let html;
  try {
    const res = await worker.fetch(new Request('https://sparkfare.com/admin/pinterest/boards', {
      headers: { Authorization: `Bearer ${env.ADMIN_SECRET}` },
    }), env, { waitUntil: () => {} });
    assert.equal(res.status, 200);
    html = await res.text();
  } finally { stub.restore(); }
  assert.ok(!html.includes('<img src=x'), 'board name must be HTML-escaped');
  assert.ok(!html.includes('<script>alert(1)'), 'board id must be HTML-escaped');
  assert.match(html, /&lt;img src=x/);
});

test('Pinterest: a secret in the URL is refused on every admin route', async () => {
  const env = await connectedEnv();
  for (const path of ['connect', 'status', 'boards']) {
    const res = await worker.fetch(new Request(`https://sparkfare.com/admin/pinterest/${path}?secret=shh`), env, { waitUntil: () => {} });
    assert.equal(res.status, 401, path);
  }
});

test('Pinterest: a browser page request with no session is sent to the sign-in form', async () => {
  const env = await connectedEnv();
  const res = await worker.fetch(new Request('https://sparkfare.com/admin/pinterest/status', { headers: { Accept: 'text/html' } }), env, { waitUntil: () => {} });
  assert.equal(res.status, 302);
  assert.equal(res.headers.get('Location'), '/admin/pinterest/login');
});

async function signIn(env, secret = 'shh') {
  return worker.fetch(new Request('https://sparkfare.com/admin/pinterest/login', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ secret }) }), env, { waitUntil: () => {} });
}

test('Pinterest: sign-in sets a scoped HttpOnly Strict cookie that never contains the secret, and the cookie then authorizes', async () => {
  const env = await connectedEnv();
  const bad = await signIn(env, 'nope');
  assert.equal(bad.status, 401);
  assert.equal(bad.headers.get('Set-Cookie'), null);
  const ok = await signIn(env);
  assert.equal(ok.status, 303);
  const setCookie = ok.headers.get('Set-Cookie');
  assert.match(setCookie, /pinterest_admin=/);
  for (const flag of [/HttpOnly/, /Secure/, /SameSite=Strict/, /Path=\/admin\/pinterest/, /Max-Age=3600/]) assert.match(setCookie, flag);
  assert.ok(!setCookie.includes('shh'), 'the cookie must not carry the secret');
  const cookie = setCookie.split(';')[0];
  const stub = stubFetch({ items: [] });
  try {
    const res = await worker.fetch(new Request('https://sparkfare.com/admin/pinterest/boards', { headers: { Cookie: cookie } }), env, { waitUntil: () => {} });
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.ok(!html.includes('secret='), 'no secret in the page or its fetch calls');
    assert.match(html, /fetch\('\/admin\/pinterest\/board',/);
  } finally { stub.restore(); }
});

test('Pinterest: a tampered, expired or wrong-secret cookie is refused', async () => {
  const env = await connectedEnv();
  const cookie = (await signIn(env)).headers.get('Set-Cookie').split(';')[0];
  const [name, value] = cookie.split('=');
  const [exp, mac] = value.split('.');
  const get = (c) => worker.fetch(new Request('https://sparkfare.com/admin/pinterest/status', { headers: { Cookie: c } }), env, { waitUntil: () => {} });
  assert.equal((await get(cookie)).status, 200);
  assert.equal((await get(`${name}=${Number(exp) + 99999}.${mac}`)).status, 401, 'extended expiry');
  // Always change the last character: replacing it with a fixed '0' leaves the signature unchanged about 1 run in 16, when the real one ends in '0'.
  const altered = `${mac.slice(0, -1)}${mac.endsWith('0') ? '1' : '0'}`;
  assert.notEqual(altered, mac);
  assert.equal((await get(`${name}=${exp}.${altered}`)).status, 401, 'altered signature');
  const realNow = Date.now;
  Date.now = () => realNow() + 2 * 3600 * 1000;
  try { assert.equal((await get(cookie)).status, 401, 'a correctly signed cookie is refused after an hour'); } finally { Date.now = realNow; }
  assert.equal((await worker.fetch(new Request('https://sparkfare.com/admin/pinterest/status', { headers: { Cookie: cookie } }), { ...env, ADMIN_SECRET: 'rotated' }, { waitUntil: () => {} })).status, 401, 'secret rotated');
});

test('Pinterest: the status page links carry no secret', async () => {
  const env = await connectedEnv();
  const res = await worker.fetch(new Request('https://sparkfare.com/admin/pinterest/status', { headers: AUTH }), env, { waitUntil: () => {} });
  const html = await res.text();
  assert.ok(!html.includes('secret='));
  assert.match(html, /href="\/admin\/pinterest\/boards"/);
});

test('Pinterest: the post-OAuth status page (no secret in scope) has no dead placeholder link', async () => {
  const env = await connectedEnv();
  const code = 'authcode';
  const stub = stubFetch({ access_token: 'at_1', refresh_token: 'pinr_1', expires_in: 3600, scope: PINTEREST_SCOPES });
  let html;
  try {
    const res = await worker.fetch(new Request(`https://sparkfare.com/pinterest/callback?code=${code}&state=st`, {
      headers: { Cookie: 'pinterest_oauth_state=st' },
    }), env, { waitUntil: () => {} });
    assert.equal(res.status, 200);
    html = await res.text();
  } finally { stub.restore(); }
  assert.ok(!html.includes('YOUR_ADMIN_SECRET'));
  assert.ok(!html.includes('secret='));
  assert.match(html, /href="\/admin\/pinterest\/connect"/);
});

// --- Encryption key parsing: a mangled secret must be repaired or explained, never echoed ---
const GOOD_KEY = Buffer.alloc(32, 7).toString('base64'); // 44 chars ending in "="

test('Pinterest: parseEncryptionKey accepts a clean key and common paste damage', () => {
  const clean = parseEncryptionKey(GOOD_KEY);
  assert.equal(clean.length, 32);
  const variants = [
    `"${GOOD_KEY}"`, `'${GOOD_KEY}'`, ` ${GOOD_KEY}\n`, GOOD_KEY.slice(0, 20) + '\n' + GOOD_KEY.slice(20),
    GOOD_KEY.replace(/=+$/, ''), Buffer.alloc(32, 255).toString('base64url'),
  ];
  for (const v of variants) assert.equal(parseEncryptionKey(v).length, 32, `variant should parse: ${JSON.stringify(v)}`);
  assert.deepEqual(parseEncryptionKey(`"${GOOD_KEY}"`), clean);
});

test('Pinterest: parseEncryptionKey explains a bad key without echoing it', () => {
  const secretish = 'S3cr3t-Value-With.Dot-and-more';
  for (const [bad, expect] of [
    [undefined, /not set/], ['', /not set/],
    ['abc.def' + 'A'.repeat(36), /non-base64 character at position 4/],
    [Buffer.alloc(48, 1).toString('base64'), /decodes to 48 bytes/],
    [Buffer.alloc(16, 1).toString('base64'), /decodes to 16 bytes/],
    ['A'.repeat(45), /not a possible base64 length/],
    [secretish, /non-base64 character/],
  ]) {
    assert.throws(() => parseEncryptionKey(bad), (e) => {
      assert.match(e.message, expect);
      if (typeof bad === 'string' && bad.length > 8) assert.ok(!e.message.includes(bad.slice(0, 12)), 'message must not echo the value');
      return true;
    });
  }
});

test('Pinterest: encryptToken works with a quoted or unpadded key (what a real paste often looks like)', async () => {
  for (const k of [`"${GOOD_KEY}"`, GOOD_KEY.replace(/=+$/, '')]) {
    const enc = await encryptToken('tok_123', k);
    assert.equal(await decryptToken(enc, GOOD_KEY), 'tok_123');
  }
});

// --- Sandbox mode: Trial-access apps cannot create Pins on production (Pinterest error code 29) ---
import { readFileSync } from 'node:fs';

test('Pinterest: PINTEREST_ENV selects the API base; anything but "sandbox" is production', () => {
  assert.equal(pinterestApiBase({ PINTEREST_ENV: 'sandbox' }), 'https://api-sandbox.pinterest.com/v5');
  for (const env of [undefined, {}, { PINTEREST_ENV: 'production' }, { PINTEREST_ENV: 'Sandbox ' }, { PINTEREST_ENV: '' }]) {
    assert.equal(pinterestApiBase(env), PINTEREST_API_BASE);
  }
  assert.equal(PINTEREST_SANDBOX_API_BASE, 'https://api-sandbox.pinterest.com/v5');
  assert.equal(pinterestEnvName({ PINTEREST_ENV: 'sandbox' }), 'sandbox');
  assert.equal(pinterestEnvName({}), 'production');
});

test('Pinterest: token exchange, refresh, boards, board creation and pins all use the supplied API base', async () => {
  const apiBase = PINTEREST_SANDBOX_API_BASE;
  const stub = stubFetch({ id: 'x', items: [], access_token: 'a', refresh_token: 'r', expires_in: 1 });
  try {
    await exchangeCodeForToken({ appId: 'a', appSecret: 's', code: 'c', redirectUri: 'https://sparkfare.com/pinterest/callback', apiBase });
    await refreshAccessToken({ appId: 'a', appSecret: 's', refreshToken: 'r', apiBase });
    await listBoards({ accessToken: 't', apiBase });
    await createBoard({ accessToken: 't', name: 'Sparkfare flight deals', apiBase });
    await createPin({ accessToken: 't', payload: { board_id: '1' }, apiBase });
    assert.deepEqual(stub.calls.map((c) => c.url), [
      'https://api-sandbox.pinterest.com/v5/oauth/token',
      'https://api-sandbox.pinterest.com/v5/oauth/token',
      'https://api-sandbox.pinterest.com/v5/boards?page_size=100',
      'https://api-sandbox.pinterest.com/v5/boards',
      'https://api-sandbox.pinterest.com/v5/pins',
    ]);
    assert.deepEqual(JSON.parse(stub.calls[3].init.body), { name: 'Sparkfare flight deals', description: '' });
  } finally { stub.restore(); }
});

test('Pinterest: createBoard requires a name', async () => {
  await assert.rejects(() => createBoard({ accessToken: 't', name: '   ' }), /board name is required/);
});

test('Pinterest: in sandbox mode the OAuth callback exchanges the code at the sandbox token endpoint', async () => {
  const env = await connectedEnv();
  env.PINTEREST_ENV = 'sandbox';
  env.PINTEREST_APP_ID = 'app'; env.PINTEREST_APP_SECRET = 'secret';
  const stub = stubFetch({ access_token: 'at_1', refresh_token: 'pinr_1', expires_in: 3600, scope: PINTEREST_SCOPES });
  let html;
  try {
    const res = await worker.fetch(new Request('https://sparkfare.com/pinterest/callback?code=c&state=st', { headers: { Cookie: 'pinterest_oauth_state=st' } }), env, { waitUntil: () => {} });
    assert.equal(res.status, 200);
    html = await res.text();
  } finally { stub.restore(); }
  assert.equal(stub.calls[0].url, 'https://api-sandbox.pinterest.com/v5/oauth/token');
  assert.match(html, /Environment: <strong>sandbox<\/strong>/);
});

test('Pinterest: in sandbox mode boards and pins hit the sandbox host; production mode still hits production', async () => {
  for (const [mode, host] of [['sandbox', 'api-sandbox.pinterest.com'], [undefined, 'api.pinterest.com']]) {
    const env = await connectedEnv();
    if (mode) env.PINTEREST_ENV = mode;
    const stub = stubFetch({ items: [] });
    try {
      await worker.fetch(new Request('https://sparkfare.com/admin/pinterest/boards', { headers: AUTH }), env, { waitUntil: () => {} });
    } finally { stub.restore(); }
    assert.equal(new URL(stub.calls[0].url).host, host);
  }
});

test('Pinterest: POST /admin/pinterest/board needs the admin secret and a name, then creates the board in the configured environment', async () => {
  const env = await connectedEnv();
  env.PINTEREST_ENV = 'sandbox';
  const ctx = { waitUntil: () => {} };
  const post = (qs, body, extra = {}) => worker.fetch(new Request(`https://sparkfare.com/admin/pinterest/board${qs}`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...extra }, body: JSON.stringify(body) }), env, ctx);
  assert.equal((await post('', { name: 'x' })).status, 401);
  assert.equal((await post('', { name: 'x' }, { Authorization: 'Bearer wrong' })).status, 401);
  assert.equal((await post('?secret=shh', { name: 'x' })).status, 401, 'a secret in the URL is no longer accepted');
  assert.equal((await post('', {}, AUTH)).status, 400);
  const stub = stubFetch({ id: 'board_1', name: 'Sparkfare flight deals' });
  let json;
  try {
    const res = await post('', { name: 'Sparkfare flight deals' }, AUTH);
    assert.equal(res.status, 200);
    json = await res.json();
  } finally { stub.restore(); }
  assert.equal(json.ok, true);
  assert.equal(json.pinterest_response.id, 'board_1');
  assert.equal(stub.calls[0].url, 'https://api-sandbox.pinterest.com/v5/boards');
});

test('Pinterest: the boards page shows the environment and a create-board form', async () => {
  const env = await connectedEnv();
  env.PINTEREST_ENV = 'sandbox';
  const stub = stubFetch({ items: [] });
  let html;
  try {
    const res = await worker.fetch(new Request('https://sparkfare.com/admin/pinterest/boards', { headers: AUTH }), env, { waitUntil: () => {} });
    html = await res.text();
  } finally { stub.restore(); }
  assert.match(html, /Environment: <strong>sandbox<\/strong>/);
  assert.match(html, /id="board-form"/);
});

test('Pinterest: wrangler.jsonc runs Pinterest in sandbox while the app has Trial access', () => {
  const cfg = readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8');
  assert.match(cfg, /"PINTEREST_ENV":\s*"sandbox"/);
});
