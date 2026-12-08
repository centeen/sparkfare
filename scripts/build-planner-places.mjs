#!/usr/bin/env node
// Generates planner/places.json from canonical Sparkfare data sources:
//   - src/data/leaveByRules.js (DESTINATION_COUNTRY_MAP, COUNTRY_NAMES, LEAVE_BY_DESTINATIONS)
//   - .github/workflows/hourly-multi-origin-fetch.yml (23 canonical fetched origins)
//   - src/emailTemplates/helpers.js (ORIGIN_CITIES)
//   - sparkfare_destinations.json (40 canonical destinations)
//   - sparkfare_ranked_deals*.json (live ranked-deals destinations and IATA codes)
//
// Run:
//   node scripts/build-planner-places.mjs          write planner/places.json
//   node scripts/build-planner-places.mjs --check  exit 1 if planner/places.json is stale

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DESTINATION_COUNTRY_MAP,
  COUNTRY_NAMES,
  LEAVE_BY_DESTINATIONS,
} from '../src/data/leaveByRules.js';

const DEFAULT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const normKey = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

// Verified real IATA airport codes for Sparkfare destinations when no active deal link carries one.
const DESTINATION_IATA_OVERRIDES = {
  'Algarve, Portugal': ['FAO'],
  'Amalfi Coast, Italy': ['NAP'],
  'Antigua, Guatemala': ['GUA'],
  'Athens, Greece': ['ATH'],
  'Baku, Azerbaijan': ['GYD'],
  'Bali, Indonesia': ['DPS'],
  'Bogota, Colombia': ['BOG'],
  'Bucharest, Romania': ['OTP'],
  'Budapest, Hungary': ['BUD'],
  'Buenos Aires, Argentina': ['EZE', 'AEP'],
  'Cape Town, South Africa': ['CPT'],
  'Cappadocia, Turkey': ['ASR', 'NAV'],
  'Cebu, Philippines': ['CEB'],
  'Cusco, Peru': ['CUZ'],
  'Da Nang, Vietnam': ['DAD'],
  'Dubrovnik, Croatia': ['DBV'],
  'Guatemala City, Guatemala': ['GUA'],
  'Ho Chi Minh City, Vietnam': ['SGN'],
  'Krakow, Poland': ['KRK'],
  'Larnaca, Cyprus': ['LCA'],
  'Lisbon, Portugal': ['LIS'],
  'Luxor, Egypt': ['LXR'],
  'Madrid, Spain': ['MAD'],
  'Maldives (Male)': ['MLE'],
  'Mallorca, Spain': ['PMI'],
  'Marrakech, Morocco': ['RAK'],
  'Muscat, Oman': ['MCT'],
  'Oaxaca, Mexico': ['OAX'],
  'Petra, Jordan': ['AMM'],
  'Phuket, Thailand': ['HKT'],
  'Prague, Czechia': ['PRG'],
  'Rio de Janeiro, Brazil': ['GIG', 'SDU'],
  'San Jose, Costa Rica': ['SJO', 'LIR'],
  'Sofia / Borovets, Bulgaria': ['SOF'],
  'Sydney, Australia': ['SYD'],
  'Taipei, Taiwan': ['TPE'],
  'Tbilisi, Georgia': ['TBS'],
  'Thessaloniki, Greece': ['SKG'],
  'Tokyo, Japan': ['NRT', 'HND'],
  'Tulum, Mexico': ['CUN', 'TQO'],
};

// Display-friendly planner labels and extra aliases for the 40 Sparkfare destinations.
const DESTINATION_DISPLAY_OVERRIDES = {
  'Algarve, Portugal': { name: 'the Algarve', aliases: ['Algarve', 'the Algarve', 'Faro'] },
  'Amalfi Coast, Italy': { name: 'the Amalfi Coast', aliases: ['Amalfi Coast', 'the Amalfi Coast', 'Amalfi'] },
  'Bogota, Colombia': { name: 'Bogotá', aliases: ['Bogotá', 'Bogota'] },
  'Krakow, Poland': { name: 'Kraków', aliases: ['Kraków', 'Krakow'] },
  'Maldives (Male)': { name: 'the Maldives', aliases: ['Maldives', 'the Maldives', 'Malé', 'Male', 'Maldives (Male)'] },
  'San Jose, Costa Rica': { name: 'San José, Costa Rica', aliases: ['San Jose, Costa Rica', 'San José, Costa Rica', 'San Jose', 'San José'] },
  'Sofia / Borovets, Bulgaria': { name: 'Sofia', aliases: ['Sofia / Borovets', 'Sofia', 'Borovets'] },
};

// Extra countries beyond leaveByRules.COUNTRY_NAMES (world gazetteer + US).
const EXTRA_COUNTRY_NAMES = {
  AD: 'Andorra',
  AE: 'the UAE',
  AF: 'Afghanistan',
  AG: 'Antigua and Barbuda',
  AI: 'Anguilla',
  AL: 'Albania',
  AM: 'Armenia',
  AO: 'Angola',
  AT: 'Austria',
  AW: 'Aruba',
  BA: 'Bosnia and Herzegovina',
  BB: 'Barbados',
  BD: 'Bangladesh',
  BE: 'Belgium',
  BH: 'Bahrain',
  BJ: 'Benin',
  BM: 'Bermuda',
  BO: 'Bolivia',
  BS: 'the Bahamas',
  BT: 'Bhutan',
  BW: 'Botswana',
  BZ: 'Belize',
  CA: 'Canada',
  CH: 'Switzerland',
  CI: 'Ivory Coast',
  CL: 'Chile',
  CN: 'China',
  CU: 'Cuba',
  CV: 'Cape Verde',
  CW: 'Curaçao',
  DE: 'Germany',
  DK: 'Denmark',
  DM: 'Dominica',
  DO: 'the Dominican Republic',
  DZ: 'Algeria',
  EC: 'Ecuador',
  EE: 'Estonia',
  ET: 'Ethiopia',
  FI: 'Finland',
  FJ: 'Fiji',
  FR: 'France',
  GB: 'the UK',
  GD: 'Grenada',
  GH: 'Ghana',
  GI: 'Gibraltar',
  GL: 'Greenland',
  HK: 'Hong Kong',
  HN: 'Honduras',
  IE: 'Ireland',
  IL: 'Israel',
  IN: 'India',
  IQ: 'Iraq',
  IR: 'Iran',
  IS: 'Iceland',
  JM: 'Jamaica',
  KE: 'Kenya',
  KG: 'Kyrgyzstan',
  KH: 'Cambodia',
  KN: 'St. Kitts and Nevis',
  KR: 'South Korea',
  KW: 'Kuwait',
  KY: 'the Cayman Islands',
  KZ: 'Kazakhstan',
  LA: 'Laos',
  LB: 'Lebanon',
  LC: 'St. Lucia',
  LI: 'Liechtenstein',
  LK: 'Sri Lanka',
  LT: 'Lithuania',
  LU: 'Luxembourg',
  LV: 'Latvia',
  MC: 'Monaco',
  MD: 'Moldova',
  ME: 'Montenegro',
  MG: 'Madagascar',
  MK: 'North Macedonia',
  MM: 'Myanmar',
  MN: 'Mongolia',
  MO: 'Macau',
  MQ: 'Martinique',
  MT: 'Malta',
  MU: 'Mauritius',
  MW: 'Malawi',
  MY: 'Malaysia',
  MZ: 'Mozambique',
  NA: 'Namibia',
  NG: 'Nigeria',
  NI: 'Nicaragua',
  NL: 'the Netherlands',
  NO: 'Norway',
  NP: 'Nepal',
  NZ: 'New Zealand',
  PA: 'Panama',
  PF: 'French Polynesia',
  PG: 'Papua New Guinea',
  PK: 'Pakistan',
  PW: 'Palau',
  PY: 'Paraguay',
  QA: 'Qatar',
  RS: 'Serbia',
  RU: 'Russia',
  RW: 'Rwanda',
  SA: 'Saudi Arabia',
  SC: 'Seychelles',
  SE: 'Sweden',
  SG: 'Singapore',
  SI: 'Slovenia',
  SK: 'Slovakia',
  SL: 'Sierra Leone',
  SM: 'San Marino',
  SN: 'Senegal',
  SV: 'El Salvador',
  TC: 'Turks and Caicos',
  TJ: 'Tajikistan',
  TN: 'Tunisia',
  TO: 'Tonga',
  TT: 'Trinidad and Tobago',
  TZ: 'Tanzania',
  UA: 'Ukraine',
  UG: 'Uganda',
  US: 'United States',
  UY: 'Uruguay',
  UZ: 'Uzbekistan',
  VA: 'Vatican City',
  VC: 'St. Vincent and the Grenadines',
  VE: 'Venezuela',
  VU: 'Vanuatu',
  WS: 'Samoa',
  XK: 'Kosovo',
  ZM: 'Zambia',
  ZW: 'Zimbabwe',
};

