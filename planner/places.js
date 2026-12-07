import { esc, norm, cap, money, hash } from './state.js';

export const AIR = [
  ['JFK', 'New York'], ['LAX', 'Los Angeles'], ['ORD', 'Chicago'], ['ATL', 'Atlanta'],
  ['DFW', 'Dallas'], ['SFO', 'San Francisco'], ['MIA', 'Miami'], ['IAD', 'Washington DC'],
  ['EWR', 'Newark'], ['SEA', 'Seattle'], ['IAH', 'Houston'], ['BOS', 'Boston'],
  ['DEN', 'Denver'], ['PHX', 'Phoenix'], ['LAS', 'Las Vegas'], ['PHL', 'Philadelphia'],
  ['MSP', 'Minneapolis'], ['CLT', 'Charlotte'], ['DTW', 'Detroit'], ['FLL', 'Fort Lauderdale'],
  ['BWI', 'Baltimore'], ['AUS', 'Austin'],
];

export const OF = {
  JFK: 1, LAX: 1.04, ORD: 1.06, ATL: 1.05, DFW: 1.08, SFO: 1.04, MIA: 0.98, IAD: 1.02,
  EWR: 1, SEA: 1.05, IAH: 1.06, BOS: 1, DEN: 1.1, PHX: 1.09, LAS: 1.08, PHL: 1.03,
  MSP: 1.1, CLT: 1.07, DTW: 1.08, FLL: 0.98, BWI: 1.04, AUS: 1.07,
};

export const COLD = ['BOS', 'JFK', 'EWR', 'PHL', 'BWI', 'IAD', 'ORD', 'DTW', 'MSP', 'DEN'];
export const HOT = ['PHX', 'LAS', 'AUS', 'IAH', 'DFW', 'MIA', 'FLL'];
export const STORM = ['EWR', 'JFK', 'PHL', 'BWI', 'IAD', 'BOS', 'MIA', 'FLL', 'IAH', 'CLT', 'ATL'];

export const UD = [
  { c: 'Lisbon', co: 'Portugal', m: 'hills', pal: ['var(--tp-gold-soft)', 'var(--tp-blue)'], u: 640 },
  { c: 'Oaxaca', co: 'Mexico', m: 'domes', pal: ['var(--tp-gold)', 'var(--tp-alert)'], u: 470 },
  { c: 'Kraków', co: 'Poland', m: 'hills', pal: ['var(--tp-line)', 'var(--tp-muted)'], u: 560 },
  { c: 'Athens', co: 'Greece', m: 'columns', pal: ['var(--tp-gold-soft)', 'var(--tp-gold-ink)'], u: 820 },
  { c: 'Tokyo', co: 'Japan', m: 'pagoda', pal: ['var(--tp-gold-soft)', 'var(--tp-navy)'], u: 1180 },
  { c: 'Marrakech', co: 'Morocco', m: 'arches', pal: ['var(--tp-gold)', 'var(--tp-alert)'], u: 760 },
  { c: 'Tulum', co: 'Mexico', m: 'palms', pal: ['var(--tp-kid-av)', 'var(--tp-blue)'], u: 420 },
  { c: 'Cusco', co: 'Peru', m: 'peaks', pal: ['var(--tp-line)', 'var(--tp-blue)'], u: 610 },
  { c: 'Taipei', co: 'Taiwan', m: 'city', pal: ['var(--tp-line)', 'var(--tp-navy)'], u: 1150 },
  { c: 'Cape Town', co: 'South Africa', m: 'table', pal: ['var(--tp-kid-av)', 'var(--tp-navy)'], u: 1350 },
];

export const NEAR = {
  'cancún': 'Tulum',
  cancun: 'Tulum',
  'playa del carmen': 'Tulum',
  'mexico city': 'Oaxaca',
  porto: 'Lisbon',
  algarve: 'Lisbon',
  kyoto: 'Tokyo',
  osaka: 'Tokyo',
  santorini: 'Athens',
  'machu picchu': 'Cusco',
};

