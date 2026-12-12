import {
  S, D, iso, add, fmt, getToday, money, esc, ic, cap1,
  trip, petN, wl, wantsFlights, destLabel,
} from './state.js';
import {
  MONTHS,
  airName, airOpts, overWater, polFind, badge, resolveCountry, PLACES,
} from './places.js';
import { checkPassport, LEAVE_BY_RULES, stateDeptCountryUrl } from '../leave-by-rules.js';
import { wById } from './topics.js';
import { askBtn } from './ask.js';
import { linkBtn, resolveStepLink } from './steps.js';
import { GROUP_DISCLOSURE } from './plan-links.js';
import { routeFare, FARE_DISCLAIMER, LINK_DISCLOSURE } from './fares.js';
import { holidayMap, suggestBreaks, breaksIn, breakName } from './pto.js';

let _pto = 10;

export function getPto() {
  return _pto;
}

export function setPto(n) {
  _pto = Math.max(2, Math.min(25, n));
  return _pto;
}

// Holidays and breaks come from planner/pto.js (the browser copy of src/ptoCalendar.js); these are thin adapters
// that keep the Date-based shape the screens already use.
let _holKey = '';
let _hol = {};
export function holName(day) {
  const key = iso(getToday());
  if (key !== _holKey) {
    _holKey = key;
    _hol = holidayMap(iso(add(getToday(), -1)), iso(add(getToday(), 420)));
  }
  return _hol[typeof day === 'string' ? day : iso(day)] || '';
}

export function isOff(d) {
  return d.getUTCDay() === 0 || d.getUTCDay() === 6 || !!holName(d);
}

const toBreak = (w) => ({
  b: new Date(w.start + 'T00:00:00Z'), e: new Date(w.end + 'T00:00:00Z'), len: w.len, pto: w.ptoUsed, hol: w.holidays, r: w.ratio,
});

export function windows(N) {
  return suggestBreaks(iso(getToday()), N).map(toBreak);
}

export function windowsIn(m, N, want) {
  return breaksIn(iso(getToday()), m, N, want).map(toBreak);
}

export function wname(w) {
  return breakName({ holidays: w.hol, start: iso(w.b), end: iso(w.e) });
}

const resolveState = (state) => (state && typeof state === 'object' && !Array.isArray(state) ? state : S);

function tripOf(state) {
  const n = state.nights || 7;
  return { leave: state.leave, nights: n, back: state.leave ? add(state.leave, n) : null };
}

function crossesHolOf(state) {
  const t = tripOf(state);
  if (!t.leave) return state.month === 11 || state.month === 10;
  for (let d = new Date(t.leave); d <= t.back; d = add(d, 1)) {
    if (holName(d)) return true;
  }
  return false;
}

function petNOf(state) {
  if (state === S) return petN();
  const pet = state.pet || {};
  if (!pet.name && pet.kinds && pet.kinds.length > 1) return 'your animals';
  return pet.name || (pet.kind && pet.kind !== 'pet' ? 'the ' + pet.kind : 'your pet');
}

function wlOf(state) {
  if (state === S) return wl();
  return state.stops && state.stops.length > 1 ? state.stops.join(' and ') : (state.where || '');
}

function helperOfState(id, state) {
  return (((state.helper || {})[id]) || '').trim();
}

function resolveStateCountry(state) {
  if (!state || state.abroad === false) return state && state.abroad === false ? 'US' : null;
  if (state.country && /^[A-Z]{2}$/.test(String(state.country).trim().toUpperCase())) {
    return String(state.country).trim().toUpperCase();
  }
  const primaryStop = (state.stops && state.stops[0]) || state.where || '';
  return resolveCountry(state.where, true) || resolveCountry(primaryStop, true) || null;
}

function resolveStateCountryName(state, code) {
  if (code && PLACES && PLACES.countries && PLACES.countries[code]) return PLACES.countries[code];
  const primaryStop = (state && state.stops && state.stops[0]) || (state && state.where) || '';
  return primaryStop || 'your destination';
}