// Broader international gazetteer for trip-text recognition.
// Note: 'san jose' bare is intentionally omitted from free-text abroad matching so
// "San Jose in Costa Rica" resolves to Costa Rica as expected by the Gate A corpus;
// 'San Jose, Costa Rica' is present via destinations.
// 'georgia' is a US state in domestic.states; 'Tbilisi, Georgia' and 'Tbilisi' resolve to GE.
const WORLD_ABROAD_PLACES = [
  // Countries & territories
  ['afghanistan', 'Afghanistan', 'AF'],
  ['albania', 'Albania', 'AL'],
  ['algeria', 'Algeria', 'DZ'],
  ['andorra', 'Andorra', 'AD'],
  ['angola', 'Angola', 'AO'],
  ['anguilla', 'Anguilla', 'AI'],
  ['antigua', 'Antigua', 'GT'], // Matches DESTINATION_COUNTRY_MAP['Antigua'] -> GT; 'Antigua, Guatemala' is also in destinations
  ['argentina', 'Argentina', 'AR'],
  ['armenia', 'Armenia', 'AM'],
  ['aruba', 'Aruba', 'AW'],
  ['australia', 'Australia', 'AU'],
  ['austria', 'Austria', 'AT'],
  ['azerbaijan', 'Azerbaijan', 'AZ'],
  ['bahamas', 'the Bahamas', 'BS'],
  ['bahrain', 'Bahrain', 'BH'],
  ['bangladesh', 'Bangladesh', 'BD'],
  ['barbados', 'Barbados', 'BB'],
  ['belgium', 'Belgium', 'BE'],
  ['belize', 'Belize', 'BZ'],
  ['benin', 'Benin', 'BJ'],
  ['bermuda', 'Bermuda', 'BM'],
  ['bhutan', 'Bhutan', 'BT'],
  ['bolivia', 'Bolivia', 'BO'],
  ['bosnia', 'Bosnia', 'BA'],
  ['botswana', 'Botswana', 'BW'],
  ['brazil', 'Brazil', 'BR'],
  ['brunei', 'Brunei', 'BN'],
  ['bulgaria', 'Bulgaria', 'BG'],
  ['cambodia', 'Cambodia', 'KH'],
  ['cameroon', 'Cameroon', 'CM'],
  ['canada', 'Canada', 'CA'],
  ['cape verde', 'Cape Verde', 'CV'],
  ['cayman islands', 'the Cayman Islands', 'KY'],
  ['chile', 'Chile', 'CL'],
  ['china', 'China', 'CN'],
  ['colombia', 'Colombia', 'CO'],
  ['costa rica', 'Costa Rica', 'CR'],
  ['croatia', 'Croatia', 'HR'],
  ['cuba', 'Cuba', 'CU'],
  ['curacao', 'Curaçao', 'CW', 0, ['Curaçao', 'Curacao']],
  ['cyprus', 'Cyprus', 'CY'],
  ['czech republic', 'Czechia', 'CZ'],
  ['czechia', 'Czechia', 'CZ'],
  ['denmark', 'Denmark', 'DK'],
  ['dominica', 'Dominica', 'DM'],
  ['dominican republic', 'the Dominican Republic', 'DO'],
  ['ecuador', 'Ecuador', 'EC'],
  ['egypt', 'Egypt', 'EG'],
  ['el salvador', 'El Salvador', 'SV'],
  ['england', 'England', 'GB'],
  ['estonia', 'Estonia', 'EE'],
  ['ethiopia', 'Ethiopia', 'ET'],
  ['fiji', 'Fiji', 'FJ'],
  ['finland', 'Finland', 'FI'],
  ['france', 'France', 'FR'],
  ['french polynesia', 'French Polynesia', 'PF'],
  ['germany', 'Germany', 'DE'],
  ['ghana', 'Ghana', 'GH'],
  ['gibraltar', 'Gibraltar', 'GI'],
  ['greece', 'Greece', 'GR'],
  ['greenland', 'Greenland', 'GL'],
  ['grenada', 'Grenada', 'GD'],
  ['guatemala', 'Guatemala', 'GT'],
  ['honduras', 'Honduras', 'HN'],
  ['hong kong', 'Hong Kong', 'HK'],
  ['hungary', 'Hungary', 'HU'],
  ['iceland', 'Iceland', 'IS'],
  ['india', 'India', 'IN'],
  ['indonesia', 'Indonesia', 'ID'],
  ['iran', 'Iran', 'IR'],
  ['iraq', 'Iraq', 'IQ'],
  ['ireland', 'Ireland', 'IE'],
  ['israel', 'Israel', 'IL'],
  ['italy', 'Italy', 'IT'],
  ['ivory coast', 'Ivory Coast', 'CI'],
  ['jamaica', 'Jamaica', 'JM'],
  ['japan', 'Japan', 'JP'],
  ['jordan', 'Jordan', 'JO', 1],
  ['kazakhstan', 'Kazakhstan', 'KZ'],
  ['kenya', 'Kenya', 'KE'],
  ['south korea', 'South Korea', 'KR'],
  ['korea', 'Korea', 'KR'],
  ['kosovo', 'Kosovo', 'XK'],
  ['kuwait', 'Kuwait', 'KW'],
  ['kyrgyzstan', 'Kyrgyzstan', 'KG'],
  ['laos', 'Laos', 'LA'],
  ['latvia', 'Latvia', 'LV'],
  ['lebanon', 'Lebanon', 'LB'],
  ['liechtenstein', 'Liechtenstein', 'LI'],
  ['lithuania', 'Lithuania', 'LT'],
  ['luxembourg', 'Luxembourg', 'LU'],
  ['macau', 'Macau', 'MO'],
  ['madagascar', 'Madagascar', 'MG'],
  ['malawi', 'Malawi', 'MW'],
  ['malaysia', 'Malaysia', 'MY'],
  ['maldives', 'the Maldives', 'MV', 0, ['Maldives', 'the Maldives', 'Malé', 'Male', 'Maldives (Male)']],
  ['malta', 'Malta', 'MT'],
  ['martinique', 'Martinique', 'MQ'],
  ['mauritius', 'Mauritius', 'MU'],
  ['mexico', 'Mexico', 'MX'],
  ['moldova', 'Moldova', 'MD'],
  ['monaco', 'Monaco', 'MC'],
  ['mongolia', 'Mongolia', 'MN'],
  ['montenegro', 'Montenegro', 'ME'],
  ['morocco', 'Morocco', 'MA'],
  ['mozambique', 'Mozambique', 'MZ'],
  ['myanmar', 'Myanmar', 'MM'],
  ['namibia', 'Namibia', 'NA'],
  ['nepal', 'Nepal', 'NP'],
  ['netherlands', 'the Netherlands', 'NL'],
  ['holland', 'Holland', 'NL'],
  ['new zealand', 'New Zealand', 'NZ'],
  ['nicaragua', 'Nicaragua', 'NI'],
  ['nigeria', 'Nigeria', 'NG'],
  ['north macedonia', 'North Macedonia', 'MK'],
  ['northern ireland', 'Northern Ireland', 'GB'],
  ['norway', 'Norway', 'NO'],
  ['oman', 'Oman', 'OM'],
  ['pakistan', 'Pakistan', 'PK'],
  ['palau', 'Palau', 'PW'],
  ['panama', 'Panama', 'PA'],
  ['papua new guinea', 'Papua New Guinea', 'PG'],
  ['paraguay', 'Paraguay', 'PY'],
  ['peru', 'Peru', 'PE'],
  ['philippines', 'the Philippines', 'PH'],
  ['poland', 'Poland', 'PL'],
  ['portugal', 'Portugal', 'PT'],
  ['qatar', 'Qatar', 'QA'],
  ['romania', 'Romania', 'RO'],
  ['russia', 'Russia', 'RU'],
  ['rwanda', 'Rwanda', 'RW'],
  ['saint lucia', 'St. Lucia', 'LC'],
  ['st lucia', 'St. Lucia', 'LC'],
  ['st kitts', 'St. Kitts', 'KN'],
  ['samoa', 'Samoa', 'WS'],
  ['san marino', 'San Marino', 'SM'],
  ['saudi arabia', 'Saudi Arabia', 'SA'],
  ['scotland', 'Scotland', 'GB'],
  ['senegal', 'Senegal', 'SN'],
  ['serbia', 'Serbia', 'RS'],
  ['seychelles', 'Seychelles', 'SC'],
  ['sierra leone', 'Sierra Leone', 'SL'],
  ['singapore', 'Singapore', 'SG'],
  ['slovakia', 'Slovakia', 'SK'],
  ['slovenia', 'Slovenia', 'SI'],
  ['south africa', 'South Africa', 'ZA'],
  ['spain', 'Spain', 'ES'],
  ['sri lanka', 'Sri Lanka', 'LK'],
  ['st vincent', 'St. Vincent', 'VC'],
  ['sweden', 'Sweden', 'SE'],
  ['switzerland', 'Switzerland', 'CH'],
  ['taiwan', 'Taiwan', 'TW'],
  ['tajikistan', 'Tajikistan', 'TJ'],
  ['tanzania', 'Tanzania', 'TZ'],
  ['thailand', 'Thailand', 'TH'],
  ['tonga', 'Tonga', 'TO'],
  ['trinidad', 'Trinidad and Tobago', 'TT'],
  ['tunisia', 'Tunisia', 'TN'],
  ['turkey', 'Turkey', 'TR', 1],
  ['turkiye', 'Türkiye', 'TR', 0, ['Türkiye', 'Turkiye']],
  ['turks and caicos', 'Turks and Caicos', 'TC'],
  ['uganda', 'Uganda', 'UG'],
  ['ukraine', 'Ukraine', 'UA'],
  ['united arab emirates', 'the UAE', 'AE'],
  ['uae', 'the UAE', 'AE'],
  ['united kingdom', 'the UK', 'GB'],
  ['uruguay', 'Uruguay', 'UY'],
  ['uzbekistan', 'Uzbekistan', 'UZ'],
  ['vanuatu', 'Vanuatu', 'VU'],
  ['vatican', 'Vatican', 'VA'],
  ['venezuela', 'Venezuela', 'VE'],
  ['vietnam', 'Vietnam', 'VN'],
  ['wales', 'Wales', 'GB'],
  ['zambia', 'Zambia', 'ZM'],
  ['zanzibar', 'Zanzibar', 'TZ'],
  ['zimbabwe', 'Zimbabwe', 'ZW'],

  // Broad international regions / markers
  ['europe', null, null],
  ['asia', null, null],
  ['africa', null, null],
  ['south america', null, null],
  ['central america', null, null],
  ['caribbean', null, null],
  ['scandinavia', null, null],
  ['middle east', null, null],
  ['southeast asia', null, null],
  ['abroad', null, null],
  ['overseas', null, null],

  // Major international cities & regions
  ['london', 'London', 'GB'],
  ['paris', 'Paris', 'FR'],
  ['rome', 'Rome', 'IT'],
  ['florence', 'Florence', 'IT'],
  ['venice', 'Venice', 'IT'],
  ['milan', 'Milan', 'IT'],
  ['bologna', 'Bologna', 'IT'],
  ['turin', 'Turin', 'IT'],
  ['verona', 'Verona', 'IT'],
  ['pisa', 'Pisa', 'IT'],
  ['siena', 'Siena', 'IT'],
  ['sorrento', 'Sorrento', 'IT'],
  ['positano', 'Positano', 'IT'],
  ['capri', 'Capri', 'IT'],
  ['palermo', 'Palermo', 'IT'],
  ['catania', 'Catania', 'IT'],
  ['bari', 'Bari', 'IT'],
  ['lecce', 'Lecce', 'IT'],
  ['genoa', 'Genoa', 'IT'],
  ['lake como', 'Lake Como', 'IT'],
  ['como', 'Como', 'IT', 1],
  ['cinque terre', 'Cinque Terre', 'IT'],
  ['amalfi coast', 'the Amalfi Coast', 'IT'],
  ['amalfi', 'the Amalfi Coast', 'IT'],
  ['tuscany', 'Tuscany', 'IT'],
  ['sicily', 'Sicily', 'IT'],
  ['sardinia', 'Sardinia', 'IT'],
  ['puglia', 'Puglia', 'IT'],
  ['dolomites', 'the Dolomites', 'IT'],
  ['madrid', 'Madrid', 'ES'],
  ['barcelona', 'Barcelona', 'ES'],
  ['seville', 'Seville', 'ES'],
  ['sevilla', 'Sevilla', 'ES'],
  ['granada', 'Granada', 'ES'],
  ['valencia', 'Valencia', 'ES'],
  ['malaga', 'Málaga', 'ES', 0, ['Málaga', 'Malaga']],
  ['bilbao', 'Bilbao', 'ES'],
  ['san sebastian', 'San Sebastián', 'ES', 0, ['San Sebastián', 'San Sebastian']],
  ['ibiza', 'Ibiza', 'ES'],
  ['majorca', 'Majorca', 'ES'],
  ['mallorca', 'Mallorca', 'ES'],
  ['menorca', 'Menorca', 'ES'],
  ['tenerife', 'Tenerife', 'ES'],
  ['gran canaria', 'Gran Canaria', 'ES'],
  ['canary islands', 'the Canary Islands', 'ES'],
  ['lisbon', 'Lisbon', 'PT'],
  ['porto', 'Porto', 'PT'],
  ['sintra', 'Sintra', 'PT'],
  ['faro', 'Faro', 'PT'],
  ['madeira', 'Madeira', 'PT'],
  ['azores', 'the Azores', 'PT'],
  ['algarve', 'the Algarve', 'PT'],
  ['amsterdam', 'Amsterdam', 'NL'],
  ['rotterdam', 'Rotterdam', 'NL'],
  ['the hague', 'The Hague', 'NL'],
  ['brussels', 'Brussels', 'BE'],
  ['bruges', 'Bruges', 'BE'],
  ['antwerp', 'Antwerp', 'BE'],
  ['ghent', 'Ghent', 'BE'],
  ['berlin', 'Berlin', 'DE'],
  ['munich', 'Munich', 'DE'],
  ['hamburg', 'Hamburg', 'DE'],
  ['frankfurt', 'Frankfurt', 'DE'],
  ['cologne', 'Cologne', 'DE'],
  ['heidelberg', 'Heidelberg', 'DE'],
  ['dresden', 'Dresden', 'DE'],
  ['bavaria', 'Bavaria', 'DE'],
  ['vienna', 'Vienna', 'AT'],
  ['salzburg', 'Salzburg', 'AT'],
  ['innsbruck', 'Innsbruck', 'AT'],
  ['hallstatt', 'Hallstatt', 'AT'],
  ['zurich', 'Zürich', 'CH', 0, ['Zürich', 'Zurich']],
  ['geneva', 'Geneva', 'CH'],
  ['lucerne', 'Lucerne', 'CH'],
  ['interlaken', 'Interlaken', 'CH'],
  ['zermatt', 'Zermatt', 'CH'],
  ['bern', 'Bern', 'CH'],
  ['swiss alps', 'the Swiss Alps', 'CH'],
  ['prague', 'Prague', 'CZ'],
  ['cesky krumlov', 'Český Krumlov', 'CZ', 0, ['Český Krumlov', 'Cesky Krumlov']],
  ['budapest', 'Budapest', 'HU'],
  ['krakow', 'Kraków', 'PL', 0, ['Kraków', 'Krakow']],
  ['warsaw', 'Warsaw', 'PL'],
  ['gdansk', 'Gdańsk', 'PL', 0, ['Gdańsk', 'Gdansk']],
  ['wroclaw', 'Wrocław', 'PL', 0, ['Wrocław', 'Wroclaw']],
  ['copenhagen', 'Copenhagen', 'DK'],
  ['stockholm', 'Stockholm', 'SE'],
  ['oslo', 'Oslo', 'NO'],
  ['bergen', 'Bergen', 'NO'],
  ['tromso', 'Tromsø', 'NO', 0, ['Tromsø', 'Tromso']],
  ['lofoten', 'Lofoten', 'NO'],
  ['helsinki', 'Helsinki', 'FI'],
  ['rovaniemi', 'Rovaniemi', 'FI'],
  ['lapland', 'Lapland', 'FI'],
  ['reykjavik', 'Reykjavík', 'IS', 0, ['Reykjavík', 'Reykjavik']],
  ['dublin', 'Dublin', 'IE'],
  ['galway', 'Galway', 'IE'],
  ['cork', 'Cork', 'IE', 1],
  ['kilkenny', 'Kilkenny', 'IE'],
  ['edinburgh', 'Edinburgh', 'GB'],
  ['glasgow', 'Glasgow', 'GB'],
  ['belfast', 'Belfast', 'GB'],
  ['manchester', 'Manchester', 'GB'],
  ['liverpool', 'Liverpool', 'GB'],
  ['oxford', 'Oxford', 'GB'],
  ['cardiff', 'Cardiff', 'GB'],
  ['highlands', 'the Scottish Highlands', 'GB'],
  ['isle of skye', 'the Isle of Skye', 'GB'],
  ['athens', 'Athens', 'GR'],
  ['thessaloniki', 'Thessaloniki', 'GR'],
  ['mykonos', 'Mykonos', 'GR'],
  ['santorini', 'Santorini', 'GR'],
  ['crete', 'Crete', 'GR'],
  ['rhodes', 'Rhodes', 'GR'],
  ['corfu', 'Corfu', 'GR'],
  ['naxos', 'Naxos', 'GR'],
  ['paros', 'Paros', 'GR'],
  ['larnaca', 'Larnaca', 'CY'],
  ['istanbul', 'Istanbul', 'TR'],
  ['cappadocia', 'Cappadocia', 'TR'],
  ['antalya', 'Antalya', 'TR'],
  ['bodrum', 'Bodrum', 'TR'],
  ['izmir', 'Izmir', 'TR'],
  ['dubrovnik', 'Dubrovnik', 'HR'],
  ['split', 'Split', 'HR', 1],
  ['zagreb', 'Zagreb', 'HR'],
  ['hvar', 'Hvar', 'HR'],
  ['ljubljana', 'Ljubljana', 'SI'],
  ['bled', 'Bled', 'SI'],
  ['lake bled', 'Lake Bled', 'SI'],
  ['kotor', 'Kotor', 'ME'],
  ['sarajevo', 'Sarajevo', 'BA'],
  ['mostar', 'Mostar', 'BA'],
  ['belgrade', 'Belgrade', 'RS'],
  ['bucharest', 'Bucharest', 'RO'],
  ['sofia', 'Sofia', 'BG', 1],
  ['borovets', 'Borovets', 'BG'],
  ['plovdiv', 'Plovdiv', 'BG'],
  ['tallinn', 'Tallinn', 'EE'],
  ['riga', 'Riga', 'LV'],
  ['vilnius', 'Vilnius', 'LT'],
  ['valletta', 'Valletta', 'MT'],
  ['gozo', 'Gozo', 'MT'],
  ['nice', 'Nice', 'FR', 1],
  ['cannes', 'Cannes', 'FR'],
  ['marseille', 'Marseille', 'FR'],
  ['lyon', 'Lyon', 'FR'],
  ['bordeaux', 'Bordeaux', 'FR'],
  ['monte carlo', 'Monte Carlo', 'MC'],
  ['strasbourg', 'Strasbourg', 'FR'],
  ['chamonix', 'Chamonix', 'FR'],
  ['annecy', 'Annecy', 'FR'],
  ['provence', 'Provence', 'FR'],
  ['normandy', 'Normandy', 'FR'],
  ['loire valley', 'the Loire Valley', 'FR'],
  ['french riviera', 'the French Riviera', 'FR'],
  ['corsica', 'Corsica', 'FR'],
  ['tel aviv', 'Tel Aviv', 'IL'],
  ['jerusalem', 'Jerusalem', 'IL'],
  ['haifa', 'Haifa', 'IL'],
  ['eilat', 'Eilat', 'IL'],
  ['dead sea', 'the Dead Sea', 'JO'],
  ['petra', 'Petra', 'JO'],
  ['amman', 'Amman', 'JO'],
  ['wadi rum', 'Wadi Rum', 'JO'],
  ['cairo', 'Cairo', 'EG'],
  ['luxor', 'Luxor', 'EG'],
  ['aswan', 'Aswan', 'EG'],
  ['giza', 'Giza', 'EG'],
  ['marrakech', 'Marrakech', 'MA'],
  ['marrakesh', 'Marrakech', 'MA'],
  ['fes', 'Fes', 'MA'],
  ['fez', 'Fez', 'MA'],
  ['casablanca', 'Casablanca', 'MA'],
  ['chefchaouen', 'Chefchaouen', 'MA'],
  ['tangier', 'Tangier', 'MA'],
  ['essaouira', 'Essaouira', 'MA'],
  ['tunis', 'Tunis', 'TN'],
  ['dubai', 'Dubai', 'AE'],
  ['abu dhabi', 'Abu Dhabi', 'AE'],
  ['doha', 'Doha', 'QA'],
  ['muscat', 'Muscat', 'OM'],
  ['tbilisi', 'Tbilisi', 'GE'],
  ['baku', 'Baku', 'AZ'],
  ['yerevan', 'Yerevan', 'AM'],
  ['nairobi', 'Nairobi', 'KE'],
  ['cape town', 'Cape Town', 'ZA'],
  ['johannesburg', 'Johannesburg', 'ZA'],
  ['kruger', 'Kruger', 'ZA'],
  ['victoria falls', 'Victoria Falls', 'ZW'],
  ['serengeti', 'Serengeti', 'TZ'],
  ['kilimanjaro', 'Kilimanjaro', 'TZ'],
  ['tokyo', 'Tokyo', 'JP'],
  ['kyoto', 'Kyoto', 'JP'],
  ['osaka', 'Osaka', 'JP'],
  ['hiroshima', 'Hiroshima', 'JP'],
  ['nara', 'Nara', 'JP'],
  ['hokkaido', 'Hokkaido', 'JP'],
  ['sapporo', 'Sapporo', 'JP'],
  ['okinawa', 'Okinawa', 'JP'],
  ['seoul', 'Seoul', 'KR'],
  ['busan', 'Busan', 'KR'],
  ['jeju', 'Jeju', 'KR'],
  ['beijing', 'Beijing', 'CN'],
  ['shanghai', 'Shanghai', 'CN'],
  ["xi'an", "Xi'an", 'CN'],
  ['chengdu', 'Chengdu', 'CN'],
  ['taipei', 'Taipei', 'TW'],
  ['bangkok', 'Bangkok', 'TH'],
  ['chiang mai', 'Chiang Mai', 'TH'],
  ['phuket', 'Phuket', 'TH'],
  ['krabi', 'Krabi', 'TH'],
  ['koh samui', 'Koh Samui', 'TH'],
  ['koh phi phi', 'Koh Phi Phi', 'TH'],
  ['hanoi', 'Hanoi', 'VN'],
  ['ho chi minh city', 'Ho Chi Minh City', 'VN'],
  ['saigon', 'Saigon', 'VN'],
  ['da nang', 'da Nang', 'VN', 0, ['Da Nang', 'da Nang']],
  ['hoi an', 'Hoi An', 'VN'],
  ['ha long bay', 'Ha Long Bay', 'VN'],
  ['halong bay', 'Ha Long Bay', 'VN'],
  ['siem reap', 'Siem Reap', 'KH'],
  ['angkor wat', 'Angkor Wat', 'KH'],
  ['phnom penh', 'Phnom Penh', 'KH'],
  ['luang prabang', 'Luang Prabang', 'LA'],
  ['kuala lumpur', 'Kuala Lumpur', 'MY'],
  ['penang', 'Penang', 'MY'],
  ['langkawi', 'Langkawi', 'MY'],
  ['borneo', 'Borneo', 'MY'],
  ['bali', 'Bali', 'ID'],
  ['ubud', 'Ubud', 'ID'],
  ['lombok', 'Lombok', 'ID'],
  ['jakarta', 'Jakarta', 'ID'],
  ['manila', 'Manila', 'PH'],
  ['cebu', 'Cebu', 'PH'],
  ['palawan', 'Palawan', 'PH'],
  ['el nido', 'El Nido', 'PH'],
  ['boracay', 'Boracay', 'PH'],
  ['siargao', 'Siargao', 'PH'],
  ['delhi', 'Delhi', 'IN'],
  ['new delhi', 'New Delhi', 'IN'],
  ['mumbai', 'Mumbai', 'IN'],
  ['goa', 'Goa', 'IN'],
  ['jaipur', 'Jaipur', 'IN'],
  ['agra', 'Agra', 'IN'],
  ['udaipur', 'Udaipur', 'IN'],
  ['kerala', 'Kerala', 'IN'],
  ['kathmandu', 'Kathmandu', 'NP'],
  ['colombo', 'Colombo', 'LK'],
  ['kandy', 'Kandy', 'LK'],
  ['sydney', 'Sydney', 'AU'],
  ['melbourne', 'Melbourne', 'AU'],
  ['brisbane', 'Brisbane', 'AU'],
  ['perth', 'Perth', 'AU'],
  ['cairns', 'Cairns', 'AU'],
  ['gold coast', 'Gold Coast', 'AU'],
  ['adelaide', 'Adelaide', 'AU'],
  ['tasmania', 'Tasmania', 'AU'],
  ['great barrier reef', 'the Great Barrier Reef', 'AU'],
  ['auckland', 'Auckland', 'NZ'],
  ['queenstown', 'Queenstown', 'NZ'],
  ['wellington', 'Wellington', 'NZ'],
  ['christchurch', 'Christchurch', 'NZ'],
  ['rotorua', 'Rotorua', 'NZ'],
  ['bora bora', 'Bora Bora', 'PF'],
  ['tahiti', 'Tahiti', 'PF'],
  ['moorea', 'Moorea', 'PF'],
  ['toronto', 'Toronto', 'CA'],
  ['montreal', 'Montreal', 'CA', 0, ['Montréal', 'Montreal']],
  ['vancouver', 'Vancouver', 'CA'],
  ['quebec city', 'Quebec City', 'CA', 0, ['Québec City', 'Quebec City']],
  ['quebec', 'Quebec', 'CA', 1, ['Québec', 'Quebec']],
  ['banff', 'Banff', 'CA'],
  ['calgary', 'Calgary', 'CA'],
  ['ottawa', 'Ottawa', 'CA'],
  ['whistler', 'Whistler', 'CA'],
  ['halifax', 'Halifax', 'CA'],
  ['victoria', 'Victoria', 'CA', 1],
  ['niagara falls', 'Niagara Falls', 'CA'],
  ['mexico city', 'Mexico City', 'MX'],
  ['cancun', 'Cancún', 'MX', 0, ['Cancún', 'Cancun']],
  ['tulum', 'Tulum', 'MX'],
  ['playa del carmen', 'Playa del Carmen', 'MX'],
  ['cozumel', 'Cozumel', 'MX'],
  ['puerto vallarta', 'Puerto Vallarta', 'MX'],
  ['cabo san lucas', 'Cabo San Lucas', 'MX'],
  ['cabo', 'Cabo', 'MX'],
  ['los cabos', 'Los Cabos', 'MX'],
  ['oaxaca', 'Oaxaca', 'MX'],
  ['guadalajara', 'Guadalajara', 'MX'],
  ['san miguel de allende', 'San Miguel de Allende', 'MX'],
  ['merida', 'Mérida', 'MX', 0, ['Mérida', 'Merida']],
  ['isla mujeres', 'Isla Mujeres', 'MX'],
  ['riviera maya', 'the Riviera Maya', 'MX'],
  ['yucatan', 'the Yucatán', 'MX', 0, ['the Yucatán', 'Yucatán', 'Yucatan']],
  ['havana', 'Havana', 'CU'],
  ['punta cana', 'Punta Cana', 'DO'],
  ['santo domingo', 'Santo Domingo', 'DO'],
  ['nassau', 'Nassau', 'BS'],
  ['exuma', 'Exuma', 'BS'],
  ['montego bay', 'Montego Bay', 'JM'],
  ['negril', 'Negril', 'JM'],
  ['ocho rios', 'Ocho Rios', 'JM'],
  ['bonaire', 'Bonaire', 'NL'],
  ['st maarten', 'St. Maarten', 'NL'],
  ['st martin', 'St. Martin', 'FR'],
  ['st barts', 'St. Barts', 'FR'],
  ['providenciales', 'Providenciales', 'TC'],
  ['grand cayman', 'Grand Cayman', 'KY'],
  ['roatan', 'Roatan', 'HN', 0, ['Roatán', 'Roatan']],
  ['guatemala city', 'Guatemala City', 'GT'],
  ['antigua guatemala', 'Antigua, Guatemala', 'GT'],
  ['san jose, costa rica', 'San Jose, Costa Rica', 'CR', 0, ['San José, Costa Rica', 'San Jose, Costa Rica']],
  ['lake atitlan', 'Lake Atitlán', 'GT', 0, ['Lake Atitlán', 'Lake Atitlan']],
  ['monteverde', 'Monteverde', 'CR'],
  ['arenal', 'Arenal', 'CR'],
  ['guanacaste', 'Guanacaste', 'CR'],
  ['manuel antonio', 'Manuel Antonio', 'CR'],
  ['bogota', 'Bogotá', 'CO', 0, ['Bogotá', 'Bogota']],
  ['medellin', 'Medellín', 'CO', 0, ['Medellín', 'Medellin']],
  ['cartagena', 'Cartagena', 'CO'],
  ['cali', 'Cali', 'CO'],
  ['quito', 'Quito', 'EC'],
  ['galapagos', 'the Galápagos', 'EC', 0, ['the Galápagos', 'Galápagos', 'Galapagos']],
  ['lima', 'Lima', 'PE'],
  ['cusco', 'Cusco', 'PE'],
  ['machu picchu', 'Machu Picchu', 'PE'],
  ['sacred valley', 'Sacred Valley', 'PE'],
  ['la paz', 'La Paz', 'BO'],
  ['uyuni', 'Uyuni', 'BO'],
  ['santiago', 'Santiago', 'CL', 1],
  ['valparaiso', 'Valparaíso', 'CL', 0, ['Valparaíso', 'Valparaiso']],
  ['atacama', 'Atacama', 'CL'],
  ['patagonia', 'Patagonia', 'AR'],
  ['torres del paine', 'Torres del Paine', 'CL'],
  ['buenos aires', 'Buenos Aires', 'AR'],
  ['mendoza', 'Mendoza', 'AR'],
  ['bariloche', 'Bariloche', 'AR'],
  ['ushuaia', 'Ushuaia', 'AR'],
  ['iguazu', 'Iguazú', 'AR', 0, ['Iguazú', 'Iguazu']],
  ['rio de janeiro', 'Rio de Janeiro', 'BR'],
  ['sao paulo', 'São Paulo', 'BR', 0, ['São Paulo', 'Sao Paulo']],
  ['salvador', 'Salvador', 'BR', 1],
  ['florianopolis', 'Florianópolis', 'BR', 0, ['Florianópolis', 'Florianopolis']],
  ['montevideo', 'Montevideo', 'UY'],
  ['punta del este', 'Punta del Este', 'UY'],
];

