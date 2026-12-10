import test from 'node:test';
import assert from 'node:assert/strict';
import { D, sh } from '../planner/state.js';
import { readTrip, futureDate } from '../planner/reader.js';

const today = D(2026, 11, 10);
const read = (t) => readTrip(t, { today }).trip;
const show = (d) => (d ? sh(new Date(d)) : null);

test('typed dates that do not exist are dropped, not rolled over', () => {
  assert.equal(read('Lisbon Feb 31').leave, null);
  assert.equal(read('Lisbon Apr 31').leave, null);
  assert.equal(read('Lisbon Feb 30 to Mar 5').leave, null);
  assert.equal(read('Lisbon 28-31 Feb').leave, null);
});
test('real typed dates still read', () => {
  assert.equal(show(read('Lisbon Apr 3 to Apr 11').leave), 'Apr 3');
  assert.equal(read('Lisbon Apr 3 to Apr 11').nights, 8);
  assert.equal(show(read('Lisbon on Mar 12').leave), 'Mar 12');
});
test('Feb 29 waits for a leap year instead of becoming Mar 1', () => {
  assert.equal(show(futureDate(1, 29, today)), 'Feb 29');
  assert.equal(futureDate(1, 29, today).getUTCFullYear(), 2028);
});
