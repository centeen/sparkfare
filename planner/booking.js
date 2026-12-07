import { D, getToday } from './state.js';
import { CODES, isUS, airName } from './places.js';
import { mIdx, futureDate } from './reader.js';

export const SAMPLE =
  'Your trip is confirmed\n'
  + 'Confirmation code: (hidden in this sample)\n'
  + 'Sample Air, flight SA 236\n'
  + 'Seattle (SEA) to Lisbon (LIS)\n'
  + 'Departs Sat, Apr 3, 2027, 6:05 PM\n'
  + 'Sample Air, flight SA 235\n'
  + 'Lisbon (LIS) to Seattle (SEA)\n'
  + 'Departs Sun, Apr 11, 2027, 11:40 AM\n'
  + '2 adults, 1 checked bag each\n'
  + 'Paid with card ending 0000';

export function parseBooking(txt) {
  const T = String(txt).replace(/\b(?:\d[ -]?){13,19}\b/g, ' ');
  const r = { codes: [], dates: [], trav: null, flights: false, stay: false };
  let m;
  let re = /\b([A-Z]{3})\b/g;
  while ((m = re.exec(T))) {
    const c = m[1];
    if ((CODES[c] || isUS(c)) && r.codes.indexOf(c) < 0) r.codes.push(c);
  }
  const MN = 'jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec';
  const rx1 = new RegExp('\\b(' + MN + ')[a-z]*\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?:,?\\s+(\\d{4}))?', 'gi');
  const rx2 = new RegExp('\\b(\\d{1,2})\\s+(' + MN + ')[a-z]*\\.?(?:,?\\s+(\\d{4}))?', 'gi');
  const rx3 = /\b(\d{4})-(\d{2})-(\d{2})\b/g;
  const rx4 = /\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/g;
  const today = getToday();
  function addD(y, mi, d) {
    if (mi < 0 || d < 1 || d > 31) return;
    const dt = y ? D(y, mi, d) : futureDate(mi, d);
    if (dt >= today && !r.dates.some((x) => +x === +dt)) r.dates.push(dt);
  }
  while ((m = rx1.exec(T))) addD(m[3] ? +m[3] : 0, mIdx(m[1]), +m[2]);
  while ((m = rx2.exec(T))) addD(m[3] ? +m[3] : 0, mIdx(m[2]), +m[1]);
  while ((m = rx3.exec(T))) addD(+m[1], +m[2] - 1, +m[3]);
  while ((m = rx4.exec(T))) addD(+m[3], +m[1] - 1, +m[2]);
  r.dates.sort((a, b) => a - b);
  let tr = 0;
  re = /\b(\d{1,2})\s+(adults?|passengers?|travell?ers?|guests?|children|child|kids?)\b/gi;
  while ((m = re.exec(T))) tr += +m[1];
  if (tr) r.trav = tr;
  if (/\b(flight|airline|depart\w*|arriv\w*|boarding|e-?ticket)\b/i.test(T) || /\b[A-Z]{2}\s?\d{2,4}\b/.test(T)) r.flights = true;
  if (/\b(check-?in|check-?out|hotel|airbnb|vrbo|guesthouse|your stay|host)\b/i.test(T)) r.stay = true;
  const home = r.codes.filter(isUS)[0] || null;
  const dest = r.codes.filter((c) => c !== home)[0] || null;
  r.home = home;
  r.dest = dest;
  r.where = dest ? (CODES[dest] ? CODES[dest][0] : airName(dest)) : null;
  r.abroad = dest ? (CODES[dest] ? CODES[dest][1] === 1 : false) : null;
  if (r.dates.length) {
    r.leave = r.dates[0];
    r.back = r.dates[r.dates.length - 1];
    r.nights = Math.round((r.back - r.leave) / 864e5);
  }
  return r;
}