export function Q(id, stateArg) {
  const state = resolveState(stateArg);
  const ab = state.abroad;
  const m = state.mode;
  const hol = crossesHolOf(state);
  const N = state.nights || 7;
  const long = N > 30;
  const p = petNOf(state);
  const wh = wlOf(state) || 'your destination';

  // v13 overrides (lines 1964-1969)
  if (id === 'visa') {
    const tlv = state.home === 'TLV';
    const countryUrl = stateDeptCountryUrl(resolveStateCountry(state));
    const oLink = tlv ? null : ['Official entry rules', 'o', countryUrl];
    return {
      q: 'Visa or entry permit for ' + wh + '?',
      o: [
        ['need', 'I need to check', 'We add the official page to your list', 'Rules depend on your passport. Check the official government page.', oLink],
        ['checked', 'Already checked', 'Keep the official page handy', 'Rules change. Look again a month before you go.', oLink],
        ['applied', 'Applied, waiting', 'We remind you to look for it', 'Keep the approval with your passport.'],
      ],
    };
  }
  if (id === 'security') {
    return {
      q: 'Any home security to set up?',
      o: [
        ['alarm', 'We have an alarm or cameras', 'Tell the monitoring company your dates', "Tell them who has a key while you're away."],
        ['lights', 'Lights on timers', 'So the house looks lived-in', 'Two lamps on timers, in rooms you use in the evening.'],
        ['basic', 'Just lock up', 'Doors, windows, garage', 'It goes on your leaving-day list.'],
      ],
    };
  }
  if (id === 'pool') {
    return {
      q: 'Pool or hot tub: what needs doing before you go?',
      o: [
        ['self', "We'll clean it and set it ourselves", 'Clean or swap the filter, balance the water, set the pump timer', 'Do it a day or two before you leave. If the filter is worn, swap in a new one.', ['Pool and hot-tub filters', 'p', 'discountfilterstore']],
        ['service', 'Our pool service keeps coming', 'Tell them your dates', 'Ask them to keep their usual visits.'],
        ['someone', 'Someone I know checks it', "Added to your helper's page", 'We add pool checks to their page.'],
      ],
    };
  }
  if (id === 'car') {
    const drive = ['drive', 'It stays in the driveway', 'Ask someone to move it now and then', "A car that moves looks like someone's home."];
    const garage = ['garage', "It's in the garage", 'Garage door and opener', N >= 21 ? "Over 3 weeks, a battery maintainer helps it start when you're back." : 'Lock the garage and take the opener inside.'];
    const airport = ['airport', "It's coming to the airport", 'Compare airport parking', 'Check what each lot charges for your dates.', ['Airport parking', 'p', 'parking-access']];
    const rent = ['rent', 'Renting one when we land', 'Compare rental cars at your destination', "Bring your driver's license and the card you'll pay with. Check what the rental company asks for.", ['Rental cars', 'p', 'getrentacar', 'qeeq']];
    return {
      q: 'Any cars to sort for this trip?',
      o: m === 'plane' ? [rent, airport, drive, garage] : [drive, garage, airport],
    };
  }

  switch (id) {
    case 'pet':
      return {
        q: "Who's looking after " + p + '?',
        o: [
          ['known', 'Family or a friend', 'Care notes for them, and a way to see ' + p + ' from your phone', "We'll write up care notes for " + (helperOfState('pet', state) || 'them') + '. Send them in one tap.', ['Pet cameras', 'p', 'petcube'], 'page'],
          ['usual', 'Our usual sitter', "Check they're free, and see " + p + ' from your phone', "Ask early, especially around holidays. We'll write their care notes.", ['Pet cameras', 'p', 'petcube'], 'page'],
          ['paid', 'A new sitter', 'Find one near you', "Meet them first. Sparkfare doesn't vet sitters.", ['Pet sitters near you', 'f', 'search:pet-sitters']],
          ['board', 'Boarding', 'Overnight stays with a local host', hol ? 'Holiday weeks fill up. Line it up soon.' : 'Line it up a few weeks ahead.', ['Boarding on Rover', 'f', 'search:pet-sitters']],
          ['with', 'Coming with us', '', ab ? 'Pet entry rules can take weeks. Check them early.' : 'Pack food, meds and the leash.', ab ? ['Pet entry rules', 'o'] : null],
        ],
      };
    case 'house': {
      const opts = [
        ['police', 'Free police vacation check', 'Many cities check on empty homes for free', 'Ask your city police whether they offer one.', null, 'police'],
        ['known', 'Someone I know', 'A neighbor, friend or family', "We'll write up house notes for " + (helperOfState('house', state) || 'them') + '.', null, 'page'],
        ['find', 'Not sure yet', 'We\'ll put "find someone" on your list', "Ask a neighbor, friend or family first. If nobody can, look for a local house-sitter. Sparkfare doesn't vet them.", ['House-sitters near you', 'f', 'search:house-sitters']],
        ['check', 'Pay someone to check in', 'A local house-check service', "Meet or call them first. Sparkfare doesn't vet them."],
        ['paid', 'A house-sitter stays', 'Sitters who stay at your home', "Sparkfare doesn't vet sitters.", ['House-sitters near you', 'f', 'search:house-sitters']],
        ['nobody', state.renter ? "Nobody needed, it's an apartment" : 'Nobody, just lock up', N >= 14 ? 'For ' + N + ' nights, think about someone looking in' : "We'll give you a quick checklist for the day you leave", (N >= 14 ? 'The house will be empty for ' + N + ' nights. ' : '') + 'On the day: lock up, a lamp on a timer, heat or AC on low.'],
      ];
      return {
        q: 'Anyone checking on your place?',
        o: state.home === 'TLV' ? opts.filter((o) => o[0] !== 'police') : opts,
      };
    }
    case 'mail': {
      if (state.home === 'TLV') {
        return {
          q: 'What about the mail?',
          o: [
            ['hold', 'Hold it at the post office', 'Ask your post office about holding mail', 'It goes on your list for the week before.'],
            ['grab', 'Someone grabs it', "Added to your helper's page", "We'll add mail and packages to their page."],
          ],
        };
      }
      const mo = [
        ['hold', 'Hold it at the post office', long ? "Free, but holds stop at 30 days. You're away " + N + ' nights' : 'Free, up to 30 days', long ? 'Holds stop at 30 days. Start it as late as you can and ask someone to grab what comes after.' : 'It goes on your list for the week before.', ['USPS Hold Mail', 'o']],
        ['grab', 'Someone grabs it', "Added to your helper's page", "We'll add mail and packages to their page."],
      ];
      if (N >= 14) mo.unshift(['scan', 'Read it online while away', 'A virtual mailbox scans your letters', 'Set it up about three weeks before.', ['Mail scanning', 'p', 'us-global-mail']]);
      return { q: 'What about the mail?', o: mo };
    }
    case 'plants':
      return state.lawn
        ? {
          q: 'Who looks after the yard and plants?',
          o: [
            ['grab', 'Someone I know', 'Mowing and watering go on their page', "We'll add the yard and plants to their page."],
            ['self', "We'll do it before we go", 'Mow and water deeply the day before', 'Mow, water deeply, and group the pots out of direct sun.'],
          ],
        }
        : {
          q: 'Who waters the plants?',
          o: [
            ['grab', 'Someone I know', "Added to your helper's page", "We'll add the plants to their page."],
            ['self', "They'll manage", 'Easy self-watering tricks', 'Group them, water deeply, keep them out of direct sun.'],
          ],
        };
    case 'money':
      return ab
        ? {
          q: 'How will you pay abroad?',
          o: [
            ['wise', 'A card made for spending abroad', 'Check the fees and rate before you pick', 'Order it ahead so it arrives before you fly.', ['Wise', 'p', 'wise']],
            ['usual', 'My usual card', 'Check its fees for spending abroad', 'Telling your bank goes on your list.'],
          ],
        }
        : {
          q: "Money while you're away?",
          o: [['bills', 'Pay bills before I go', "Nothing due while you're out", 'It goes on your list for the week before.'], ['set', 'All set', '', '']],
        };
    case 'getting':
      if (!m) {
        return {
          q: 'How are you getting there?',
          o: [['m:plane', 'Flying', ''], ['m:car', 'Driving', ''], ['m:bus', 'Train or bus', ''], ['m:boat', 'Boat or cruise', '']]
            .filter((o) => !overWater(state) || o[0] === 'm:plane' || o[0] === 'm:boat'),
        };
      }
      if (m === 'car') {
        return {
          q: 'Is the car road-ready?',
          o: [
            ['ok', 'Yes, all good', '', 'Download offline maps before you go.'],
            ['chk', 'Needs a quick check', 'Tires, oil, wipers', 'It goes on your list for the week before.'],
          ],
        };
      }
      if (m === 'bus') {
        return {
          q: 'Train or bus tickets?',
          o: [
            ['ok', 'Got them', '', ''],
            ['need', 'Still need them', 'Add them to your list', 'It goes on your list for three weeks before.'],
          ],
        };
      }
      if (m === 'boat') {
        return {
          q: 'How are you getting to the port?',
          o: [
            ['park', 'Park at the port', 'Compare lots nearby', 'Line it up ahead on busy weeks.'],
            ['ride', 'Get a ride', 'Taxi, rideshare or a friend', ''],
          ],
        };
      }
      return {
        q: 'How are you getting to the airport?',
        o: [
          ['park', 'Park at the airport', 'Lots and prices near the airport', hol ? 'Lots fill up on holiday weeks. Line it up early.' : "Pick a lot that suits how long you're away.", ['Airport parking', 'p', 'parking-access']],
          ['ride', 'Taxi or rideshare', '', "We'll add a step to line up your ride."],
          ['drop', 'Someone drops me off', '', ''],
        ].concat(ab ? [['pick', 'And a ride waiting when I land', 'A driver meets you at arrivals', '', ['Welcome Pickups', 'p', 'welcome-pickups', 'gettransfer']]] : []),
      };
    case 'papers': {
      const countryUrl = stateDeptCountryUrl(resolveStateCountry(state));
      return ab
        ? {
          q: state.trav === 1 ? 'Is your passport good?' : 'Are the passports good?',
          o: state.home === 'TLV'
            ? [
              ['ok', 'Yes, all valid', 'Many countries want 6 months left on it', 'Check your destination\'s official entry rules.'],
              ['renew', 'One needs renewing', 'Renewals take weeks', 'Start now through your government passport office.'],
              ['unsure', 'Not sure', "We'll show you what to check", 'Look at the expiry date on each one, kids too.'],
            ]
            : [
              ['ok', 'Yes, all valid', 'Many countries want 6 months left on it', 'Worth a quick look at the entry rules.', ['Entry rules', 'o', countryUrl]],
              ['renew', 'One needs renewing', 'Renewals take weeks', 'Start now. The State Department has the forms.', ['Passport renewal', 'o', 'https://travel.state.gov/en/passports/apply/help/processing-time.html']],
              ['unsure', 'Not sure', "We'll show you what to check", 'Look at the expiry date on each one, kids too.'],
            ],
        }
        : {
          q: 'IDs for everyone?',
          o: [['ok', 'Yes', '', ''], ['kid', 'Kids need one too?', '', 'Check what your carrier needs for kids.']],
        };
    }
    case 'phone':
      return {
        q: 'Phone data abroad?',
        o: [
          ['esim', 'An eSIM', 'Data when you land. Needs a phone that takes eSIMs.', 'Install it before you fly.', ['Yesim eSIM', 'p', 'yesim']],
          ['wifi', 'Wi-Fi only', 'Plus a VPN for hotel and airport Wi-Fi', 'Download offline maps first.', ['NordVPN', 'p', 'nordvpn']],
          ['carrier', "My carrier's travel plan", 'Uses the plan you already have', 'Check the daily rate before you go.'],
        ],
      };
  }
  return null;
}