export const FOREIGN = [
  'china', 'beijing', 'shanghai', 'hong kong', 'taiwan', 'south korea', 'korea', 'vietnam', 'hanoi',
  'thailand', 'singapore', 'philippines', 'indonesia', 'india', 'delhi', 'nepal', 'sri lanka', 'maldives',
  'dubai', 'abu dhabi', 'turkey', 'istanbul', 'egypt', 'cairo', 'morocco', 'kenya', 'tanzania', 'south africa',
  'australia', 'sydney', 'melbourne', 'new zealand', 'fiji', 'tahiti', 'england', 'scotland', 'ireland',
  'germany', 'switzerland', 'austria', 'vienna', 'croatia', 'netherlands', 'belgium', 'norway', 'sweden',
  'denmark', 'finland', 'poland', 'hungary', 'budapest', 'czechia', 'czech republic', 'peru', 'chile',
  'argentina', 'brazil', 'rio de janeiro', 'ecuador', 'galapagos', 'panama', 'guatemala', 'belize',
  'dominican republic', 'cuba', 'guadalajara', 'rome', 'paris', 'london', 'madrid', 'barcelona', 'prague',
  'dublin', 'amsterdam', 'berlin', 'iceland', 'bangkok', 'seoul', 'bali', 'cartagena', 'medellin', 'bogota',
  'lima', 'buenos aires', 'costa rica', 'italy', 'france', 'spain', 'japan', 'greece', 'mexico', 'portugal',
  'canada', 'toronto', 'montreal', 'vancouver', 'europe', 'abroad', 'overseas', 'bahamas', 'jamaica',
  'aruba', 'puerto vallarta', 'cabo',
];

