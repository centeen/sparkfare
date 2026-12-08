import { S, D, getToday, norm, wantsFlights } from './state.js';
import {
  AIR, UD, NEAR, FOREIGN, GAZ, STATES, DOMS, MONTHS, nice, overWater,
} from './places.js';
import { readParty } from './people.js';
import { W, GROUPS, sel } from './topics.js';

export const NUMW = {
  one: 1, a: 1, two: 2, three: 3, four: 4, five: 5, six: 6,
  seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, fourteen: 14,
};

export const MRX = '(january|february|march|april|may|june|july|august|september|sept|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|oct|nov|dec)';
export const REL = '(sister|brother|mom|dad|parents|neighbou?rs?|friend|cousin|daughter|son|aunt|uncle|grandma|grandpa|in-laws)';
export const VERB = '(?:feeds|is feeding|are feeding|will feed|feeding|walks|is walking|are walking|will walk|watches|is watching|are watching|will watch|takes care of|is taking care of|are taking care of|takes|is taking|are taking|will take|has|is keeping|are keeping|keeps|checks on|looks after|is looking after|are looking after)';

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

const CANONICAL_TOPICS = GROUPS.flatMap(([, ids]) => ids);

const EXTRA_GAZ = [
  ['victoria', 'Victoria', 1],
  ['rovaniemi', 'Rovaniemi', 0],
  ['finland', 'Finland', 0],
];

const EXTRA_ALIASES = {
  'tel aviv': 'TLV',
  'washington dc': 'IAD',
  washington: 'IAD',
  'san francisco': 'SFO',
  'los angeles': 'LAX',
  'fort lauderdale': 'FLL',
  'new york': 'JFK',
  philadelphia: 'PHL',
  minneapolis: 'MSP',
};

const LOWER_DOMS = new Set([
  'the lake', 'the beach', 'the shore', 'the mountains', 'camping', 'national park',
]);