export function optByKey(id, k, stateArg) {
  const state = resolveState(stateArg);
  const q = Q(id, state);
  if (!q) return null;
  for (let i = 0; i < q.o.length; i++) if (q.o[i][0] === k) return q.o[i];
  return null;
}

export function handled(id, stateArg) {
  const state = resolveState(stateArg);
  const ch = state.ch || {};
  if (id === 'flights') return !!ch.flights;
  return !!ch[id] && !!optByKey(id, ch[id], state);
}

export function status(id, k, stateArg) {
  const state = resolveState(stateArg);
  const N = state.nights || 7;
  // v13 overrides (lines 1970-1972)
  const T13 = {
    'security.alarm': ['todo', 'Tell the alarm company'],
    'security.lights': ['todo', 'Timers to set'],
    'security.basic': ['ok', 'Lock up on the day'],
    'pool.service': ['todo', 'Tell the pool service'],
    'pool.someone': ['ok', "On the helper's page"],
    'pool.self': ['todo', 'Filter, water and timer to do'],
    'car.drive': ['todo', 'Ask someone to move it'],
    'car.garage': ['ok', N >= 21 ? 'Battery tip on your list' : 'Lock the garage'],
    'car.airport': ['todo', 'Parking to line up'],
    'car.rent': ['todo', 'Rental car to compare'],
    'visa.checked': ['ok', 'Checked'],
    'visa.need': ['todo', 'Entry rules to check'],
    'visa.applied': ['todo', 'Waiting for approval'],
  };
  if (T13[id + '.' + k]) return T13[id + '.' + k];

  const h = (x) => cap1(String((state.helper || {})[x] || '').replace(/^your /, ''));
  const W2 = {
    'house.nobody': N >= 14 ? 'Nobody checking for ' + N + ' nights' : null,
    'house.find': 'Still need someone',
    'mail.hold': N > 30 ? 'Hold covers 30 of ' + N + ' nights' : null,
    'papers.unsure': 'To check',
    'papers.kid': 'To check',
    'papers.renew': 'Renewal to start',
  };
  if (W2[id + '.' + k]) return ['warn', W2[id + '.' + k]];
  const T = {
    'pet.paid': 'Sitter to find',
    'pet.board': 'Boarding to line up',
    'mail.hold': 'Mail hold to set up',
    'pet.usual': 'Ask your sitter',
    'getting.ride': 'Ride to line up',
    'getting.drop': 'Drop-off to confirm',
    'mail.scan': 'Forwarding to set up',
    'getting.park': 'Parking to line up',
    'getting.chk': 'Car check to do',
    'getting.need': 'Tickets to get',
    'getting.pick': 'Ride to arrange',
    'money.wise': 'Card to order',
    'money.usual': 'Bank to tell',
    'money.bills': 'Bills to pay',
    'phone.esim': 'eSIM to install',
    'plants.self': 'Water before you go',
    'house.nobody': 'Lock up on the day',
    'house.paid': 'House-sitter to find',
    'house.check': 'Check-in service to line up',
    'house.police': 'City check to sign up for',
  };
  if (T[id + '.' + k]) return ['todo', T[id + '.' + k]];
  if (k === 'known' && (id === 'pet' || id === 'house') && !(state.conf || {})[id]) {
    return ['todo', 'Ask ' + String(h(id) || 'them').replace(/^The /, 'the ') + ' to confirm'];
  }
  const O = {
    'pet.known': 'With ' + String(h('pet') || 'family or a friend').replace(/^The /, 'the '),
    'pet.with': 'Coming along',
    'house.known': 'Looking in: ' + (h('house') || 'someone you know'),
    'mail.grab': "Someone's picking it up",
    'plants.grab': "Someone's looking after them",
    'money.set': 'All set',
    'getting.ok': "Car's ready",
    'papers.ok': 'You said: all valid',
    'phone.carrier': 'Carrier travel plan',
    'phone.wifi': 'Wi-Fi only',
  };
  return ['ok', O[id + '.' + k] || 'Decided'];
}

