// Unified step library (Addendum T, T1.3 / Section 5.4).
// Pure data and pure functions. Zero I/O, zero network, zero imports.
// Mirrored byte-for-byte to planner/plan-steps.js by scripts/sync-plan-steps.js.

export const LATE_PLAN_DAYS = 7;
export const PASSPORT_URGENT_URL = 'https://travel.state.gov/en/passports/apply/get-fast.html';
export const FASTEST_ROUTE_LINE = "Here's the fastest official route now.";

export const ETIAS_COUNTRIES = [
  'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR',
  'DE', 'GR', 'HU', 'IS', 'IT', 'LV', 'LI', 'LT', 'LU', 'MT',
  'NL', 'NO', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE', 'CH',
];

export const COUNTRY_SLUGS = {
  ID: 'indonesia', JP: 'japan', ZA: 'south-africa', AU: 'australia', MV: 'maldives', AR: 'argentina', BR: 'brazil',
  TH: 'thailand', VN: 'vietnam', TW: 'taiwan', IT: 'italy', PT: 'portugal', GR: 'greece', CY: 'cyprus', ES: 'spain',
  HR: 'croatia', MX: 'mexico', CR: 'costa-rica', PH: 'philippines', CZ: 'czechia', HU: 'hungary', BG: 'bulgaria',
  CO: 'colombia', PL: 'poland', RO: 'romania', GT: 'guatemala', MA: 'morocco', TR: 'turkey', JO: 'jordan', PE: 'peru',
  EG: 'egypt', GE: 'georgia', AZ: 'azerbaijan', OM: 'oman',
  GB: 'united-kingdom', FR: 'france', AT: 'austria', DK: 'denmark', IS: 'iceland', AW: 'aruba', BS: 'bahamas', DO: 'dominican-republic',
};

export function stateDeptCountryUrl(code) {
  const slug = COUNTRY_SLUGS[code];
  return slug
    ? `https://travel.state.gov/en/international-travel/travel-advisories/${slug}.html`
    : 'https://travel.state.gov';
}

export function formatDateIso(d) {
  if (!d || isNaN(d.getTime())) return null;
  return d.toISOString().split('T')[0];
}

export function daysBetweenIso(fromIso, toIso) {
  const a = Date.parse(fromIso + 'T00:00:00Z');
  const b = Date.parse(toIso + 'T00:00:00Z');
  if (isNaN(a) || isNaN(b)) return null;
  return Math.round((b - a) / 86400000);
}

