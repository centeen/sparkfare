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
  const MN = '(?:january|jan|february|feb|march|mar|april|apr|may|june|jun|july|jul|august|aug|september|sept|sep|october|oct|november|nov|december|dec)';
  const rx1 = new RegExp('\\b(' + MN + ')\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?:,?\\s+(\\d{4})\\b)?', 'gi');
  const rx2 = new RegExp('\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(' + MN + ')\\b\\.?(?:,?\\s+(\\d{4})\\b)?', 'gi');
  const rx3 = /\b(\d{4})-(\d{2})-(\d{2})\b/g;
  const rx4 = /\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/g;
  const today = getToday();
  const cand = [];
  // A date counts only if it survives a round trip through D(); nothing rolls over (Feb 31 is dropped).
  function real(y, mi, d) {
    if (mi < 0 || mi > 11 || d < 1 || d > 31) return null;
    if (y) {
      const dt = D(y, mi, d);
      return dt.getUTCFullYear() === y && dt.getUTCMonth() === mi && dt.getUTCDate() === d ? dt : null;
    }
    const dt = futureDate(mi, d);
    return dt.getUTCMonth() === mi && dt.getUTCDate() === d ? dt : null;
  }
  function add(m, y, mi, d) {
    const dt = real(y, mi, d);
    if (dt) cand.push({ i: m.index, e: m.index + m[0].length, dt });
  }
  while ((m = rx1.exec(T))) add(m, m[3] ? +m[3] : 0, mIdx(m[1]), +m[2]);
  while ((m = rx2.exec(T))) add(m, m[3] ? +m[3] : 0, mIdx(m[2]), +m[1]);
  while ((m = rx3.exec(T))) add(m, +m[1], +m[2] - 1, +m[3]);
  const num = [];
  while ((m = rx4.exec(T))) num.push(m);
  // 25/04/2027 means day first. One such date makes every numeric date in this paste day first.
  const dayFirst = num.some((x) => +x[1] > 12 && +x[2] <= 12);
  num.forEach((x) => (dayFirst ? add(x, +x[3], +x[2] - 1, +x[1]) : add(x, +x[3], +x[1] - 1, +x[2])));
  cand.sort((a, b) => a.i - b.i || b.e - a.e);
  const kept = [];
  cand.forEach((c) => { if (!kept.length || c.i >= kept[kept.length - 1].e) kept.push(c); });
  const SKIP = /\b(booked|bookings? date|date of booking|issued?|issue date|order date|ordered|order placed|purchase date|purchased|payment date|paid on|created|confirmed on|sent on|received|cancel\w*|chang\w*|refund\w*|modif\w*|valid until|expires?|expiry|check-?in opens|online check-?in)\b/i;
  const TRAVEL = /\b(depart\w*|return\w*|arriv\w*|outbound|check-?in|check-?out)\b/i;
  const lines = T.split('\n');
  const starts = [];
  lines.reduce((o, l) => { starts.push(o); return o + l.length + 1; }, 0);
  const lineOf = (pos) => { let k = 0; while (k + 1 < starts.length && starts[k + 1] <= pos) k++; return k; };
  const used = [];
  let prevLine = -1;
  let prevEnd = 0;
  let prevKind = '';
  kept.forEach((c) => {
    const ln = lineOf(c.i);
    const from = ln === prevLine ? prevEnd : starts[ln];
    const gap = T.slice(from, c.i);
    const letters = gap.replace(/\b\d{1,2}:\d{2}\s*(?:am|pm)?/gi, '').replace(/[^a-z]/gi, '');
    let ctx = gap;
    let kind;
    if (ln === prevLine && !letters && prevKind) {
      kind = prevKind; // a range such as "Apr 3 - Apr 11" shares one label
    } else {
      if (!letters && ln !== prevLine) {
        let k = ln - 1;
        while (k >= 0 && !lines[k].trim()) k--;
        if (k >= 0 && /:\s*$/.test(lines[k])) ctx = lines[k];
      }
      ctx = ctx.split(/[.;!?]\s|\n/).pop();
      kind = SKIP.test(ctx) ? 'skip' : TRAVEL.test(ctx) ? 'travel' : 'plain';
    }
    prevLine = ln; prevEnd = c.e; prevKind = kind;
    if (kind !== 'skip' && c.dt >= today) used.push({ dt: c.dt, kind });
  });
  const lab = used.filter((u) => u.kind === 'travel').map((u) => +u.dt);
  const labDistinct = lab.filter((v, i) => lab.indexOf(v) === i);
  const pick = labDistinct.length >= 2 ? used.filter((u) => u.kind === 'travel') : used;
  pick.forEach((u) => { if (!r.dates.some((x) => +x === +u.dt)) r.dates.push(u.dt); });
  r.dates.sort((a, b) => a - b);
  // Travelers: the largest single mention, never a sum of repeats.
  let gen = 0; let ad = 0; let ch = 0;
  re = /\b(\d{1,2})\s+(adults?|passengers?|travell?ers?|guests?|children|child|kids?)\b/gi;
  while ((m = re.exec(T))) {
    const n = +m[1];
    const w = m[2].toLowerCase();
    if (/^adult/.test(w)) ad = Math.max(ad, n);
    else if (/^(child|kid)/.test(w)) ch = Math.max(ch, n);
    else gen = Math.max(gen, n);
  }
  const tr = Math.max(gen, ad + ch);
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
    if (r.dates.length > 1) {
      r.back = r.dates[r.dates.length - 1];
      r.nights = Math.round((r.back - r.leave) / 864e5);
    }
  }
  return r;
}
