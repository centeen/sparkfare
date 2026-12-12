import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import vm from 'node:vm';
import { spawn } from 'node:child_process';

import worker from '../src/index.js';
import { makeSqliteD1 } from './helpers/sqliteD1.js';
import { S, D, setToday, resetState } from '../planner/state.js';
import { parseBooking, SAMPLE as BOOKING_SAMPLE } from '../planner/booking.js';
import { readWords, finishPlanState } from '../planner/reader.js';
import { Q, ppHTML, polHTML } from '../planner/questions.js';
import { remSample } from '../planner/steps.js';
import { renderChecklist } from '../planner/render-checklist.js';
import { saveBox, renderPass, renderPrint } from '../planner/render-pass.js';
import {
  closeRv, openPaste, readPaste, usePaste, signSheet, askSheet, openPass, confirmStartOver,
} from '../planner/dialogs.js';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n');

function findBrowserExecutable() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium-browser',
    '/usr/bin/chromium',
  ].filter(Boolean);
  return candidates.find((p) => fs.existsSync(p)) || null;
}

function assertHeadingOrder(html, label) {
  const levels = [];
  const re = /<h([1-6])\b/gi;
  let m;
  while ((m = re.exec(html))) levels.push(Number(m[1]));
  assert.ok(levels.length > 0, `${label}: expected at least one heading`);
  assert.equal(levels[0], 1, `${label}: first heading must be h1`);
  for (let i = 1; i < levels.length; i++) {
    assert.ok(
      levels[i] <= levels[i - 1] + 1,
      `${label}: heading skipped level h${levels[i - 1]} -> h${levels[i]}`
    );
  }
}

function createFakeDom(initialHtml = '') {
  const mkEl = (tag = 'div') => {
    const attrs = new Map();
    const listeners = new Map();
    const el = {
      tagName: tag.toUpperCase(),
      id: '',
      className: '',
      value: '',
      innerHTML: '',
      textContent: '',
      hidden: false,
      inert: false,
      open: false,
      children: [],
      style: {},
      classList: {
        _set: new Set(),
        add(...cs) { cs.forEach((c) => this._set.add(c)); },
        remove(...cs) { cs.forEach((c) => this._set.delete(c)); },
        contains(c) { return this._set.has(c); },
      },
      setAttribute(k, v) { attrs.set(k, String(v)); if (k === 'id') this.id = String(v); },
      getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
      addEventListener(ev, fn) { listeners.set(ev, fn); },
      appendChild(child) { this.children.push(child); return child; },
      remove() {
        const idx = doc.body.children.indexOf(this);
        if (idx >= 0) doc.body.children.splice(idx, 1);
      },
      focus() { doc.activeElement = this; },
      show() { this.open = true; },
      close() { this.open = false; },
      querySelector(sel) {
        if (sel === '.rvs') return this;
        if (sel === '.apx' || sel === '[data-action="close-rv"]') return mkEl('button');
        return null;
      },
      querySelectorAll() { return []; },
    };
    return el;
  };
  const headerEl = mkEl('header');
  const mainEl = mkEl('main');
  const elementsById = new Map([['main', mainEl]]);
  const doc = {
    activeElement: null,
    body: {
      children: [],
      appendChild(child) {
        this.children.push(child);
        if (child.id) elementsById.set(child.id, child);
        return child;
      },
      contains: () => true,
    },
    getElementById(id) {
      if (elementsById.has(id)) return elementsById.get(id);
      for (const c of this.body.children) {
        if (c.id === id) return c;
      }
      return null;
    },
    querySelector(sel) {
      if (sel === 'header.top') return headerEl;
      if (sel === '#rv .rvs') return elementsById.get('rv') || this.getElementById('rv');
      return null;
    },
    createElement: (tag) => mkEl(tag),
    addEventListener() {},
    removeEventListener() {},
    contains: () => true,
  };
  doc._headerEl = headerEl;
  doc._mainEl = mainEl;
  doc._html = initialHtml;
  return doc;
}