export function monthYr(m) {
  const today = getToday();
  let y = today.getUTCFullYear();
  const c = today.getUTCMonth();
  if (m < c || (m === c && today.getUTCDate() > 15)) y++;
  return MONTHS[m] + ' ' + y;
}

export function monthBounds(m) {
  const y = +monthYr(m).slice(-4);
  return [D(y, m, 1), D(y, m + 1, 0)];
}

export function monthChips() {
  const today = getToday();
  let out = '';
  const m0 = today.getUTCMonth();
  for (let k = 0; k < 12; k++) {
    const m = (m0 + 1 + k) % 12;
    out += '<button class="chip" data-action="pick-month" data-month="' + m + '">' + MONTHS[m].slice(0, 3) + '</button>';
  }
  return out;
}

export function whenRow() {
  const today = getToday();
  const m = S.dmode;
  let h = '<div class="when">';
  if (!m && S.month == null) {
    h += '<div class="wq"><b>When are you going?</b></div><div class="wa">'
      + '<button class="chip" data-action="dmode" data-mode="exact">I have dates</button>'
      + '<button class="chip" data-action="dmode" data-mode="month">I know the month</button>'
      + '<button class="chip" data-action="dmode" data-mode="help">Not sure yet</button></div>';
  } else if (m === 'exact') {
    h += '<div class="wq"><b>When do you leave and come back?</b></div><div class="wa">'
      + '<label class="ff"><span>Leave</span><input type="date" id="dL" min="' + iso(today) + '" value="' + (S.edit === 'dates' && S.leave ? iso(S.leave) : '') + '" data-change="dLchg"></label>'
      + '<label class="ff"><span>Back</span><input type="date" id="dB" min="' + iso(today) + '" value="' + (S.edit === 'dates' && S.leave ? iso(trip().back) : '') + '" data-change="set-exact"></label>'
      + '<button class="link quiet" data-action="dmode-clear">' + (S.edit === 'dates' ? 'Cancel' : 'Back') + '</button></div>';
  } else if (m === 'month' && S.month == null) {
    h += '<div class="wq"><b>Which month?</b></div><div class="wa">' + monthChips() + '</div>';
  } else if (m === 'help' || m === 'find') {
    const w = windowsIn(m === 'find' ? S.month : null, _pto, (S.nights || 7) + 1);
    if (typeof window !== 'undefined') window.__pw = w;
    h += '<div class="wq"><b>' + (m === 'find' ? 'The best ' + MONTHS[S.month] + ' dates for your vacation days' : "Let's find dates that stretch your vacation days") + '</b>'
      + '<span class="tiny">Each option starts and ends on a weekend' + (w.some((x) => x.hol.length) ? ' or holiday' : '') + ', so you get more days away for fewer days off.</span></div>'
      + '<div class="wa"><div class="pto sm"><button aria-label="One fewer day" data-action="bump-plan" data-delta="-1">−</button>'
      + '<span>I have <b class="num">' + _pto + '</b> vacation days</span>'
      + '<button aria-label="One more day" data-action="bump-plan" data-delta="1">+</button></div></div>'
      + '<div class="pbl">'
      + w.map((x, i) => '<button class="pb" data-action="pick-break" data-idx="' + i + '"><small>' + fmt(x.b, { weekday: 'short', month: 'short', day: 'numeric' }) + ' to ' + fmt(x.e, { weekday: 'short', month: 'short', day: 'numeric' }) + '</small><b>' + x.len + ' days away</b><span>for ' + x.pto + ' vacation day' + (x.pto > 1 ? 's' : '') + '</span>' + (x.hol.length ? '<em>' + esc(x.hol[0]) + ' helps</em>' : '') + '</button>').join('')
      + (w.length ? '' : '<p class="tiny">Add a vacation day or two to see options.</p>')
      + '</div><button class="link quiet" data-action="dmode-clear">Back</button>';
  } else {
    const mb = monthBounds(S.month);
    const lo = mb[0] < today ? today : mb[0];
    h += '<div class="wq"><b>When in ' + monthYr(S.month) + '?</b><span class="tiny">Pick the day you leave' + (S.nights ? ". We'll count " + S.nights + ' nights from there.' : '.') + '</span></div>'
      + '<div class="wa"><label class="ff"><span>Leave</span><input type="date" id="dM" min="' + iso(lo) + '" max="' + iso(mb[1]) + '" data-change="set-in-month"></label>'
      + '<button class="chip" data-action="dmode" data-mode="find">Show dates that save vacation days</button>'
      + '<button class="link quiet" data-action="diff-month">Different month</button></div>';
  }
  return h + '</div>';
}