const US_STATES = [
  'alabama', 'alaska', 'arizona', 'arkansas', 'california', 'colorado', 'connecticut',
  'delaware', 'florida', 'georgia', 'hawaii', 'idaho', 'illinois', 'indiana', 'iowa',
  'kansas', 'kentucky', 'louisiana', 'maine', 'maryland', 'massachusetts', 'michigan',
  'minnesota', 'mississippi', 'missouri', 'montana', 'nebraska', 'nevada', 'new hampshire',
  'new jersey', 'new mexico', 'new york', 'north carolina', 'north dakota', 'ohio',
  'oklahoma', 'oregon', 'pennsylvania', 'rhode island', 'south carolina', 'south dakota',
  'tennessee', 'texas', 'utah', 'vermont', 'virginia', 'washington', 'west virginia',
  'wisconsin', 'wyoming', 'district of columbia',
];

const DOMESTIC_CITIES_AND_PARKS = [
  // Existing domestic vacation spots
  ['naples', 'Naples'],
  ['sarasota', 'Sarasota'],
  ['fort myers', 'Fort Myers'],
  ['scottsdale', 'Scottsdale'],
  ['sedona', 'Sedona'],
  ['palm springs', 'Palm Springs'],
  ['spokane', 'Spokane'],
  ['asheville', 'Asheville'],
  ['charleston', 'Charleston'],
  ['santa fe', 'Santa Fe'],
  ['myrtle beach', 'Myrtle Beach'],
  ['berkshires', 'Berkshires'],
  ['orlando', 'Orlando'],
  ['tampa', 'Tampa'],
  ['san diego', 'San Diego'],
  ['nashville', 'Nashville'],
  ['new orleans', 'New Orleans'],
  ['savannah', 'Savannah'],
  ['portland', 'Portland'],
  ['outer banks', 'Outer Banks'],
  ['cape cod', 'Cape Cod'],
  ['key west', 'Key West'],
  ['honolulu', 'Honolulu'],
  ['maui', 'Maui'],
  ['kauai', 'Kauai'],
  ['puerto rico', 'Puerto Rico'],

  // US hub cities (from the 22 US origins)
  ['new york', 'New York', false, ['New York City', 'NYC']],
  ['los angeles', 'Los Angeles'],
  ['chicago', 'Chicago'],
  ['atlanta', 'Atlanta'],
  ['dallas', 'Dallas'],
  ['san francisco', 'San Francisco'],
  ['miami', 'Miami'],
  ['washington dc', 'Washington DC', false, ['Washington, DC', 'Washington D.C.']],
  ['newark', 'Newark'],
  ['seattle', 'Seattle'],
  ['houston', 'Houston'],
  ['boston', 'Boston'],
  ['denver', 'Denver'],
  ['phoenix', 'Phoenix'],
  ['las vegas', 'Las Vegas'],
  ['philadelphia', 'Philadelphia'],
  ['minneapolis', 'Minneapolis'],
  ['charlotte', 'Charlotte'],
  ['detroit', 'Detroit'],
  ['fort lauderdale', 'Fort Lauderdale'],
  ['baltimore', 'Baltimore'],
  ['austin', 'Austin'],

  // Major US national parks
  ['yellowstone', 'Yellowstone'],
  ['yosemite', 'Yosemite'],
  ['grand canyon', 'Grand Canyon'],
  ['zion', 'Zion'],
  ['acadia', 'Acadia'],
  ['glacier national park', 'Glacier National Park'],
  ['grand teton', 'Grand Teton'],
  ['bryce canyon', 'Bryce Canyon'],
  ['joshua tree', 'Joshua Tree'],
  ['rocky mountain', 'Rocky Mountain'],
  ['great smoky mountains', 'Great Smoky Mountains'],
  ['arches national park', 'Arches National Park'],
  ['olympic national park', 'Olympic National Park'],
  ['shenandoah', 'Shenandoah'],
  ['everglades', 'Everglades'],
  ['sequoia', 'Sequoia'],

  // Generic domestic trip types
  ['the lake', 'the lake', true],
  ['the beach', 'the beach', true],
  ['the shore', 'the shore', true],
  ['the mountains', 'the mountains', true],
  ['camping', 'camping', true],
  ['national park', 'national park', true],
];