export const GAZ = [
  ['afghanistan', 'Afghanistan', 0], ['albania', 'Albania', 0], ['algeria', 'Algeria', 0], ['andorra', 'Andorra', 0],
  ['angola', 'Angola', 0], ['anguilla', 'Anguilla', 0], ['antigua', 'Antigua', 0], ['argentina', 'Argentina', 0],
  ['armenia', 'Armenia', 0], ['aruba', 'Aruba', 0], ['australia', 'Australia', 0], ['austria', 'Austria', 0],
  ['azerbaijan', 'Azerbaijan', 0], ['bahamas', 'the Bahamas', 0], ['bahrain', 'Bahrain', 0], ['bangladesh', 'Bangladesh', 0],
  ['barbados', 'Barbados', 0], ['belgium', 'Belgium', 0], ['belize', 'Belize', 0], ['benin', 'Benin', 0],
  ['bermuda', 'Bermuda', 0], ['bhutan', 'Bhutan', 0], ['bolivia', 'Bolivia', 0], ['bosnia', 'Bosnia', 0],
  ['botswana', 'Botswana', 0], ['brazil', 'Brazil', 0], ['brunei', 'Brunei', 0], ['bulgaria', 'Bulgaria', 0],
  ['cambodia', 'Cambodia', 0], ['cameroon', 'Cameroon', 0], ['canada', 'Canada', 0], ['cape verde', 'Cape Verde', 0],
  ['cayman islands', 'the Cayman Islands', 0], ['chile', 'Chile', 0], ['china', 'China', 0], ['colombia', 'Colombia', 0],
  ['costa rica', 'Costa Rica', 0], ['croatia', 'Croatia', 0], ['cuba', 'Cuba', 0], ['curacao', 'Curaçao', 0],
  ['cyprus', 'Cyprus', 0], ['czech republic', 'Czechia', 0], ['czechia', 'Czechia', 0], ['denmark', 'Denmark', 0],
  ['dominica', 'Dominica', 0], ['dominican republic', 'the Dominican Republic', 0], ['ecuador', 'Ecuador', 0],
  ['egypt', 'Egypt', 0], ['el salvador', 'El Salvador', 0], ['england', 'England', 0], ['estonia', 'Estonia', 0],
  ['ethiopia', 'Ethiopia', 0], ['fiji', 'Fiji', 0], ['finland', 'Finland', 0], ['france', 'France', 0],
  ['french polynesia', 'French Polynesia', 0], ['germany', 'Germany', 0], ['ghana', 'Ghana', 0],
  ['gibraltar', 'Gibraltar', 0], ['greece', 'Greece', 0], ['greenland', 'Greenland', 0], ['grenada', 'Grenada', 0],
  ['guatemala', 'Guatemala', 0], ['honduras', 'Honduras', 0], ['hong kong', 'Hong Kong', 0], ['hungary', 'Hungary', 0],
  ['iceland', 'Iceland', 0], ['india', 'India', 0], ['indonesia', 'Indonesia', 0], ['iran', 'Iran', 0],
  ['iraq', 'Iraq', 0], ['ireland', 'Ireland', 0], ['israel', 'Israel', 0], ['italy', 'Italy', 0],
  ['ivory coast', 'Ivory Coast', 0], ['jamaica', 'Jamaica', 0], ['japan', 'Japan', 0], ['jordan', 'Jordan', 1],
  ['kazakhstan', 'Kazakhstan', 0], ['kenya', 'Kenya', 0], ['south korea', 'South Korea', 0], ['korea', 'Korea', 0],
  ['kosovo', 'Kosovo', 0], ['kuwait', 'Kuwait', 0], ['kyrgyzstan', 'Kyrgyzstan', 0], ['laos', 'Laos', 0],
  ['latvia', 'Latvia', 0], ['lebanon', 'Lebanon', 0], ['liechtenstein', 'Liechtenstein', 0], ['lithuania', 'Lithuania', 0],
  ['luxembourg', 'Luxembourg', 0], ['macau', 'Macau', 0], ['madagascar', 'Madagascar', 0], ['malawi', 'Malawi', 0],
  ['malaysia', 'Malaysia', 0], ['maldives', 'the Maldives', 0], ['malta', 'Malta', 0], ['martinique', 'Martinique', 0],
  ['mauritius', 'Mauritius', 0], ['mexico', 'Mexico', 0], ['moldova', 'Moldova', 0], ['monaco', 'Monaco', 0],
  ['mongolia', 'Mongolia', 0], ['montenegro', 'Montenegro', 0], ['morocco', 'Morocco', 0], ['mozambique', 'Mozambique', 0],
  ['myanmar', 'Myanmar', 0], ['namibia', 'Namibia', 0], ['nepal', 'Nepal', 0], ['netherlands', 'the Netherlands', 0],
  ['holland', 'Holland', 0], ['new zealand', 'New Zealand', 0], ['nicaragua', 'Nicaragua', 0], ['nigeria', 'Nigeria', 0],
  ['north macedonia', 'North Macedonia', 0], ['northern ireland', 'Northern Ireland', 0], ['norway', 'Norway', 0],
  ['oman', 'Oman', 0], ['pakistan', 'Pakistan', 0], ['palau', 'Palau', 0], ['panama', 'Panama', 0],
  ['papua new guinea', 'Papua New Guinea', 0], ['paraguay', 'Paraguay', 0], ['peru', 'Peru', 0],
  ['philippines', 'the Philippines', 0], ['poland', 'Poland', 0], ['portugal', 'Portugal', 0], ['qatar', 'Qatar', 0],
  ['romania', 'Romania', 0], ['russia', 'Russia', 0], ['rwanda', 'Rwanda', 0], ['saint lucia', 'St. Lucia', 0],
  ['st lucia', 'St. Lucia', 0], ['st kitts', 'St. Kitts', 0], ['samoa', 'Samoa', 0], ['san marino', 'San Marino', 0],
  ['saudi arabia', 'Saudi Arabia', 0], ['scotland', 'Scotland', 0], ['senegal', 'Senegal', 0], ['serbia', 'Serbia', 0],
  ['seychelles', 'Seychelles', 0], ['sierra leone', 'Sierra Leone', 0], ['singapore', 'Singapore', 0],
  ['slovakia', 'Slovakia', 0], ['slovenia', 'Slovenia', 0], ['south africa', 'South Africa', 0], ['spain', 'Spain', 0],
  ['sri lanka', 'Sri Lanka', 0], ['st vincent', 'St. Vincent', 0], ['sweden', 'Sweden', 0], ['switzerland', 'Switzerland', 0],
  ['taiwan', 'Taiwan', 0], ['tajikistan', 'Tajikistan', 0], ['tanzania', 'Tanzania', 0], ['thailand', 'Thailand', 0],
  ['tonga', 'Tonga', 0], ['trinidad', 'Trinidad and Tobago', 0], ['tunisia', 'Tunisia', 0], ['turkey', 'Turkey', 1],
  ['turkiye', 'Türkiye', 0], ['turks and caicos', 'Turks and Caicos', 0], ['uganda', 'Uganda', 0], ['ukraine', 'Ukraine', 0],
  ['united arab emirates', 'the UAE', 0], ['uae', 'the UAE', 0], ['united kingdom', 'the UK', 0], ['uruguay', 'Uruguay', 0],
  ['uzbekistan', 'Uzbekistan', 0], ['vanuatu', 'Vanuatu', 0], ['vatican', 'Vatican', 0], ['venezuela', 'Venezuela', 0],
  ['vietnam', 'Vietnam', 0], ['wales', 'Wales', 0], ['zambia', 'Zambia', 0], ['zanzibar', 'Zanzibar', 0],
  ['zimbabwe', 'Zimbabwe', 0], ['europe', 'Europe', 0], ['asia', 'Asia', 0], ['africa', 'Africa', 0],
  ['south america', 'South America', 0], ['central america', 'Central America', 0], ['caribbean', 'the Caribbean', 0],
  ['scandinavia', 'Scandinavia', 0], ['middle east', 'the Middle East', 0], ['southeast asia', 'Southeast Asia', 0],
  ['london', 'London', 0], ['paris', 'Paris', 0], ['rome', 'Rome', 0], ['florence', 'Florence', 0], ['venice', 'Venice', 0],
  ['milan', 'Milan', 0], ['bologna', 'Bologna', 0], ['turin', 'Turin', 0], ['verona', 'Verona', 0], ['pisa', 'Pisa', 0],
  ['siena', 'Siena', 0], ['sorrento', 'Sorrento', 0], ['positano', 'Positano', 0], ['capri', 'Capri', 0],
  ['palermo', 'Palermo', 0], ['catania', 'Catania', 0], ['bari', 'Bari', 0], ['lecce', 'Lecce', 0], ['genoa', 'Genoa', 0],
  ['lake como', 'Lake Como', 0], ['como', 'Como', 1], ['cinque terre', 'Cinque Terre', 0],
  ['amalfi coast', 'the Amalfi Coast', 0], ['tuscany', 'Tuscany', 0], ['sicily', 'Sicily', 0], ['sardinia', 'Sardinia', 0],
  ['puglia', 'Puglia', 0], ['dolomites', 'the Dolomites', 0], ['madrid', 'Madrid', 0], ['barcelona', 'Barcelona', 0],
  ['seville', 'Seville', 0], ['sevilla', 'Sevilla', 0], ['granada', 'Granada', 0], ['valencia', 'Valencia', 0],
  ['malaga', 'Malaga', 0], ['bilbao', 'Bilbao', 0], ['san sebastian', 'San Sebastian', 0], ['ibiza', 'Ibiza', 0],
  ['majorca', 'Majorca', 0], ['mallorca', 'Mallorca', 0], ['menorca', 'Menorca', 0], ['tenerife', 'Tenerife', 0],
  ['gran canaria', 'Gran Canaria', 0], ['canary islands', 'the Canary Islands', 0], ['lisbon', 'Lisbon', 0],
  ['porto', 'Porto', 0], ['sintra', 'Sintra', 0], ['faro', 'Faro', 0], ['madeira', 'Madeira', 0],
  ['azores', 'the Azores', 0], ['algarve', 'the Algarve', 0], ['amsterdam', 'Amsterdam', 0], ['rotterdam', 'Rotterdam', 0],
  ['the hague', 'The Hague', 0], ['brussels', 'Brussels', 0], ['bruges', 'Bruges', 0], ['antwerp', 'Antwerp', 0],
  ['ghent', 'Ghent', 0], ['berlin', 'Berlin', 0], ['munich', 'Munich', 0], ['hamburg', 'Hamburg', 0],
  ['frankfurt', 'Frankfurt', 0], ['cologne', 'Cologne', 0], ['heidelberg', 'Heidelberg', 0], ['dresden', 'Dresden', 0],
  ['bavaria', 'Bavaria', 0], ['vienna', 'Vienna', 0], ['salzburg', 'Salzburg', 0], ['innsbruck', 'Innsbruck', 0],
  ['hallstatt', 'Hallstatt', 0], ['zurich', 'Zürich', 0], ['geneva', 'Geneva', 0], ['lucerne', 'Lucerne', 0],
  ['interlaken', 'Interlaken', 0], ['zermatt', 'Zermatt', 0], ['bern', 'Bern', 0], ['swiss alps', 'the Swiss Alps', 0],
  ['prague', 'Prague', 0], ['cesky krumlov', 'Cesky Krumlov', 0], ['budapest', 'Budapest', 0], ['krakow', 'Kraków', 0],
  ['warsaw', 'Warsaw', 0], ['gdansk', 'Gdansk', 0], ['wroclaw', 'Wroclaw', 0], ['copenhagen', 'Copenhagen', 0],
  ['stockholm', 'Stockholm', 0], ['oslo', 'Oslo', 0], ['bergen', 'Bergen', 0], ['tromso', 'Tromsø', 0],
  ['lofoten', 'Lofoten', 0], ['helsinki', 'Helsinki', 0], ['rovaniemi', 'Rovaniemi', 0], ['lapland', 'Lapland', 0],
  ['reykjavik', 'Reykjavík', 0], ['dublin', 'Dublin', 0], ['galway', 'Galway', 0], ['cork', 'Cork', 1],
  ['kilkenny', 'Kilkenny', 0], ['edinburgh', 'Edinburgh', 0], ['glasgow', 'Glasgow', 0], ['belfast', 'Belfast', 0],
  ['manchester', 'Manchester', 0], ['liverpool', 'Liverpool', 0], ['oxford', 'Oxford', 0], ['cardiff', 'Cardiff', 0],
  ['highlands', 'the Scottish Highlands', 0], ['isle of skye', 'the Isle of Skye', 0], ['athens', 'Athens', 0],
  ['thessaloniki', 'Thessaloniki', 0], ['mykonos', 'Mykonos', 0], ['santorini', 'Santorini', 0], ['crete', 'Crete', 0],
  ['rhodes', 'Rhodes', 0], ['corfu', 'Corfu', 0], ['naxos', 'Naxos', 0], ['paros', 'Paros', 0],
  ['istanbul', 'Istanbul', 0], ['cappadocia', 'Cappadocia', 0], ['antalya', 'Antalya', 0], ['bodrum', 'Bodrum', 0],
  ['izmir', 'Izmir', 0], ['dubrovnik', 'Dubrovnik', 0], ['split', 'Split', 1], ['zagreb', 'Zagreb', 0],
  ['hvar', 'Hvar', 0], ['ljubljana', 'Ljubljana', 0], ['bled', 'Bled', 0], ['lake bled', 'Lake Bled', 0],
  ['kotor', 'Kotor', 0], ['sarajevo', 'Sarajevo', 0], ['mostar', 'Mostar', 0], ['belgrade', 'Belgrade', 0],
  ['bucharest', 'Bucharest', 0], ['sofia', 'Sofia', 1], ['plovdiv', 'Plovdiv', 0], ['tallinn', 'Tallinn', 0],
  ['riga', 'Riga', 0], ['vilnius', 'Vilnius', 0], ['valletta', 'Valletta', 0], ['gozo', 'Gozo', 0],
  ['nice', 'Nice', 1], ['cannes', 'Cannes', 0], ['marseille', 'Marseille', 0], ['lyon', 'Lyon', 0],
  ['bordeaux', 'Bordeaux', 0], ['monte carlo', 'Monte Carlo', 0], ['strasbourg', 'Strasbourg', 0],
  ['chamonix', 'Chamonix', 0], ['annecy', 'Annecy', 0], ['provence', 'Provence', 0], ['normandy', 'Normandy', 0],
  ['loire valley', 'the Loire Valley', 0], ['french riviera', 'the French Riviera', 0], ['corsica', 'Corsica', 0],
  ['tel aviv', 'Tel Aviv', 0], ['jerusalem', 'Jerusalem', 0], ['haifa', 'Haifa', 0], ['eilat', 'Eilat', 0],
  ['dead sea', 'the Dead Sea', 0], ['petra', 'Petra', 0], ['amman', 'Amman', 0], ['wadi rum', 'Wadi Rum', 0],
  ['cairo', 'Cairo', 0], ['luxor', 'Luxor', 0], ['aswan', 'Aswan', 0], ['giza', 'Giza', 0],
  ['marrakech', 'Marrakech', 0], ['marrakesh', 'Marrakesh', 0], ['fes', 'Fes', 0], ['fez', 'Fez', 0],
  ['casablanca', 'Casablanca', 0], ['chefchaouen', 'Chefchaouen', 0], ['tangier', 'Tangier', 0],
  ['essaouira', 'Essaouira', 0], ['tunis', 'Tunis', 0], ['dubai', 'Dubai', 0], ['abu dhabi', 'Abu Dhabi', 0],
  ['doha', 'Doha', 0], ['muscat', 'Muscat', 0], ['tbilisi', 'Tbilisi', 0], ['baku', 'Baku', 0],
  ['yerevan', 'Yerevan', 0], ['nairobi', 'Nairobi', 0], ['cape town', 'Cape Town', 0],
  ['johannesburg', 'Johannesburg', 0], ['kruger', 'Kruger', 0], ['victoria falls', 'Victoria Falls', 0],
  ['serengeti', 'Serengeti', 0], ['kilimanjaro', 'Kilimanjaro', 0], ['tokyo', 'Tokyo', 0], ['kyoto', 'Kyoto', 0],
  ['osaka', 'Osaka', 0], ['hiroshima', 'Hiroshima', 0], ['nara', 'Nara', 0], ['hokkaido', 'Hokkaido', 0],
  ['sapporo', 'Sapporo', 0], ['okinawa', 'Okinawa', 0], ['seoul', 'Seoul', 0], ['busan', 'Busan', 0],
  ['jeju', 'Jeju', 0], ['beijing', 'Beijing', 0], ['shanghai', 'Shanghai', 0], ["xi'an", "Xi'an", 0],
  ['chengdu', 'Chengdu', 0], ['taipei', 'Taipei', 0], ['bangkok', 'Bangkok', 0], ['chiang mai', 'Chiang Mai', 0],
  ['phuket', 'Phuket', 0], ['krabi', 'Krabi', 0], ['koh samui', 'Koh Samui', 0], ['koh phi phi', 'Koh Phi Phi', 0],
  ['hanoi', 'Hanoi', 0], ['ho chi minh city', 'Ho Chi Minh City', 0], ['saigon', 'Saigon', 0],
  ['da nang', 'da Nang', 0], ['hoi an', 'Hoi An', 0], ['ha long bay', 'Ha Long Bay', 0],
  ['halong bay', 'Ha Long Bay', 0], ['siem reap', 'Siem Reap', 0], ['angkor wat', 'Angkor Wat', 0],
  ['phnom penh', 'Phnom Penh', 0], ['luang prabang', 'Luang Prabang', 0], ['kuala lumpur', 'Kuala Lumpur', 0],
  ['penang', 'Penang', 0], ['langkawi', 'Langkawi', 0], ['borneo', 'Borneo', 0], ['bali', 'Bali', 0],
  ['ubud', 'Ubud', 0], ['lombok', 'Lombok', 0], ['jakarta', 'Jakarta', 0], ['manila', 'Manila', 0],
  ['cebu', 'Cebu', 0], ['palawan', 'Palawan', 0], ['el nido', 'El Nido', 0], ['boracay', 'Boracay', 0],
  ['siargao', 'Siargao', 0], ['delhi', 'Delhi', 0], ['new delhi', 'New Delhi', 0], ['mumbai', 'Mumbai', 0],
  ['goa', 'Goa', 0], ['jaipur', 'Jaipur', 0], ['agra', 'Agra', 0], ['udaipur', 'Udaipur', 0],
  ['kerala', 'Kerala', 0], ['kathmandu', 'Kathmandu', 0], ['colombo', 'Colombo', 0], ['kandy', 'Kandy', 0],
  ['sydney', 'Sydney', 0], ['melbourne', 'Melbourne', 0], ['brisbane', 'Brisbane', 0], ['perth', 'Perth', 0],
  ['cairns', 'Cairns', 0], ['gold coast', 'Gold Coast', 0], ['adelaide', 'Adelaide', 0], ['tasmania', 'Tasmania', 0],
  ['great barrier reef', 'the Great Barrier Reef', 0], ['auckland', 'Auckland', 0], ['queenstown', 'Queenstown', 0],
  ['wellington', 'Wellington', 0], ['christchurch', 'Christchurch', 0], ['rotorua', 'Rotorua', 0],
  ['bora bora', 'Bora Bora', 0], ['tahiti', 'Tahiti', 0], ['moorea', 'Moorea', 0], ['toronto', 'Toronto', 0],
  ['montreal', 'Montreal', 0], ['vancouver', 'Vancouver', 0], ['quebec city', 'Quebec City', 0],
  ['quebec', 'Quebec', 1], ['banff', 'Banff', 0], ['calgary', 'Calgary', 0], ['ottawa', 'Ottawa', 0],
  ['whistler', 'Whistler', 0], ['halifax', 'Halifax', 0], ['niagara falls', 'Niagara Falls', 0],
  ['mexico city', 'Mexico City', 0], ['cancun', 'Cancún', 0], ['tulum', 'Tulum', 0],
  ['playa del carmen', 'Playa del Carmen', 0], ['cozumel', 'Cozumel', 0], ['puerto vallarta', 'Puerto Vallarta', 0],
  ['cabo san lucas', 'Cabo San Lucas', 0], ['cabo', 'Cabo', 0], ['los cabos', 'Los Cabos', 0],
  ['oaxaca', 'Oaxaca', 0], ['guadalajara', 'Guadalajara', 0], ['san miguel de allende', 'San Miguel de Allende', 0],
  ['merida', 'Merida', 0], ['isla mujeres', 'Isla Mujeres', 0], ['riviera maya', 'the Riviera Maya', 0],
  ['yucatan', 'the Yucatán', 0], ['havana', 'Havana', 0], ['punta cana', 'Punta Cana', 0],
  ['santo domingo', 'Santo Domingo', 0], ['nassau', 'Nassau', 0], ['exuma', 'Exuma', 0],
  ['montego bay', 'Montego Bay', 0], ['negril', 'Negril', 0], ['ocho rios', 'Ocho Rios', 0],
  ['bonaire', 'Bonaire', 0], ['st maarten', 'St. Maarten', 0], ['st martin', 'St. Martin', 0],
  ['st barts', 'St. Barts', 0], ['providenciales', 'Providenciales', 0], ['grand cayman', 'Grand Cayman', 0],
  ['roatan', 'Roatan', 0], ['guatemala city', 'Guatemala City', 0], ['antigua guatemala', 'Antigua, Guatemala', 0],
  ['lake atitlan', 'Lake Atitlán', 0], ['monteverde', 'Monteverde', 0], ['arenal', 'Arenal', 0],
  ['guanacaste', 'Guanacaste', 0], ['manuel antonio', 'Manuel Antonio', 0], ['bogota', 'Bogotá', 0],
  ['medellin', 'Medellín', 0], ['cartagena', 'Cartagena', 0], ['cali', 'Cali', 0], ['quito', 'Quito', 0],
  ['galapagos', 'the Galápagos', 0], ['lima', 'Lima', 0], ['cusco', 'Cusco', 0], ['machu picchu', 'Machu Picchu', 0],
  ['sacred valley', 'Sacred Valley', 0], ['la paz', 'La Paz', 0], ['uyuni', 'Uyuni', 0],
  ['santiago', 'Santiago', 1], ['valparaiso', 'Valparaiso', 0], ['atacama', 'Atacama', 0],
  ['patagonia', 'Patagonia', 0], ['torres del paine', 'Torres del Paine', 0], ['buenos aires', 'Buenos Aires', 0],
  ['mendoza', 'Mendoza', 0], ['bariloche', 'Bariloche', 0], ['ushuaia', 'Ushuaia', 0], ['iguazu', 'Iguazu', 0],
  ['rio de janeiro', 'Rio de Janeiro', 0], ['sao paulo', 'São Paulo', 0], ['salvador', 'Salvador', 1],
  ['florianopolis', 'Florianopolis', 0], ['montevideo', 'Montevideo', 0], ['punta del este', 'Punta del Este', 0],
];