export function ppCheckForState(stateArg) {
  const state = resolveState(stateArg);
  if (state.abroad === false) return null;
  if (String(state.home || '').toUpperCase() === 'TLV') return null;
  const pp = state.pp || {};
  if (pp.m == null || pp.m === '' || !pp.y) return null;
  const code = resolveStateCountry(state);
  const countryName = resolveStateCountryName(state, code);
  const t = tripOf(state);
  if (!t.leave || !t.back) {
    return { ok: false, error: 'dates', country: code, countryName };
  }
  return checkPassport({
    destination: state.where || '',
    country: code,
    countryName,
    departureDate: iso(t.leave),
    returnDate: iso(t.back),
    expiryMonth: pp.m,
    expiryYear: pp.y,
    today: iso(getToday()),
    overrides: state.overrides || null,
    origin: state.home || null,
  });
}

export function entryLinesForState(stateArg) {
  const state = resolveState(stateArg);
  if (state.abroad === false) return [];
  if (String(state.home || '').toUpperCase() === 'TLV') return [];
  const code = resolveStateCountry(state);
  if (!code) return [];
  const overrides = state.overrides || {};
  const lines = [];
  for (const id of ['uk-eta', 'etias']) {
    const rule = LEAVE_BY_RULES.find((r) => r.id === id);
    if (!rule || !rule.appliesWhen || !rule.appliesWhen.countries) continue;
    if (!rule.appliesWhen.countries.includes(code)) continue;
    const ov = overrides[id];
    const held = rule.status === 'held' || Boolean(ov && ov.status === 'held');
    const asOf = ov && ov.status === 'confirmed' && ov.asOf ? ov.asOf : rule.asOf;
    if (held) {
      lines.push({
        id,
        held: true,
        title: rule.title,
        heldNotice: ov && ov.status === 'held' ? 'This changed recently. Check the official page:' : 'Check the official page:',
        officialUrl: rule.officialUrl,
        sourceName: rule.sourceName,
        asOf: null,
      });
    } else {
      lines.push({
        id,
        held: false,
        title: rule.title,
        status: rule.status,
        why: rule.why,
        quote: rule.quote,
        officialUrl: rule.officialUrl,
        sourceName: rule.sourceName,
        asOf,
      });
    }
  }
  return lines;
}