const EXTRA_AIRPORT_CODES = {
  OPO: { name: 'Porto', abroad: true, country: 'PT' },
  FAO: { name: 'the Algarve', abroad: true, country: 'PT' },
  ATH: { name: 'Athens', abroad: true, country: 'GR' },
  BOG: { name: 'Bogotá', abroad: true, country: 'CO' },
  MDE: { name: 'Medellín', abroad: true, country: 'CO' },
  CTG: { name: 'Cartagena', abroad: true, country: 'CO' },
  NRT: { name: 'Tokyo', abroad: true, country: 'JP' },
  HND: { name: 'Tokyo', abroad: true, country: 'JP' },
  KRK: { name: 'Kraków', abroad: true, country: 'PL' },
  OAX: { name: 'Oaxaca', abroad: true, country: 'MX' },
  CUN: { name: 'Cancún', abroad: true, country: 'MX' },
  MEX: { name: 'Mexico City', abroad: true, country: 'MX' },
  RAK: { name: 'Marrakech', abroad: true, country: 'MA' },
  CUZ: { name: 'Cusco', abroad: true, country: 'PE' },
  LIM: { name: 'Lima', abroad: true, country: 'PE' },
  TPE: { name: 'Taipei', abroad: true, country: 'TW' },
  CPT: { name: 'Cape Town', abroad: true, country: 'ZA' },
  SJO: { name: 'Costa Rica', abroad: true, country: 'CR' },
  LIR: { name: 'Costa Rica', abroad: true, country: 'CR' },
  CDG: { name: 'Paris', abroad: true, country: 'FR' },
  FCO: { name: 'Rome', abroad: true, country: 'IT' },
  LHR: { name: 'London', abroad: true, country: 'GB' },
  LGW: { name: 'London', abroad: true, country: 'GB' },
  MAD: { name: 'Madrid', abroad: true, country: 'ES' },
  BCN: { name: 'Barcelona', abroad: true, country: 'ES' },
  PRG: { name: 'Prague', abroad: true, country: 'CZ' },
  DUB: { name: 'Dublin', abroad: true, country: 'IE' },
  AMS: { name: 'Amsterdam', abroad: true, country: 'NL' },
  YYZ: { name: 'Toronto', abroad: true, country: 'CA' },
  YUL: { name: 'Montreal', abroad: true, country: 'CA' },
  YVR: { name: 'Vancouver', abroad: true, country: 'CA' },
  NAS: { name: 'the Bahamas', abroad: true, country: 'BS' },
  MBJ: { name: 'Jamaica', abroad: true, country: 'JM' },
  AUA: { name: 'Aruba', abroad: true, country: 'AW' },
  PVR: { name: 'Puerto Vallarta', abroad: true, country: 'MX' },
  SJD: { name: 'Cabo', abroad: true, country: 'MX' },
  RSW: { name: 'Fort Myers', abroad: false, country: 'US' },
  MCO: { name: 'Orlando', abroad: false, country: 'US' },
  TPA: { name: 'Tampa', abroad: false, country: 'US' },
  SAN: { name: 'San Diego', abroad: false, country: 'US' },
  BNA: { name: 'Nashville', abroad: false, country: 'US' },
  MSY: { name: 'New Orleans', abroad: false, country: 'US' },
  HNL: { name: 'Honolulu', abroad: false, country: 'US' },
  APF: { name: 'Naples', abroad: false, country: 'US' },
};