export const STATES = ['ohio', 'oregon', 'florida', 'texas', 'california', 'arizona', 'colorado', 'michigan', 'maine', 'vermont', 'hawaii'];

export const DOMS = [
  'naples', 'sarasota', 'fort myers', 'scottsdale', 'sedona', 'palm springs', 'spokane', 'asheville',
  'charleston', 'santa fe', 'ohio', 'oregon', 'florida', 'denver', 'texas', 'myrtle beach', 'austin',
  'boston', 'seattle', 'chicago', 'new york', 'california', 'arizona', 'colorado', 'michigan', 'maine',
  'vermont', 'yellowstone', 'berkshires', 'hawaii', 'las vegas', 'orlando', 'tampa', 'san diego',
  'nashville', 'miami', 'atlanta', 'new orleans', 'savannah', 'portland', 'outer banks', 'cape cod',
  'key west', 'the lake', 'the beach', 'the shore', 'the mountains', 'camping', 'national park',
];

export const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export const HOL = {
  '2026-12-25': 'Christmas',
  '2027-01-01': "New Year's Day",
  '2027-05-31': 'Memorial Day',
  '2027-07-05': 'July 4th',
  '2027-09-06': 'Labor Day',
  '2027-11-25': 'Thanksgiving',
  '2027-11-26': 'Day after Thanksgiving',
  '2027-12-24': 'Christmas (observed)',
  '2027-12-31': "New Year's Day (observed)",
};

