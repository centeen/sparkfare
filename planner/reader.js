import { S, D, getToday, norm, wantsFlights } from './state.js';
import {
  AIR, UD, NEAR, FOREIGN, GAZ, STATES, DOMS, MONTHS, nice, overWater,
} from './places.js';
import { readParty } from './people.js';
import { W, sel } from './topics.js';

export const NUMW = {
  one: 1, a: 1, two: 2, three: 3, four: 4, five: 5, six: 6,
  seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, fourteen: 14,
};

export const MRX = '(january|february|march|april|may|june|july|august|september|sept|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|oct|nov|dec)';
export const REL = '(sister|brother|mom|dad|parents|neighbou?rs?|friend|cousin|daughter|son|aunt|uncle|grandma|grandpa|in-laws)';
export const VERB = '(?:feeds|is feeding|will feed|feeding|walks|is walking|will walk|watches|is watching|will watch|takes|is taking|will take|has|is keeping|keeps|checks on|looks after|is looking after)';

export const ANIMALS = [
  ['dog', 'dogs?|pupp(?:y|ies)|doodles?|pups?|retrievers?|beagles?|poodles?|terriers?|huskies|husky'],
  ['cat', 'cats?|kittens?|kitty'],
  ['bird', 'birds?|parrots?|parakeets?|budgies?|cockatiels?|cockatoos?|canar(?:y|ies)|lovebirds?'],
  ['fish', 'fish|goldfish|bettas?|aquarium|fish tank'],
  ['rabbit', 'rabbits?|bunn(?:y|ies)'],
  ['guinea pig', 'guinea pigs?'],
  ['hamster', 'hamsters?|gerbils?'],
  ['ferret', 'ferrets?'],
  ['chinchilla', 'chinchillas?'],
  ['hedgehog', 'hedgehogs?'],
  ['turtle', 'turtles?|tortoises?'],
  ['iguana', 'iguanas?'],
  ['lizard', 'lizards?|geckos?|bearded dragons?|chameleons?'],
  ['snake', 'snakes?|ball pythons?|corn snakes?'],
  ['frog', 'frogs?|axolotls?'],
  ['tarantula', 'tarantulas?|hermit crabs?'],
  ['chicken', 'chickens?|hens|coop'],
  ['goat', 'goats?'],
  ['horse', 'horses?|pon(?:y|ies)'],
  ['pig', 'pigs?|piglets?'],
];

export const EXOTIC = ['bird', 'fish', 'turtle', 'iguana', 'lizard', 'snake', 'frog', 'tarantula', 'hamster', 'guinea pig', 'rabbit', 'ferret', 'chinchilla', 'hedgehog'];
export const FARM = ['chicken', 'goat', 'horse', 'pig'];

export const EXTRA = [
  { k: 'bags', re: /\b(suitcases?|luggage|checked bags?|big bags?|overweight)\b/, lab: 'suitcases' },
  { k: 'sump', re: /\bsump\b/, lab: 'sump pump' },
  { k: 'pipes', re: /\b(pipes?|freez\w*)\b/, lab: 'pipes' },
  { k: 'rx', re: /\b(prescriptions?|medications?|refills?)\b/, lab: 'prescriptions' },
  { k: 'pool', re: /\bpool\b/, lab: 'pool' },
  { k: 'mow', re: /\b(mow|mowing|lawn)\b/, lab: 'lawn' },
  { k: 'pkg', re: /\b(packages?|amazon|deliveries)\b/, lab: 'packages' },
  { k: 'hoa', re: /\bhoa\b/, lab: 'HOA' },
  { k: 'ac', re: /\b(ac|a\/c|air conditioning)\b/, lab: 'AC' },
];

export function mIdx(w) {
  w = w.toLowerCase();
  if (w === 'sept') return 8;
  for (let i = 0; i < 12; i++) {
    if (w === MONTHS[i].toLowerCase() || w === MONTHS[i].slice(0, 3).toLowerCase()) return i;
  }
  return -1;
}