export function ppHTML(stateArg) {
  const state = resolveState(stateArg);
  if (state.abroad === false) return '';
  if (String(state.home || '').toUpperCase() === 'TLV') return '';

  const pp = state.pp || {};
  const yr = getToday().getUTCFullYear();
  const code = resolveStateCountry(state);
  const countryName = resolveStateCountryName(state, code);
  const countryUrl = stateDeptCountryUrl(code);
  const checkEnabled = state.passportCheckEnabled !== false;

  let verdictHtml = '';
  if (checkEnabled) {
    const res = ppCheckForState(state);
    if (res) {
      if (!res.ok && res.error === 'dates') {
        verdictHtml = '<p class="ppr warn">Add your dates and we\'ll check it against your trip.</p>';
      } else if (!res.ok) {
        verdictHtml = '<p class="ppr warn">Choose the month and year your passport expires.</p>';
      } else if (res.result === 'check') {
        verdictHtml = `<p class="ppr warn">${esc(res.headline)}</p>`
          + `<p class="pend">${esc(res.heldNotice || 'Check the official page:')} <a href="${esc(res.countryUrl)}" target="_blank" rel="noopener noreferrer">State Department page for ${esc(res.countryName)}</a>.</p>`;
      } else if (res.result === 'fine') {
        verdictHtml = `<p class="ppr ok">✓ ${esc(res.headline)}</p>`
          + `<p class="pend">${esc(res.rule.requirementText)}${res.rule.recommendation ? ' ' + esc(res.rule.recommendation) : ''}</p>`
          + `<blockquote class="ppq">${esc(res.rule.quote)}</blockquote>`
          + `<p class="ppm">Source: <a href="${esc(res.rule.sourceUrl)}" target="_blank" rel="noopener noreferrer">${esc(res.rule.sourceName)}</a>. Page last updated ${esc(res.rule.pageDate)}. Checked on ${esc(res.rule.asOf)}.</p>`;
      } else if (res.result === 'renew') {
        verdictHtml = `<p class="ppr warn">${esc(res.headline)}</p>`
          + `<p class="pend">${esc(res.rule.requirementText)}</p>`
          + `<blockquote class="ppq">${esc(res.rule.quote)}</blockquote>`
          + `<p class="pend"><b>${esc(res.renew.actByText)}</b>. ${esc(res.renew.note)}</p>`
          + (res.renew.pastDue && res.renew.urgentUrl
            ? `<p class="pend">${esc(res.renew.urgentNote)} <a class="ppu" href="${esc(res.renew.urgentUrl)}" target="_blank" rel="noopener noreferrer">Urgent passport travel</a>.</p>`
            : '')
          + `<p class="ppm">Source: <a href="${esc(res.rule.sourceUrl)}" target="_blank" rel="noopener noreferrer">${esc(res.rule.sourceName)}</a> (updated ${esc(res.rule.pageDate)}, checked on ${esc(res.rule.asOf)}) · <a href="${esc(res.renew.processing.sourceUrl)}" target="_blank" rel="noopener noreferrer">Passport processing times</a> (checked on ${esc(res.renew.processing.asOf)}).</p>`;
      }
    }
  }

  const ent = entryLinesForState(state).map((line) => {
    if (line.held) {
      return `<li><b>${esc(line.title)}</b>${esc(line.heldNotice)} <a href="${esc(line.officialUrl)}" target="_blank" rel="noopener noreferrer">${esc(line.sourceName || 'Official page')}</a></li>`;
    }
    if (line.id === 'uk-eta') {
      return `<li><b>UK: you need an ETA before you fly</b>${esc(line.why)} <a href="${esc(line.officialUrl)}" target="_blank" rel="noopener noreferrer">GOV.UK ETA</a> <span class="ppm">Checked on ${esc(line.asOf)}.</span></li>`;
    }
    return `<li><b>Europe's ETIAS: not required yet</b>${esc(line.why)} <a href="${esc(line.officialUrl)}" target="_blank" rel="noopener noreferrer">Official ETIAS site</a> <span class="ppm">Checked on ${esc(line.asOf)}.</span></li>`;
  }).join('');

  let controls = '';
  if (checkEnabled) {
    const mo = '<option value="">Month</option>' + MONTHS.map((M, i) => `<option value="${i + 1}"${Number(pp.m) === i + 1 ? ' selected' : ''}>${M.slice(0, 3)}</option>`).join('');
    let yo = '<option value="">Year</option>';
    for (let y = yr - 1; y <= yr + 15; y++) yo += `<option value="${y}"${Number(pp.y) === y ? ' selected' : ''}>${y}</option>`;
    controls = `<b>Is your passport good for this trip?</b><div class="prow"><label class="sr" for="ppM">Expiry month</label><select id="ppM" data-change="pp">${mo}</select><label class="sr" for="ppY">Expiry year</label><select id="ppY" data-change="pp">${yo}</select><span class="tiny">When it expires. Month and year only.</span></div>${verdictHtml}`;
  }

  return `<div class="ppc">${controls}${ent ? `<ul class="ent">${ent}</ul>` : ''}<p class="pend">Based on a US passport. Check the <a href="${esc(countryUrl)}" target="_blank" rel="noopener noreferrer">State Department page for ${esc(countryName)}</a> before you travel.</p></div>`;
}

