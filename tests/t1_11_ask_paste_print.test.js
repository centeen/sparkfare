import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

import worker from '../src/index.js';
import { makeSqliteD1 } from './helpers/sqliteD1.js';
import { looksLikeSecret as homeCardCheck } from '../src/homeCard.js';
import { looksLikeSecret } from '../src/data/secretCheck.js';
import { looksLikeSecret as browserCheck } from '../planner/secret-check.js';
import { S, D, setToday, resetState } from '../planner/state.js';
import { askDraft, sendAsk, SECRET_WARNING } from '../planner/ask.js';
import { parseBooking, SAMPLE } from '../planner/booking.js';
import { renderPrint } from '../planner/render-pass.js';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n');
setToday(D(2026, 11, 9));

const nav = (over = {}) => {
  const calls = { share: [], copy: [] };
  return {
    calls,
    share: over.share === null ? undefined : async (x) => { calls.share.push(x); if (over.share) throw over.share; },
    clipboard: over.clipboard === null ? undefined : { writeText: async (t) => { calls.copy.push(t); if (over.clip) throw over.clip; } },
  };
};
const abort = () => Object.assign(new Error('closed'), { name: 'AbortError' });

test('the code-or-password check is one file in the Worker and the browser, and the Home card still uses it', () => {
  execFileSync(process.execPath, ['scripts/sync-secret-check.js', '--check'], { cwd: ROOT });
  assert.equal(homeCardCheck, looksLikeSecret);
  for (const t of ['alarm code is 4821', 'the garage PIN', 'Wi-Fi password: hunter2', 'key box pin 1234', 'gate passcode', 'door combination 3-3-3', 'wifi pw is x']) {
    assert.equal(browserCheck(t), true, t);
    assert.equal(looksLikeSecret(t), true, t);
  }
  for (const t of ['Could you look in on the house a couple of times?', 'Feed the cat twice a day', '', null, undefined]) assert.equal(browserCheck(t), false, String(t));
});

test('the ask drafts never trip the check, in either tone, with or without the easy out', () => {
  resetState(); setToday(D(2026, 11, 9));
  S.where = 'Lisbon'; S.leave = D(2027, 2, 9); S.nights = 7; S.helper = { pet: 'Maria', house: 'the neighbor' }; S.pet = { name: 'Pip', kind: 'dog', kinds: ['dog'] };
  for (const id of ['pet', 'house']) for (const tone of ['short', 'warm']) for (const bk of [false, true]) {
    const t = askDraft(id, tone, bk);
    assert.ok(t.length > 40);
    assert.equal(browserCheck(t), false, `${id}/${tone}/${bk}`);
    assert.doesNotMatch(t, /\bAI\b|\bMiso\b/);
  }
});

test('send: the share sheet when there is one, and only the message goes to it', async () => {
  const n = nav();
  assert.equal(await sendAsk('  Hi Maria! Could you look in on the house?  ', n), 'shared');
  assert.deepEqual(n.calls.share, [{ text: 'Hi Maria! Could you look in on the house?' }]);
  assert.deepEqual(n.calls.copy, []);
});

test('send: closing the share sheet is not an error and copies nothing; any other share failure falls back to the clipboard', async () => {
  const closed = nav({ share: abort() });
  assert.equal(await sendAsk('Hello there, can you help?', closed), 'cancelled');
  assert.deepEqual(closed.calls.copy, []);
  const broken = nav({ share: new Error('not allowed') });
  assert.equal(await sendAsk('Hello there, can you help?', broken), 'copied');
  assert.deepEqual(broken.calls.copy, ['Hello there, can you help?']);
});

test('send: no share sheet means the clipboard; no clipboard either means "failed" so the page says to copy by hand', async () => {
  const noShare = nav({ share: null });
  assert.equal(await sendAsk('Hello there, can you help?', noShare), 'copied');
  assert.deepEqual(noShare.calls.copy, ['Hello there, can you help?']);
  assert.equal(await sendAsk('Hello there, can you help?', nav({ share: null, clipboard: null })), 'failed');
  assert.equal(await sendAsk('Hello there, can you help?', nav({ share: null, clip: new Error('denied') })), 'failed');
  assert.equal(await sendAsk('Hello there, can you help?', undefined), 'failed');
});

test('send: a message with a code or password in it, or no message, goes nowhere', async () => {
  for (const bad of ['The alarm code is 4821, thanks!', 'wifi password: sunshine1', 'garage pin 9921']) {
    const n = nav();
    assert.equal(await sendAsk(bad, n), 'blocked', bad);
    assert.deepEqual([n.calls.share, n.calls.copy], [[], []], bad);
  }
  const n = nav();
  assert.equal(await sendAsk('   ', n), 'empty');
  assert.equal(await sendAsk(null, n), 'empty');
  assert.deepEqual([n.calls.share, n.calls.copy], [[], []]);
  assert.match(SECRET_WARNING, /code or password/);
});