test('T1.5 CSS & brand tokens: brace balance, zero hex/spark/Archivo, color-scheme, reduced motion, phone & 44px rules', () => {
  const css = read('planner/planner.css');
  let depth = 0;
  css.split('\n').forEach((line, idx) => {
    for (const ch of line) {
      if (ch === '{') depth++;
      else if (ch === '}') depth--;
      assert.ok(depth >= 0, `Negative CSS brace depth at planner/planner.css:${idx + 1}`);
    }
  });
  assert.equal(depth, 0, `Unclosed CSS braces in planner/planner.css (final depth=${depth})`);

  const hexRe = /(?<=[:\s(,"'])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{4}|[0-9a-fA-F]{3})\b(?![-\w])/;
  for (const rel of ['start.html', 'planner/planner.css', 'planner/render-checklist.js', 'planner/render-pass.js', 'planner/dialogs.js']) {
    const content = read(rel);
    assert.doesNotMatch(content, hexRe, `Hex colour literal found in ${rel}`);
    assert.doesNotMatch(content, /var\(--spark\)/i, `var(--spark) found in ${rel}`);
    assert.doesNotMatch(content, /Archivo/i, `Archivo font found in ${rel}`);
  }

  assert.match(css, /:root\s*\{[^}]*color-scheme:\s*light;/);
  assert.match(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)/);
  assert.match(css, /@media\(max-width:600px\)[\s\S]*?\.tr\{grid-template-columns:1fr!important\}/);
  assert.match(css, /\.tr\.nod \.trd\{display:none!important\}/);
  assert.match(css, /\.bpx b\{[^}]*white-space:normal;overflow-wrap:anywhere/);
  assert.match(css, /\.v13 input:not\(\[type="checkbox"\]\)/);
  assert.match(css, /@media\(max-width:400px\)[\s\S]*?\.undo\{[^}]*left:8px;right:8px/);
  assert.match(css, /var\(--text-xs\)/);
});

test('T1.5 screens, ARIA, heading hierarchy, v1 scope/copy, and unticked #kRem default', async () => {
  const realDoc = globalThis.document;
  const fakeDoc = createFakeDom();
  globalThis.document = fakeDoc;

  try {
    setToday(D(2026, 11, 7));
    resetState();
    readWords('Lisbon in April for 8 nights. The dog stays with my sister.');
    S.text = 'Lisbon in April for 8 nights. The dog stays with my sister.';
    S.home = 'SEA';
    finishPlanState(true);

    const startHtml = read('start.html');
    const startMain = startHtml.slice(startHtml.indexOf('<main'), startHtml.indexOf('</main>'));
    assertHeadingOrder(startMain, 'start.html <main>');
    // The hero's right-hand column is "How it works"; the example plan is its own section after the plan, where "How it works" used to be.
    assert.match(startHtml, /<aside id="how" class="howcol" aria-labelledby="howH">/);
    assert.match(startHtml, /<section id="example" class="wrap sec" aria-label="Example plan">\s*<div class="ex glance" role="group" aria-label="Example plan">/);
    assert.ok(startHtml.indexOf('id="how"') < startHtml.indexOf('<section id="plan">') && startHtml.indexOf('<section id="plan">') < startHtml.indexOf('<section id="example"'), 'how it works in the hero, then the plan, then the example plan');
    assert.doesNotMatch(startHtml, /<aside class="ex"/);
    assert.match(startHtml, /id="exRingWrap" role="img" aria-label="/);
    assert.match(startHtml, /<footer class="wrap"><div class="foot">/);

    const s1 = renderChecklist();
    assertHeadingOrder(s1, 'renderChecklist()');
    assert.match(s1, /role="group" aria-label="Who&#39;s going"|role="group" aria-label="Who's going"/);
    assert.match(s1, /role="progressbar"/);
    assert.doesNotMatch(s1, /aria-label="Change where/);

    const s2Todo = renderPass();
    assertHeadingOrder(s2Todo, 'renderPass(todo)');
    assert.match(s2Todo, /role="tablist"/);
    assert.match(s2Todo, /role="tab"/);
    assert.match(s2Todo, /role="tabpanel"/);
    assert.doesNotMatch(s2Todo, /Unlocks Apple and Google Wallet|Flight delay check|Plan it together|Your next trip, already started/i);
    assert.doesNotMatch(s2Todo, /Add to calendar/);

    S.tab = 'kit';
    const s2Kit = renderPass();
    assertHeadingOrder(s2Kit, 'renderPass(kit)');
    assert.doesNotMatch(s2Kit, /<h4\b/, 'kit headings must not skip h3');

    S.tab = 'helpers';
    const s2Helpers = renderPass();
    assertHeadingOrder(s2Helpers, 'renderPass(helpers)');

    const pr = renderPrint();
    assertHeadingOrder(pr, 'renderPrint()');
    assert.doesNotMatch(pr, /aria-label="Not done"/);


    // Save box unticked; the wallet buttons are there but say "Coming soon" (owner request 2026-12-10, tests/planner_wallet_soon.test.js)
    const sbHtml = saveBox();
    assert.match(sbHtml, /Your plan stays in this browser\./);
    assert.doesNotMatch(sbHtml, /<input/);
    assert.match(sbHtml, /Coming soon<\/span>Apple Wallet/);
    assert.match(sbHtml, /Coming soon<\/span>Google Wallet/);

    // Dialogs: Away Pass, Ask, Sign, Paste, Start over
    openPass();
    const passDlg = fakeDoc.getElementById('rv');
    assert.ok(passDlg && passDlg.open);
    assert.equal(fakeDoc._headerEl.inert, true);
    assert.equal(fakeDoc._mainEl.inert, true);
    assert.match(passDlg.innerHTML, /Coming soon<\/span>Google Wallet/);
    assert.doesNotMatch(passDlg.innerHTML, /\bHOME\b|\bJAP\b/);
    assert.match(passDlg.innerHTML, /Print/);
    closeRv();
    assert.equal(fakeDoc._headerEl.inert, false);
    assert.equal(fakeDoc._mainEl.inert, false);

    askSheet('pet');
    const askHtml = fakeDoc.getElementById('rv').innerHTML;
    assert.match(askHtml, /Written from your plan\. Check it before you send\./);
    assert.doesNotMatch(askHtml, /\bAI\b|Prototype: the wording/);
    closeRv();

    signSheet();
    const signDlg = fakeDoc.getElementById('rv');
    assert.equal(signDlg.getAttribute('aria-labelledby'), 'sgH');
    assert.doesNotMatch(signDlg.innerHTML, /Wallet|next trip already started/i);
    closeRv();

    confirmStartOver(() => {});
    assert.equal(fakeDoc.getElementById('rv').getAttribute('aria-labelledby'), 'soH');
    closeRv();

    openPaste();
    assert.equal(fakeDoc.getElementById('rv').getAttribute('aria-labelledby'), 'pbH');
    closeRv();

    // No banned copy anywhere across planner screens
    for (const html of [s1, s2Todo, s2Kit, s2Helpers, pr, askHtml, remSample()]) {
      // Visible text never names a brand (the two sitter buttons link to their sites, so the address itself is allowed).
      assert.doesNotMatch(html.replace(/href="[^"]*"/g, ''), /\b(Rover|TrustedHousesitters|Miso)\b/i);
      assert.doesNotMatch(html, /\bAI\b/);
    }
    await new Promise((r) => setTimeout(r, 80));
  } finally {
    globalThis.document = realDoc;
  }
});

test('T1.5 five Addendum T §11 persona flows & screenshot artifacts', () => {
  const realDoc = globalThis.document;
  const fakeDoc = createFakeDom();
  globalThis.document = fakeDoc;

  try {
    setToday(D(2026, 11, 7));

    // Persona 1: Renter in Seattle with cat, Lisbon in April, booking paste
    resetState();
    const pb = parseBooking(BOOKING_SAMPLE);
    assert.equal(pb.where, 'Lisbon');
    assert.equal(pb.home, 'SEA');
    const pbBox = { innerHTML: '' };
    fakeDoc.querySelector = (sel) => (sel === '#rv .rvs' ? pbBox : sel === 'header.top' ? fakeDoc._headerEl : null);
    const pbIn = { value: BOOKING_SAMPLE, focus() {} };
    const pbNote = { value: 'Renting in Seattle. My cat stays with my sister Maya.' };
    fakeDoc.getElementById = (id) => (id === 'pbIn' ? pbIn : id === 'pbNote' ? pbNote : null);
    globalThis.window = {};
    readPaste(() => {});
    globalThis.window.__pb = pb;
    globalThis.window.__pbw = { pet: true };
    usePaste(() => {});
    const p1Checklist = renderChecklist();
    const p1Pass = renderPass();
    assert.match(p1Checklist, /SEA/);
    assert.match(p1Checklist, /LIS/);
    assert.match(p1Checklist, /From your confirmation/);
    assert.match(p1Pass, /Home notes|Maya/);

    // Persona 2: Family in Chicago with dog and kids, Christmas abroad, no dates yet
    resetState();
    readWords('Christmas abroad in Paris flying from Chicago with my wife and our 2 kids, no dates yet. Our dog stays with a sitter.');
    finishPlanState(true);
    const p2Checklist = renderChecklist();
    const p2Pass = renderPass();
    assert.match(p2Checklist, /ORD/);
    assert.match(p2Checklist, /CDG/);
    assert.match(p2Checklist, /2 kids/);
    assert.match(p2Pass, /Next to decide/);

    // Persona 3: Retired couple in Phoenix, 40 nights in Spain, empty house, mail > 30 days
    resetState();
    readWords('40 nights in Spain in October, flying from Phoenix. House empty, mail over 30 days.');
    finishPlanState(true);
    S.ch.house = 'nobody';
    const p3Checklist = renderChecklist();
    assert.match(p3Checklist, /PHX/);
    assert.match(p3Checklist, /Spain/);
    assert.match(p3Checklist, /40/);
    assert.match(p3Checklist, /Read it online while away/);
    assert.match(p3Checklist, /Nobody checking for 40 nights|empty for 40 nights/i);

    // Persona 4: Domestic road trip Atlanta to Asheville with dog, neighbor checks house
    resetState();
    readWords('Driving from Atlanta to Asheville in May for 5 nights with our dog. Neighbor checks the house.');
    finishPlanState(true);
    const p4Checklist = renderChecklist();
    const p4Pass = renderPass();
    assert.match(p4Checklist, /In the US/);
    assert.doesNotMatch(p4Checklist, /id="card-papers"|id="card-visa"|id="card-phone"/);
    assert.doesNotMatch(p4Pass, /passport/i);

    // Persona 5: Tel Aviv origin (passport check, police option/finder, and US-only claims hidden)
    resetState();
    readWords('Flying from Tel Aviv to Athens in May for 6 nights with my partner. Cat stays home, need someone for mail.');
    finishPlanState(true);
    assert.equal(S.home, 'TLV');
    assert.equal(ppHTML(), '');
    assert.equal(polHTML(), '');
    assert.ok(!Q('house').o.some((o) => o[0] === 'police'), 'TLV must not show US police option');
    S.tab = 'todo';
    const p5Todo = renderPass();
    S.tab = 'kit';
    const p5Kit = renderPass();
    const p5Check = renderChecklist();
    const p5Sample = remSample();
    const usOnlyRe = /\b(USPS|State Department|TSA|USDA|STEP)\b|U\.S\. travelers/i;
    for (const out of [p5Check, p5Todo, p5Kit, p5Sample]) {
      assert.doesNotMatch(out, usOnlyRe, 'TLV flow must not contain US-only agency or traveler claims');
    }

    // Verify 5 persona screenshots exist at 375 and 1440 (light and dark)
    const dir = path.join(ROOT, 'docs', 'handoff', 't1_5_personas');
    const personas = [
      'p1_renter_seattle_lisbon_paste',
      'p2_family_chicago_christmas_abroad',
      'p3_retired_phoenix_40n_spain',
      'p4_domestic_atlanta_asheville',
      'p5_tlv_origin_athens',
    ];
    for (const id of personas) {
      for (const view of ['checklist', 'pass']) {
        for (const w of [375, 1440]) {
          for (const scheme of ['light', 'dark']) {
            const fp = path.join(dir, `${id}_${view}_${w}_${scheme}.png`);
            assert.ok(fs.existsSync(fp), `Missing persona screenshot: ${path.relative(ROOT, fp)}`);
            const buf = fs.readFileSync(fp);
            assert.equal(buf.subarray(0, 4).toString('hex'), '89504e47', `Invalid PNG header: ${fp}`);
            assert.ok(buf.length > 5000, `Screenshot unexpectedly tiny: ${fp}`);
          }
        }
      }
    }
  } finally {
    delete globalThis.window;
    globalThis.document = realDoc;
  }
});

async function launchHeadlessChrome(exe) {
  let lastErr;
  for (let attempt = 1; attempt <= 2; attempt++) {
    const userDataDir = path.join(process.env.TEMP || '/tmp', `sf-t15-test-${Date.now()}-${attempt}`);
    const args = [
      '--headless=new',
      '--disable-gpu',
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-extensions',
      '--disable-background-networking',
      '--disable-sync',
      '--metrics-recording-only',
      '--mute-audio',
      ...(process.platform === 'linux' ? ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'] : []),
      '--remote-debugging-port=0',
      `--user-data-dir=${userDataDir}`,
      'about:blank',
    ];
    const chrome = spawn(exe, args, { stdio: ['ignore', 'ignore', 'pipe'] });
    try {
      const wsUrl = await new Promise((resolve, reject) => {
        let buf = '';
        let settled = false;
        const finish = (fn, val) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          fn(val);
        };
        const timer = setTimeout(() => finish(reject, new Error('DevTools startup timeout: ' + buf)), 30000);
        chrome.stderr.on('data', (d) => {
          buf += d.toString();
          const m = buf.match(/DevTools listening on (ws:\/\/[^\s]+)/);
          if (m) finish(resolve, m[1]);
        });
        chrome.on('error', (err) => finish(reject, err));
        chrome.on('exit', (code, sig) => finish(reject, new Error(`Chrome exited early (${code ?? sig}): ${buf}`)));
      });
      return { chrome, wsUrl, userDataDir };
    } catch (err) {
      lastErr = err;
      try { chrome.kill(); } catch {}
      try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch {}
    }
  }
  throw lastErr;
}

test('T1.5 headless browser audit: 280/360/375/390/430/1440 layout, contrast, 44px targets, undo, A+, keyboard, lengths', async (t) => {
  const exe = findBrowserExecutable();
  if (!exe) {
    t.skip('No local Chrome/Chromium/Edge binary available in this environment');
    return;
  }

  const TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.svg': 'image/svg+xml',
    '.woff2': 'font/woff2',
  };
  const server = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://127.0.0.1');
    let p = decodeURIComponent(u.pathname);
    if (p === '/start') p = '/start.html';
    const fp = path.join(ROOT, p.replace(/^\/+/, ''));
    if (fp.startsWith(ROOT) && fs.existsSync(fp) && fs.statSync(fp).isFile()) {
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(fp)] || 'application/octet-stream' });
      res.end(fs.readFileSync(fp));
    } else {
      res.writeHead(404);
      res.end('404');
    }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const origin = `http://127.0.0.1:${server.address().port}`;
  let chrome;
  let userDataDir;
  let pageWs;
  try {
    ({ chrome, wsUrl: globalThis._t15WsUrl, userDataDir } = await launchHeadlessChrome(exe));
    const wsUrl = globalThis._t15WsUrl;
    delete globalThis._t15WsUrl;
    const dbgPort = new URL(wsUrl).port;
    const targets = await (await fetch(`http://127.0.0.1:${dbgPort}/json/list`)).json();
    pageWs = new WebSocket(targets.find((x) => x.type === 'page').webSocketDebuggerUrl);
    await new Promise((r) => pageWs.addEventListener('open', r, { once: true }));

    let msgId = 0;
    const pending = new Map();
    pageWs.addEventListener('message', (ev) => {
      const d = JSON.parse(ev.data);
      if (d.id && pending.has(d.id)) {
        const { resolve, reject } = pending.get(d.id);
        pending.delete(d.id);
        if (d.error) reject(new Error(d.error.message));
        else resolve(d.result);
      }
    });
    const send = (method, params = {}) => new Promise((resolve, reject) => {
      const id = ++msgId;
      pending.set(id, { resolve, reject });
      pageWs.send(JSON.stringify({ id, method, params }));
    });
    const evalJs = async (expression) => {
      const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails));
      return r.result.value;
    };

    // Reload and wait for the new document to finish loading (module scripts have run by then). A fixed pause lost the race on a
    // busy runner: a click went to a page that was not wired yet, or "no start hero" was read from a page with nothing on it.
    const reload = async () => {
      await evalJs('window.__stale = 1');
      await send('Page.reload');
      for (let k = 0; k < 300; k++) {
        try { if (await evalJs("!window.__stale && document.readyState === 'complete'")) return; } catch { /* the old page is being torn down */ }
        await new Promise((r) => setTimeout(r, 50));
      }
      throw new Error('the page did not finish loading');
    };

    const contrastSrc = read('scripts/contrast-audit.js');
    const brandPageSrc = read('scripts/lib/brand-page-checks.js');

    await send('Page.enable');
    await send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-color-scheme', value: 'light' }, { name: 'prefers-reduced-motion', value: 'reduce' }],
    });

    // 1. Viewport matrix: 280, 360, 375, 390, 430, 1440
    const sents = [
      'Lisbon in April for 8 nights. The dog stays with my sister.',
      '2 weeks in Japan in May with my wife and our 2 kids. The cat stays home, need someone for the mail.',
      'Long weekend in Mexico City, flying from Chicago.',
    ];

    for (const vp of [
      { w: 280, h: 606 },
      { w: 360, h: 780 },
      { w: 375, h: 812 },
      { w: 390, h: 844 },
      { w: 430, h: 932 },
      { w: 1440, h: 900 },
    ]) {
      await send('Emulation.setDeviceMetricsOverride', { width: vp.w, height: vp.h, deviceScaleFactor: 1, mobile: vp.w <= 600 });
      await send('Page.navigate', { url: `${origin}/start` });
      await new Promise((r) => setTimeout(r, 200));
      await evalJs('localStorage.clear()');
      await reload();
      await new Promise((r) => setTimeout(r, 250));
      await evalJs(`document.getElementById('tellIn').value = ${JSON.stringify(sents[1])}; document.querySelector('[data-action="make-plan"]').click();`);
      // The page's module script may not be attached yet on a busy CI runner (a click sent too early is lost and the
      // start hero, with its own small links, stays on screen). Click until the plan has replaced the hero.
      const heroGone = `(() => { const h = document.querySelector('.hero'); return !h || h.offsetParent === null; })()`;
      for (let k = 0; k < 100 && !(await evalJs(heroGone)); k++) {
        await evalJs(`document.getElementById('tellIn').value = ${JSON.stringify(sents[1])}; document.querySelector('[data-action="make-plan"]').click();`);
        await new Promise((r) => setTimeout(r, 100));
      }
      assert.equal(await evalJs(heroGone), true, `${vp.w}: the start hero is still showing after making a plan`);
      await new Promise((r) => setTimeout(r, 120));

      for (const viewName of ['checklist', 'pass']) {
        if (viewName === 'pass') {
          await evalJs(`document.querySelector('[data-action="to-pass"]').click();`);
          await new Promise((r) => setTimeout(r, 120));
        }
        const c = await evalJs(contrastSrc);
        const b = await evalJs(brandPageSrc);
        const l = await evalJs(`(() => {
          const vw = document.documentElement.clientWidth;
          const overflow = document.documentElement.scrollWidth - vw;
          const under44 = [];
          for (const el of document.querySelectorAll('a[href], button, input:not([type="hidden"]):not([type="checkbox"]), select, textarea, summary, [role="tab"]')) {
            const cs = getComputedStyle(el);
            if (cs.display === 'none' || cs.visibility === 'hidden' || el.closest('[hidden]')) continue;
            if (el.classList.contains('skip-link')) continue;
            const r = el.getBoundingClientRect();
            if (r.width === 0 || r.height === 0) continue;
            let w = r.width, h = r.height;
            const af = getComputedStyle(el, '::after');
            if (af && af.content && af.content !== 'none' && af.position === 'absolute') {
              const t = parseFloat(af.top) || 0, lf = parseFloat(af.left) || 0;
              if (t < 0) h += -2 * t;
              if (lf < 0) w += -2 * lf;
            }
            if (w < 43.5 || h < 43.5) under44.push(el.tagName + '#' + el.id + ' ' + Math.round(w) + 'x' + Math.round(h));
          }
          const tlBad = [];
          for (const tr of document.querySelectorAll('.tl2 .tr')) {
            const trd = tr.querySelector('.trd'), ck2 = tr.querySelector('.ck2'), tlt = tr.querySelector('.tlt');
            if (trd && ck2 && tlt) {
              if (vw <= 600 && !tr.classList.contains('nod') && trd.getBoundingClientRect().bottom > ck2.getBoundingClientRect().top + 2) tlBad.push('strip');
              if (ck2.getBoundingClientRect().right > tlt.getBoundingClientRect().left + 1) tlBad.push('overlap');
            }
          }
          return { overflow, under44, tlBad };
        })()`);
        assert.deepEqual(c.failures, [], `${vp.w} ${viewName} contrast failures`);
        assert.deepEqual(c.goldOutsideChip, [], `${vp.w} ${viewName} goldOutsideChip`);
        assert.equal(b.targets, 0, `${vp.w} ${viewName} <24px targets: ${b.targetExamples.join(', ')}`);
        assert.equal(b.smallText, 0, `${vp.w} ${viewName} <13px text: ${b.smallExamples.join(', ')}`);
        assert.equal(b.brandFont, true, `${vp.w} ${viewName} brandFont`);
        assert.equal(l.overflow, 0, `${vp.w} ${viewName} horizontal overflow`);
        assert.deepEqual(l.under44, [], `${vp.w} ${viewName} <44px targets`);
        assert.deepEqual(l.tlBad, [], `${vp.w} ${viewName} phone timeline strip/overlap`);
      }
    }

    // 2. Undo bar <= 2 lines at 280px, A+ toggle, keyboard tablist arrows & Escape dialog restore
    await send('Emulation.setDeviceMetricsOverride', { width: 280, height: 606, deviceScaleFactor: 1, mobile: true });
    await send('Page.navigate', { url: `${origin}/start` });
    await new Promise((r) => setTimeout(r, 200));
    await evalJs('localStorage.clear()');
    await reload();
    await new Promise((r) => setTimeout(r, 250));
    await evalJs(`document.getElementById('tellIn').value = 'Lisbon in April for 8 nights. The dog stays with my sister.'; document.querySelector('[data-action="make-plan"]').click();`);
    await new Promise((r) => setTimeout(r, 100));
    await evalJs(`document.querySelector('[data-action="to-top"]').click(); document.getElementById('tellIn').value = 'Tokyo in May for 10 nights.'; document.querySelector('[data-action="make-plan"]').click();`);
    await new Promise((r) => setTimeout(r, 100));
    const undo = await evalJs(`(() => {
      const m = document.getElementById('undoMsg');
      return { lines: +(m.getBoundingClientRect().height / parseFloat(getComputedStyle(m).lineHeight)).toFixed(2), overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth };
    })()`);
    assert.ok(undo.lines <= 2.1, `Undo bar wrapped to ${undo.lines} lines at 280px`);
    assert.equal(undo.overflow, 0);

    // A+ text toggle & keyboard roving tabindex
    await evalJs(`document.querySelector('.sf-footer-a11y').click(); document.querySelector('[data-action="to-pass"]').click();`);
    await new Promise((r) => setTimeout(r, 100));
    const aPlusState = await evalJs(`({
      big: document.documentElement.classList.contains('sf-large-text'), // D-203: A+ moved from the header to the footer bar
      pressed: document.querySelector('.sf-footer-a11y').getAttribute('aria-pressed'),
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
    })`);
    assert.equal(aPlusState.big, true);
    assert.equal(aPlusState.pressed, 'true');
    assert.equal(aPlusState.overflow, 0);

    await evalJs(`const t = document.getElementById('tab-todo'); t.focus(); t.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));`);
    const activeTabAfterArrow = await evalJs(`document.activeElement && document.activeElement.id`);
    assert.equal(activeTabAfterArrow, 'tab-kit');

    // 3. Lengths at 390 x 844 across the 3 §6 sentences
    await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    const lens = [];
    for (const s of sents) {
      await send('Page.navigate', { url: `${origin}/start` });
      await new Promise((r) => setTimeout(r, 200));
      await evalJs('localStorage.clear()');
      await reload();
      await new Promise((r) => setTimeout(r, 250));
      // A click sent before the module script is attached is lost: click until the plan is on screen (as in step 1).
      for (let k = 0; k < 100 && !(await evalJs(`!!document.querySelector('#planIn #ucH')`)); k++) {
        await evalJs(`document.getElementById('tellIn').value = ${JSON.stringify(s)}; document.querySelector('[data-action="make-plan"]').click();`);
        await new Promise((r) => setTimeout(r, 100));
      }
      await new Promise((r) => setTimeout(r, 120));
      const m1 = await evalJs(`(() => { const q = document.querySelector('#planIn .tk'); return { firstScreen: +((document.documentElement.scrollHeight - ((document.getElementById('site-referral-footer') || {}).offsetHeight || 0)) / 844).toFixed(2), firstQ: +(q.getBoundingClientRect().top / 844).toFixed(2) }; })()`);
      await evalJs(`document.querySelector('[data-action="to-pass"]').click();`);
      await new Promise((r) => setTimeout(r, 120));
      const m2 = await evalJs(`+((document.documentElement.scrollHeight - ((document.getElementById('site-referral-footer') || {}).offsetHeight || 0)) / 844).toFixed(2)`);
      lens.push({ ...m1, planPage: m2 });
    }
    const avgFirstQ = lens.reduce((a, x) => a + x.firstQ, 0) / 3;
    const avgPlan = lens.reduce((a, x) => a + x.planPage, 0) / 3;
    // D-203: sentence 2 budget 3.15 to 3.3 (64 px shared header). The shared footer (added to the planner page) is left out of these page-length measures; they are about the plan itself.
    // 1.87 was the prototype's length. The "Also needs sorting" chips (owner request 2026-12-10) add about a quarter of a screen on a phone, so the budget is 2.2.
    assert.ok(lens[0].firstScreen <= 2.2, `Sentence 1 firstScreen ${lens[0].firstScreen} > 2.2 (prototype 1.87 plus the Also needs sorting chips)`);
    assert.ok(lens[1].firstScreen <= 3.3, `Sentence 2 firstScreen ${lens[1].firstScreen} > 3.3 (prototype 2.82 plus the Also needs sorting chips)`);
    assert.ok(avgFirstQ <= 0.85, `Average firstQ ${avgFirstQ.toFixed(2)} exceeded threshold`);
    assert.ok(avgPlan <= 4.02 * 1.10, `Average planPage ${avgPlan.toFixed(2)} exceeded 4.02 + 10%`);
  } finally {
    if (pageWs) pageWs.close();
    if (chrome) try { chrome.kill(); } catch {}
    await new Promise((r) => server.close(r));
    if (userDataDir) try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch {}
  }
});