function parseFetchedOrigins(rootDir) {
  const wf = fs.readFileSync(path.join(rootDir, '.github', 'workflows', 'hourly-multi-origin-fetch.yml'), 'utf8');
  const m = wf.match(/'schedule' && '([^']+)'/);
  if (!m) throw new Error('Could not locate canonical SPARKFARE_ORIGINS in hourly-multi-origin-fetch.yml');
  return [...m[1].matchAll(/\b[A-Z]{3}\b/g)].map((x) => x[0]);
}

function parseOriginCities(rootDir) {
  const helpers = fs.readFileSync(path.join(rootDir, 'src', 'emailTemplates', 'helpers.js'), 'utf8');
  const m = helpers.match(/const ORIGIN_CITIES = \{([\s\S]*?)\};/);
  if (!m) throw new Error('Could not locate ORIGIN_CITIES in src/emailTemplates/helpers.js');
  const out = {};
  for (const row of m[1].matchAll(/\b([A-Z]{3})\s*:\s*'([^']+)'/g)) {
    out[row[1]] = row[2];
  }
  return out;
}

function readRankedDealDestinations(rootDir) {
  const files = [
    'sparkfare_ranked_deals.json',
    'sparkfare_ranked_deals_other_origins.json',
    'sparkfare_hourly_ranked_deals.json',
  ];
  const byDisplay = new Map();
  for (const rel of files) {
    const data = JSON.parse(fs.readFileSync(path.join(rootDir, rel), 'utf8'));
    for (const bucket of ['deals', 'featured', 'priced_no_deal', 'insufficient_history', 'no_data']) {
      for (const item of (data[bucket] || [])) {
        if (!item || !item.display_name) continue;
        if (!byDisplay.has(item.display_name)) byDisplay.set(item.display_name, new Set());
        const m = String(item.booking_link || '').match(/\/search\/([A-Z]{3})\d{4}([A-Z]{3})\d{4}/);
        if (m) byDisplay.get(item.display_name).add(m[2]);
      }
    }
  }
  return byDisplay;
}

