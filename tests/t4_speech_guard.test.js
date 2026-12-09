import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// Follow-up to the /start shadow flip: the on-device speech check must not run under automation or at page load, and must never throw.
const note = { textContent: 'Type it or say it.' };
let availableCalls; let timers;
function setup({ webdriver = false, SR } = {}) {
  availableCalls = 0; timers = [];
  globalThis.window = { SpeechRecognition: SR };
  globalThis.document = { getElementById: (id) => (id === 'micNote' ? note : null) };
  Object.defineProperty(globalThis, 'navigator', { value: { webdriver }, configurable: true, writable: true });
  globalThis.setTimeout = (fn, ms) => { timers.push({ fn, ms }); return timers.length; };
}
const okSR = (result = 'available') => Object.assign(function () {}, { available: () => { availableCalls++; return Promise.resolve(result); } });
const realSetTimeout = globalThis.setTimeout;
const mod = await import('../planner/speech.js?x=' + Math.random());

test('under browser automation the on-device check is never called', () => {
  setup({ webdriver: true, SR: okSR() }); mod.initMic();
  assert.equal(timers.length, 0); assert.equal(availableCalls, 0);
});
test('normally the check waits (not at page load) and then updates the note', async () => {
  note.textContent = 'Type it or say it.';
  setup({ SR: okSR() }); mod.initMic();
  assert.equal(availableCalls, 0, 'nothing at load'); assert.equal(timers.length, 1); assert.equal(timers[0].ms, mod.MIC_CHECK_DELAY_MS); assert.ok(mod.MIC_CHECK_DELAY_MS >= 1000);
  timers[0].fn(); await Promise.resolve(); await Promise.resolve();
  assert.equal(availableCalls, 1); assert.match(note.textContent, /on this device/);
});
test('a browser that says "no" leaves the note alone; one that throws or rejects breaks nothing', async () => {
  note.textContent = 'Type it or say it.';
  setup({ SR: okSR('unavailable') }); mod.initMic(); timers[0].fn(); await Promise.resolve(); await Promise.resolve();
  assert.equal(note.textContent, 'Type it or say it.');
  setup({ SR: Object.assign(function () {}, { available: () => { throw new Error('boom'); } }) }); mod.initMic();
  assert.doesNotThrow(() => timers[0].fn());
  setup({ SR: Object.assign(function () {}, { available: () => Promise.reject(new Error('no')) }) }); mod.initMic();
  assert.doesNotThrow(() => timers[0].fn()); await Promise.resolve();
});
test('no speech support, or no note element, does nothing', () => {
  setup({ SR: undefined }); mod.initMic(); assert.equal(timers.length, 0);
  setup({ SR: okSR() }); globalThis.document = { getElementById: () => null }; mod.initMic(); assert.equal(timers.length, 0);
  globalThis.setTimeout = realSetTimeout;
});
test('the source keeps the guard and the delay', () => {
  const s = fs.readFileSync('planner/speech.js', 'utf8');
  assert.match(s, /navigator\.webdriver/); assert.match(s, /MIC_CHECK_DELAY_MS/);
});
