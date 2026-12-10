import { esc, norm, cap, hash } from './state.js';
import { POLICE_CHECKS, findPoliceCheck, toPlannerProgram } from './police-checks.js';
import placesData from './places.json' with { type: 'json' };

export const PLACES = placesData;
export const ORIGINS = placesData.origins;
export const AIR = placesData.origins.filter((o) => o.us).map((o) => [o.code, o.city]);
export const STATES = placesData.domestic.states;
export const ABROAD_PLACES = placesData.abroad;
export const DOMESTIC_PLACES = placesData.domestic.places;

// Derived views for legacy module compatibility (people.js, booking.js) — sourced from places.json.
export const GAZ = placesData.abroad.map((p) => [p.key, p.name, p.cap ? 1 : 0]);
export const CODES = Object.fromEntries(
  Object.entries(placesData.codes).map(([c, entry]) => [c, [entry.name, entry.abroad ? 1 : 0]])
);

export const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export const MODES = [['plane', 'Plane', 'plane'], ['car', 'Car', 'car'], ['bus', 'Train or bus', 'bus'], ['boat', 'Boat', 'boat']];
export const LAND = ['canada', 'toronto', 'montreal', 'vancouver', 'quebec', 'mexico', 'tulum', 'oaxaca', 'cancun', 'playa del carmen', 'puerto vallarta', 'cabo', 'guadalajara', 'tijuana'];

export const COLD = ['BOS', 'JFK', 'EWR', 'PHL', 'BWI', 'IAD', 'ORD', 'DTW', 'MSP', 'DEN'];
export const HOT = ['PHX', 'LAS', 'AUS', 'IAH', 'DFW', 'MIA', 'FLL'];
export const STORM = ['EWR', 'JFK', 'PHL', 'BWI', 'IAD', 'BOS', 'MIA', 'FLL', 'IAH', 'CLT', 'ATL'];

// Legacy, unsourced (no official page, no checked date). Kept only until T3.4 research replaces them; polFind no longer returns them.
export const POL = [
  { k: ['san diego'], c: 'San Diego, CA', d: 'Periodic checks of the outside of your home: windows, doors and damage.', lim: ['Runs as available', 'Not for vacant homes, homes for sale or long-term absences', "Send the city's form about 2 weeks before you go"], lead: 14, nolong: 1 },
  { k: ['salem'], c: 'Salem, OR', d: 'Free visual checks of your home by trained police volunteers.', lim: ['City residents only', 'Up to 4 weeks, twice a year', 'Send the enrollment form to the volunteer coordinator'], max: 28 },
  { k: ['scottsdale'], c: 'Scottsdale, AZ', d: "Officers drive by to check your home while you're away.", lim: ['Ask 48 to 72 hours ahead', 'The city says some details may be released under Arizona public records law'], lead: 3 },
  { k: ['takoma park'], c: 'Takoma Park, MD', d: "An officer looks in once a day while you're away.", lim: ['City residents', 'Away 4 to 30 days', 'Call the police dispatcher or apply online'], min: 4, max: 30 },
  { k: ['deer park'], c: 'Deer Park, TX', d: 'A police employee checks your home.', lim: ['Away at least 3 days', 'Apply in person with photo ID'], min: 3 },
  { k: ['fullerton'], c: 'Fullerton, CA', d: 'Vacation checks for homes inside city limits.', lim: ['City residents only', 'Covers only the days nobody is home'] },
  { k: ['palm desert'], c: 'Palm Desert, CA', d: 'Home checks by Citizens on Patrol volunteers.', lim: ['City residents'] },
  { k: ['hermosa beach'], c: 'Hermosa Beach, CA', d: 'Outside checks by police or police volunteers.', lim: ['Sign up on the police house-check page'] },
  { k: ['weare'], c: 'Weare, NH', d: "Officers make random checks until you're back.", lim: ['Fill out the vacant property check form'] },
];