function titleCase(s) {
  return String(s || '').replace(/\b\w/g, (c) => c.toUpperCase());
}

export function buildPlacesData(rootDir = DEFAULT_ROOT) {
  const originCodes = parseFetchedOrigins(rootDir);
  const originCities = parseOriginCities(rootDir);
  const destinationsJson = JSON.parse(fs.readFileSync(path.join(rootDir, 'sparkfare_destinations.json'), 'utf8'));
  const rankedDealsMap = readRankedDealDestinations(rootDir);

  const origins = originCodes.map((code) => {
    const city = originCities[code];
    if (!city) throw new Error(`Missing ORIGIN_CITIES name for ${code}`);
    const us = code !== 'TLV';
    return {
      code,
      city,
      country: us ? 'US' : 'IL',
      us,
    };
  });

  const countries = Object.assign({}, EXTRA_COUNTRY_NAMES, COUNTRY_NAMES);
  const sortedCountries = Object.fromEntries(
    Object.keys(countries).sort().map((k) => [k, countries[k]])
  );

  // Combine LEAVE_BY_DESTINATIONS, sparkfare_destinations.json keys, and any display_name in ranked deals.
  const allDisplayNames = [...new Set([
    ...LEAVE_BY_DESTINATIONS,
    ...Object.keys(destinationsJson),
    ...rankedDealsMap.keys(),
  ])];

  const shortMap = new Map();
  for (const [key, country] of Object.entries(DESTINATION_COUNTRY_MAP)) {
    if (!key.includes(',')) shortMap.set(country + ':' + normKey(key), key);
  }

  const destinations = allDisplayNames.map((display) => {
    const country = DESTINATION_COUNTRY_MAP[display];
    if (!country) throw new Error(`Missing DESTINATION_COUNTRY_MAP entry for "${display}"`);
    const countryName = sortedCountries[country];
    if (!countryName) throw new Error(`Missing country name for ${country} (${display})`);

    // Find the matching short name in DESTINATION_COUNTRY_MAP
    const commaIdx = display.indexOf(',');
    const defaultShort = commaIdx >= 0
      ? display.slice(0, commaIdx).trim()
      : display.replace(/\s*\([^)]*\)$/, '').trim();
    const short = shortMap.get(country + ':' + normKey(defaultShort)) || defaultShort;

    const dealCodes = [...(rankedDealsMap.get(display) || [])];
    const overrideCodes = DESTINATION_IATA_OVERRIDES[display] || [];
    const codes = [...new Set([...dealCodes, ...overrideCodes])];
    const code = codes[0] || '';
    const dispOv = DESTINATION_DISPLAY_OVERRIDES[display];
    const name = dispOv ? dispOv.name : short;
    const aliases = [...new Set([
      display,
      short,
      name,
      normKey(display),
      normKey(short),
      ...(dispOv ? dispOv.aliases : []),
    ].map((x) => x.trim()).filter(Boolean))];

    return {
      display,
      short,
      name,
      country,
      countryName,
      abroad: country !== 'US',
      code,
      codes,
      aliases,
    };
  });

  const abroadSeen = new Set();
  const abroad = [];
  for (const row of WORLD_ABROAD_PLACES) {
    const [key, name, country, cap, aliases] = row;
    const k = normKey(key);
    if (abroadSeen.has(k)) continue;
    abroadSeen.add(k);
    const entry = { key: k, name, country };
    if (cap) entry.cap = 1;
    if (aliases && aliases.length) entry.aliases = aliases;
    abroad.push(entry);
  }

  // Ensure every Sparkfare destination's display name (and short name if unambiguous) is present.
  for (const d of destinations) {
    const dk = normKey(d.display);
    if (!abroadSeen.has(dk)) {
      abroadSeen.add(dk);
      abroad.push({
        key: dk,
        name: d.name,
        country: d.country,
        aliases: d.aliases,
      });
    }
  }

  const domesticPlaces = [];
  const domSeen = new Set();
  for (const [key, name, lower, aliases] of DOMESTIC_CITIES_AND_PARKS) {
    const k = normKey(key);
    if (domSeen.has(k)) continue;
    domSeen.add(k);
    const entry = { key: k, name };
    if (lower) entry.lower = true;
    if (aliases && aliases.length) entry.aliases = aliases;
    domesticPlaces.push(entry);
  }

  const codes = {};
  for (const [c, info] of Object.entries(EXTRA_AIRPORT_CODES)) {
    codes[c] = Object.assign({}, info);
  }
  for (const o of origins) {
    if (!codes[o.code]) {
      codes[o.code] = {
        name: o.code === 'IAD' ? 'Washington DC' : o.city,
        abroad: !o.us,
        country: o.country,
      };
    }
  }
  for (const d of destinations) {
    for (const c of d.codes) {
      if (!codes[c]) {
        codes[c] = {
          name: d.name,
          abroad: d.abroad,
          country: d.country,
        };
      }
    }
  }

  const sortedCodes = Object.fromEntries(
    Object.keys(codes).sort().map((k) => [k, codes[k]])
  );

  // Include all 50 US states + DC in domestic.places too only via states list; keep states list clean.
  const stateEntries = US_STATES.slice().sort();

  return {
    version: 1,
    origins,
    destinations,
    countries: sortedCountries,
    abroad,
    domestic: {
      states: stateEntries,
      places: domesticPlaces,
    },
    codes: sortedCodes,
  };
}