const COUNTRY_BY_PLACE = {
  Portugal: 'PT', Lisbon: 'PT', Porto: 'PT', 'the Algarve': 'PT', Sintra: 'PT', Faro: 'PT', Madeira: 'PT', 'the Azores': 'PT',
  Japan: 'JP', Tokyo: 'JP', Kyoto: 'JP', Osaka: 'JP', Hiroshima: 'JP', Nara: 'JP', Hokkaido: 'JP', Sapporo: 'JP', Okinawa: 'JP',
  Mexico: 'MX', 'Mexico City': 'MX', 'Cancún': 'MX', Tulum: 'MX', 'Playa del Carmen': 'MX', Cozumel: 'MX', 'Puerto Vallarta': 'MX', Cabo: 'MX', 'Cabo San Lucas': 'MX', 'Los Cabos': 'MX', Oaxaca: 'MX', Guadalajara: 'MX', 'San Miguel de Allende': 'MX', Merida: 'MX', 'Isla Mujeres': 'MX', 'the Riviera Maya': 'MX', 'the Yucatán': 'MX',
  Finland: 'FI', Lapland: 'FI', Helsinki: 'FI', Rovaniemi: 'FI',
  Spain: 'ES', Madrid: 'ES', Barcelona: 'ES', Seville: 'ES', Sevilla: 'ES', Granada: 'ES', Valencia: 'ES', Malaga: 'ES', Bilbao: 'ES', 'San Sebastian': 'ES', Ibiza: 'ES', Majorca: 'ES', Mallorca: 'ES', Menorca: 'ES', Tenerife: 'ES', 'Gran Canaria': 'ES', 'the Canary Islands': 'ES',
  Greece: 'GR', Athens: 'GR', Thessaloniki: 'GR', Mykonos: 'GR', Santorini: 'GR', Crete: 'GR', Rhodes: 'GR', Corfu: 'GR', Naxos: 'GR', Paros: 'GR',
  'the UK': 'GB', England: 'GB', Scotland: 'GB', Wales: 'GB', 'Northern Ireland': 'GB', London: 'GB', Edinburgh: 'GB', Glasgow: 'GB', Belfast: 'GB', Manchester: 'GB', Liverpool: 'GB', Oxford: 'GB', Cardiff: 'GB', 'the Scottish Highlands': 'GB', 'the Isle of Skye': 'GB',
  France: 'FR', Paris: 'FR', Nice: 'FR', Cannes: 'FR', Marseille: 'FR', Lyon: 'FR', Bordeaux: 'FR', 'Monte Carlo': 'FR', Strasbourg: 'FR', Chamonix: 'FR', Annecy: 'FR', Provence: 'FR', Normandy: 'FR', 'the Loire Valley': 'FR', 'the French Riviera': 'FR', Corsica: 'FR',
  Croatia: 'HR', Dubrovnik: 'HR', Split: 'HR', Zagreb: 'HR', Hvar: 'HR',
  Turkey: 'TR', 'Türkiye': 'TR', Istanbul: 'TR', Cappadocia: 'TR', Antalya: 'TR', Bodrum: 'TR', Izmir: 'TR',
  Jordan: 'JO', Petra: 'JO', Amman: 'JO', 'Wadi Rum': 'JO',
  Ireland: 'IE', Dublin: 'IE', Galway: 'IE', Cork: 'IE', Kilkenny: 'IE',
  Italy: 'IT', Rome: 'IT', Florence: 'IT', Venice: 'IT', Milan: 'IT', Bologna: 'IT', Turin: 'IT', Verona: 'IT', Pisa: 'IT', Siena: 'IT', Sorrento: 'IT', Positano: 'IT', Capri: 'IT', Palermo: 'IT', Catania: 'IT', Bari: 'IT', Lecce: 'IT', Genoa: 'IT', 'Lake Como': 'IT', Como: 'IT', 'Cinque Terre': 'IT', 'the Amalfi Coast': 'IT', Tuscany: 'IT', Sicily: 'IT', Sardinia: 'IT', Puglia: 'IT', 'the Dolomites': 'IT',
  'the Netherlands': 'NL', Holland: 'NL', Amsterdam: 'NL', Rotterdam: 'NL', 'The Hague': 'NL',
  'Costa Rica': 'CR', Monteverde: 'CR', Arenal: 'CR', Guanacaste: 'CR', 'Manuel Antonio': 'CR',
  Australia: 'AU', Sydney: 'AU', Melbourne: 'AU', Brisbane: 'AU', Perth: 'AU', Cairns: 'AU', 'Gold Coast': 'AU', Adelaide: 'AU', Tasmania: 'AU', 'the Great Barrier Reef': 'AU',
  Thailand: 'TH', Bangkok: 'TH', 'Chiang Mai': 'TH', Phuket: 'TH', Krabi: 'TH', 'Koh Samui': 'TH', 'Koh Phi Phi': 'TH',
  Brazil: 'BR', 'Rio de Janeiro': 'BR', 'São Paulo': 'BR', Salvador: 'BR', Florianopolis: 'BR',
  Indonesia: 'ID', Bali: 'ID', Ubud: 'ID', Lombok: 'ID', Jakarta: 'ID',
  Colombia: 'CO', 'Bogotá': 'CO', 'Medellín': 'CO', Cartagena: 'CO', Cali: 'CO',
  Poland: 'PL', 'Kraków': 'PL', Warsaw: 'PL', Gdansk: 'PL', Wroclaw: 'PL',
  Peru: 'PE', Lima: 'PE', Cusco: 'PE', 'Machu Picchu': 'PE', 'Sacred Valley': 'PE',
  Morocco: 'MA', Marrakech: 'MA', Marrakesh: 'MA', Fes: 'MA', Fez: 'MA', Casablanca: 'MA', Chefchaouen: 'MA', Tangier: 'MA', Essaouira: 'MA',
  'South Africa': 'ZA', 'Cape Town': 'ZA', Johannesburg: 'ZA', Kruger: 'ZA',
  Taiwan: 'TW', Taipei: 'TW',
  Czechia: 'CZ', Prague: 'CZ', 'Cesky Krumlov': 'CZ',
  Hungary: 'HU', Budapest: 'HU',
  Germany: 'DE', Berlin: 'DE', Munich: 'DE', Hamburg: 'DE', Frankfurt: 'DE', Cologne: 'DE', Heidelberg: 'DE', Dresden: 'DE', Bavaria: 'DE',
  Austria: 'AT', Vienna: 'AT', Salzburg: 'AT', Innsbruck: 'AT', Hallstatt: 'AT',
  Switzerland: 'CH', 'Zürich': 'CH', Geneva: 'CH', Lucerne: 'CH', Interlaken: 'CH', Zermatt: 'CH', Bern: 'CH', 'the Swiss Alps': 'CH',
  Belgium: 'BE', Brussels: 'BE', Bruges: 'BE', Antwerp: 'BE', Ghent: 'BE',
  Canada: 'CA', Toronto: 'CA', Montreal: 'CA', Vancouver: 'CA', 'Quebec City': 'CA', Quebec: 'CA', Banff: 'CA', Calgary: 'CA', Ottawa: 'CA', Whistler: 'CA', Halifax: 'CA', Victoria: 'CA',
  'the Bahamas': 'BS', Nassau: 'BS', Exuma: 'BS',
  'the Dominican Republic': 'DO', 'Punta Cana': 'DO', 'Santo Domingo': 'DO',
  Aruba: 'AW',
  Jamaica: 'JM', 'Montego Bay': 'JM', Negril: 'JM', 'Ocho Rios': 'JM',
  Vietnam: 'VN', Hanoi: 'VN', 'Ho Chi Minh City': 'VN', Saigon: 'VN', 'da Nang': 'VN', 'Da Nang': 'VN', 'Hoi An': 'VN', 'Ha Long Bay': 'VN',
  Iceland: 'IS', 'Reykjavík': 'IS',
  Bulgaria: 'BG', Sofia: 'BG', Plovdiv: 'BG',
  Belize: 'BZ',
  Denmark: 'DK', Copenhagen: 'DK',
  Sweden: 'SE', Stockholm: 'SE',
  Norway: 'NO', Oslo: 'NO', Bergen: 'NO', 'Tromsø': 'NO', Lofoten: 'NO',
  'South Korea': 'KR', Korea: 'KR', Seoul: 'KR', Busan: 'KR', Jeju: 'KR',
  China: 'CN', Beijing: 'CN', Shanghai: 'CN', "Xi'an": 'CN', Chengdu: 'CN',
  India: 'IN', Delhi: 'IN', 'New Delhi': 'IN', Mumbai: 'IN', Goa: 'IN', Jaipur: 'IN', Agra: 'IN', Udaipur: 'IN', Kerala: 'IN',
  Egypt: 'EG', Cairo: 'EG', Luxor: 'EG', Aswan: 'EG', Giza: 'EG',
  'New Zealand': 'NZ', Auckland: 'NZ', Queenstown: 'NZ', Wellington: 'NZ', Christchurch: 'NZ', Rotorua: 'NZ',
  Argentina: 'AR', 'Buenos Aires': 'AR', Mendoza: 'AR', Bariloche: 'AR', Ushuaia: 'AR', Patagonia: 'AR',
  Chile: 'CL', Santiago: 'CL', Valparaiso: 'CL', Atacama: 'CL', 'Torres del Paine': 'CL',
  Israel: 'IL', 'Tel Aviv': 'IL', Jerusalem: 'IL', Haifa: 'IL', Eilat: 'IL',
  'the UAE': 'AE', Dubai: 'AE', 'Abu Dhabi': 'AE',
  Singapore: 'SG',
  'the Philippines': 'PH', Manila: 'PH', Cebu: 'PH', Palawan: 'PH', 'El Nido': 'PH', Boracay: 'PH', Siargao: 'PH',
  Guatemala: 'GT', 'Guatemala City': 'GT', 'Antigua, Guatemala': 'GT', 'Lake Atitlán': 'GT',
  Panama: 'PA',
  Ecuador: 'EC', Quito: 'EC', 'the Galápagos': 'EC',
};

const TYPO_MAP = [
  [/\bLisobn\b/gi, 'Lisbon'],
  [/\bAmsterdm\b/gi, 'Amsterdam'],
  [/\bBarcelna\b/gi, 'Barcelona'],
  [/\bPortgual\b/gi, 'Portugal'],
  [/\bFebuary\b/gi, 'February'],
  [/\bSeptmber\b/gi, 'September'],
  [/\bJanurary\b/gi, 'January'],
  [/\bOctber\b/gi, 'October'],
  [/\bNovmber\b/gi, 'November'],
  [/\bDecmber\b/gi, 'December'],
  [/\b(?:pasports?|passorts?)\b/gi, 'passport'],
  [/\b(?:neigbors?|nieghbors?)\b/gi, 'neighbor'],
  [/\bpackges\b/gi, 'packages'],
  [/\bperscriptions\b/gi, 'prescriptions'],
  [/\bsecuirty\b/gi, 'security'],
  [/\bboardng\b/gi, 'boarding'],
  [/\bsiters?\b/gi, 'sitter'],
  [/\bdrivng\b/gi, 'driving'],
  [/\bgarag\b/gi, 'garage'],
];