export const MODES = [['plane', 'Plane', 'plane'], ['car', 'Car', 'car'], ['bus', 'Train or bus', 'bus'], ['boat', 'Boat', 'boat']];
export const LAND = ['canada', 'toronto', 'montreal', 'vancouver', 'quebec', 'mexico', 'tulum', 'oaxaca', 'cancun', 'playa del carmen', 'puerto vallarta', 'cabo', 'guadalajara', 'tijuana'];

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

export const UKW = ['london', 'england', 'scotland', 'edinburgh', 'wales', 'manchester', 'united kingdom'];
export const SCH = [
  'lisbon', 'porto', 'algarve', 'athens', 'santorini', 'madrid', 'barcelona', 'mallorca', 'kraków', 'krakow',
  'prague', 'budapest', 'dubrovnik', 'croatia', 'rome', 'paris', 'italy', 'france', 'spain', 'portugal',
  'greece', 'germany', 'berlin', 'austria', 'vienna', 'switzerland', 'netherlands', 'amsterdam', 'belgium',
  'norway', 'sweden', 'denmark', 'finland', 'iceland', 'poland', 'hungary', 'czechia', 'czech republic',
  'amalfi', 'europe',
];

export const CODES = {
  LIS: ['Lisbon', 1], OPO: ['Porto', 1], FAO: ['the Algarve', 1], ATH: ['Athens', 1], BOG: ['Bogotá', 1],
  MDE: ['Medellín', 1], CTG: ['Cartagena', 1], NRT: ['Tokyo', 1], HND: ['Tokyo', 1], KRK: ['Kraków', 1],
  OAX: ['Oaxaca', 1], CUN: ['Cancún', 1], MEX: ['Mexico City', 1], RAK: ['Marrakech', 1], CUZ: ['Cusco', 1],
  LIM: ['Lima', 1], TPE: ['Taipei', 1], CPT: ['Cape Town', 1], SJO: ['Costa Rica', 1], LIR: ['Costa Rica', 1],
  CDG: ['Paris', 1], FCO: ['Rome', 1], LHR: ['London', 1], LGW: ['London', 1], MAD: ['Madrid', 1],
  BCN: ['Barcelona', 1], PRG: ['Prague', 1], DUB: ['Dublin', 1], AMS: ['Amsterdam', 1], YYZ: ['Toronto', 1],
  YUL: ['Montreal', 1], YVR: ['Vancouver', 1], NAS: ['the Bahamas', 1], MBJ: ['Jamaica', 1], AUA: ['Aruba', 1],
  PVR: ['Puerto Vallarta', 1], SJD: ['Cabo', 1], RSW: ['Fort Myers', 0], MCO: ['Orlando', 0], TPA: ['Tampa', 0],
  SAN: ['San Diego', 0], BNA: ['Nashville', 0], MSY: ['New Orleans', 0], HNL: ['Honolulu', 0], APF: ['Naples', 0],
};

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

