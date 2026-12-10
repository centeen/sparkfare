import test from 'node:test';
import assert from 'node:assert/strict';
import { D, setToday, sh } from '../planner/state.js';
import { parseBooking, SAMPLE } from '../planner/booking.js';

setToday(D(2026, 11, 10));
const BASE = 'Seattle (SEA) to Lisbon (LIS)\nDeparts Sat, Apr 3, 2027, 6:05 PM\nLisbon (LIS) to Seattle (SEA)\nReturns Sun, Apr 11, 2027, 11:40 AM\n';
const trip = (extra) => { const r = parseBooking(BASE + extra); return [r.leave && sh(r.leave), r.back && sh(r.back), r.nights]; };
const CLEAN = ['Apr 3', 'Apr 11', 8];

test('SAMPLE still reads as before', () => {
  const r = parseBooking(SAMPLE);
  assert.deepEqual([sh(r.leave), sh(r.back), r.nights, r.trav], ['Apr 3', 'Apr 11', 8, 2]);
});
test('booking, deadline and expiry dates are not travel dates', () => {
  assert.deepEqual(trip('Booked on Dec 10, 2026\n'), CLEAN);
  assert.deepEqual(trip('Free changes until Mar 1, 2027\n'), CLEAN);
  assert.deepEqual(trip('Cancellation deadline:\nMar 1, 2027\n'), CLEAN);
  assert.deepEqual(trip('Check-in opens Mar 30, 2027\n'), CLEAN);
  assert.deepEqual(trip('Fare valid until Mar 5, 2027\n'), CLEAN);
});
test('one line with travel and cancellation sentences', () => {
  const r = parseBooking('Departs Apr 3, 2027. Returns Apr 11, 2027. Cancel free until Mar 1, 2027.');
  assert.deepEqual([sh(r.leave), sh(r.back)], ['Apr 3', 'Apr 11']);
});
test('street names and bad dates are not dates', () => {
  assert.deepEqual(trip('Lisbon Marriott 12 Av. da Liberdade\n10 Marina Street\nDecker 5 Junction 9\n'), CLEAN);
  assert.deepEqual(trip('Ref date Feb 31, 2027\n'), CLEAN);
  assert.equal(parseBooking('Ref date Feb 31, 2027').dates.length, 0);
  assert.equal(parseBooking('Sept 9, 2027').dates.length, 1);
});
test('numeric dates: day/month only when the paste proves it', () => {
  const a = parseBooking('Departs 25/04/2027\nReturns 02/05/2027');
  assert.deepEqual([sh(a.leave), sh(a.back)], ['Apr 25', 'May 2']);
  const b = parseBooking('Departs 04/25/2027\nReturns 05/02/2027');
  assert.deepEqual([sh(b.leave), sh(b.back)], ['Apr 25', 'May 2']);
  const c = parseBooking('Departs 04/05/2027');
  assert.equal(sh(c.leave), 'Apr 5');
});
test('one date sets leave only', () => {
  const r = parseBooking('Seattle (SEA) to Lisbon (LIS)\nDeparts Apr 3, 2027');
  assert.equal(sh(r.leave), 'Apr 3'); assert.equal(r.back, undefined); assert.equal(r.nights, undefined);
});
test('only a booking date means no dates', () => {
  const r = parseBooking('Order date: Dec 20, 2026\nBooked on Dec 21, 2026');
  assert.equal(r.dates.length, 0); assert.equal(r.leave, undefined);
});
test('hotel check-in and check-out', () => {
  const r = parseBooking('Lisbon Hotel\nCheck-in: Apr 3, 2027\nCheck-out: Apr 8, 2027\nCancel free until Mar 20, 2027');
  assert.deepEqual([sh(r.leave), sh(r.back), r.nights], ['Apr 3', 'Apr 8', 5]);
  assert.equal(r.stay, true);
});
test('labelled travel dates beat unlabelled ones', () => {
  const r = parseBooking('Hotel offer: Apr 1, 2027\nDeparts Apr 3, 2027\nReturns Apr 11, 2027\nNext trip Jun 1, 2027');
  assert.deepEqual([sh(r.leave), sh(r.back)], ['Apr 3', 'Apr 11']);
});
test('travelers: largest mention, no double counting', () => {
  assert.equal(parseBooking('2 passengers\nFare for 2 adults').trav, 2);
  assert.equal(parseBooking('2 adults, 1 child').trav, 3);
  assert.equal(parseBooking('3 passengers (2 adults, 1 child)').trav, 3);
  assert.equal(parseBooking('2 passengers\n2 adults').trav, 2);
  assert.equal(parseBooking('1 adult').trav, 1);
});