test('T1.5 inline scripts parse, zero .showModal()/inline handlers, and SQLite D1 Worker dark-mode 404 gating', async () => {
  const html = read('start.html');
  const scriptRe = /<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi;
  let m;
  let count = 0;
  while ((m = scriptRe.exec(html))) {
    count++;
    new vm.Script(m[1], { filename: `start.html#inline-${count}` });
  }

  for (const rel of ['start.html', 'planner/render-checklist.js', 'planner/render-pass.js', 'planner/dialogs.js', 'planner/main.js']) {
    const content = read(rel);
    assert.doesNotMatch(content, /\.showModal\(/, `${rel} must not call .showModal()`);
    assert.doesNotMatch(content, /\bon(?:click|change|input|keydown|keyup|submit|toggle)\s*=/i, `${rel} must have no inline handlers`);
  }

  const db = makeSqliteD1(['migrations/0000_base_schema.sql']);
  const ctx = { waitUntil: () => {} };
  const fakeAssets = {
    fetch: async (req) => {
      const p = new URL(req.url).pathname.replace(/^\/+/, '');
      const fp = path.join(ROOT, p);
      if (fs.existsSync(fp)) return new Response(fs.readFileSync(fp), { status: 200 });
      return new Response('Not found', { status: 404 });
    },
  };
  const darkEnv = { DB: db, ASSETS: fakeAssets, ENABLE_PLANNER_V11: 'false' };
  for (const p of ['/start', '/start.html', '/planner/planner.css', '/planner/render-checklist.js', '/planner/render-pass.js', '/planner/dialogs.js']) {
    const res = await worker.fetch(new Request(`https://sparkfare.com${p}`), darkEnv, ctx);
    assert.equal(res.status, 404, `${p} must stay 404 when ENABLE_PLANNER_V11 is false`);
  }
});