export const ACC = {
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

export function nice(k) {
  k = k.replace(/^(the|my) /, '');
  return ACC[k] || cap(k);
}

export function airName(c) {
  if (!c) return '';
  for (let i = 0; i < AIR.length; i++) if (AIR[i][0] === c) return AIR[i][1];
  return c;
}

export function airOpts(home) {
  return (home ? '' : '<option value="" selected disabled>Choose your airport</option>')
    + AIR.slice().sort((a, b) => a[1].localeCompare(b[1])).map((a) => '<option value="' + a[0] + '"' + (a[0] === home ? ' selected' : '') + '>' + a[1] + ' (' + a[0] + ')</option>').join('');
}

export function isUS(c) {
  return AIR.some((a) => a[0] === c);
}

export function knownCode(w) {
  const lw = String(w || '').toLowerCase();
  return Object.keys(CODES).filter((c) => CODES[c][0].toLowerCase() === lw)[0] || '';
}

export function destCode(w) {
  const lw = String(w || '').toLowerCase();
  const k = Object.keys(CODES).filter((c) => CODES[c][0].toLowerCase() === lw)[0];
  return k || String(w || 'TRIP').replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase();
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
  const l = norm(v).toLowerCase();
  if (GAZ.some((g) => l === norm(g[0]) || (l.indexOf(norm(g[0])) >= 0 && g[0].length > 3))) return true;
  if (UD.some((d) => norm(d.c).toLowerCase() === l) || NEAR[l] || FOREIGN.some((k) => l.indexOf(k) >= 0)) return true;
  if (DOMS.some((k) => l.indexOf(k) >= 0) || STATES.indexOf(l) >= 0) return false;
  return null;
}

export function polFind(v) {
  v = norm(v || '').toLowerCase().trim();
  if (!v) return null;
  for (let i = 0; i < POL.length; i++) {
    if (POL[i].k.some((k) => v.indexOf(k) >= 0)) return POL[i];
  }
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

export function season(d) {
  return [0.95, 0.9, 0.92, 1, 1.05, 1.15, 1.25, 1.25, 1, 0.95, 1, 1.3][d.getUTCMonth()];
}

export function faresFor(o, when) {
  const f = OF[o] || 1;
  const sf = when ? season(when) : 1;
  return UD.map((d) => {
    const x = hash(d.c + o);
    const u = Math.round(d.u * f / 5) * 5;
    const pct = (x % 4 === 0) ? (16 + x % 10) : (x % 3 === 0 ? -(1 + x % 4) : 2 + x % 7);
    return Object.assign({}, d, {
      u: Math.round(u * sf / 5) * 5,
      p: Math.round(u * sf * (1 - pct / 100) / 5) * 5,
    });
  }).sort((a, b) => a.p / a.u - b.p / b.u);
}

export function badge(d) {
  return d.p <= d.u * 0.9
    ? '<span class="badge deal">' + Math.round((1 - d.p / d.u) * 100) + '% under usual</span>'
    : '<span class="badge typ">Typical</span>';
}

export function fareArt(d) {
  const hid = hash(d.c);
  return '<svg viewBox="0 0 300 200" preserveAspectRatio="xMidYMid slice">'
    + '<defs><linearGradient id="g' + hid + '" x1="0" y1="0" x2="0" y2="1">'
    + '<stop offset="0" stop-color="' + d.pal[0] + '"/>'
    + '<stop offset="1" stop-color="' + d.pal[1] + '"/>'
    + '</linearGradient></defs>'
    + '<rect width="300" height="200" fill="url(#g' + hid + ')"/>'
    + '<circle cx="230" cy="58" r="24" fill="var(--tp-gold-soft)" opacity=".85"/>'
    + '<path d="M0 150 Q80 120 150 140 T300 132 V200 H0Z" fill="rgba(10,35,66,.35)"/>'
    + '<text x="18" y="182" font-family="Space Grotesk,sans-serif" font-weight="700" font-size="26" fill="var(--tp-card)">' + esc(d.c) + '</text>'
    + '</svg>';
}