test('paste: only places, dates and a traveler count are kept; codes and card numbers are dropped', () => {
  const r = parseBooking(SAMPLE);
  assert.deepEqual(Object.keys(r).sort(), ['abroad', 'back', 'codes', 'dates', 'dest', 'flights', 'home', 'leave', 'nights', 'stay', 'trav', 'where']);
  assert.equal(r.home, 'SEA'); assert.equal(r.dest, 'LIS'); assert.equal(r.trav, 2);
  const withSecrets = 'Your trip is confirmed\nConfirmation code: XK29QW\nFlight BA 247 JFK to LIS\nDeparts Apr 3, 2027\nBack Apr 11, 2027\nPaid with 4532 1212 2027 8901\nCard 4111-1111-1111-1111\nPassport 123456789\n1 adult';
  const out = parseBooking(withSecrets);
  const blob = JSON.stringify(out);
  assert.doesNotMatch(blob, /XK29QW|4532|2027 8901|4111|1111-1111|123456789|Paid with|Passport/);
  assert.equal(out.home, 'JFK'); assert.equal(out.dest, 'LIS'); assert.equal(out.trav, 1);
  assert.equal(parseBooking('Paid with 4532 1212 2027 8901').dates.length, 0);
  // A card number is dropped before reading, so digits in it are never mistaken for a trip date: this one looks like 2027-04-03.
  assert.equal(parseBooking('Paid with card 2027-04-03-1234-5678').dates.length, 0);
  assert.equal(parseBooking('Paid with card 2027-04-03-1234-5678\nDeparts May 1, 2027').dates.length, 1);
});

test('paste: the pasted text is never stored or sent from the page', () => {
  const d = read('planner/dialogs.js') + read('planner/booking.js');
  assert.doesNotMatch(d, /localStorage|sessionStorage|sendBeacon|XMLHttpRequest|\bfetch\(/);
  assert.match(d, /window\.__pb = r;/);
  assert.match(read('planner/dialogs.js'), /if \(looksLikeSecret\(note\)\)/, 'the note box is checked too');
  assert.doesNotMatch(read('planner/state.js'), /__pb|pasteText|pbIn/);
});

test('copy: section 9 fixes in the ask, paste and print flows, and the footer', () => {
  const ask = read('planner/ask.js');
  assert.match(ask, /Written from your plan\. Check it before you send\./);
  assert.doesNotMatch(ask, /written with AI|template using/i);
  const dlg = read('planner/dialogs.js');
  const paste = dlg.slice(dlg.indexOf('Already have confirmations?'), dlg.indexOf('export function fillPasteSample'));
  assert.ok(paste.length > 300);
  assert.doesNotMatch(paste, /\bbook(ed|ing)?\b(?! site)|prototype/i);
  assert.doesNotMatch(dlg.slice(dlg.indexOf('export function readPaste'), dlg.indexOf('export function usePaste')), /'booked'|prototype/);
  const main = read('planner/main.js');
  const asks = main.slice(main.indexOf("case 'copy-ask'"), main.indexOf("case 'open-pass'"));
  assert.doesNotMatch(asks, /prototype/);
  const html = read('start.html');
  assert.doesNotMatch(html, /Prototype\.|Fares are samples|\(prototype\)/);
  assert.match(html, /<a href="\/disclosure">Disclosure<\/a><a href="\/privacy">Privacy<\/a>/);
  assert.doesNotMatch(read('planner/ask.js') + read('planner/dialogs.js') + html, /\bMiso\b/);
});

test('print: a plain document with blanks for what to fill in, no countdown, and the codes reminder', () => {
  resetState(); setToday(D(2026, 11, 9));
  S.where = 'Lisbon'; S.abroad = true; S.country = 'PT'; S.leave = D(2027, 2, 9); S.nights = 7; S.home = 'JFK';
  S.helper = { pet: 'Maria' }; S.pet = { name: 'Pip', kind: 'dog', kinds: ['dog'] }; S.w = { pet: true, mail: true };
  const html = renderPrint();
  assert.match(html, /Sparkfare getaway plan/);
  assert.match(html, /data-action="do-print"/);
  assert.match(html, /Leave out door and alarm codes\. Tell them in person\./);
  assert.match(html, /class="blank"/);
  assert.match(html, /Who to call/);
  assert.doesNotMatch(html, /Countdown|\bMiso\b|prototype|\bAI\b/i);
  const body = html.replace(/<[^>]+>/g, ' ').replace('Leave out door and alarm codes. Tell them in person.', '');
  assert.equal(browserCheck(body), false, 'the printed page holds no code or password beyond the reminder not to write one');
});

test('the planner wires send, copy, paste and print to these functions', () => {
  const m = read('planner/main.js');
  assert.match(m, /sendAsk\(\$\('akIn'\) \? \$\('akIn'\)\.value : '', navigator\)/);
  assert.match(m, /case 'copy-ask': \{[\s\S]*?looksLikeSecret\(v\)[\s\S]*?SECRET_WARNING/);
  assert.match(m, /usePaste\(\(\) => \{[\s\S]*?planner\.plan\(\);\s*\}, toast\)/);
  assert.match(m, /case 'do-print':[^\n]*\n(?:[^\n]*openGate[^\n]*\n)?\s*doPrint\(\)/);
  assert.match(m, /function doPrint\(\) \{\s*planner\.print\(\)/);
});

test('worker: still dark (real SQLite D1, stubbed network)', async () => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (u) => { throw new Error('unexpected network call: ' + u); };
  try {
    const env = { DB: makeSqliteD1(['migrations/0000_base_schema.sql']), ENABLE_PLANNER_V11: 'false', ASSETS: { fetch: async () => new Response('asset', { status: 200 }) } };
    for (const p of ['/start', '/planner/ask.js', '/planner/secret-check.js', '/planner/dialogs.js']) {
      const r = await worker.fetch(new Request('https://sparkfare.com' + p), env, { waitUntil() {} });
      assert.equal(r.status, 404, p);
    }
  } finally { globalThis.fetch = realFetch; }
});