export const INFO = {
  'costa rica': ['Costa Rican colón; US dollars are widely taken', 'Same plugs as the US (A/B)', 'Spanish', 'Hot and humid; rainy season runs roughly May to November', 'beach'],
  cancun: ['Mexican peso; many places take US dollars', 'Same plugs as the US (A/B)', 'Spanish', 'Hot and sunny most of the year', 'beach'],
  'cancún': 0, tulum: 0, 'playa del carmen': 0,
  oaxaca: ['Mexican peso', 'Same plugs as the US (A/B)', 'Spanish', 'Warm days, cool nights', 'city'],
  'mexico city': 0, 'puerto vallarta': 0, cabo: 0,
  bahamas: ['Bahamian dollar, worth the same as the US dollar; both are used', 'Same plugs as the US (A/B)', 'English', 'Warm year-round', 'beach'],
  toronto: ['Canadian dollar', 'Same plugs as the US (A/B)', 'English', 'Cold and snowy in winter', 'cold'],
  montreal: ['Canadian dollar', 'Same plugs as the US (A/B)', 'French and English', 'Cold and snowy in winter', 'cold'],
  vancouver: ['Canadian dollar', 'Same plugs as the US (A/B)', 'English', 'Mild and rainy in winter', 'city'],
  lisbon: ['Euro', 'You need an adapter (type F, 230V)', 'Portuguese', 'Mild, sunny spring and fall', 'city'],
  porto: 0,
  athens: ['Euro', 'You need an adapter (type C/F, 230V)', 'Greek', 'Hot summers, mild winters', 'city'],
  tokyo: ['Japanese yen; carry some cash', 'Same plug shape as the US (A/B), 100V', 'Japanese', 'Hot, humid summers; cool winters', 'city'],
  'kraków': ['Polish złoty', 'You need an adapter (type C/E, 230V)', 'Polish', 'Cold winters', 'city'],
  krakow: 0,
  marrakech: ['Moroccan dirham; carry cash', 'You need an adapter (type C/E, 230V)', 'Arabic and French', 'Hot days, cool nights', 'city'],
  cusco: ['Peruvian sol', 'Adapter may be needed (type A/C, 220V)', 'Spanish', 'High altitude; take it easy the first day', 'city'],
  taipei: ['New Taiwan dollar', 'Same plugs as the US (A/B)', 'Mandarin', 'Hot, humid summers', 'city'],
  'bogotá': ['Colombian peso', 'Same plugs as the US (A/B)', 'Spanish', 'Mild days and cool nights; it sits high up, so pack layers', 'city'],
  bogota: 0,
  'cape town': ['South African rand', 'You need an adapter (type M/N, 230V)', 'English and others', 'Seasons are flipped: summer is Dec to Feb', 'city'],
};

export const SPANISH = [
  'bogotá', 'bogota', 'costa rica', 'cancun', 'cancún', 'tulum', 'playa del carmen', 'oaxaca',
  'mexico city', 'cusco', 'puerto vallarta', 'cabo', 'madrid', 'barcelona', 'lima', 'bogota',
  'medellin', 'cartagena', 'buenos aires',
];

export const GUIDES = {
  lisbon: 'lisbon-portugal', marrakech: 'marrakech-morocco', tulum: 'tulum-mexico', prague: 'prague-czechia',
  bali: 'bali-indonesia', budapest: 'budapest-hungary', athens: 'athens-greece', cusco: 'cusco-peru',
  'machu picchu': 'cusco-peru', petra: 'petra-jordan', sydney: 'sydney-australia', krakow: 'krakow-poland',
  madrid: 'madrid-spain', tokyo: 'tokyo-japan', amalfi: 'amalfi-coast-italy', bogota: 'bogota-colombia',
  cappadocia: 'cappadocia-turkey', 'rio de janeiro': 'rio-de-janeiro-brazil', dubrovnik: 'dubrovnik-croatia',
  'da nang': 'da-nang-vietnam', muscat: 'muscat-oman', 'buenos aires': 'buenos-aires-argentina',
  mallorca: 'mallorca-spain', luxor: 'luxor-egypt',
};