function fixTypos(s) {
  let out = String(s || '');
  for (const [re, rep] of TYPO_MAP) out = out.replace(re, rep);
  return out;
}

const HELPER_LABELS = [
  'in-laws', 'parents', 'neighbor', 'sister', 'brother', 'mom', 'dad',
  'friend', 'cousin', 'daughter', 'son', 'aunt', 'uncle', 'grandma', 'grandpa',
];

function canonicalHelperLabel(raw) {
  if (!raw) return null;
  const low = String(raw).toLowerCase().replace(/neighbours?/, 'neighbor');
  for (const lbl of HELPER_LABELS) {
    if (low.includes(lbl)) return lbl;
  }
  return 'helper';
}

export function mIdx(w) {
  w = w.toLowerCase();
  if (w === 'sept') return 8;
  for (let i = 0; i < 12; i++) {
    if (w === MONTHS[i].toLowerCase() || w === MONTHS[i].slice(0, 3).toLowerCase()) return i;
  }
  return -1;
}

export function futureDate(mi, d, today = getToday()) {
  const y = today.getUTCFullYear();
  let L = D(y, mi, d);
  if (L < today) L = D(y + 1, mi, d);
  return L;
}

export function homeCtx(l, i) {
  const pre = l.slice(Math.max(0, i - 50), i);
  if (/\b(live|lives|living|based|from|out of|home is|rent|renting)\s+(in\s+)?$/.test(pre)) return true;
  if (/\b(?:rent|renting)\s+(?:a|an)\s+(?:apartment|condo|place|house)\s+in\s+$/.test(pre)) return true;
  if (/\b(?:rent|renting)\s+from\s+a\s+landlord\s+in\s+$/.test(pre)) return true;
  if (/\b(?:apartment|condo)\s+(?:with\s+[^.;]{0,30}\s+)?in\s+$/.test(pre)) return true;
  return false;
}