export function serializePlacesData(data) {
  return JSON.stringify(data, null, 2) + '\n';
}

function main() {
  const args = new Set(process.argv.slice(2));
  const outPath = path.join(DEFAULT_ROOT, 'planner', 'places.json');
  const data = buildPlacesData(DEFAULT_ROOT);
  const serialized = serializePlacesData(data);

  if (args.has('--check')) {
    if (!fs.existsSync(outPath)) {
      console.error('planner/places.json is missing. Run: node scripts/build-planner-places.mjs');
      process.exit(1);
    }
    const existing = fs.readFileSync(outPath, 'utf8').replace(/\r\n/g, '\n');
    if (existing !== serialized) {
      console.error('planner/places.json is out of sync. Run: node scripts/build-planner-places.mjs');
      process.exit(1);
    }
    console.log(`planner/places.json is up to date (${data.origins.length} origins, ${data.destinations.length} destinations, ${data.abroad.length} abroad places, ${data.domestic.states.length} US states, ${data.domestic.places.length} domestic places, ${Object.keys(data.codes).length} IATA codes).`);
    return;
  }

  fs.writeFileSync(outPath, serialized, 'utf8');
  console.log(`wrote planner/places.json (${data.origins.length} origins, ${data.destinations.length} destinations, ${data.abroad.length} abroad places, ${data.domestic.states.length} US states, ${data.domestic.places.length} domestic places, ${Object.keys(data.codes).length} IATA codes).`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