export const CTRY = [
  ['Japan', 'japan', ['japan', 'tokyo', 'kyoto', 'osaka', 'hokkaido', 'okinawa', 'hiroshima']],
  ['United Kingdom', 'united-kingdom', ['united kingdom', 'england', 'scotland', 'wales', 'london', 'edinburgh', 'manchester', 'glasgow', 'liverpool']],
  ['France', 'france', ['france', 'paris', 'nice', 'provence', 'lyon', 'bordeaux', 'marseille']],
  ['Italy', 'italy', ['italy', 'rome', 'amalfi', 'florence', 'venice', 'milan', 'tuscany', 'sicily', 'naples, italy']],
  ['Colombia', 'colombia', ['colombia', 'bogota', 'medellin', 'cartagena', 'cali']],
];

const ARTICLE_DISPLAY = {
  maldives: 'the Maldives',
  bahamas: 'the Bahamas',
  philippines: 'the Philippines',
  netherlands: 'the Netherlands',
  'dominican republic': 'the Dominican Republic',
  bogota: 'Bogotá',
  cancun: 'Cancún',
  krakow: 'Kraków',
  medellin: 'Medellín',
  algarve: 'the Algarve',
};

function normLow(s) {
  return norm(String(s || '')).toLowerCase().trim();
}

// Lookup indexes built once from places.json.
const DEST_INDEX = new Map();
for (const d of placesData.destinations) {
  const keys = [d.display, d.short, d.name, ...(d.aliases || [])];
  for (const k of keys) {
    const nk = normLow(k);
    if (nk && !DEST_INDEX.has(nk)) DEST_INDEX.set(nk, d);
  }
}

const ABROAD_INDEX = new Map();
for (const p of placesData.abroad) {
  const keys = [p.key, p.name, ...(p.aliases || [])];
  for (const k of keys) {
    const nk = normLow(k);
    if (nk && !ABROAD_INDEX.has(nk)) ABROAD_INDEX.set(nk, p);
  }
}

const DOMESTIC_INDEX = new Map();
for (const p of placesData.domestic.places) {
  const keys = [p.key, p.name, ...(p.aliases || [])];
  for (const k of keys) {
    const nk = normLow(k);
    if (nk && !DOMESTIC_INDEX.has(nk)) DOMESTIC_INDEX.set(nk, p);
  }
}

const STATE_SET = new Set(placesData.domestic.states.map(normLow));

export function nice(k) {
  const stripped = String(k || '').replace(/^(the|my) /, '');
  const nk = normLow(stripped);
  if (ARTICLE_DISPLAY[nk]) return ARTICLE_DISPLAY[nk];
  const dest = DEST_INDEX.get(nk);
  if (dest) return dest.name;
  const ab = ABROAD_INDEX.get(nk);
  if (ab && ab.name) return ab.name;
  const dom = DOMESTIC_INDEX.get(nk);
  if (dom) return dom.name;
  return cap(stripped);
}

export function airName(c) {
  if (!c) return '';
  const upper = String(c).toUpperCase();
  const match = placesData.origins.find((o) => o.code === upper);
  return match ? match.city : c;
}

export function airOpts(home) {
  return (home ? '' : '<option value="" selected disabled>Choose your airport</option>')
    + AIR.slice().sort((a, b) => a[1].localeCompare(b[1])).map((a) => '<option value="' + a[0] + '"' + (a[0] === home ? ' selected' : '') + '>' + a[1] + ' (' + a[0] + ')</option>').join('');
}

export function isUS(c) {
  const upper = String(c || '').toUpperCase();
  return placesData.origins.some((o) => o.code === upper && o.us);
}