export function petHelper(sN) {
  let m;
  if ((m = sN.match(new RegExp('\\b(?:[Mm]y|[Oo]ur)\\s+' + REL + '\\s+([A-Z][a-z]+)\\s+' + VERB + '\\b')))) return m[2];
  if ((m = sN.match(new RegExp('\\b(?:[Mm]y|[Oo]ur)\\s+' + REL + "(?:'s)?\\s+" + VERB + '\\b')))) return 'your ' + m[1];
  if ((m = sN.match(new RegExp('\\b(?:[Aa]unt|[Uu]ncle)\\s+([A-Z][a-z]+)\\b')))) return 'your ' + m[0].split(/\s+/)[0].toLowerCase();
  if ((m = sN.match(new RegExp('\\b(?:stays?|staying|goes|going|will stay|will be)\\s+with\\s+(?:[Mm]y|[Oo]ur)\\s+' + REL + '(?:\\s+([A-Z][a-z]+))?')))) return m[2] || ('your ' + m[1]);
  if ((m = sN.match(/\b(?:stays?|staying|goes|going|will stay|will be)\s+with\s+(mom|dad|grandma|grandpa)\b/i))) return 'your ' + m[1].toLowerCase();
  if ((m = sN.match(/\b(?:stays?|staying|goes|going|will stay|will be)\s+with\s+(the\s+[a-z]+(?:'s)?(?:\s+[a-z]+)?)/))) return m[1];
  if ((m = sN.match(/\b(?:stays?|staying|goes|going|will stay|will be)\s+with\s+([A-Z][a-z]+)/))) return m[1];
  if ((m = sN.match(/\b(?:dog|cat|puppy|kitten|pets?)(?:\s+[A-Z][a-z]+)?\s+(?:is\s+)?with\s+([A-Z][a-z]+)/))) return m[1];
  if ((m = sN.match(new RegExp('\\b(?:stays?|staying|left|leaving|home|is|be)\\s+(?:with|by)\\s+(?:[Mm]y|[Oo]ur)\\s+' + REL + '\\b')))) return 'your ' + m[1];
  if ((m = sN.match(new RegExp('\\b(?:[Mm]y|[Oo]ur)\\s+' + REL + '\\s+(?:can|could|might|will|may)\\s+(?:take|watch|feed|keep|check on|look after)\\b')))) return 'your ' + m[1];
  if ((m = sN.match(new RegExp('\\b([A-Z][a-z]+)\\s+' + VERB + '\\s+(?:her|him|them|the\\s+(?:dog|cat)|our\\s+(?:dog|cat))\\b')))
    && !/^(She|He|They|It|We|Our|My|Who|Nobody)$/.test(m[1])) return m[1];
  return null;
}

function petHelperRole(sN) {
  let m;
  if ((m = sN.match(new RegExp('\\b(?:[Mm]y|[Oo]ur)\\s+' + REL + '\\s+[A-Z][a-z]+\\s+' + VERB + '\\b')))) return canonicalHelperLabel(m[1]);
  if ((m = sN.match(new RegExp('\\b(?:[Mm]y|[Oo]ur)\\s+' + REL + "(?:'s)?\\s+" + VERB + '\\b')))) return canonicalHelperLabel(m[1]);
  if ((m = sN.match(/\b(?:[Aa]unt|[Uu]ncle)\s+[A-Z][a-z]+\b/))) return canonicalHelperLabel(m[0]);
  if ((m = sN.match(new RegExp('\\b(?:stays?|staying|goes|going|will stay|will be)\\s+with\\s+(?:[Mm]y|[Oo]ur)\\s+' + REL + '(?:\\s+[A-Z][a-z]+)?')))) return canonicalHelperLabel(m[1]);
  if ((m = sN.match(/\b(?:stays?|staying|goes|going|will stay|will be)\s+with\s+(mom|dad|grandma|grandpa)\b/i))) return canonicalHelperLabel(m[1]);
  if ((m = sN.match(new RegExp('\\b(?:stays?|staying|left|leaving|home|is|be)\\s+(?:with|by)\\s+(?:[Mm]y|[Oo]ur)\\s+' + REL + '\\b')))) return canonicalHelperLabel(m[1]);
  if ((m = sN.match(new RegExp('\\b(?:[Mm]y|[Oo]ur)\\s+' + REL + '\\s+(?:can|could|might|will|may)\\s+(?:take|watch|feed|keep|check on|look after)\\b')))) return canonicalHelperLabel(m[1]);
  const ph = petHelper(sN);
  return ph ? canonicalHelperLabel(ph) : null;
}

function isPersonContext(sN, l, startIdx, endIdx) {
  const pre = l.slice(Math.max(0, startIdx - 32), startIdx);
  const post = sN.slice(endIdx, Math.min(sN.length, endIdx + 36));
  if (/(?:my|our)\s+(?:friend|sister|brother|cousin|aunt|uncle|neighbor|neighbour|mom|dad)\s+$/.test(pre)) return true;
  if (/^\s+(?:is|are|will|feeds?|feeding|watches|watching|walks?|walking|checks?|checking|takes|taking|looks|looking|keeps?|keeping)\b/.test(post)) return true;
  return false;
}

function resolveCountry(where, abroad) {
  if (!where) return null;
  if (abroad === false) return 'US';
  if (COUNTRY_BY_PLACE[where]) return COUNTRY_BY_PLACE[where];
  const nearTarget = NEAR[norm(where).toLowerCase()];
  if (nearTarget && COUNTRY_BY_PLACE[nearTarget]) return COUNTRY_BY_PLACE[nearTarget];
  return null;
}

function parseTripInternal(rawText, today = getToday()) {
  const fixed = fixTypos(rawText);
  const sN = norm(fixed);
  const l = sN.toLowerCase();

  let where = null;
  let stops = [];
  let abroad = null;
  let guessWhere = 0;
  let home = null;
  let leave = null;
  let nights = null;
  let month = null;
  let mode = null;
  let occ = null;
  let renter = false;
  let lawn = false;
  let kids = false;
  let nKids = 0;
  let kidAges = [];
  let trav = 1;
  let party = ['You'];
  let travGuess = false;
  let family = false;

  const w = {};
  const ch = {};
  const helper = {};
  const pet = { kind: null, kinds: [], name: '', who: null, helper: '', diet: false };
  const house = { who: null, helper: '', alone: false };
  const extras = [];

  // 1. Pets
  const CARE = /\b(sitter|sitting|boarding|kennel|feeds?|feeding|walks?|walking|stays? with|staying with|looks? after|looking after|takes? care|watches|watching|watch|checks? on|checking on|keeping|keeps|vet|litter|leash|named|called)\b/;
  const COMMON = ['dog', 'cat'];
  const noPets = /\bno\s+(?:pets?|animals?|dogs?|cats?)\b|\bdon'?t\s+have\s+(?:any\s+)?(?:pets?|animals?|dogs?|cats?)\b|\bwithout\s+(?:any\s+)?(?:pets?|animals?|dogs?|cats?)\b/.test(l);
  const kinds = [];

  ANIMALS.forEach((a) => {
    if (noPets || kinds.indexOf(a[0]) >= 0) return;
    const re = new RegExp('\\b(?:' + a[1] + ')\\b', 'g');
    let mm;
    let ok = false;
    while ((mm = re.exec(l)) && !ok) {
      const near = l.slice(Math.max(0, mm.index - 45), mm.index + mm[0].length + 45);
      const pre = l.slice(Math.max(0, mm.index - 28), mm.index);
      const post = l.slice(mm.index + mm[0].length, mm.index + mm[0].length + 18);
      if (/^\s*(cafes?|cafés?|island|bay|beach|market|show|park|friendly|sledding|watching|tour|snorkel)\b/.test(post)) continue;
      if (/\b(?:sea|pig|pet[- ]?friendly)\s+$/.test(pre) || /\bhorseback\b/.test(near)) continue;
      if (a[0] === 'pig' && /\bguinea\s+$/.test(pre)) continue;
      if (/\b(our|my|his|her|their)\s+(?:\S+\s+){0,2}$/.test(pre) || /^\s*\(/.test(post) || /\((?:the\s+|our\s+|my\s+)?$/.test(pre) || CARE.test(near)) ok = true;
      else if (COMMON.indexOf(a[0]) >= 0) ok = true;
    }
    if (ok) kinds.push(a[0]);
  });

  if (kinds.length) {
    w.pet = true;
    pet.kind = kinds.length > 1 ? 'pet' : kinds[0];
    pet.kinds = kinds;
  } else if (!noPets && (
    /\b(our|my)\s+(pets?|animals?)\b/.test(l)
    || /\bpets?\b[^.]{0,40}\b(sitter|boarding|kennel|feed)/.test(l)
    || /\b(our|my)\s+(usual\s+|regular\s+)?(?:pet[- ]?)?sitter\b/.test(l)
  )) {
    w.pet = true;
    pet.kind = 'pet';
    pet.kinds = ['pet'];
  }

  const nm = sN.match(new RegExp('\\b(?:' + ANIMALS.map((a) => a[1]).join('|') + ')\\s*,?\\s+(?:named\\s+|called\\s+)?([A-Z][a-z]+)'))
    || sN.match(/\b([A-Z][a-z]+)\s*\((?:the\s+|our\s+|my\s+)?(?:dog|cat)/);
  if (nm && !/^(Stays|Is|With|And|The|Goes|Will|Has|Needs|While|For)$/.test(nm[1])) pet.name = nm[1];

  const ph = w.pet ? petHelper(sN) : null;
  const phRole = w.pet ? petHelperRole(sN) : null;
  const petHelperUncertain = /\b(?:maybe|might|not sure)\b[^.?!]{0,40}\b(?:sister|brother|mom|dad|parents|neighbor|friend|cousin|aunt|uncle|grandma|grandpa|in-laws)\b/.test(l);
  if (ph) {
    if (!petHelperUncertain) pet.who = 'known';
    pet.helper = ph;
  }
  if (w.pet && !pet.who && /\b(?:bringing|taking)\s+(?:our|my|the)\s+(?:small\s+)?(?:dog|cat|pet)\b|\b(?:dog|cat|pet)\s+(?:is\s+)?coming\s+(?:with|along)\b/.test(l)) {
    pet.who = 'with';
  }
  if (w.pet && !pet.who && /\b(boarding|kennel)\b/.test(l) && !(/(?<!\b(?:in|for|of|by|during|this|next)\s)\bmay\b/.test(l) || /\b(might|maybe|not sure|hate|hates|upsets?|or get a sitter)\b/.test(l))) {
    pet.who = 'board';
  }
  if (w.pet && !pet.who && /\b(our|my|the)\s+(usual|regular)\s+(pet[- ]?)?sitter\b/.test(l) && !/\b(booked|unavailable|can'?t|cannot|away|maybe|might|not sure)\b/.test(l)) {
    pet.who = 'usual';
  }
  if (w.pet && !pet.who && /\b(sitter|rover)\b/.test(l) && !/\b(may|might|maybe|not sure|booked|unavailable|can'?t|cannot|away|usual|regular)\b/.test(l)) {
    pet.who = 'paid';
  }
  if (w.pet && /\b(stomach|diet|allerg\w*)\b/.test(l)) pet.diet = true;

  // 2. Topics in said
  const houseCareRe = /\b(house|house-?sitters?|pipes?|sump|vacation\s+(?:house\s+)?check)\b|\b(?:checking|check)\s+(?:on\s+)?(?:our|my|the)\s+(?:place|home|apartment|condo)\b|\b(?:our|my|the)\s+(?:place|home|apartment|condo)\s+(?:will be\s+|is\s+|sits\s+)?empty\b|\bnobody\s+(?:needed|is\s+checking)\b/;
  if (houseCareRe.test(l)) w.house = true;
  if (/\b(nobody|no one)\b/.test(l) && w.house) {
    house.alone = true;
    house.who = 'nobody';
  }
  if (w.house && !house.who && /\bpolice\b.{0,25}\bcheck\b/.test(l)) {
    house.who = 'police';
  }
  if (w.house && !house.who && /\bhouse-?sitter\s+stays?\b/.test(l) && !/\bno,\s*nobody\b/.test(l)) {
    house.who = 'paid';
  }
  if (w.house && !house.who && !(ph && /neighbo/.test(ph)) && !/neighbou?r'?s\s+(kid|teen|teenager|son|daughter|boy|girl)/.test(l) && !/\b(nobody|no one|moved)\b/.test(l)) {
    const hm = sN.match(/\b(?:[Oo]ur|[Mm]y|[Tt]he)\s+neighbou?rs?(?:\s+([A-Z][a-z]+))?/);
    if (hm) {
      if (!/\b(?:not sure|maybe|might)\b[^.?!]{0,30}\bneighbor\b/.test(l)) house.who = 'known';
      house.helper = 'neighbor';
    }
  }

  if (/\b(mail|packages?|amazon|deliver(?:y|ies))\b/.test(l)) w.mail = true;
  if (!/\bno\s+(?:lawn|yard|plants?|garden)\b/.test(l)) {
    if (/\b(plants?|garden|lawn|yard|mow|mowing)\b/.test(l)) w.plants = true;
    if (/\b(lawn|mow|mowing|yard)\b/.test(l)) lawn = true;
  }
  if (/\b(money|budget|cash|cards?|afford|exchange|bank|currency|bills)\b/.test(l)) w.money = true;
  if (/\b(passports?)\b/.test(l)) w.papers = true;
  if (/\b(visas?|entry rules?|entry requirements?|entry permits?|etias|esta|e-?visas?)\b|\b(?:uk|australia)\s+eta\b/.test(l)) w.visa = true;
  if (/\b(phone|esims?|e-sims?|sim cards?|sim|data plans?|roaming|wi-?fi\s+only)\b/.test(l)) w.phone = true;
  if (/\b(pool|hot tub|jacuzzi|spa tub)\b/.test(l)) w.pool = true;
  if (/\b(alarms?|security|cameras?|ring doorbell|break-ins?|break-in|burglar(?:y|s)?|lamps?\s+on\s+timers?|lights?\s+on\s+timers?|safe while)\b/.test(l)) w.security = true;
  if (/\b(driveway|garage)\b|\b(my|our|the)\s+car\b.{0,30}\b(home|stays?|staying|parked|airport\s+parking)\b/.test(l)) w.car = true;

  const hasFlightWords = /\b(fly|flying|flights?|fares?|airfare|plane)\b/.test(l);
  const hasAirportPark = /\bairport\s+parking\b/.test(l) && !/\bnot\s+sure\b/.test(l);
  if (hasFlightWords) {
    w.flights = true;
    w.getting = true;
  }
  if (/\b(parking|park at|airport rides?|ride to the airport|taxi|uber|lyft|rideshare)\b/.test(l)) w.getting = true;
  if (/\b(driv(?:e|ing)|road[- ]?trip|cruise|boat|ferry|trains?|bus|amtrak)\b|\bcar\s+needs\b/.test(l)) w.getting = true;

  // Mode
  const maybeOrMode = /\bmaybe\s+(?:flying|driving)\s+or\s+(?:flying|driving)\b/.test(l);
  if (!maybeOrMode) {
    if (/\b(driv(?:e|ing)|road[- ]?trip)\b|\bcar\s+needs\b/.test(l)) mode = 'car';
    else if (/\b(cruise|boat|ferry)\b/.test(l)) mode = 'boat';
    else if (/\b(trains?|bus|amtrak)\b/.test(l)) mode = 'bus';
    else if (hasFlightWords || hasAirportPark) mode = 'plane';
  }

  // Occasion
  const occM = l.match(/\b(honeymoon|anniversary|birthday|wedding|reunion|babymoon|girls' trip|guys' trip|family visit|visiting (?:my |our )?(?:family|parents|mom|dad|grandma|grandparents|kids))\b/);
  if (occM) occ = occM[1].replace(/^visiting (my |our )?/, 'visit to your ').replace('family visit', 'visit to family');

  // 3. Places (with homeCtx, food, and person-name safety)
  let found = [];
  function fnd(k, n, ab, cp) {
    const re = new RegExp('\\b' + k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'g');
    let mm;
    while ((mm = re.exec(l))) {
      const end = mm.index + mm[0].length;
      if (k === 'turkey' && /^\s+(?:dinner|sandwich|roast|leftovers|soup|salad|meat|breast)\b/i.test(sN.slice(end))) continue;
      if (cp && !/[A-Z]/.test(sN.charAt(mm.index))) continue;
      if (cp && isPersonContext(sN, l, mm.index, end)) continue;
      if (!homeCtx(l, mm.index)) {
        found.push({ i: mm.index, e: end, n, ab });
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
  DOMS.forEach((k) => fnd(k, LOWER_DOMS.has(k) ? k : nice(k), false));
  GAZ.forEach((g) => fnd(norm(g[0]), g[1], true, g[2]));
  EXTRA_GAZ.forEach((g) => fnd(norm(g[0]), g[1], true, g[2]));

  found.sort((a, b) => a.i - b.i || (b.e - b.i) - (a.e - a.i));
  found = found.filter((f, k) => !found.slice(0, k).some((g) => f.i < g.e && f.e > g.i));
  if (found.some((f) => f.n && STATES.indexOf(f.n.toLowerCase()) < 0)) {
    found = found.filter((f) => !f.n || STATES.indexOf(f.n.toLowerCase()) < 0);
  }
  if (found.some((f) => f.n && f.n !== 'camping')) {
    found = found.filter((f) => f.n !== 'camping');
  }
  const named = [];
  const namedObjs = [];
  found.forEach((f) => {
    if (f.n && named.indexOf(f.n) < 0) {
      named.push(f.n);
      namedObjs.push(f);
    }
  });
  if (found.length) {
    const p = namedObjs[0] || found[0];
    if (p.n) where = p.n;
    abroad = p.ab;
    if (namedObjs.length >= 2) {
      const between = l.slice(namedObjs[0].e, namedObjs[1].i);
      if (/^\s*(?:,\s*)?or\s+/.test(between) || /\beither\b/.test(l.slice(Math.max(0, namedObjs[0].i - 12), namedObjs[0].i))) {
        stops = [named[0]];
      } else {
        stops = named.slice(0, 2);
      }
    } else {
      stops = named.slice(0, 1);
    }
  }

  if (!where) {
    const STOPW = /^(I|We|My|Our|The|A|An|It|He|She|They|Me|Us|January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|Christmas|Thanksgiving|Easter|New|Next|This|Spring|Summer|Fall|Autumn|Winter|Mom|Dad|Grandma|Grandpa|Pepper|Ana|Bath)$/;
    const PL = "[A-Z][\\p{L}'’-]+";
    const re = new RegExp('\\b(?:to|in|visit|visiting|explore|exploring|around|see|seeing)\\s+(' + PL + '(?:\\s+(?:' + PL + '|de|del|da|di|la|el|le|do|dos))*)(?:\\s+and\\s+(' + PL + '(?:\\s+' + PL + ')*))?', 'gu');
    let fm;
    while ((fm = re.exec(sN))) {
      if (homeCtx(l, fm.index + fm[0].indexOf(fm[1]))) continue;
      const nm1 = fm[1].split(/\s+/).filter((x, i) => (i === 0 ? !STOPW.test(x) : true)).join(' ');
      if (!nm1 || STOPW.test(nm1.split(' ')[0])) continue;
      where = nm1;
      stops = fm[2] && !STOPW.test(fm[2]) ? [nm1, fm[2]] : [nm1];
      guessWhere = 1;
      break;
    }
  }
  if (/\b(abroad|overseas|international)\b/.test(l)) abroad = true;

  // 4. Home origin airport
  const AL = Object.assign({
    philly: 'PHL', nyc: 'JFK', 'new york': 'JFK', manhattan: 'JFK', brooklyn: 'JFK',
    dc: 'IAD', 'd.c.': 'IAD', vegas: 'LAS', la: 'LAX', sf: 'SFO', 'bay area': 'SFO',
    jersey: 'EWR', 'new jersey': 'EWR', minneapolis: 'MSP', 'twin cities': 'MSP',
    'fort lauderdale': 'FLL', 'south florida': 'MIA',
  }, EXTRA_ALIASES);
  const homeRx = /\b(?:from|live in|lives in|living in|based in|out of|home is|rent(?:ing)?(?:\s+(?:an?\s+(?:apartment|condo)|from\s+a\s+landlord))?\s+in|(?:apartment|condo)(?:\s+with\s+[^.;]{0,30})?\s+in)\s+([a-z .]+)/g;
  let hm2;
  while ((hm2 = homeRx.exec(l))) {
    const cand = hm2[1].trim();
    Object.keys(AL).forEach((k) => { if (!home && cand.indexOf(k) === 0) home = AL[k]; });
    AIR.forEach((a) => {
      if (!home && (cand.indexOf(a[0].toLowerCase()) === 0 || cand.indexOf(a[1].toLowerCase()) === 0)) home = a[0];
    });
    if (home) break;
  }

  // 5. Dates (leave, nights, month)
  const rx = new RegExp('\\b' + MRX + '\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?\\s*(?:-|\u2013|to|until|till|through|thru)\\s*(?:' + MRX + '\\.?\\s+)?(\\d{1,2})(?:st|nd|rd|th)?\\b');
  const rx2 = new RegExp('\\b(\\d{1,2})(?:st|nd|rd|th)?\\s*(?:-|\u2013|to|until|through)\\s*(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?' + MRX + '\\b');
  let r = l.match(rx);
  let done = false;
  if (r) {
    const m1 = mIdx(r[1]);
    const d1 = +r[2];
    const m2 = r[3] ? mIdx(r[3]) : m1;
    const d2 = +r[4];
    const L = futureDate(m1, d1, today);
    let B = D(L.getUTCFullYear(), m2, d2);
    if (B <= L) B = D(L.getUTCFullYear() + 1, m2, d2);
    leave = L;
    nights = Math.round((B - L) / 864e5);
    month = null;
    done = true;
  } else if ((r = l.match(rx2))) {
    const mm2 = mIdx(r[3]);
    const L3 = futureDate(mm2, +r[1], today);
    const B3 = D(L3.getUTCFullYear(), mm2, +r[2]);
    if (B3 > L3) {
      leave = L3;
      nights = Math.round((B3 - L3) / 864e5);
      month = null;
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
    if (mi < 0 && /\bspring break\b/.test(l)) mi = 2;
    const rw = l.match(/\bin (\d+|a|one|two|three|four|five|six|seven|eight|nine|ten) (weeks?|days?)\b/);
    if (rw && !leave) {
      const nn = +rw[1] || NUMW[rw[1]] || 1;
      leave = new Date(today.getTime() + nn * (/^w/.test(rw[2]) ? 7 : 1) * 864e5);
      mi = -2;
    }
    if (/\b(this|next) weekend\b/.test(l) && !leave) {
      const dd = today.getUTCDay();
      const sat = (6 - dd + 7) % 7 || 7;
      leave = new Date(today.getTime() + (sat + (/next weekend/.test(l) ? 7 : 0) - 1) * 864e5);
      if (!nights) nights = 2;
      mi = -2;
    }
    if (mi < 0 && /\bchristmas\b/.test(l)) mi = 11;
    if (mi < 0 && /\bthanksgiving\b/.test(l)) mi = 10;
    if (mi < 0 && /\bsummer\b/.test(l)) mi = 6;
    if (mi < 0 && /\bspring\b/.test(l)) mi = 3;
    if (mi >= 0 && !leave) {
      month = mi;
      const m3 = l.match(new RegExp('\\b(?:' + MONTHS[mi].toLowerCase() + '|' + MONTHS[mi].slice(0, 3).toLowerCase() + ')\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b'));
      if (m3) leave = futureDate(mi, +m3[1], today);
    }
    const lForNights = l.replace(/\bin (?:\d+|a|one|two|three|four|five|six|seven|eight|nine|ten) (?:weeks?|days?)\b/g, ' ');
    const n2 = lForNights.match(/\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten|twelve|fourteen|a)(?:[\s-]+)(nights?|days?|weeks?)\b/);
    if (n2) nights = (+n2[1] || NUMW[n2[1]] || 1) * (/^w/.test(n2[2]) ? 7 : 1);
    if (!nights && /\blong weekend\b/.test(l)) nights = 3;
  }
  if (leave) month = null;

  // 6. People & party
  const pty = readParty(sN, l, pet.name);
  trav = pty.n;
  party = pty.labels;
  kidAges = pty.ages;
  travGuess = pty.guess;
  if (pty.kids) {
    kids = true;
    nKids = pty.kids;
  }

  // 7. Extras, renter, family
  EXTRA.forEach((x) => {
    if (x.k === 'mow' && /\bno\s+(?:lawn|yard)\b/.test(l)) return;
    if (x.re.test(l)) extras.push(x.k);
  });
  if (/\b(rent|renting|apartment|condo|landlord|lobby)\b/.test(l)) renter = true;
  if (!/\bno\s+(?:kids?|children)\b/.test(l) && /\b(kids?|children|son|daughter|family of)\b/.test(l)) kids = true;
  if (/\b(?:with|visit|visiting|see|seeing|at|to)\s+(?:[a-z]+'s\s+|my\s+|our\s+|the\s+)?(?:family|parents|mom|dad|grandma|grandpa|grandparents|cousins?|in-laws|relatives|grandkids)\b/.test(l)
    && !/\b(?:stays?|staying)\s+with\b/.test(l)) family = true;

  // 8. Said & Worries & Pre-filled answers
  const saidList = CANONICAL_TOPICS.filter((id) => !!w[id]);
  const wSet = new Set(saidList);
  if (saidList.length === 0 && fixed.trim()) wSet.add('mail');
  wSet.add('house');
  if (mode !== null || wSet.has('flights')) wSet.add('getting');
  if (abroad === true) wSet.add('papers');
  const worriesList = CANONICAL_TOPICS.filter((id) => wSet.has(id));

  if (pet.who) ch.pet = pet.who;
  if (house.who) ch.house = house.who;
  if (w.flights) {
    if (/\b(?:already\s+(?:have|booked|bought)|have\s+(?:our|my)\s+flights|flights\s+are\s+booked)\b/.test(l) && !/\bnot\s+(?:booked|bought)\b/.test(l)) {
      ch.flights = 'have';
    } else if (/\b(?:not\s+(?:booked|bought)\s+yet|haven'?t\s+(?:booked|bought)|still\s+looking\s+for\s+flights|need\s+to\s+book\s+flights)\b/.test(l)) {
      ch.flights = 'search';
    }
  }
  if (w.getting) {
    if (/\b(?:airport\s+parking|parking\s+at\s+the\s+(?:port|airport)|park\s+at\s+the\s+(?:port|airport))\b/.test(l) && !/\bnot\s+sure\b/.test(l)) ch.getting = 'park';
    else if (/\b(?:taxi|uber|lyft|rideshare)\s+to\s+the\s+airport\b/.test(l)) ch.getting = 'ride';
    else if (/\bcar\s+needs\b.{0,25}\bcheck\b/.test(l)) ch.getting = 'chk';
    else if (mode === 'bus' && /\bnot\s+(?:booked|bought)\s+yet\b/.test(l)) ch.getting = 'need';
    else if (mode === 'bus' && /\bgot\s+(?:our|my|the)\s+(?:train|bus|amtrak)\s+tickets?\b/.test(l)) ch.getting = 'ok';
  }
  if (w.papers) {
    if (/\bpassport\s+renewal\b/.test(l)) ch.papers = 'renew';
    else if (/\bnot\s+sure\s+about\s+passports?\b/.test(l)) ch.papers = 'unsure';
  }
  if (w.visa) {
    if (/\bapplied\s+for\b.{0,30}\b(?:visa|eta|etias|esta)\b/.test(l)) ch.visa = 'applied';
    else if (/\balready\s+checked\s+(?:entry|visa)\b/.test(l)) ch.visa = 'checked';
    else if (/\bneed\s+(?:an?\s+)?e-?visa\b/.test(l)) ch.visa = 'need';
  }
  if (w.money) {
    if (/\b(?:no-?fee\s+)?travel\s+(?:money\s+)?card\b/.test(l)) ch.money = 'wise';
    else if (/\busual\s+(?:credit\s+)?card\b/.test(l)) ch.money = 'usual';
    else if (/\bpay\s+bills\b/.test(l)) ch.money = 'bills';
  }
  if (w.phone && abroad !== false) {
    if (/\be-?sims?\b/.test(l)) ch.phone = 'esim';
    else if (/\bcarrier\b.{0,20}\b(?:roaming|plan)\b/.test(l)) ch.phone = 'carrier';
    else if (/\bwi-?fi\s+only\b/.test(l)) ch.phone = 'wifi';
  }
  if (w.security) {
    if (/\b(?:alarms?|cameras?|ring\s+doorbell)\b/.test(l)) ch.security = 'alarm';
    else if (/\b(?:lamps?|lights?)\s+on\s+timers?\b/.test(l)) ch.security = 'lights';
  }
  if (w.mail) {
    if (/\bmail\s+(?:forwarding|scanned|scanning)\b/.test(l) && nights > 30) ch.mail = 'scan';
    else if (/\bmail\s+hold\b|\bholding\s+mail\b/.test(l)) ch.mail = 'hold';
    else if (/\b(?:grab|picks?\s+up)\s+(?:our|my|the)\s+mail\b/.test(l)) ch.mail = 'grab';
  }
  if (w.plants && (pet.helper || house.helper) && /\bwatering\s+the\s+plants\b/.test(l)) {
    ch.plants = 'grab';
  }
  if (w.pool) {
    if (/\bpool\s+service\b/.test(l)) ch.pool = 'service';
    else if (/\bpool\s+needs\s+someone\b/.test(l)) ch.pool = 'someone';
    else if (/\bbalance\s+the\s+pool\s+ourselves\b/.test(l)) ch.pool = 'self';
  }
  if (w.car) {
    if (/\bcar\s+to\s+airport\s+parking\b/.test(l)) ch.car = 'airport';
    else if (/\bin\s+the\s+garage\b/.test(l)) ch.car = 'garage';
    else if (/\bin\s+the\s+driveway\b/.test(l)) ch.car = 'drive';
  }

  if (pet.helper) helper.pet = pet.helper;
  if (house.helper) helper.house = house.helper;

  const orderedCh = {};
  CANONICAL_TOPICS.forEach((id) => {
    if (ch[id] !== undefined) orderedCh[id] = ch[id];
  });

  const country = resolveCountry(where, abroad);
  const patch = {
    trip: {
      where,
      stops,
      country,
      abroad,
      leave: leave ? leave.toISOString().slice(0, 10) : null,
      nights,
      month,
      mode,
      home,
      trav,
      kids,
      family,
      occ,
    },
    party: {
      adults: pty.adults,
      kids: pty.paddedKids,
      check: travGuess,
    },
    said: saidList,
    worries: worriesList,
    answers: orderedCh,
    pet: {
      kinds: pet.kinds.slice(),
      diet: pet.diet,
    },
    helpers: {
      pet: ph ? { label: phRole || canonicalHelperLabel(ph) } : null,
      house: helper.house ? { label: canonicalHelperLabel(helper.house) } : null,
    },
    extras: extras.slice().sort(),
    renter,
    lawn,
  };

  return {
    patch,
    _ui: {
      where,
      stops,
      abroad,
      guessWhere,
      home,
      leave,
      nights,
      month,
      mode,
      occ,
      renter,
      lawn,
      kids,
      nKids,
      kidAges,
      trav,
      party,
      travGuess,
      family,
      w,
      ch,
      helper,
      pet,
      house,
      extras,
    },
  };
}

export function readTrip(text, options = {}) {
  const today = options && options.today instanceof Date ? options.today : getToday();
  return parseTripInternal(text, today).patch;
}

export function readWords(s) {
  const { patch, _ui } = parseTripInternal(s, getToday());
  S._readerSaid = patch.said.slice();

  Object.keys(_ui.w).forEach((k) => { if (_ui.w[k]) S.w[k] = true; });
  Object.keys(_ui.ch).forEach((k) => {
    if (!S.ch[k] && !(S.userCh || {})[k]) S.ch[k] = _ui.ch[k];
  });
  Object.keys(_ui.helper).forEach((k) => {
    if (_ui.helper[k] && !S.helper[k]) S.helper[k] = _ui.helper[k];
  });

  if (_ui.pet.kinds.length) {
    S.pet.kind = _ui.pet.kind;
    S.pet.kinds = _ui.pet.kinds.slice();
  }
  if (_ui.pet.name) S.pet.name = _ui.pet.name;
  if (_ui.pet.who) S.pet.who = _ui.pet.who;
  if (_ui.pet.helper) S.pet.helper = _ui.pet.helper;
  if (_ui.pet.diet) S.pet.diet = true;

  if (_ui.house.alone) S.house.alone = true;
  if (_ui.house.who) S.house.who = _ui.house.who;
  if (_ui.house.helper) S.house.helper = _ui.house.helper;

  if (_ui.mode && !S.mode) S.mode = _ui.mode;
  if (_ui.occ && !S.occ) S.occ = _ui.occ;

  if (!S.userWhere && _ui.where) {
    S.where = _ui.where;
    S.stops = _ui.stops.slice();
    if (_ui.guessWhere) S.guessWhere = 1;
  }
  if (!S.userAbroad && _ui.abroad != null) S.abroad = _ui.abroad;
  if (!S.userHome && _ui.home) S.home = _ui.home;

  if (!S.userDates) {
    if (_ui.leave) {
      S.leave = _ui.leave;
      S.month = null;
    } else if (_ui.month != null && S.month == null) {
      S.month = _ui.month;
    }
    if (!S.userNights && _ui.nights != null) S.nights = _ui.nights;
  }

  if (!S.userTrav && !S.trav) {
    S.trav = _ui.trav;
    S.party = _ui.party.slice();
    S.kidAges = _ui.kidAges.slice();
    S.travGuess = _ui.travGuess;
    if (_ui.kids) {
      S.kids = true;
      S.nKids = _ui.nKids;
    }
  }

  S.extras = _ui.extras.slice();
  if (_ui.renter) S.renter = true;
  if (_ui.lawn) S.lawn = true;
  if (_ui.kids) S.kids = true;
  if (_ui.family) S.family = true;
}

export function finishPlanState(hasText) {
  S.said = {};
  if (Array.isArray(S._readerSaid)) {
    S._readerSaid.forEach((k) => {
      if (!(S.ansW || {})[k]) S.said[k] = 1;
    });
  } else {
    Object.keys(S.w).forEach((k) => {
      if (S.w[k] && !(S.ansW || {})[k]) S.said[k] = 1;
    });
  }
  if (S.tapW) {
    Object.keys(S.tapW).forEach((k) => {
      if (S.tapW[k] && !(S.ansW || {})[k]) S.said[k] = 1;
    });
  }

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