export function futureDate(mi, d) {
  const today = getToday();
  const y = today.getUTCFullYear();
  let L = D(y, mi, d);
  if (L < today) L = D(y + 1, mi, d);
  return L;
}

export function homeCtx(l, i) {
  const pre = l.slice(Math.max(0, i - 22), i);
  return /\b(live|lives|living|based|from|out of|home is)\s+(in\s+)?$/.test(pre);
}

export function petHelper(sN) {
  let m;
  if ((m = sN.match(new RegExp('\\b(?:[Mm]y|[Oo]ur)\\s+' + REL + '\\s+([A-Z][a-z]+)\\s+' + VERB + '\\b')))) return m[2];
  if ((m = sN.match(new RegExp('\\b(?:[Mm]y|[Oo]ur)\\s+' + REL + "(?:'s)?\\s+" + VERB + '\\b')))) return 'your ' + m[1];
  if ((m = sN.match(new RegExp('\\b(?:stays?|staying|goes|going|will stay|will be)\\s+with\\s+(?:[Mm]y|[Oo]ur)\\s+' + REL + '(?:\\s+([A-Z][a-z]+))?')))) return m[2] || ('your ' + m[1]);
  if ((m = sN.match(/\b(?:stays?|staying|goes|going|will stay|will be)\s+with\s+(the\s+[a-z]+(?:'s)?(?:\s+[a-z]+)?)/))) return m[1];
  if ((m = sN.match(/\b(?:stays?|staying|goes|going|will stay|will be)\s+with\s+([A-Z][a-z]+)/))) return m[1];
  if ((m = sN.match(/\b(?:dog|cat|puppy|kitten|pets?)(?:\s+[A-Z][a-z]+)?\s+(?:is\s+)?with\s+([A-Z][a-z]+)/))) return m[1];
  if ((m = sN.match(new RegExp('\\b(?:with|by)\\s+(?:[Mm]y|[Oo]ur)\\s+' + REL + '\\b')))) return 'your ' + m[1];
  if ((m = sN.match(new RegExp('\\b([A-Z][a-z]+)\\s+' + VERB + '\\s+(?:her|him|them|the (?:dog|cat))\\b')))
    && !/^(She|He|They|It|We|Our|My|Who|Nobody)$/.test(m[1])) return m[1];
  return null;
}

export function readWords(s) {
  const sN = norm(s);
  const l = sN.toLowerCase();
  const today = getToday();
  let m;

  const CARE = /\b(sitter|sitting|boarding|kennel|feeds?|feeding|walks?|walking|stays? with|staying with|looks? after|looking after|takes? care|vet|litter|leash|named|called)\b/;
  const COMMON = ['dog', 'cat'];
  const noPets = /\bno (?:pets?|animals?|dogs?|cats?)\b/.test(l);
  const kinds = [];

  ANIMALS.forEach((a) => {
    if (noPets || kinds.indexOf(a[0]) >= 0) return;
    const re = new RegExp('\\b(?:' + a[1] + ')\\b', 'g');
    let mm;
    let ok = false;
    while ((mm = re.exec(l)) && !ok) {
      const near = l.slice(Math.max(0, mm.index - 45), mm.index + mm[0].length + 45);
      const pre = l.slice(Math.max(0, mm.index - 28), mm.index);
      const post = l.slice(mm.index + mm[0].length, mm.index + mm[0].length + 14);
      if (/\b(our|my|his|her|their)\s+(?:\S+\s+){0,2}$/.test(pre) || /^\s*\(/.test(post) || /\((?:the\s+|our\s+|my\s+)?$/.test(pre) || CARE.test(near)) ok = true;
      else if (COMMON.indexOf(a[0]) >= 0 && !/^\s*(cafes?|island|bay|beach|market|show|park|friendly)\b/.test(post)) ok = true;
    }
    if (ok) kinds.push(a[0]);
  });

  if (kinds.length) {
    S.w.pet = true;
    S.pet.kind = kinds.length > 1 ? 'pet' : kinds[0];
    S.pet.kinds = kinds;
  } else if (!noPets && (/\b(our|my)\s+(pets?|animals?)\b/.test(l) || /\bpets?\b[^.]{0,40}\b(sitter|boarding|kennel|feed)/.test(l))) {
    S.w.pet = true;
    S.pet.kind = 'pet';
  }

  const nm = sN.match(new RegExp('\\b(?:' + ANIMALS.map((a) => a[1]).join('|') + ')\\s*,?\\s+(?:named\\s+|called\\s+)?([A-Z][a-z]+)'))
    || sN.match(/\b([A-Z][a-z]+)\s*\((?:the\s+|our\s+|my\s+)?(?:dog|cat)/);
  if (nm && !/^(Stays|Is|With|And|The|Goes|Will|Has|Needs)$/.test(nm[1])) S.pet.name = nm[1];

  const ph = S.w.pet ? petHelper(sN) : null;
  if (ph) {
    S.pet.who = 'known';
    S.pet.helper = ph;
  }
  if (S.w.pet && !S.pet.who && /\b(boarding|kennel)\b/.test(l) && !/\b(may|might|maybe|not sure|hate|hates|upsets?)\b/.test(l)) S.pet.who = 'board';
  if (S.w.pet && !S.pet.who && /\b(sitter|rover)\b/.test(l) && !/\b(may|might|maybe|not sure|booked|unavailable|can'?t|cannot|away)\b/.test(l)) S.pet.who = 'paid';

  if (/\b(house|pipes?|alarm|break.?ins?|burglar|empty|sump)\b/.test(l) || (/\bhome\b/.test(l) && !/\b(stays?|stay|staying|at) home\b/.test(l))) S.w.house = true;
  if (/\b(nobody|no one)\b/.test(l) && S.w.house) S.house.alone = true;
  if (S.w.house && !S.house.who && !(ph && /neighbo/.test(ph)) && !/neighbou?r'?s\s+(kid|teen|teenager|son|daughter|boy|girl)/.test(l) && !/\b(nobody|no one|moved)\b/.test(l)) {
    m = sN.match(/\b(?:[Oo]ur|[Mm]y|[Tt]he)\s+neighbou?rs?(?:\s+([A-Z][a-z]+))?/);
    if (m) {
      S.house.who = 'known';
      S.house.helper = m[1] || 'your neighbor';
    }
  }

  if (/\b(mail|packages?|amazon|deliver)/.test(l)) S.w.mail = true;
  if (/\b(plants?|garden|lawn|yard|mow)/.test(l)) S.w.plants = true;
  if (/\b(lawn|mow|yard)/.test(l)) S.lawn = true;
  if (/\b(money|budget|cash|card|afford|exchange|bank)\b/.test(l)) S.w.money = true;
  if (/\b(passports?|visa|entry)\b/.test(l)) S.w.papers = true;
  if (/\b(phone|data|sim|roaming)\b/.test(l)) S.w.phone = true;
  if (/\b(flights?|fares?|airfare)\b/.test(l)) S.w.flights = true;
  if (/\b(parking|airport|ride)\b/.test(l)) S.w.getting = true;

  if (/\b(driv(e|ing)|road ?trip|car)\b/.test(l)) S.mode = 'car';
  else if (/\b(cruise|boat|ferry)\b/.test(l)) S.mode = 'boat';
  else if (/\b(train|bus|amtrak)\b/.test(l)) S.mode = 'bus';
  else if (/\b(fly|flying|flight|plane)\b/.test(l)) S.mode = 'plane';

  const occ = l.match(/\b(honeymoon|anniversary|birthday|wedding|reunion|babymoon|girls' trip|guys' trip|family visit|visiting (?:my |our )?(?:family|parents|mom|dad|grandma|grandparents|kids))\b/);
  if (occ) S.occ = occ[1].replace(/^visiting (my |our )?/, 'visit to your ').replace('family visit', 'visit to family');

  let found = [];
  function fnd(k, n, ab, cp) {
    const re = new RegExp('\\b' + k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'g');
    let mm;
    while ((mm = re.exec(l))) {
      if (!homeCtx(l, mm.index) && (!cp || /[A-Z]/.test(sN.charAt(mm.index)))) {
        found.push({ i: mm.index, e: mm.index + mm[0].length, n, ab });
        break;
      }
    }
  }
  UD.forEach((d) => fnd(norm(d.c.toLowerCase()), d.c, true));
  Object.keys(NEAR).forEach((k) => fnd(norm(k), nice(norm(k)), true));
  FOREIGN.forEach((k) => {
    if (k === 'turkey') return;
    fnd(k, /abroad|overseas|europe/.test(k) ? null : nice(k), true);
  });
  DOMS.forEach((k) => fnd(k, nice(k), false));
  GAZ.forEach((g) => fnd(norm(g[0]), g[1], true, g[2]));

  found.sort((a, b) => a.i - b.i || (b.e - b.i) - (a.e - a.i));
  found = found.filter((f, k) => !found.slice(0, k).some((g) => f.i < g.e && f.e > g.i));
  if (found.some((f) => f.n && STATES.indexOf(f.n.toLowerCase()) < 0)) {
    found = found.filter((f) => !f.n || STATES.indexOf(f.n.toLowerCase()) < 0);
  }
  const named = [];
  found.forEach((f) => {
    if (f.n && named.indexOf(f.n) < 0) named.push(f.n);
  });
  if (found.length) {
    const p = found.filter((f) => f.n)[0] || found[0];
    if (p.n) S.where = p.n;
    S.abroad = p.ab;
    S.stops = named.slice(0, 2);
  }

  if (!S.where) {
    const STOPW = /^(I|We|My|Our|The|A|An|It|He|She|They|Me|Us|January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|Christmas|Thanksgiving|Easter|New|Next|This|Spring|Summer|Fall|Autumn|Winter|Mom|Dad|Grandma|Grandpa|Pepper|Ana)$/;
    const PL = "[A-Z][\\p{L}'’.-]+";
    const re = new RegExp('\\b(?:to|in|visit|visiting|explore|exploring|around|see|seeing)\\s+(' + PL + '(?:\\s+(?:' + PL + '|de|del|da|di|la|el|le|do|dos))*)(?:\\s+and\\s+(' + PL + '(?:\\s+' + PL + ')*))?', 'gu');
    let fm;
    while ((fm = re.exec(sN))) {
      const nm1 = fm[1].split(/\s+/).filter((x, i) => (i === 0 ? !STOPW.test(x) : true)).join(' ');
      if (!nm1 || STOPW.test(nm1.split(' ')[0])) continue;
      S.where = nm1;
      S.stops = fm[2] && !STOPW.test(fm[2]) ? [nm1, fm[2]] : [nm1];
      S.guessWhere = 1;
      break;
    }
  }
  if (/\b(abroad|overseas|international)\b/.test(l)) S.abroad = true;

  const AL = {
    philly: 'PHL', nyc: 'JFK', 'new york': 'JFK', manhattan: 'JFK', brooklyn: 'JFK',
    dc: 'IAD', 'd.c.': 'IAD', vegas: 'LAS', la: 'LAX', sf: 'SFO', 'bay area': 'SFO',
    jersey: 'EWR', 'new jersey': 'EWR', minneapolis: 'MSP', 'twin cities': 'MSP',
    'fort lauderdale': 'FLL', 'south florida': 'MIA',
  };
  const fa = l.match(/\b(?:from|live in|based in|out of)\s+([a-z .]+)/);
  if (fa) {
    Object.keys(AL).forEach((k) => { if (fa[1].indexOf(k) === 0) S.home = AL[k]; });
    AIR.forEach((a) => { if (fa[1].indexOf(a[0].toLowerCase()) === 0 || fa[1].indexOf(a[1].toLowerCase()) === 0) S.home = a[0]; });
  }

  const rx = new RegExp('\\b' + MRX + '\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?\\s*(?:-|\u2013|to|until|till|through|thru)\\s*(?:' + MRX + '\\.?\\s+)?(\\d{1,2})(?:st|nd|rd|th)?\\b');
  const rx2 = new RegExp('\\b(\\d{1,2})(?:st|nd|rd|th)?\\s*(?:-|\u2013|to|until|through)\\s*(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?' + MRX + '\\b');
  let r = l.match(rx);
  let done = false;
  if (r) {
    const m1 = mIdx(r[1]);
    const d1 = +r[2];
    const m2 = r[3] ? mIdx(r[3]) : m1;
    const d2 = +r[4];
    const L = futureDate(m1, d1);
    let B = D(L.getUTCFullYear(), m2, d2);
    if (B <= L) B = D(L.getUTCFullYear() + 1, m2, d2);
    S.leave = L;
    S.nights = Math.round((B - L) / 864e5);
    S.month = null;
    done = true;
  } else if ((r = l.match(rx2))) {
    const mm2 = mIdx(r[3]);
    const L3 = futureDate(mm2, +r[1]);
    const B3 = D(L3.getUTCFullYear(), mm2, +r[2]);
    if (B3 > L3) {
      S.leave = L3;
      S.nights = Math.round((B3 - L3) / 864e5);
      S.month = null;
      done = true;
    }
  }

  if (!done) {
    let mi = -1;
    let best = 1e9;
    MONTHS.forEach((M, i) => {
      const re = new RegExp('\\b(' + M.toLowerCase() + '|' + M.slice(0, 3).toLowerCase() + (i === 8 ? '|sept' : '') + ')\\b', 'g');
      let q;
      while ((q = re.exec(l))) {
        const pre = l.slice(Math.max(0, q.index - 12), q.index);
        if ((q[1] === 'may' || q[1] === 'mar') && !/\b(in|for|this|next|early|late|mid|until|through|of|by|around|from|during)\s+$/.test(pre) && !/^(may|mar)\s+\d/.test(l.slice(q.index))) continue;
        if (q.index < best) { best = q.index; mi = i; }
        break;
      }
    });
    if (mi < 0 && /\bnext month\b/.test(l)) mi = (today.getUTCMonth() + 1) % 12;
    if (mi < 0 && /spring break/.test(l)) mi = 2;
    const rw = l.match(/\bin (\d+|a|one|two|three|four|five|six|seven|eight) (weeks?|days?)\b/);
    if (rw && !S.leave) {
      const nn = +rw[1] || NUMW[rw[1]] || 1;
      S.leave = new Date(today.getTime() + nn * (/^w/.test(rw[2]) ? 7 : 1) * 864e5);
      mi = -2;
    }
    if (/\b(this|next) weekend\b/.test(l) && !S.leave) {
      const dd = today.getUTCDay();
      const sat = (6 - dd + 7) % 7 || 7;
      S.leave = new Date(today.getTime() + (sat + (/next weekend/.test(l) ? 7 : 0) - 1) * 864e5);
      if (!S.nights) S.nights = 2;
      mi = -2;
    }
    if (mi < 0 && /christmas/.test(l)) mi = 11;
    if (mi < 0 && /thanksgiving/.test(l)) mi = 10;
    if (mi < 0 && /summer/.test(l)) mi = 6;
    if (mi < 0 && /spring/.test(l)) mi = 3;
    if (mi >= 0 && !S.leave) {
      S.month = mi;
      const m3 = l.match(new RegExp('\\b(?:' + MONTHS[mi].toLowerCase() + '|' + MONTHS[mi].slice(0, 3).toLowerCase() + ')\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b'));
      if (m3) S.leave = futureDate(mi, +m3[1]);
    }
    const n2 = l.match(/\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten|twelve|fourteen|a)\s*(nights?|days?|weeks?)\b/);
    if (n2) S.nights = (+n2[1] || NUMW[n2[1]] || 1) * (/^w/.test(n2[2]) ? 7 : 1);
    if (!S.nights && /long weekend/.test(l)) S.nights = 3;
  }

  if (!S.trav) {
    const pty = readParty(sN, l, S.pet && S.pet.name);
    S.trav = pty.n;
    S.party = pty.labels;
    S.kidAges = pty.ages;
    S.travGuess = pty.guess;
    if (pty.kids) {
      S.kids = true;
      S.nKids = pty.kids;
    }
  }

  S.extras = [];
  EXTRA.forEach((x) => { if (x.re.test(l)) S.extras.push(x.k); });
  if (/\b(rent|renting|apartment|condo|landlord|lobby)\b/.test(l)) S.renter = true;
  if (/\b(mow|mowing|lawn|yard)\b/.test(l)) { S.lawn = true; S.w.plants = true; }
  if (/\b(kids?|children|son|daughter|family of)\b/.test(l)) S.kids = true;
  if (/\b(kids?|children)\b/.test(l)) S.kids = true;
  if (/\b(?:with|visit|visiting|see|seeing|at|to)\s+(?:[a-z]+'s\s+|my\s+|our\s+|the\s+)?(?:family|parents|mom|dad|grandma|grandpa|grandparents|cousins?|in-laws|relatives|grandkids)\b/.test(l)) S.family = true;
  if (S.w.pet && /\b(stomach|diet|allerg\w*)\b/.test(l)) S.pet.diet = true;
  if (S.w.pet && /\b(our|my|the) (usual |regular )?(pet[- ]?)?sitter\b/.test(l) && !S.pet.who) S.pet.who = 'usual';

  // v13 Travel Pass extensions (lines 1979-1988)
  const lv = norm(s || '').toLowerCase();
  if (/\b(pool|hot tub|jacuzzi|spa tub)\b/.test(lv)) S.w.pool = true;
  if (/\b(alarm|security|cameras?|ring doorbell|break-?ins?|burglar|burglary|safe while)\b/.test(lv)) S.w.security = true;
  if (/\b(driveway|garage)\b|\b(my|our|the) car\b.{0,25}\b(home|stays|staying|parked)\b/.test(lv)) S.w.car = true;
  if (/\b(visa|visas|entry rules|entry requirements|etias|esta|e-visa|evisa)\b/.test(lv)) S.w.visa = true;
  if (/\b(parking|park at|airport ride|ride to the airport|uber|lyft|taxi)\b/.test(lv)) S.w.getting = true;
  if (/\b(phone|esim|e-sim|sim card|data plan|roaming)\b/.test(lv)) S.w.phone = true;
  if (/\b(money|cash|card|bank|currency|bills)\b/.test(lv)) S.w.money = true;
  if (/\b(passport|passports)\b/.test(lv)) S.w.papers = true;
}

export function finishPlanState(hasText) {
  S.said = {};
  Object.keys(S.w).forEach((k) => {
    if (S.w[k] && !(S.ansW || {})[k]) S.said[k] = 1;
  });
  if (S.mode && overWater(S) && S.mode !== 'plane' && S.mode !== 'boat') S.mode = null;
  S.named = sel();
  S.ask = {};
  sel().forEach((i) => { S.ask[i] = true; });
  if (!Object.keys(S.ask).length) S.ask.house = true;
  if (!W.some((w) => S.w[w.id]) && hasText) S.w.mail = true;
  S.w.house = true;
  if (S.mode || S.w.flights) S.w.getting = true;
  if (S.abroad == null && (S.w.papers || S.w.phone || S.w.flights)) S.abroad = true;
  if (S.abroad && !S.w.papers) S.w.papers = true;
  if (S.abroad) S.ask.papers = true;
  Object.keys(S.ch).forEach((k) => {
    if (k === 'flights' ? !wantsFlights() : !S.w[k]) {
      delete S.ch[k];
      if (S.userCh) delete S.userCh[k];
    }
  });
  if (S.pet.who && !S.ch.pet) S.ch.pet = S.pet.who;
  if (S.pet.helper && !S.helper.pet) S.helper.pet = S.pet.helper;
  if (S.house.who && !S.ch.house) S.ch.house = S.house.who;
  if (S.house.helper && !S.helper.house) S.helper.house = S.house.helper;
  if (!S.where) S.edit = 'where';
  S.made = true;
}