export function polHTML() {
  if (S.home === 'TLV') return '';
  const r = S.polCity ? polFind(S.polCity) : null;
  const N = S.nights || 7;
  let w = '';
  if (r) {
    if (r.max && N > r.max) w = `<p class="warn">Your trip is ${N} nights. This program covers up to ${r.max} days, so line up someone for the rest.</p>`;
    else if (r.min && N < r.min) w = `<p class="warn">This program needs you away at least ${r.min} days.</p>`;
    else if (r.nolong && N >= 14) w = `<p class="warn">This program isn't for long-term absences. Check with the city before counting on it for ${N} nights.</p>`;
  }
  const res = r
    ? `<div class="polr"><b>${esc(r.c)}</b>${esc(r.d)}<ul>${r.lim.map((x) => '<li>' + esc(x) + '</li>').join('')}</ul>${w}<p class="pend">Check the city's own page for the current rules. Sparkfare does not store the city you pick for this check.</p></div>`
    : r === false
      ? `<div class="polr"><b>Not in our list yet</b>Ask your city's police non-emergency line, or search your city's website for 'vacation house check'.</div>`
      : '';
  return `<div class="pol"><b>Which city do you live in?</b><div class="prow"><label class="sr" for="polIn">Your city</label><input id="polIn" value="${esc(S.polCity || '')}" placeholder="Your city" data-keydown="pol"><button class="b1" data-action="find-pol">Find my city</button></div>${res}</div>`;
}

// The one line about the fare on the flights card. Real search data or an honest "none"; never an estimate.
export function fareLine(rf) {
  const open = '<p class="tiny" style="margin:6px 0 0">';
  if (rf.kind === 'domestic') return open + 'Sparkfare shows fares for trips abroad only, so there is no fare here. Search to see current prices.</p>';
  if (rf.kind === 'loading') return open + 'Looking up fares…</p>';
  if (rf.kind === 'error') return open + 'Fares are not available right now. You can still search.</p>';
  if (rf.kind === 'unknown') return open + 'We do not have fares for this place in our search data. You can still search.</p>';
  if (rf.kind === 'none') return open + 'No current fare from ' + esc(airName(S.home)) + ' to ' + esc(rf.dest.city) + ' in our search data. You can still search.</p>';
  const f = rf.fare;
  const when = f.departureDay ? ' Seen for ' + esc(f.departureDay) + (f.returnDay ? ' to ' + esc(f.returnDay) : '') + (f.monthMatch ? '' : ' (not the month you picked)') + '.' : '';
  return open + 'Lowest in our search data from ' + esc(airName(S.home)) + ': <b class="num">' + money(f.price) + '</b> round trip ' + badge(f.verdict) + '</p>'
    + (f.verdict && f.verdict.basis ? '<p class="tiny" style="margin:2px 0 0">' + esc(f.verdict.basis) + '</p>' : '')
    + '<p class="tiny" style="margin:2px 0 0">' + esc(f.note) + when + ' ' + esc(FARE_DISCLAIMER) + '</p>';
}