export function addDaysIso(iso, days) {
  if (typeof iso !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const t = Date.parse(iso + 'T00:00:00Z');
  if (isNaN(t)) return null;
  return formatDateIso(new Date(t + days * 86400000));
}

// Steps whose advice `why`-line includes a trip-length count ({nights}) rather than a factual external rule.
// Every other step whose `why` contains a digit must carry a complete `source: { url, name, quote, asOf }`.
export const ADVICE_ALLOWLIST = new Set([
  'home-water-shutoff',
  'house-timers-long',
  'house-nobody-rethink',
  'extra-rx',
  'car-garage',
]);

const VALID_WORRIES = new Set([
  'pet', 'house', 'mail', 'plants', 'money', 'getting', 'papers',
  'phone', 'flights', 'visa', 'security', 'pool', 'car', 'entry', 'travel', 'extra',
]);

const VALID_STATUSES = new Set(['active', 'held', 'not_yet_required']);
const VALID_WHO = new Set(['you', 'helper:pet', 'helper:house', 'helper:any', 'usps']);

const USPS_SOURCE = {
  url: 'https://www.usps.com/manage/hold-mail.htm',
  name: 'USPS Hold Mail page',
  quote: 'a minimum of 3 days and a maximum of 30 days',
  asOf: '2026-10-16',
};

const USPS_FORWARD_SOURCE = {
  url: 'https://www.usps.com/manage/hold-mail.htm',
  name: 'USPS Hold Mail page',
  quote: 'please sign up for a forwarding service',
  asOf: '2026-10-16',
};

const PASSPORT_PROCESSING_SOURCE = {
  url: 'https://travel.state.gov/en/passports/apply/help/processing-time.html',
  name: 'U.S. Department of State, passport processing times',
  quote: 'Routine processing takes 4-6 weeks. Expedited processing takes 2-3 weeks.',
  asOf: '2026-10-16',
};

export const PLAN_STEPS = [
  // ---- Passports, visa & country entry (abroad only, except domestic kids ID advice) ----
  {
    id: 'passport-check',
    worry: 'papers',
    icon: 'pass',
    when: { abroad: true, legacyLeaveBy: true },
    actBy: null,
    title: 'Check your passport',
    why: null,
    who: 'you',
    link: { type: 'official', label: 'Official page', target: 'country:stateDept' },
    ask: null,
    share: null,
    source: null,
    status: 'held',
  },
  {
    id: 'papers-renew',
    worry: 'papers',
    icon: 'pass',
    when: { abroad: true, answers: { papers: ['renew'] } },
    actBy: { daysBefore: 90 },
    title: 'Start the passport renewal',
    why: 'Routine processing takes 4-6 weeks. Expedited processing takes 2-3 weeks.',
    who: 'you',
    link: { type: 'official', label: 'Renew online', target: 'https://travel.state.gov/en/passports/apply/help/processing-time.html' },
    ask: null,
    share: null,
    source: PASSPORT_PROCESSING_SOURCE,
    status: 'active',
  },
  {
    id: 'papers-check-expiry',
    worry: 'papers',
    icon: 'pass',
    when: { abroad: true, answers: { papers: ['unsure'] } },
    actBy: { daysBefore: 60 },
    title: "Check every passport's expiry date",
    why: "Check your passport validity against your destination's entry rules, kids' passports too.",
    who: 'you',
    link: { type: 'official', label: 'Passport rules', target: 'country:stateDept' },
    ask: null,
    share: null,
    source: null,
    status: 'active',
  },
  {
    id: 'papers-check-expiry-open',
    worry: 'papers',
    icon: 'pass',
    when: { abroad: true, unansweredWorry: 'papers' },
    actBy: { daysBefore: 60 },
    title: "Check every passport's expiry date",
    why: "Check your passport validity against your destination's entry rules before you go.",
    who: 'you',
    link: { type: 'official', label: 'Passport rules', target: 'country:stateDept' },
    ask: null,
    share: null,
    source: null,
    status: 'active',
  },
  {
    id: 'papers-entry-rules',
    worry: 'papers',
    icon: 'pass',
    when: { abroad: true, answers: { papers: ['ok'] } },
    actBy: { daysBefore: 30 },
    title: 'Check the entry rules for {where}',
    why: 'Some places want a form or a fee before you land.',
    who: 'you',
    link: { type: 'official', label: 'Entry rules', target: 'country:stateDept' },
    ask: null,
    share: null,
    source: null,
    status: 'active',
  },
  {
    id: 'papers-kids-id',
    worry: 'papers',
    icon: 'pass',
    when: { abroad: false, answers: { papers: ['kid'] } },
    actBy: { daysBefore: 14 },
    title: 'Check ID rules for kids',
    why: 'Check what your airline or transit carrier asks for when traveling with kids.',
    who: 'you',
    link: { type: 'official', label: 'TSA ID guidance', target: 'https://www.tsa.gov/travel/security-screening/identification' },
    ask: null,
    share: null,
    source: null,
    status: 'active',
  },

  // Entry rules from LEAVE_BY_RULES (abroad only)
  {
    id: 'thailand-arrival-card',
    worry: 'entry',
    icon: 'globe',
    when: { abroad: true, countries: ['TH'] },
    actBy: { daysBefore: 3 },
    title: 'Fill in the Thailand Digital Arrival Card',
    why: 'Thailand asks visitors to submit the arrival card 3 days before they arrive.',
    who: 'you',
    link: { type: 'official', label: 'Thailand arrival card', target: 'https://tdac.immigration.go.th/arrival-card/' },
    ask: null,
    share: null,
    source: {
      url: 'https://tdac.immigration.go.th/arrival-card/',
      name: 'Thailand Digital Arrival Card',
      quote: 'Foreigners are required to submit their arrival card information 3 days in advance of their arrival date in Thailand.',
      asOf: '2026-10-16',
    },
    status: 'active',
  },
  {
    id: 'australia-eta',
    worry: 'entry',
    icon: 'globe',
    when: { abroad: true, countries: ['AU'] },
    actBy: { daysBefore: 7 },
    title: 'Apply for an Australian ETA, if your passport is eligible',
    why: 'Australia uses an Electronic Travel Authority for eligible passports. You apply in the Australian ETA app, from outside Australia.',
    who: 'you',
    link: { type: 'official', label: 'Australian ETA', target: 'https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing/electronic-travel-authority-601' },
    ask: null,
    share: null,
    source: {
      url: 'https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing/electronic-travel-authority-601',
      name: 'Australian Department of Home Affairs',
      quote: 'There is a service charge of AUD20 to use the Australian ETA app.',
      asOf: '2026-10-16',
    },
    status: 'active',
  },
  {
    id: 'brazil-evisa',
    worry: 'entry',
    icon: 'globe',
    when: { abroad: true, countries: ['BR'] },
    actBy: null,
    title: 'Get your Brazil visa before you go',
    why: 'U.S. citizens need a visa to enter Brazil, and it has to be approved before you travel. The eVisa is applied for on the official Brazil portal.',
    who: 'you',
    link: { type: 'official', label: 'Brazil eVisa', target: 'https://brazil.vfsevisa.com/' },
    ask: null,
    share: null,
    source: {
      url: 'https://travel.state.gov/en/international-travel/travel-advisories/brazil.html',
      name: 'U.S. Department of State, Brazil page (last updated August 06, 2026)',
      quote: 'U.S. citizen travelers must obtain a visa before they travel to Brazil.',
      asOf: '2026-10-17',
    },
    status: 'active',
  },
  {
    id: 'indonesia-arrival-card',
    worry: 'entry',
    icon: 'globe',
    when: { abroad: true, countries: ['ID'] },
    actBy: { daysBefore: 1 },
    title: 'Complete the Indonesia arrival card',
    why: 'Indonesia lets you complete the arrival card online only within 72 hours of arriving. It is free.',
    who: 'you',
    link: { type: 'official', label: 'Indonesia arrival card', target: 'https://allindonesia.imigrasi.go.id/' },
    ask: null,
    share: null,
    source: {
      url: 'https://travel.state.gov/en/international-travel/travel-advisories/indonesia.html',
      name: 'U.S. Department of State, Indonesia page',
      quote: 'Within 72 hours of arrival only: Complete an arrival card online or through the All Indonesia mobile app.',
      asOf: '2026-10-16',
    },
    status: 'active',
  },
  {
    id: 'bali-levy',
    worry: 'entry',
    icon: 'globe',
    when: { abroad: true, countries: ['ID'] },
    actBy: { daysBefore: 7 },
    title: 'Pay the Bali tourist levy',
    why: 'Bali charges foreign visitors a tourist levy, paid through the official Love Bali site.',
    who: 'you',
    link: { type: 'official', label: 'Love Bali', target: 'https://lovebali.baliprov.go.id/' },
    ask: null,
    share: null,
    source: {
      url: 'https://lovebali.baliprov.go.id/',
      name: 'Love Bali',
      quote: 'pay the Bali Foreign Tourist Levy',
      asOf: '2026-10-16',
    },
    status: 'active',
  },
  {
    id: 'etias',
    worry: 'entry',
    icon: 'globe',
    when: { abroad: true, countries: ETIAS_COUNTRIES },
    actBy: null,
    title: 'European Travel Information and Authorisation System (ETIAS)',
    why: 'Not required yet; the EU has not set a start date.',
    who: 'you',
    link: { type: 'official', label: 'Official ETIAS site', target: 'https://travel-europe.europa.eu/en/etias' },
    ask: null,
    share: null,
    source: {
      url: 'https://travel-europe.europa.eu/en/etias',
      name: 'Official ETIAS website',
      quote: 'ETIAS is currently not in operation and no applications for travel authorisations are collected at this point.',
      asOf: '2026-10-16',
    },
    status: 'not_yet_required',
  },
  {
    id: 'uk-eta',
    worry: 'entry',
    icon: 'globe',
    when: { abroad: true, countries: ['GB'] },
    actBy: { daysBefore: 7 },
    title: 'Apply for a UK Electronic Travel Authorisation (ETA)',
    why: 'Most visitors from the US need an ETA before travelling to the UK. Apply on GOV.UK, the official site.',
    who: 'you',
    link: { type: 'official', label: 'Apply on GOV.UK', target: 'https://www.gov.uk/eta' },
    ask: null,
    share: null,
    source: {
      url: 'https://www.gov.uk/eta',
      name: 'GOV.UK, Get an electronic travel authorisation (ETA) to visit the UK',
      quote: 'You usually need an ETA rather than a visa if you\u2019re from Europe, the USA, Australia, Canada or certain other countries.',
      asOf: '2026-12-08',
    },
    status: 'active',
  },

  // Visa topic (Amendment 1 §4 — official-links only, no visa rule stated)
  {
    id: 'visa-need',
    worry: 'visa',
    icon: 'globe',
    when: { abroad: true, answers: { visa: ['need'] } },
    actBy: { daysBefore: 75 },
    title: 'Check visa and entry rules for {where}',
    why: 'Rules depend on your passport. Check the official government page.',
    who: 'you',
    link: { type: 'official', label: 'Official entry rules', target: 'country:stateDept' },
    ask: null,
    share: null,
    source: null,
    status: 'active',
  },
  {
    id: 'visa-checked',
    worry: 'visa',
    icon: 'globe',
    when: { abroad: true, answers: { visa: ['checked'] } },
    actBy: { daysBefore: 30 },
    title: 'Look at the entry rules again',
    why: 'Rules change. A quick recheck a month out.',
    who: 'you',
    link: { type: 'official', label: 'Official entry rules', target: 'country:stateDept' },
    ask: null,
    share: null,
    source: null,
    status: 'active',
  },
  {
    id: 'visa-applied',
    worry: 'visa',
    icon: 'globe',
    when: { abroad: true, answers: { visa: ['applied'] } },
    actBy: { daysBefore: 21 },
    title: 'Check your visa or permit came through',
    why: 'Keep the approval with your passport.',
    who: 'you',
    link: null,
    ask: null,
    share: null,
    source: null,
    status: 'active',
  },

  // Travel documents from LEAVE_BY_RULES
  {
    id: 'idp',
    worry: 'travel',
    icon: 'car',
    when: { abroad: true, answers: { driving: ['yes'] } },
    actBy: { daysBefore: 21, windowDays: 180 },
    title: 'Get an International Driving Permit',
    why: "AAA issues an International Driving Permit to U.S. licence holders. It can't be issued more than six months before the start date you want.",
    who: 'you',
    link: { type: 'official', label: 'AAA IDP page', target: 'https://www.aaa.com/vacation/idpf.html' },
    ask: null,
    share: null,
    source: {
      url: 'https://www.aaa.com/vacation/idpf.html',
      name: 'AAA IDP page',
      quote: 'International Driving Permits may not be issued more than six (6) months in advance of desired effective date.',
      asOf: '2026-10-16',
    },
    status: 'active',
  },
  {
    id: 'step',
    worry: 'travel',
    icon: 'globe',
    when: { abroad: true, minNights: 4 },
    actBy: { daysBefore: 14 },
    title: 'Enroll your trip in STEP',
    why: 'STEP is a free State Department service. Enrolling lets the embassy reach you in an emergency.',
    who: 'you',
    link: { type: 'official', label: 'Enroll in STEP', target: 'https://mytravel.state.gov/s/step' },
    ask: null,
    share: null,
    source: {
      url: 'https://mytravel.state.gov/s/step',
      name: 'U.S. Department of State, STEP',
      quote: 'is a free service to allow U.S. citizens and nationals to enroll their trip abroad',
      asOf: '2026-10-16',
    },
    status: 'active',
  },

  // ---- Flights ----
  {
    id: 'flights-search',
    worry: 'flights',
    icon: 'plane',
    when: { wantsFlights: true, notAnswers: { flights: ['have'] } },
    actBy: { daysBefore: 60 },
    title: 'Get your flights to {dest}',
    why: 'Your dates and airports are already filled in.',
    who: 'you',
    link: { type: 'partner', label: 'Search flights', target: 'aviasales' },
    ask: null,
    share: null,
    source: null,
    status: 'active',
  },
  {
    id: 'flights-checkin',
    worry: 'flights',
    icon: 'plane',
    when: { modes: ['plane'], leaveDateRequired: true },
    actBy: { daysBefore: 1 },
    title: 'Check in online',
    why: 'Check in online when your airline opens it.',
    who: 'you',
    link: null,
    ask: null,
    share: null,
    source: null,
    status: 'active',
  },
  {
    id: 'flights-delay-check',
    worry: 'flights',
    icon: 'plane',
    when: { modes: ['plane'], abroad: true },
    actBy: { daysAfterBack: 1 },
    title: 'Flight delayed or canceled?',
    why: 'You may be able to claim compensation. Takes a minute to check.',
    who: 'you',
    link: { type: 'partner', label: 'Check a flight', target: 'airhelp' },
    ask: null,
    share: null,
    source: null,
    status: 'active',
  },

  // ---- Pets ----
  {
    id: 'home-pets',
    worry: 'pet',
    icon: 'paw',
    when: { unansweredWorry: 'pet', legacyAnswers: { pet_home: ['yes'] } },
    actBy: { daysBefore: 42 },
    title: "Decide who's looking after {pet}",
    why: 'Family, a sitter or boarding. Good sitters fill up early.',
    who: 'you',
    link: { type: 'free', label: 'Find a sitter', target: 'search:pet-sitters' },
    ask: null,
    share: null,
    source: null,
    status: 'active',
  },
  {
    id: 'pet-known-dates',
    worry: 'pet',
    icon: 'paw',
    when: { answers: { pet: ['known'] } },
    actBy: { daysBefore: 30 },
    title: 'Check the dates with {helperPetOrTaking}',
    why: 'Easier to sort now than the week you leave.',
    who: 'helper:pet',
    link: null,
    ask: 'pet',
    share: null,
    source: null,
    status: 'active',
  },
  {
    id: 'pet-known-notes',
    worry: 'pet',
    icon: 'paw',
    when: { answers: { pet: ['known'] } },
    actBy: { daysBefore: 3 },
    title: 'Send {helperPetOrThem} the care notes for {pet}',
    why: '{petCareWhy}',
    who: 'you',
    link: null,
    ask: null,
    share: 'pet',
    source: null,
    status: 'active',
  },
  {
    id: 'pet-sitter-find',
    worry: 'pet',
    icon: 'paw',
    when: { answers: { pet: ['paid'] } },
    actBy: { daysBefore: 42 },
    title: 'Find a sitter for {pet} and meet them',
    why: "Good sitters fill up early. Sparkfare doesn't vet sitters, so read reviews.",
    who: 'you',
    link: { type: 'free', label: 'Find a sitter', target: 'search:pet-sitters' },
    ask: null,
    share: null,
    source: null,
    status: 'active',
  },
  {
    id: 'pet-sitter-notes',
    worry: 'pet',
    icon: 'paw',
    when: { answers: { pet: ['paid'] } },
    actBy: { daysBefore: 3 },
    title: 'Send the sitter the care notes',
    why: '{petCareWhy}',
    who: 'you',
    link: null,
    ask: null,
    share: 'pet',
    source: null,
    status: 'active',
  },
  {
    id: 'pet-usual-check',
    worry: 'pet',
    icon: 'paw',
    when: { answers: { pet: ['usual'] } },
    actBy: { daysBefore: 42 },
    title: "Ask {helperPetOrSitter} if they're free on your dates",
    why: "Good sitters fill up early, holidays first. If they're not free, look for a backup now.",
    who: 'you',
    link: { type: 'free', label: 'Find a backup sitter', target: 'search:pet-sitters' },
    ask: 'pet',
    share: null,
    source: null,
    status: 'active',
  },
  {
    id: 'pet-usual-notes',
    worry: 'pet',
    icon: 'paw',
    when: { answers: { pet: ['usual'] } },
    actBy: { daysBefore: 3 },
    title: 'Send {helperPetOrSitter} the care notes for {pet}',
    why: '{petCareWhy}',
    who: 'you',
    link: null,
    ask: null,
    share: 'pet',
    source: null,
    status: 'active',
  },
  {
    id: 'pet-board-spot',
    worry: 'pet',
    icon: 'paw',
    when: { answers: { pet: ['board'] } },
    actBy: { daysBefore: 42 },
    title: 'Line up a boarding spot for {pet}',
    why: 'Bring the vaccination records. Most kennels ask for them.',
    who: 'you',
    link: { type: 'free', label: 'Kennels near you', target: 'search:pet-boarding' },
    ask: null,
    share: null,
    source: null,
    status: 'active',
  },
  {
    id: 'pet-travel-abroad',
    worry: 'pet',
    icon: 'paw',
    when: { abroad: true, answers: { pet: ['with'] } },
    actBy: { daysBefore: 42 },
    title: 'Check pet entry rules for {where}',
    why: 'Pet entry rules and health certificates can take weeks. Check them early.',
    who: 'you',
    link: { type: 'official', label: 'Pet entry rules', target: 'https://www.aphis.usda.gov/pet-travel' },
    ask: null,
    share: null,
    source: null,
    status: 'active',
  },

  // ---- House ----
  {
    id: 'house-decide',
    worry: 'house',
    icon: 'home',
    when: { unansweredWorry: 'house' },
    actBy: { daysBefore: 21 },
    title: "Decide who'll look in on the house",
    why: 'A neighbor or friend, a house-check service, or your city police vacation check.',
    who: 'you',
    link: { type: 'free', label: 'Find house help', target: 'search:house-sitters' },
    ask: null,
    share: null,
    source: null,
    status: 'active',
  },
  {
    id: 'house-known-ask',
    worry: 'house',
    icon: 'home',
    when: { answers: { house: ['known'] } },
    actBy: { daysBefore: 21 },
    title: '{helperHouseAskTitle}',
    why: 'Twice a week is plenty for most homes.',
    who: 'helper:house',
    link: null,
    ask: 'house',
    share: null,
    source: null,
    status: 'active',
  },
  {
    id: 'home-keeper-handoff',
    worry: 'house',
    icon: 'home',
    when: { answers: { house: ['known'] }, legacyAnswers: { keeper: ['yes'] } },
    actBy: { daysBefore: 3 },
    title: '{helperHouseNotesTitle}',
    why: 'Trash day, where the water shutoff is, who to call.',
    who: 'you',
    link: null,
    ask: null,
    share: 'house',
    source: null,
    status: 'active',
  },
  {
    id: 'house-police-check',
    worry: 'house',
    icon: 'home',
    when: { answers: { house: ['police'] } },
    actBy: { daysBefore: 14, policeLead: true },
    title: "Find out if your city's police check on empty homes",
    why: "Many cities do it free. Search your city's website for 'vacation house check'.",
    who: 'you',
    link: { type: 'official', label: "Your city's website", target: 'police:city' },
    ask: null,
    share: null,
    source: null,
    status: 'active',
  },
  {
    id: 'house-service-find',
    worry: 'house',
    icon: 'home',
    when: { answers: { house: ['check'] } },
    actBy: { daysBefore: 28 },
    title: 'Line up a house-check service',
    why: 'Agree how often they come and what they check. Meet or call them first.',
    who: 'you',
    link: { type: 'free', label: 'House-check services near you', target: 'search:house-check-services' },
    ask: null,
    share: null,
    source: null,
    status: 'active',
  },
  {
    id: 'home-water-shutoff',
    worry: 'house',
    icon: 'home',
    when: { worryActive: 'house', minNights: 14, renter: false },
    actBy: { daysBefore: 3 },
    title: 'Decide about the main water valve',
    why: 'Gone {nights} nights: some people shut it off; leave it on if the pool or sprinklers need it. Show your helper where it is.',
    who: 'you',
    link: null,
    ask: null,
    share: null,
    source: null,
    status: 'active',
  },
  {
    id: 'house-timers-long',
    worry: 'house',
    icon: 'home',
    when: { worryActive: 'house', minNights: 14, renter: false },
    actBy: { daysBefore: 2 },
    title: 'Put a few lights on timers',
    why: "So the house doesn't sit dark for {nights} nights.",
    who: 'you',
    link: null,
    ask: null,
    share: null,
    source: null,
    status: 'active',
  },
  {
    id: 'house-snow-clear',
    worry: 'house',
    icon: 'home',
    when: { worryActive: 'house', minNights: 14, renter: false, season: 'cold' },
    actBy: { daysBefore: 7 },
    title: 'Ask who clears snow from the driveway',
    why: "A cleared drive is one less sign nobody's home.",
    who: 'you',
    link: null,
    ask: null,
    share: null,
    source: null,
    status: 'active',
  },
  {
    id: 'home-checkin',
    worry: 'house',
    icon: 'home',
    when: { answers: { house: ['find'] }, legacyAnswers: { keeper: ['no'] } },
    actBy: { daysBefore: 21 },
    title: 'Line up someone to look in on the house',
    why: "A neighbor, friend or family. Once you pick, we'll write their notes.",
    who: 'you',
    link: null,
    ask: null,
    share: null,
    source: null,
    status: 'active',
  },
  {
    id: 'house-nobody-rethink',
    worry: 'house',
    icon: 'home',
    when: { answers: { house: ['nobody'] }, minNights: 14 },
    actBy: { daysBefore: 21 },
    title: 'Think about someone looking in now and then',
    why: 'The house will be empty for {nights} nights. A neighbor, friend or family could check once a week.',
    who: 'you',
    link: null,
    ask: null,
    share: null,
    source: null,
    status: 'active',
  },
  {
    id: 'house-sitter-find',
    worry: 'house',
    icon: 'home',
    when: { answers: { house: ['paid'] } },
    actBy: { daysBefore: 30 },
    title: 'Find a house-sitter',
    why: 'They stay over, so the house never sits empty.',
    who: 'you',
    link: { type: 'free', label: 'Find a house-sitter', target: 'search:house-sitters' },
    ask: null,
    share: null,
    source: null,
    status: 'active',
  },
  {
    id: 'home-thermostat',
    worry: 'house',
    icon: 'home',
    when: { anyExtrasOrSeason: { extras: ['pipes'], season: 'cold' } },
    actBy: { daysBefore: 0 },
    title: 'Keep the heat on low, not off',
    why: '{coldHomeWhy}',
    who: 'you',
    link: null,
    ask: null,
    share: null,
    source: null,
    status: 'active',
  },
  {
    id: 'house-ac-warm',
    worry: 'house',
    icon: 'home',
    when: { anyExtrasOrSeason: { extras: ['ac'], season: 'hot' } },
    actBy: { daysBefore: 0 },
    title: 'Set the AC higher, not off',
    why: "Keeps the house from heating up while it's empty.",
    who: 'you',
    link: null,
    ask: null,
    share: null,
    source: null,
    status: 'active',
  },
  {
    id: 'house-lock-up',
    worry: 'house',
    icon: 'lock',
    when: { always: true },
    actBy: { daysBefore: 0 },
    title: '{lockUpTitle}',
    why: '',
    who: 'you',
    link: null,
    ask: null,
    share: null,
    source: null,
    status: 'active',
  },

  // ---- Home security (Amendment 1 §4) ----
  {
    id: 'security-alarm',
    worry: 'security',
    icon: 'shield',
    when: { answers: { security: ['alarm'] } },
    actBy: { daysBefore: 7 },
    title: 'Tell your alarm company your dates',
    why: "And who has a key while you're away.",
    who: 'you',
    link: null,
    ask: null,
    share: null,
    source: null,
    status: 'active',
  },
  {
    id: 'security-lights',
    worry: 'security',
    icon: 'shield',
    when: { answers: { security: ['lights'] } },
    actBy: { daysBefore: 10 },
    title: 'Put two lamps on timers',
    why: 'Rooms you use in the evening look lived-in.',
    who: 'you',
    link: { type: 'free', label: 'Smart plugs', target: 'search:smart-plugs' },
    ask: null,
    share: null,
    source: null,
    status: 'active',
  },

  // ---- Pool or hot tub (Amendment 1 §4 — advice only) ----
  {
    id: 'pool-service',
    worry: 'pool',
    icon: 'pool',
    when: { answers: { pool: ['service'] } },
    actBy: { daysBefore: 14 },
    title: 'Tell your pool service your dates',
    why: 'Ask them to keep their usual visits.',
    who: 'you',
    link: null,
    ask: null,
    share: null,
    source: null,
    status: 'active',
  },
  {
    id: 'pool-someone',
    worry: 'pool',
    icon: 'pool',
    when: { answers: { pool: ['someone'] } },
    actBy: { daysBefore: 3 },
    title: "Add pool checks to {helperAnyOrHelpers}'s page",
    why: 'Skimmer, water level and the pump timer.',
    who: 'you',
    link: null,
    ask: null,
    share: 'any',
    source: null,
    status: 'active',
  },
  {
    id: 'pool-self',
    worry: 'pool',
    icon: 'pool',
    when: { answers: { pool: ['self'] } },
    actBy: { daysBefore: 1 },
    title: 'Balance the pool and set the pump timer',
    why: 'A day before you leave.',
    who: 'you',
    link: null,
    ask: null,
    share: null,
    source: null,
    status: 'active',
  },

  // ---- Car at home (Amendment 1 §4 — advice only) ----
  {
    id: 'car-drive',
    worry: 'car',
    icon: 'key',
    when: { answers: { car: ['drive'] } },
    actBy: { daysBefore: 7 },
    title: 'Ask someone to move the car now and then',
    why: "A car that moves looks like someone's home.",
    who: 'you',
    link: null,
    ask: null,
    share: null,
    source: null,
    status: 'active',
  },
  {
    id: 'car-garage',
    worry: 'car',
    icon: 'key',
    when: { answers: { car: ['garage'] }, minNights: 21 },
    actBy: { daysBefore: 2 },
    title: 'Hook up a battery maintainer',
    why: "So the car starts when you're back after {nights} nights.",
    who: 'you',
    link: null,
    ask: null,
    share: null,
    source: null,
    status: 'active',
  },

  // ---- Mail ----
  {
    id: 'mail-hold-open',
    worry: 'mail',
    icon: 'mail',
    when: { unansweredWorry: 'mail' },
    actBy: { daysBefore: 7 },
    title: 'Put your mail on hold',
    why: 'USPS can hold your mail for 3 to 30 days. Free, about two minutes on the USPS site.',
    who: 'you',
    link: { type: 'official', label: 'Hold mail', target: 'https://www.usps.com/manage/hold-mail.htm' },
    ask: null,
    share: null,
    source: USPS_SOURCE,
    status: 'active',
  },
  {
    id: 'usps-hold-mail',
    worry: 'mail',
    icon: 'mail',
    when: { answers: { mail: ['hold'] } },
    actBy: { daysBefore: 7 },
    title: 'Put your mail on hold',
    why: '{mailHoldWhy}',
    who: 'you',
    link: { type: 'official', label: 'Hold mail', target: 'https://www.usps.com/manage/hold-mail.htm' },
    ask: null,
    share: null,
    source: USPS_SOURCE,
    status: 'active',
  },
  {
    id: 'usps-forwarding',
    worry: 'mail',
    icon: 'mail',
    when: { answers: { mail: ['scan'] } },
    actBy: { daysBefore: 21 },
    title: 'Set up mail forwarding and scanning',
    why: 'For more than 30 days, USPS points you to a forwarding service. A virtual mailbox is another option.',
    who: 'you',
    link: { type: 'partner', label: 'Set it up', target: 'us-global-mail' },
    ask: null,
    share: null,
    source: USPS_FORWARD_SOURCE,
    status: 'active',
  },
  {
    id: 'mail-grab-ask',
    worry: 'mail',
    icon: 'mail',
    when: { answers: { mail: ['grab'] }, mailPage: false },
    actBy: { daysBefore: 3 },
    title: 'Ask someone to grab the mail and packages',
    why: "A neighbor or friend. Pick who, and we'll put it on their page.",
    who: 'you',
    link: null,
    ask: null,
    share: null,
    source: null,
    status: 'active',
  },
  {
    id: 'mail-grab-notes',
    worry: 'mail',
    icon: 'mail',
    when: { answers: { mail: ['grab'] }, mailPage: true },
    actBy: { daysBefore: 3 },
    title: "Mail and packages are on {mailHelperName}'s page",
    why: 'What to bring in and where to put it.',
    who: 'you',
    link: null,
    ask: null,
    share: 'mailPage',
    source: null,
    status: 'active',
  },
  {
    id: 'mail-resumes',
    worry: 'mail',
    icon: 'mail',
    when: { answers: { mail: ['hold'] }, maxNights: 30 },
    actBy: { daysAfterBack: 1, skipSunday: true },
    title: 'Mail delivery starts again',
    why: "The hold ends the day after you're home (no mail on Sundays).",
    who: 'usps',
    link: null,
    ask: null,
    share: null,
    source: null,
    status: 'active',
  },

  // ---- Money ----
  {
    id: 'money-travel-card',
    worry: 'money',
    icon: 'card',
    when: { abroad: true, answers: { money: ['wise'] } },
    actBy: { daysBefore: 21 },
    title: 'Order a travel card with no foreign fees',
    why: 'Order now so it arrives in time.',
    who: 'you',
    link: { type: 'partner', label: 'Get the card', target: 'wise' },
    ask: null,
    share: null,
    source: null,
    status: 'active',
  },
  {
    id: 'money-bank-notice',
    worry: 'money',
    icon: 'card',
    when: { abroad: true, answers: { money: ['usual'] } },
    actBy: { daysBefore: 7 },
    title: 'Tell your bank your travel dates',
    why: "So your card doesn't get blocked abroad.",
    who: 'you',
    link: null,
    ask: null,
    share: null,
    source: null,
    status: 'active',
  },
  {
    id: 'money-pay-bills',
    worry: 'money',
    icon: 'card',
    when: { answers: { money: ['bills'] } },
    actBy: { daysBefore: 7 },
    title: "Pay bills due while you're away",
    why: '',
    who: 'you',
    link: null,
    ask: null,
    share: null,
    source: null,
    status: 'active',
  },

  // ---- Getting there ----
  {
    id: 'home-airport-parking',
    worry: 'getting',
    icon: 'car',
    when: { answers: { getting: ['park'] }, legacyAnswers: { airport_parking: ['yes'] } },
    actBy: { daysBefore: 14 },
    title: '{parkingTitle}',
    why: 'Setting it up ahead is usually cheaper than the drive-up rate.',
    who: 'you',
    link: { type: 'partner', label: 'Compare parking', target: 'parking-access' },
    ask: null,
    share: null,
    source: null,
    status: 'active',
  },
  {
    id: 'getting-pickup',
    worry: 'getting',
    icon: 'car',
    when: { abroad: true, answers: { getting: ['pick'] } },
    actBy: { daysBefore: 7 },
    title: 'Arrange a ride from the airport in {where}',
    why: 'A driver meets you at arrivals with your name on a sign.',
    who: 'you',
    link: { type: 'partner', label: 'See rides', target: 'welcome-pickups' },
    ask: null,
    share: null,
    source: null,
    status: 'active',
  },
  {
    id: 'getting-ride-to',
    worry: 'getting',
    icon: 'car',
    when: { answers: { getting: ['ride'] } },
    actBy: { daysBefore: 1 },
    title: 'Line up your ride to {homeAirport}',
    why: 'Set a pickup time for the morning you leave.',
    who: 'you',
    link: null,
    ask: null,
    share: null,
    source: null,
    status: 'active',
  },
  {
    id: 'getting-drop-confirm',
    worry: 'getting',
    icon: 'car',
    when: { answers: { getting: ['drop'] } },
    actBy: { daysBefore: 3 },
    title: "Confirm who's driving you to the airport",
    why: '',
    who: 'you',
    link: null,
    ask: null,
    share: null,
    source: null,
    status: 'active',
  },
  {
    id: 'getting-transit-tickets',
    worry: 'getting',
    icon: 'bus',
    when: { answers: { getting: ['need'] } },
    actBy: { daysBefore: 21 },
    title: 'Get your train or bus tickets',
    why: '',
    who: 'you',
    link: null,
    ask: null,
    share: null,
    source: null,
    status: 'active',
  },
  {
    id: 'getting-car-check',
    worry: 'getting',
    icon: 'car',
    when: { answers: { getting: ['chk'] } },
    actBy: { daysBefore: 7 },
    title: 'Quick car check',
    why: 'Tires, oil and wipers.',
    who: 'you',
    link: null,
    ask: null,
    share: null,
    source: null,
    status: 'active',
  },

  // ---- Phone abroad ----
  {
    id: 'destination-phone-data',
    worry: 'phone',
    icon: 'sim',
    when: { abroad: true, answers: { phone: ['esim'] } },
    actBy: { daysBefore: 5 },
    title: 'Install your eSIM',
    why: 'Do it at home on Wi-Fi. It switches on when you land.',
    who: 'you',
    link: { type: 'partner', label: 'Get an eSIM', target: 'yesim' },
    ask: null,
    share: null,
    source: null,
    status: 'active',
  },

  // ---- Plants & garden ----
  {
    id: 'plants-self-water',
    worry: 'plants',
    icon: 'plant',
    when: { answers: { plants: ['self'] } },
    actBy: { daysBefore: 1 },
    title: '{plantsSelfTitle}',
    why: 'Out of direct sun, so they dry out slower.',
    who: 'you',
    link: null,
    ask: null,
    share: null,
    source: null,
    status: 'active',
  },

  // ---- Extras ----
  {
    id: 'extra-bags',
    worry: 'extra',
    icon: 'plane',
    when: { extras: ['bags'] },
    actBy: { daysBefore: 1 },
    title: "Weigh the bags and check your airline's bag rules",
    why: 'You mentioned suitcases.',
    who: 'you',
    link: { type: 'official', label: 'Airline bag rules', target: 'search:airline-bag-rules' },
    ask: null,
    share: null,
    source: null,
    status: 'active',
  },
  {
    id: 'extra-sump',
    worry: 'extra',
    icon: 'home',
    when: { extras: ['sump'] },
    actBy: { daysBefore: 3 },
    title: 'Show {helperHouseOrWhoever} the sump pump',
    why: "You mentioned it. It's on the house notes too.",
    who: 'you',
    link: null,
    ask: null,
    share: null,
    status: 'active',
  },
  {
    id: 'extra-rx',
    worry: 'extra',
    icon: 'card',
    when: { extras: ['rx'] },
    actBy: { daysBefore: 14 },
    title: 'Refill prescriptions for the whole trip',
    why: 'You mentioned prescriptions. Ask your pharmacy about a supply for {nights} nights.',
    who: 'you',
    link: null,
    ask: null,
    share: null,
    source: null,
    status: 'active',
  },
  {
    id: 'extra-pool',
    worry: 'extra',
    icon: 'home',
    when: { extras: ['pool'] },
    actBy: { daysBefore: 7 },
    title: 'Give the pool service your dates',
    why: "You mentioned the pool. Leave them a contact while you're away.",
    who: 'you',
    link: null,
    ask: null,
    share: null,
    source: null,
    status: 'active',
  },
  {
    id: 'extra-mow-self',
    worry: 'extra',
    icon: 'plant',
    when: { extras: ['mow'], notAnswers: { plants: ['self', 'grab'] } },
    actBy: { daysBefore: 2 },
    title: 'Mow the lawn before you go',
    why: 'You mentioned the lawn.',
    who: 'you',
    link: null,
    ask: null,
    share: null,
    source: null,
    status: 'active',
  },
  {
    id: 'extra-mow-grab',
    worry: 'extra',
    icon: 'plant',
    when: { extras: ['mow'], answers: { plants: ['grab'] } },
    actBy: { daysBefore: 14 },
    title: "Agree who mows while you're away",
    why: "It's on their page.",
    who: 'you',
    link: null,
    ask: null,
    share: null,
    source: null,
    status: 'active',
  },
  {
    id: 'extra-pkg',
    worry: 'extra',
    icon: 'mail',
    when: { extras: ['pkg'] },
    actBy: { daysBefore: 3 },
    title: 'Pause or redirect deliveries',
    why: "A post office hold doesn't stop UPS, FedEx or Amazon. Pause orders, or send them to a pickup point.",
    who: 'you',
    link: null,
    ask: null,
    share: null,
    source: null,
    status: 'active',
  },
  {
    id: 'extra-hoa',
    worry: 'extra',
    icon: 'home',
    when: { extras: ['hoa'] },
    actBy: { daysBefore: 14 },
    title: 'Tell the HOA your dates, if they ask',
    why: 'You mentioned the HOA.',
    who: 'you',
    link: null,
    ask: null,
    share: null,
    source: null,
    status: 'active',
  },
];

function isDomesticOnlyViolation(rule, abroad) {
  if (abroad !== false) return false;
  if (rule.when && rule.when.abroad === true) return true;
  if (rule.worry === 'entry' || rule.worry === 'visa' || rule.worry === 'phone') return true;
  if (rule.worry === 'papers' && (!rule.when || rule.when.abroad !== false)) return true;
  return false;
}

function matchesAnswersObj(answers, req) {
  if (!req) return true;
  for (const [k, allowed] of Object.entries(req)) {
    const val = answers ? answers[k] : undefined;
    if (!val || !allowed.includes(val)) return false;
  }
  return true;
}

function matchesStepWhen(rule, ctx) {
  const w = rule.when || {};
  if (isDomesticOnlyViolation(rule, ctx.abroad)) return false;
  if (w.legacyLeaveBy && !ctx.includeLegacyLeaveBy) return false;
  if (w.abroad === true && ctx.abroad === false) return false;
  if (w.abroad === false && ctx.abroad !== false) return false;
  if (w.countries && (!ctx.country || !w.countries.includes(ctx.country))) return false;
  if (w.modes && (!ctx.mode || !w.modes.includes(ctx.mode))) return false;
  if (w.minNights != null && ctx.nights < w.minNights) return false;
  if (w.maxNights != null && ctx.nights > w.maxNights) return false;
  if (w.renter === false && ctx.renter) return false;
  if (w.renter === true && !ctx.renter) return false;
  if (w.leaveDateRequired && !ctx.leaveIso) return false;
  if (w.wantsFlights && !ctx.wantsFlights) return false;
  if (w.season === 'cold' && !ctx.coldHome) return false;
  if (w.season === 'hot' && !ctx.hotHome) return false;

  if (w.mailPage === true && !ctx.mailPage) return false;
  if (w.mailPage === false && ctx.mailPage) return false;

  if (w.unansweredWorry) {
    const primaryHit = Boolean(ctx.worries[w.unansweredWorry]) && !ctx.answers[w.unansweredWorry];
    const legacyHit = Boolean(w.legacyAnswers && matchesAnswersObj(ctx.answers, w.legacyAnswers));
    if (!primaryHit && !legacyHit) return false;
  } else if (w.answers) {
    const primaryHit = matchesAnswersObj(ctx.answers, w.answers);
    const legacyHit = Boolean(w.legacyAnswers && matchesAnswersObj(ctx.answers, w.legacyAnswers));
    if (!primaryHit && !legacyHit) return false;
  }

  if (w.notAnswers) {
    for (const [k, disallowed] of Object.entries(w.notAnswers)) {
      const val = ctx.answers ? ctx.answers[k] : undefined;
      if (val && disallowed.includes(val)) return false;
    }
  }

  if (w.worryActive && !ctx.worries[w.worryActive]) return false;

  if (w.extras && !w.extras.every((ex) => ctx.extras.includes(ex))) return false;

  if (w.anyExtrasOrSeason) {
    const exHit = (w.anyExtrasOrSeason.extras || []).some((ex) => ctx.extras.includes(ex));
    const seaHit = (w.anyExtrasOrSeason.season === 'cold' && ctx.coldHome)
      || (w.anyExtrasOrSeason.season === 'hot' && ctx.hotHome);
    if (!exHit && !seaHit) return false;
  }

  return true;
}

function buildPetLabel(pet) {
  if (!pet) return 'your pet';
  if (!pet.name && Array.isArray(pet.kinds) && pet.kinds.length > 1) return 'your animals';
  if (pet.name) return pet.name;
  if (pet.kind && pet.kind !== 'pet') return 'the ' + pet.kind;
  return 'your pet';
}

function buildPetCareWhy(pet) {
  const prefix = pet && pet.diet ? 'Include the special diet. ' : '';
  const kind = pet && pet.kind;
  if (kind === 'cat') return prefix + "Feeding, litter, the vet's number and the little quirks, all on one page.";
  if (kind === 'dog') return prefix + "Feeding, walks, the vet's number and the little quirks, all on one page.";
  return prefix + "Feeding, the vet's number and the little quirks, all on one page.";
}

function interpolateText(str, ctx) {
  if (!str) return str;
  const hPet = ctx.helpers.pet || '';
  const hHouse = ctx.helpers.house || '';
  const hAny = hHouse || hPet || '';
  const petName = ctx.petLabel;
  const mailHelper = ctx.mailPage ? (ctx.helpers[ctx.mailPage] || 'your helper') : 'your helper';
  const tempDone = ctx.extras.includes('pipes') || ctx.coldHome || ctx.extras.includes('ac') || ctx.hotHome;
  const homeCity = ctx.homeCity || '';
  const parkingTitle = 'Arrange parking'
    + (ctx.mode === 'boat'
      ? ' at the port'
      : (ctx.homeCode && homeCity ? ` at ${homeCity} airport (${ctx.homeCode})` : ' at the airport'));

  const tokens = {
    where: ctx.whereLabel || 'your destination',
    dest: ctx.destName || 'your destination',
    nights: String(ctx.nights),
    pet: petName,
    petCareWhy: buildPetCareWhy(ctx.pet),
    helperPetOrTaking: hPet || ("whoever's taking " + petName),
    helperPetOrThem: hPet || 'them',
    helperPetOrSitter: hPet || 'your sitter',
    helperHouseOrWhoever: hHouse || 'whoever looks in',
    helperAnyOrHelpers: hAny ? hAny + "'s" : "your helper's",
    helperHouseAskTitle: hHouse ? `Ask ${hHouse} to look in on the house` : 'Ask a neighbor or friend to look in on the house',
    helperHouseNotesTitle: hHouse ? `Send ${hHouse} the house notes` : "Send the house notes to whoever's looking in",
    mailHelperName: mailHelper,
    mailHoldWhy: ctx.nights > 30
      ? `USPS holds stop at 30 days and you're away ${ctx.nights} nights. Start it as late as you can, and ask someone to grab what comes after.`
      : 'USPS can hold your mail for 3 to 30 days. Free, about two minutes on the USPS site.',
    homeAirport: homeCity ? `${homeCity} airport` : 'the airport',
    parkingTitle,
    plantsSelfTitle: ctx.lawn ? 'Mow, and water the yard and plants deeply' : 'Water the plants deeply and group them',
    coldHomeWhy: (ctx.extras.includes('pipes') ? 'You mentioned pipes. ' : "It's winter where you live. ") + 'Know where the water shutoff is.',
    lockUpTitle: 'Lock up' + (ctx.answers.house === 'nobody' ? ', lamp on a timer' : '') + (tempDone ? '' : ', heat or AC on low'),
  };

  return str.replace(/\{([a-zA-Z0-9_]+)\}/g, (_, k) => (tokens[k] !== undefined ? tokens[k] : `{${k}}`));
}

function resolveLink(link, ctx) {
  if (!link) return null;
  let target = link.target;
  if (target === 'country:stateDept') target = stateDeptCountryUrl(ctx.country);
  return { type: link.type, label: link.label, target };
}

function resolveWho(who, ctx) {
  if (who === 'helper:pet') return ctx.helpers.pet || 'Helper';
  if (who === 'helper:house') return ctx.helpers.house || 'You';
  if (who === 'helper:any') return ctx.helpers.house || ctx.helpers.pet || 'Helper';
  if (who === 'usps') return 'USPS';
  return 'You';
}

function computeOffset(rule, ctx) {
  if (!rule.actBy) return null;
  if (rule.actBy.policeLead && ctx.policeProgram && ctx.policeProgram.lead) {
    return -Math.max(ctx.policeProgram.lead, 3);
  }
  if (rule.actBy.daysBefore != null) {
    return -rule.actBy.daysBefore;
  }
  if (rule.actBy.daysAfterBack != null) {
    let off = ctx.nights + rule.actBy.daysAfterBack;
    if (rule.actBy.skipSunday && ctx.leaveIso) {
      const candidateIso = addDaysIso(ctx.leaveIso, off);
      if (candidateIso && new Date(candidateIso + 'T00:00:00Z').getUTCDay() === 0) {
        off += 1;
      }
    }
    return off;
  }
  return null;
}

function normalizeWorries(worries) {
  if (!worries) return {};
  if (Array.isArray(worries)) {
    const map = {};
    for (const w of worries) map[w] = true;
    return map;
  }
  return { ...worries };
}

// Builds dated, G4-late-aware steps from PLAN_STEPS. Pure function, zero I/O.
export function buildPlanSteps({
  destination = '',
  whereLabel = '',
  country = null,
  abroad = true,
  departureDate = null,
  nights = 7,
  mode = null,
  homeCode = null,
  homeCity = '',
  worries = {},
  answers = {},
  pet = {},
  helpers = {},
  extras = [],
  renter = false,
  lawn = false,
  coldHome = false,
  hotHome = false,
  policeProgram = null,
  fareEstimate = null,
  today = null,
  now = new Date(),
  overrides = null,
  includeLegacyLeaveBy = false,
} = {}) {
  const nowDate = now instanceof Date && !isNaN(now.getTime()) ? now : new Date();
  const todayIso = typeof today === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(today)
    ? today
    : formatDateIso(nowDate);

  const depIso = typeof departureDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(departureDate)
    ? departureDate
    : (departureDate instanceof Date && !isNaN(departureDate.getTime()) ? formatDateIso(departureDate) : null);

  const safeNights = Number.isFinite(Number(nights)) && Number(nights) > 0 ? Number(nights) : 7;
  const wMap = normalizeWorries(worries);
  const ans = answers || {};
  const ext = Array.isArray(extras) ? extras : [];
  const hlps = helpers || {};
  const activeHelpers = ['pet', 'house'].filter((id) => ['known', 'paid', 'usual'].includes(ans[id]));
  const mailPage = ans.mail === 'grab'
    ? (activeHelpers.includes('house') ? 'house' : activeHelpers.includes('pet') ? 'pet' : null)
    : null;

  const ctx = {
    destName: destination || '',
    whereLabel: whereLabel || destination || 'your destination',
    country: abroad === false ? 'US' : (country || null),
    abroad: abroad !== false,
    leaveIso: depIso,
    nights: safeNights,
    mode: mode || null,
    homeCode: homeCode || null,
    homeCity: homeCity || '',
    wantsFlights: mode === 'plane' || Boolean(wMap.flights),
    worries: wMap,
    answers: ans,
    pet: pet || {},
    petLabel: buildPetLabel(pet),
    helpers: hlps,
    mailPage,
    extras: ext,
    renter: Boolean(renter),
    lawn: Boolean(lawn),
    coldHome: Boolean(coldHome),
    hotHome: Boolean(hotHome),
    policeProgram: policeProgram || null,
    fareEstimate: fareEstimate || null,
    includeLegacyLeaveBy: Boolean(includeLegacyLeaveBy),
  };

  const matched = [];
  const isTlv = String(ctx.homeCode || '').toUpperCase() === 'TLV';
  const tlvSkip = new Set(['step', 'house-police-check', 'usps-forwarding', 'mail-resumes', 'brazil-evisa', 'indonesia-levy', 'uk-eta', 'etias']);
  for (let idx = 0; idx < PLAN_STEPS.length; idx++) {
    const baseRule = PLAN_STEPS[idx];
    if (isTlv && tlvSkip.has(baseRule.id)) continue;
    if (!matchesStepWhen(baseRule, ctx)) continue;

    const ov = overrides ? overrides[baseRule.id] : null;
    const heldByWatcher = Boolean(ov && ov.status === 'held');
    const rule = ov && ov.status === 'confirmed' && ov.asOf && baseRule.source
      ? { ...baseRule, source: { ...baseRule.source, asOf: ov.asOf } }
      : baseRule;
    const status = heldByWatcher ? 'held' : rule.status;
    const link = resolveLink(rule.link, ctx);

    // Held rule: notice + official link only; no dates, no why, no source quote, no partner.
    if (status === 'held') {
      const heldLink = isTlv ? null : (link && link.type === 'official' ? link : null);
      matched.push({
        id: rule.id,
        worry: rule.worry,
        icon: rule.icon,
        off: null,
        status: 'held',
        heldNotice: heldByWatcher ? 'This changed recently. Check the official page:' : 'Check the official page:',
        title: interpolateText(rule.title, ctx),
        why: null,
        who: resolveWho(rule.who, ctx),
        actByDate: null,
        actByText: null,
        officialUrl: heldLink ? heldLink.target : null,
        link: heldLink,
        ask: null,
        share: null,
        source: null,
        _idx: idx,
      });
      continue;
    }

    const off = status === 'active' ? computeOffset(rule, ctx) : null;
    let actByDate = null;
    let actByText = null;
    if (status === 'active' && off !== null && depIso) {
      actByDate = addDaysIso(depIso, off);
      if (actByDate) actByText = `Suggested by ${actByDate}`;
    }

    let title = interpolateText(rule.title, ctx);
    let why = interpolateText(rule.why, ctx);
    let stepLink = link;
    let stepSource = rule.source ? { ...rule.source } : null;
    let stepWho = resolveWho(rule.who, ctx);

    if (isTlv) {
      if (rule.id === 'papers-renew') {
        why = 'Renewals can take weeks, so start early.';
        stepLink = null;
        stepSource = null;
      } else if (rule.id === 'papers-check-expiry' || rule.id === 'papers-check-expiry-open' || rule.id === 'papers-entry-rules' || rule.id === 'pet-travel-abroad' || rule.id === 'visa-need' || rule.id === 'visa-checked') {
        stepLink = null;
      } else if (rule.id === 'papers-kids-id') {
        stepLink = null;
      } else if (rule.id === 'house-decide') {
        why = 'A neighbor or friend, or a local house-check service.';
      } else if (rule.id === 'mail-hold-open' || rule.id === 'usps-hold-mail') {
        why = 'Ask your local post office about holding mail while you are away.';
        stepLink = null;
        stepSource = null;
      } else if (rule.id === 'idp') {
        why = 'Check whether you need an International Driving Permit for your licence.';
        stepLink = null;
        stepSource = null;
      }
    }

    if (rule.id === 'flights-search' && ctx.fareEstimate && ctx.fareEstimate.fare) {
      const price = Math.round(Number(ctx.fareEstimate.fare.price)).toLocaleString('en-US');
      why = `Lowest in our search data from ${ctx.homeCity || ctx.homeCode || 'your airport'}: ${price} round trip. Price can differ on Aviasales.`;
    }

    if (rule.id === 'house-police-check' && ctx.policeProgram) {
      const pr = ctx.policeProgram;
      title = `Sign up for the ${String(pr.c || '').split(',')[0]} police vacation check`;
      if (Array.isArray(pr.lim) && pr.lim.length) {
        why = pr.lim.join('. ') + '.';
      }
      if (stepLink) {
        stepLink = { ...stepLink, label: 'City police page', target: pr.url || stepLink.target };
      }
      if (pr.source) stepSource = { ...pr.source };
    }

    if (rule.id === 'mail-grab-notes' && ctx.mailPage) {
      stepLink = null;
    }

    matched.push({
      id: rule.id,
      worry: rule.worry,
      icon: rule.icon,
      off,
      status,
      heldNotice: null,
      title,
      why,
      who: stepWho,
      actByDate,
      actByText,
      officialUrl: stepLink && stepLink.type === 'official' ? stepLink.target : null,
      link: stepLink,
      ask: rule.ask || null,
      share: rule.share === 'mailPage' ? ctx.mailPage : (rule.share || null),
      source: stepSource,
      _idx: idx,
    });
  }

  // Late-plan mode (G4): with LATE_PLAN_DAYS or fewer to go, past steps with an official link move to pastItems;
  // past steps without an official link stay in steps without their past date. Held & not_yet_required never move.
  const daysUntil = depIso ? daysBetweenIso(todayIso, depIso) : null;
  const late = daysUntil !== null && daysUntil <= LATE_PLAN_DAYS;

  let achievable = matched;
  const pastItems = [];
  if (late) {
    achievable = [];
    for (const item of matched) {
      if (item.status === 'active' && item.actByDate && item.actByDate < todayIso) {
        if (item.officialUrl) {
          pastItems.push({
            ...item,
            pastNote: FASTEST_ROUTE_LINE,
            fastestUrl: item.officialUrl,
            actByDate: null,
            actByText: null,
          });
        } else {
          achievable.push({ ...item, actByDate: null, actByText: null });
        }
      } else {
        achievable.push(item);
      }
    }
  }

  achievable.sort((a, b) => {
    const oa = a.off === null ? Number.POSITIVE_INFINITY : a.off;
    const ob = b.off === null ? Number.POSITIVE_INFINITY : b.off;
    if (oa !== ob) return oa - ob;
    return a._idx - b._idx;
  });

  pastItems.sort((a, b) => {
    const oa = a.off === null ? Number.POSITIVE_INFINITY : a.off;
    const ob = b.off === null ? Number.POSITIVE_INFINITY : b.off;
    if (oa !== ob) return oa - ob;
    return a._idx - b._idx;
  });

  const clean = ({ _idx, ...rest }) => rest;
  return {
    steps: achievable.map(clean),
    pastItems: pastItems.map(clean),
    late,
    daysUntil,
    today: todayIso,
  };
}

export function validatePlanSteps(steps = PLAN_STEPS, allowlist = ADVICE_ALLOWLIST) {
  const errors = [];
  const seenIds = new Set();

  for (const step of steps) {
    if (!step.id || typeof step.id !== 'string') {
      errors.push('Step missing string id');
      continue;
    }
    if (seenIds.has(step.id)) errors.push(`Duplicate step id: ${step.id}`);
    seenIds.add(step.id);

    if (!VALID_WORRIES.has(step.worry)) errors.push(`Invalid worry "${step.worry}" on ${step.id}`);
    if (!VALID_STATUSES.has(step.status)) errors.push(`Invalid status "${step.status}" on ${step.id}`);
    if (!VALID_WHO.has(step.who)) errors.push(`Invalid who "${step.who}" on ${step.id}`);

    if ((step.status === 'held' || step.status === 'not_yet_required') && step.actBy !== null) {
      errors.push(`Non-active step ${step.id} (${step.status}) must have actBy: null`);
    }

    const hasSource = Boolean(
      step.source && step.source.url && step.source.name && step.source.quote && step.source.asOf
    );
    if (step.source && !hasSource) {
      errors.push(`Incomplete source object on ${step.id}`);
    }

    const whyText = typeof step.why === 'string' ? step.why : '';
    const hasNumericClaim = /\d/.test(whyText) || /\{nights\}/.test(whyText);
    if (step.status === 'active' && hasNumericClaim && !hasSource && !allowlist.has(step.id)) {
      errors.push(`Step ${step.id} has numeric/duration claim in why without source or ADVICE_ALLOWLIST`);
    }
  }

  return errors;
}
