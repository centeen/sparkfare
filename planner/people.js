import { norm } from './state.js';
import { MONTHS, GAZ } from './places.js';

const NUMW = { one: 1, a: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, fourteen: 14 };

export function okName(x, raw, petName) {
  const lx = x.toLowerCase();
  if (/^(I|My|Our|The|A|An|And|We|Me|Mom|Dad|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|Christmas|Easter|Thanksgiving|Spring|Summer|Fall|Autumn|Winter|Kids|Family|Friends|Rover|Uber|Lyft|Airbnb|Google|Delta|United)$/.test(x)) return false;
  if (MONTHS.some((M) => M.toLowerCase() === lx || M.slice(0, 3).toLowerCase() === lx)) return false;
  if (GAZ.some((g) => norm(g[0]).toLowerCase() === lx)) return false;
  if (petName && petName.toLowerCase() === lx) return false;
  if (new RegExp('\\b' + x + '\\b,?\\s+(?:my|our|the)?\\s*(?:dog|cat|puppy|kitten|pup|bird|rabbit|bunny|fish)\\b').test(raw)
    || new RegExp('\\b(?:dog|cat|puppy|kitten|pup|bird|rabbit|bunny)\\b,?\\s+(?:named\\s+|called\\s+)?' + x + '\\b').test(raw)) return false;
  if (new RegExp('\\b' + x + "\\b\\s+(?:is|will|can|'s|watch|watches|watching|feed|feeds|feeding|check|checks|checking|look|looks|looking|sit|sits|sitting|stay|stays|staying|takes|taking care)\\b").test(raw)) return false;
  return true;
}

export function readParty(raw, l, petName) {
  const who = [];
  const named = [];
  let kids = 0;
  let ages = [];
  let guess = false;
  const STOPV = '(?!\\s+(?:\\w+\\s+){0,2}(?:is|are|will|can|watch|watches|watching|look|looks|looking|feed|feeds|feeding|check|checks|checking|stay|stays|staying|sit|sits|sitting|takes|taking care|has|keeps?|keeping)\\b)';
  const CTX = '(?<!\\b(?:stays?|staying|go|goes|going|left|leaving|boards?|boarded|boarding|sleeps?|remains?|be|is|are)\\s)\\b(?:with|me and|taking|bringing|plus)\\s+(?:my|our)\\s+';

  [
    ['wife', 'your wife'], ['husband', 'your husband'], ['partner', 'your partner'],
    ['spouse', 'your spouse'], ['girlfriend', 'your girlfriend'], ['boyfriend', 'your boyfriend'],
    ['fianc[eé]e?', 'your fiancé'], ['mom|mother', 'your mom'], ['dad|father', 'your dad'],
    ['parents', 'your parents', 2], ['sister', 'your sister'], ['brother', 'your brother'],
    ['best friend', 'your best friend'], ['friends', 'friends', 2], ['friend', 'a friend'],
    ['grandma|grandmother', 'your grandma'], ['grandpa|grandfather', 'your grandpa'], ['in-laws', 'your in-laws', 2],
  ].forEach((r) => {
    if (new RegExp(CTX + '(?:' + r[0] + ')\\b' + STOPV).test(l)
      || new RegExp(CTX + '[a-z-]+(?: [a-z-]+)?\\s*(?:,|and|&)\\s*(?:my|our)\\s+(?:' + r[0] + ')\\b' + STOPV).test(l)
      || new RegExp('\\bmy (?:' + r[0] + ') and i\\b').test(l)) {
      const nmm = r[2] ? null : raw.match(new RegExp('\\bmy (?:' + r[0] + '),? ([A-Z][a-z]{1,14})\\b', 'i'));
      let lab = r[1];
      if (nmm && /^[A-Z]/.test(nmm[1]) && okName(nmm[1], raw, petName)) {
        lab = nmm[1] + ' (' + r[1] + ')';
        named.push(nmm[1]);
      }
      who.push([lab, r[2] || 1]);
    }
  });

  const am = l.match(/\b(?:ages?|aged)\s+(\d{1,2}(?:\s*(?:,|and|&)\s*\d{1,2})*)/);
  if (am) ages = am[1].match(/\d{1,2}/g).map(Number);
  else {
    const yo = l.match(/\b\d{1,2}(?=\s*(?:yo\b|-?\s*years?[- ]old))/g);
    if (yo) ages = yo.map(Number);
  }

  const fk = l.match(/\b(?:with|taking|bringing|plus|and|me and)\s+(?:my |our |the )?(?:(\d|two|three|four|five|a|one)\s+)?(kids|kid|children|child|sons|son|daughters|daughter|boys|girls|toddler|baby)\b/)
    || l.match(/\b(?:we|i)\s+(?:have|got)\s+(?:(\d|two|three|four|five)\s+)?(kids|children)\b/);
  if (fk) {
    const nk = fk[1] ? (+fk[1] || NUMW[fk[1]] || 1) : 0;
    kids = nk || ages.length || (/s$|children/.test(fk[2]) ? 2 : 1);
    if (!nk && !ages.length && /s$|children/.test(fk[2])) guess = true;
  } else if (ages.length && /\b(kids?|sons?|daughters?|children|boys?|girls?)\b/.test(l)) {
    kids = ages.length;
  }

  const nm = [];
  let q;
  const nr = /\b(?:[Ww]ith|[Mm]e and)\s+([A-Z][a-z]{1,14})((?:\s*,\s*[A-Z][a-z]{1,14})*(?:,?\s+and\s+[A-Z][a-z]{1,14})?)/g;
  while ((q = nr.exec(raw))) {
    if (/\b(?:stays?|staying|go|goes|going|left|leaving|boards?|boarded|boarding|sleeps?|remains?|be|is|are)\s+$/i.test(raw.slice(Math.max(0, q.index - 14), q.index))) continue;
    [q[1]].concat((q[2] || '').match(/[A-Z][a-z]{1,14}/g) || []).forEach((x) => {
      if (okName(x, raw, petName) && nm.indexOf(x) < 0 && named.indexOf(x) < 0) nm.push(x);
    });
  }
  const nr2 = /\b([A-Z][a-z]{1,14}) and I\b/g;
  while ((q = nr2.exec(raw))) {
    if (okName(q[1], raw, petName) && nm.indexOf(q[1]) < 0) nm.push(q[1]);
  }

  const others = who.reduce((a, r) => a + r[1], 0) + nm.length + kids;
  let n;
  const fam = l.match(/\b(?:family|group|party) of (\d{1,2}|two|three|four|five|six|seven|eight|nine|ten)\b/);
  if (fam) {
    n = +fam[1] || NUMW[fam[1]];
    guess = false;
  } else if (others) {
    n = 1 + others;
  } else if (/\b(solo|by myself|on my own|alone|just me)\b/.test(l)) {
    n = 1;
  } else if (/\b(we|we're|we are|our|us)\b/.test(l)) {
    n = 2;
    guess = true;
  } else {
    n = 1;
  }

  const labels = ['You'].concat(who.map((r) => r[0]), nm);
  if (kids) labels.push(kids === 1 ? '1 kid' + (ages[0] != null ? ' (' + ages[0] + ')' : '') : kids + ' kids' + (ages.length ? ' (' + ages.join(' and ') + ')' : ''));
  return { n, labels, kids, ages, guess };
}

export function partyCount(p) {
  let n = 0;
  p.forEach((x) => {
    const m = x.match(/^(\d+) kids?/);
    n += m ? +m[1] : /parents|friends|in-laws/.test(x) ? 2 : 1;
  });
  return n;
}