export function knownCode(w) {
  const lw = normLow(w);
  if (!lw) return '';
  const dest = DEST_INDEX.get(lw);
  if (dest && dest.code) return dest.code;
  const codeMatch = Object.entries(placesData.codes).find(([, entry]) => normLow(entry.name) === lw);
  if (codeMatch) return codeMatch[0];
  const origMatch = placesData.origins.find((o) => normLow(o.city) === lw);
  return origMatch ? origMatch.code : '';
}

// Never invent fake 3-letter codes (Amendment 1 §7): return a real IATA code or the place name itself.
export function destCode(w) {
  const code = knownCode(w);
  if (code) return code;
  return String(w || 'Trip').trim() || 'Trip';
}

export function resolvePlace(query) {
  const raw = String(query || '').trim();
  const q = normLow(raw);
  if (!q) return null;

  if (/^[A-Z]{3}$/.test(raw) && placesData.codes[raw]) {
    const c = placesData.codes[raw];
    return {
      name: c.name,
      display: c.name,
      country: c.country || null,
      abroad: !!c.abroad,
      code: raw,
      isState: false,
      lower: false,
    };
  }

  const dest = DEST_INDEX.get(q);
  if (dest) {
    return {
      name: dest.name,
      display: dest.display,
      country: dest.country,
      abroad: !!dest.abroad,
      code: dest.code || null,
      isState: false,
      lower: false,
    };
  }

  const ab = ABROAD_INDEX.get(q);
  if (ab) {
    const name = ab.name || cap(ab.key);
    return {
      name,
      display: name,
      country: ab.country || null,
      abroad: true,
      code: knownCode(name) || null,
      isState: false,
      lower: false,
    };
  }

  const dom = DOMESTIC_INDEX.get(q);
  if (dom) {
    return {
      name: dom.name,
      display: dom.name,
      country: 'US',
      abroad: false,
      code: knownCode(dom.name) || null,
      isState: false,
      lower: !!dom.lower,
    };
  }

  if (STATE_SET.has(q)) {
    const name = cap(q);
    return {
      name,
      display: name,
      country: 'US',
      abroad: false,
      code: null,
      isState: true,
      lower: false,
    };
  }

  // Word-boundary fallback inside longer phrases (e.g. "trip to Lisbon, Portugal").
  for (const d of placesData.destinations) {
    const dk = normLow(d.display);
    if (dk.length > 3 && new RegExp('\\b' + dk.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b').test(q)) {
      return {
        name: d.name,
        display: d.display,
        country: d.country,
        abroad: !!d.abroad,
        code: d.code || null,
        isState: false,
        lower: false,
      };
    }
  }
  for (const p of placesData.abroad) {
    if (p.key.length > 3 && new RegExp('\\b' + p.key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b').test(q)) {
      const name = p.name || cap(p.key);
      return {
        name,
        display: name,
        country: p.country || null,
        abroad: true,
        code: knownCode(name) || null,
        isState: false,
        lower: false,
      };
    }
  }
  for (const p of placesData.domestic.places) {
    if (new RegExp('\\b' + p.key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b').test(q)) {
      return {
        name: p.name,
        display: p.name,
        country: 'US',
        abroad: false,
        code: knownCode(p.name) || null,
        isState: false,
        lower: !!p.lower,
      };
    }
  }
  for (const s of placesData.domestic.states) {
    if (new RegExp('\\b' + s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b').test(q)) {
      const name = cap(s);
      return {
        name,
        display: name,
        country: 'US',
        abroad: false,
        code: null,
        isState: true,
        lower: false,
      };
    }
  }

  return null;
}

export function resolveCountry(where, abroad) {
  if (!where) return null;
  if (abroad === false) return 'US';
  const hit = resolvePlace(where);
  return hit && hit.country ? hit.country : null;
}

export function overWater(state) {
  const w = norm((state.stops && state.stops.length ? state.stops.join(' ') : state.where) || '').toLowerCase();
  if (/hawaii|honolulu|maui|kauai|puerto rico/.test(w)) return true;
  if (!state.abroad) return false;
  if (!w) return false;
  return !LAND.some((k) => w.indexOf(k) >= 0);
}

export function modeOpts(state) {
  return overWater(state) ? MODES.filter((m) => m[0] === 'plane' || m[0] === 'boat') : MODES;
}

export function guessAbroad(v) {
  const hit = resolvePlace(v);
  return hit ? hit.abroad : null;
}

// Cities whose page the rule watcher is holding (set from the plan status route); a held row is not shown as current.
let heldPolice = [];
export function setHeldPolice(ids) { heldPolice = Array.isArray(ids) ? ids.filter((x) => typeof x === 'string') : []; }

export function polFind(v) {
  v = norm(v || '').toLowerCase().trim();
  if (!v) return null;
  // T3.3: a sourced row (official page, quote, as-of date) comes first; the older built-in cities below are used until T3.4 research replaces them.
  const sourced = findPoliceCheck(v, POLICE_CHECKS, heldPolice);
  if (sourced) return toPlannerProgram(sourced);
  // K9: the built-in POL rows have no official page or checked date, so they are not returned. A city is shown only from the
  // sourced table above; anything else is "Not in our list yet" (false).
  return false;
}

export function info(where) {
  const k = (where || '').toLowerCase();
  let v = INFO[k];
  if (v === 0) {
    const map = {
      'cancún': 'cancun', tulum: 'cancun', 'playa del carmen': 'cancun',
      'mexico city': 'oaxaca', 'puerto vallarta': 'cancun', cabo: 'cancun',
      porto: 'lisbon', krakow: 'kraków', bogota: 'bogotá',
    };
    v = INFO[map[k]];
  }
  return v || null;
}

export function guideFor(w) {
  w = norm(w || '').toLowerCase();
  const k = Object.keys(GUIDES).filter((x) => w.indexOf(x) >= 0)[0];
  return k ? GUIDES[k] : null;
}

export function countryFor(w) {
  w = norm(w || '').toLowerCase();
  if (/\buk\b/.test(w)) return CTRY[1];
  for (let i = 0; i < CTRY.length; i++) {
    if (CTRY[i][2].some((k) => w.indexOf(k) >= 0)) return CTRY[i];
  }
  return null;
}

// A Sparkfare destination (one of the 40 with fare data) for what the visitor typed, or null. Real data only: no estimates.
export function sparkfareDestination(where) {
  const hit = DEST_INDEX.get(normLow(where));
  return hit ? { display: hit.display, city: hit.short || hit.name, code: hit.code || '' } : null;
}

export function badge(verdict) {
  if (!verdict) return '';
  return verdict.kind === 'deal' ? '<span class="badge deal">Deal</span>' : '<span class="badge typ">Typical</span>';
}

const TILE_COLOURS = [
  ['var(--tp-gold-soft)', 'var(--tp-blue)'], ['var(--tp-gold)', 'var(--tp-alert)'], ['var(--tp-line)', 'var(--tp-muted)'],
  ['var(--tp-gold-soft)', 'var(--tp-navy)'], ['var(--tp-kid-av)', 'var(--tp-blue)'], ['var(--tp-line)', 'var(--tp-navy)'],
];

// A plain colour tile with the city name. It is not a photo and does not pretend to be one.
export function fareArt(city) {
  const hid = hash(city);
  const pal = TILE_COLOURS[hid % TILE_COLOURS.length];
  return '<svg viewBox="0 0 300 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true">'
    + '<defs><linearGradient id="g' + hid + '" x1="0" y1="0" x2="0" y2="1">'
    + '<stop offset="0" stop-color="' + pal[0] + '"/>'
    + '<stop offset="1" stop-color="' + pal[1] + '"/>'
    + '</linearGradient></defs>'
    + '<rect width="300" height="200" fill="url(#g' + hid + ')"/>'
    + '<text x="18" y="182" font-family="Space Grotesk,sans-serif" font-weight="700" font-size="26" fill="var(--tp-card)">' + esc(city) + '</text>'
    + '</svg>';
}