export function flightsCard() {
  const t = trip();
  const done = S.ch.flights;
  let h = '<div class="wk fl' + (done ? ' ok' : '') + '" id="card-flights"><div class="wkh"><span class="ic">' + ic(done ? 'check' : 'plane') + '</span><h3>Flights</h3>' + (done ? '<button class="chg" data-action="change" data-id="flights">Change</button>' : '') + '</div><div class="wkb">';
  if (done) {
    return h + '<p class="done1">' + (done === 'have' ? 'Already have flights' : 'Searched flights to ' + esc(destLabel())) + '</p>'
      + '</div></div>';
  }
  const back = t.back ? iso(t.back) : '';
  const lv = t.leave ? iso(t.leave) : '';
  const rf = routeFare({ where: S.where, home: S.home, abroad: S.abroad, leave: t.leave || null });
  h += '<div class="fform">'
    + '<label class="ff"><span>From</span><select data-change="home">' + airOpts(S.home) + '</select></label>'
    + '<label class="ff"><span>To</span><input value="' + esc(S.where) + '" placeholder="City" data-change="flight-where"></label>'
    + '<label class="ff"><span>Leave</span><input type="date" value="' + lv + '" data-change="flight-leave"></label>'
    + '<label class="ff"><span>Back</span><input type="date" value="' + back + '" data-change="flight-back"></label>'
    + '<label class="ff"><span>Travelers</span><select data-change="flight-trav">' + [1, 2, 3, 4, 5, 6].map((n) => '<option' + ((S.trav || 2) === n ? ' selected' : '') + '>' + n + '</option>').join('') + '</select></label>'
    + '</div>'
    + fareLine(rf)
    + '<div class="flrow"><button class="b1 flgo" data-action="search-flights">' + ic('plane') + 'Search flights</button><button class="flhave" data-action="choose" data-id="flights" data-key="have">I have flights</button></div>'
    + '<p class="tiny" style="margin:6px 2px 0">Opens Aviasales with this filled in. ' + esc(LINK_DISCLOSURE) + '</p>';
  return h + '</div></div>';
}

// D-202: an answer that carries a live partner link says so, in small text under its sub-line. Not live: no link and no tag.
function withLinkTag(link, id) {
  if (!link || link[1] !== 'p') return '';
  const r = resolveStepLink(link, { id });
  return r && r.href ? '<small class="cwl">Comes with a link</small>' : '';
}

export function cardHTML(id) {
  const w = wById(id);
  if (id === 'flights') return flightsCard();
  const q = Q(id);
  if (!q) return '';
  const title = id === 'pet' ? (S.pet.name || (S.pet.kind && S.pet.kind !== 'pet' ? 'The ' + S.pet.kind : 'Pets')) : w.l;
  const c = S.ch[id];
  const o = c ? optByKey(id, c) : null;
  let h = '<div class="wk' + (o ? ' ok' : '') + (['money', 'phone', 'papers', 'getting', 'plants'].indexOf(id) >= 0 ? ' cmp' : '') + '" id="card-' + id + '"><div class="wkh"><span class="ic">' + ic(o ? 'check' : w.ic) + '</span><h3>' + esc(title) + '</h3>' + (o ? '<button class="chg" data-action="change" data-id="' + id + '">Change</button>' : '') + '</div><div class="wkb">';
  if (id === 'papers' && S.abroad && S.home !== 'TLV') h += ppHTML();
  if (!o) {
    const ORD = { house: ['known', 'police', 'nobody', 'find'], pet: ['known', 'usual', 'board', 'paid'] };
    const oo = q.o.slice();
    if (ORD[id]) {
      oo.sort((a, b) => {
        const ia = ORD[id].indexOf(a[0]);
        const ib = ORD[id].indexOf(b[0]);
        return (ia < 0 ? 9 : ia) - (ib < 0 ? 9 : ib);
      });
    }
    const mo = (S.more || {})[id];
    const lim = id === 'pet' ? 5 : 4; // the pet card shows all five answers: "Coming with us" has no partner link and is not tucked behind a tap (Guard G3)
    const vis = oo.length > lim && !mo ? oo.slice(0, lim) : oo;
    h += '<p class="qq">' + esc(q.q) + '</p><div class="ans">' + vis.map((x) => '<button class="an" data-action="choose" data-id="' + id + '" data-key="' + x[0] + '"><b>' + esc(x[1]) + '</b>' + (x[2] ? '<span>' + esc(x[2]) + '</span>' : '') + withLinkTag(x[4], id) + '</button>').join('') + '</div>'
      + (oo.length > lim && !mo ? '<button class="link morea" data-action="more-opts" data-id="' + id + '">Other options (' + (oo.length - lim) + ')</button>' : '');
  } else {
    h += '<p class="done1">' + esc(o[1]) + '</p>' + (o[3] ? '<p class="then">' + esc(o[3]) + '</p>' : '');
    if (o[5] === 'police') h += polHTML();
    if (o[5] === 'page') h += '<div class="hrow"><input value="' + esc(S.helper[id] || '') + '" placeholder="Their name" aria-label="Their name" data-change="helper" data-id="' + id + '">' + askBtn(id) + '</div>';
    if (o[4]) {
      const lb = linkBtn(o[4], id);
      // D-202 Guard G4: the sponsored line sits beside a partner link right after the choice, as well as at the foot of the page.
      if (lb) h += '<div class="svc">' + lb + (resolveStepLink(o[4], { id }).sponsored ? '<p class="tiny spd">' + esc(GROUP_DISCLOSURE) + '</p>' : '') + '</div>';
    }
  }
  return h + '</div></div>';
}
