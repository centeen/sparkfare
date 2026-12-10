import { S, flags, esc, ic, cap1, petN, wl, helperIds } from './state.js';
import { SPANISH, airName, guideFor, countryFor, resolveCountry } from './places.js';
import { PLAN_TIPS, tipsFor } from './plan-tips.js';
import { resolveLink, KIT_LINKS, GROUP_DISCLOSURE, PLAIN_LANE_LINE, PLAIN_VET_LINE } from './plan-links.js';
import { livePartners } from './partners.js';
import { bucketForDays } from '../leave-by-rules.js';

// A kit tile's link, resolved against the live partners (T3.1). The flights tile has no button here: the flights card carries the search link.
export function kitLink(x) {
  const def = KIT_LINKS[x.key];
  if (!def) return null;
  const r = resolveLink(def, { livePartners, plainLinks: flags.plainLinks, ruleId: 'kit-' + x.key, bucket: bucketForDays(S.nights) });
  return r && r.href ? r : null;
}
export { GROUP_DISCLOSURE, PLAIN_LANE_LINE };

export function kit() {
  const c = S.ch;
  const ab = S.abroad;
  const m = S.mode;
  const wh = wl() || 'your trip';
  const home = S.home ? airName(S.home) + ' airport (' + S.home + ')' : 'the airport';
  const g = {};
  function A(grp, ic2, t, why, btn, type, key) {
    (g[grp] = g[grp] || []).push({ ic: ic2, t, why, btn, type, key });
  }
  if (m === 'plane' && ab && c.flights !== 'have') A('Getting there', 'plane', 'Flights to ' + S.where, 'Search with your dates and airport filled in.', 'Search flights', 'p', 'flights');
  if (m === 'plane' && (!c.getting || c.getting === 'park')) A('Getting there', 'car', 'Parking at ' + home, 'Compare options ahead of time.', 'Compare parking', 'p', 'parking');
  if (ab && m === 'plane' && (!c.getting || c.getting === 'pick')) A('Getting there', 'car', 'A driver waiting when you land', 'Some drivers meet you at arrivals. Check the details before you pay.', 'See rides', 'p', 'ride');
  if (ab) A('Money and phone', 'card', 'Spend like a local', 'A card built for spending abroad. Check the fees and exchange rate before you pick.', 'Get the card', 'p', 'money');
  if (ab) A('Money and phone', 'sim', 'Phone data from the moment you land', 'Some plans let you keep your number. Check before you buy.', 'Get an eSIM', 'p', 'esim');
  if (ab) A('Money and phone', 'lock', "A VPN for airport and hotel Wi-Fi", "Handy if you'll be on public Wi-Fi a lot.", 'Get a VPN', 'p', 'vpn');
  if (ab && !S.family) A("While you're there", 'pass', 'Things to do in ' + wh, 'Skip-the-line tickets for tours, museums and parks.', 'See tickets', 'p', 'tickets');
  if (ab && !S.family) A("While you're there", 'pass', 'A city pass', "One pass for the big attractions, if you're doing several.", 'See passes', 'p', 'citypass');
  if (ab && !S.family && SPANISH.indexOf((S.where || '').toLowerCase()) >= 0) A("While you're there", 'sim', 'Learn some Spanish before you go', 'Short lessons you can do on your commute.', 'Start learning', 'p', 'spanish');
  if (ab && !S.family) A("While you're there", 'sim', 'A pocket translator', 'Talk to anyone, even with spotty signal.', 'See translators', 'p', 'translator');
  if (ab && !S.family && !(S.booked && S.booked.stay === false)) A("While you're there", 'home', 'Somewhere to leave your bags', 'Drop your luggage for a few hours on check-out day.', 'Find storage', 'p', 'storage');
  if (S.w.pet && c.pet !== 'known' && c.pet !== 'with') A('At home', 'paw', S.w.pet ? 'A sitter for ' + petN() : "Pet care while you're away", "Read reviews and meet them first. Sparkfare doesn't vet sitters.", 'Find a sitter', 'f', 'sitter');
  if (c.house !== 'known' && c.house !== 'paid') A('At home', 'home', 'A house-sitter', "Sitters who stay at your home while you're away. Check what the site charges and meet them first.", 'Find a house-sitter', 'f', 'housesitter');
  // D-088 / S3: plain, unpaid links, only when the status route says the Guard-read strings are on.
  if (flags.plainLinks && S.w.pet && c.pet !== 'known' && c.pet !== 'with') {
    A('At home', 'paw', 'Hire a local pet sitter on Rover', 'Paid visits, overnight stays or boarding. ' + PLAIN_VET_LINE, 'Open Rover', 'f', 'rover');
    A('At home', 'paw', 'Swap a free stay for pet care on TrustedHousesitters', 'A sitter lives in for free and cares for your pet. You pay a membership fee. ' + PLAIN_VET_LINE, 'Open TrustedHousesitters', 'f', 'thspet');
  }
  if (flags.plainLinks && c.house !== 'known' && c.house !== 'paid') A('At home', 'home', 'Swap a free stay for a house sitter on TrustedHousesitters', 'A sitter lives in for free and looks after your home. You pay a membership fee. ' + PLAIN_VET_LINE, 'Open TrustedHousesitters', 'f', 'thshouse');
  if (c.house !== 'check' && c.house !== 'known') A('At home', 'home', 'A house-check service', "Someone local looks in on a schedule. Meet or call them first. Sparkfare doesn't vet them.", 'Find one near you', 'f', 'housecheck');
  if (S.home !== 'TLV' && c.mail !== 'grab' && c.mail !== 'scan') A('At home', 'mail', 'Hold your mail', 'Free on the USPS site, for up to 30 days.', 'Hold mail', 'o', 'holdmail');
  if ((S.nights || 7) > 21) A('At home', 'mail', 'Your mail, online', 'A virtual mailbox scans your letters so you can read them anywhere. Check how they handle your mail before you sign up.', 'Get a mailbox', 'p', 'mailbox');
  if (m === 'plane' && ab) A('After the trip', 'plane', 'Flight delayed or canceled?', 'You may be able to claim compensation. Takes a minute to check.', 'Check a flight', 'p', 'delay');
  return g;
}

export function tile(icn, t, why, btn, tg, url) {
  const btnHtml = url
    ? `<button class="sv go3 abtn" data-action="open-guide" data-url="${esc(url)}">${esc(btn)} ↗</button>`
    : '';
  return `<div class="awt"><span class="aic">${ic(icn)}</span><p class="att">${esc(t)}</p><p class="awy">${esc(why)}${tg ? ` <span class="awtg">${tg}</span>` : ''}</p>${btnHtml}</div>`;
}

// The destination's approved country guide (T3.2), or null. Money, plugs, language and weather come only from it.
export function destGuide() {
  if (S.abroad === false || !S.where) return null;
  return tipsFor(PLAN_TIPS, S.country || resolveCountry(S.where, S.abroad));
}

export function destTipsHTML() {
  const g = destGuide();
  if (!g) return '';
  return '<div class="know">' + g.tips.map((x) => '<div><small>' + esc(x.label) + '</small><b>' + esc(x.text) + '</b>'
    + (x.url ? '<a class="tipsrc" href="' + esc(x.url) + '" target="_blank" rel="noopener noreferrer">Official page ↗</a>' : '')
    + (x.asOf ? '<span class="tiny">Checked ' + esc(x.asOf) + '</span>' : '') + '</div>').join('') + '</div>';
}

export function destStrip() {
  const w = S.where;
  if (!w) return '';
  const gs = guideFor(w);
  const T = [];
  const dg = destGuide();
  const cg = dg ? [dg.country, dg.slug] : null;
  const guideWhy = S.home === 'TLV'
    ? 'Entry, money, phones, plugs, tipping and getting around. Free to read.'
    : 'Entry, money, phones, plugs, tipping and getting around, written for U.S. travelers. Free to read.';
  if (cg) T.push(tile('pass', 'Our ' + cg[0] + ' travel guide', guideWhy, 'Read the ' + cg[0] + ' guide', '<em class="f">Free</em>', 'https://sparkfare.com/blog/' + cg[1] + '-travel-guide'));
  if (gs) T.push(tile('pass', 'Our ' + w + ' guide', "Sparkfare's own guide to " + w + ', on our blog. Free to read.', 'Read the guide', '<em class="f">Free</em>', 'https://sparkfare.com/blog/' + gs));
  T.push(tile('check', 'Tours and tickets in ' + w, 'Skip-the-line tickets, day trips and tours. Compare them before you go.', 'See tours and tickets'));
  return `<section class="dest" aria-labelledby="dsH"><h3 id="dsH">Once you're in ${esc(w)}</h3><p>Our guides, and things to see and do when you get there.</p><div class="awl">${T.join('')}</div></section>`;
}

export function perks() {
  const helperName = S.helper.pet || S.helper.house || '';
  const L = [];
  if (helperIds().length) L.push({ id: 'pages', ic: 'paw', t: 'Live pages for your helpers', d: (helperName ? cap1(helperName.replace(/^your /, '')) : 'Your helper') + "'s page is in this browser.", on: 'Open helper pages' });
  L.push({ id: 'days', ic: 'check', t: 'Days-off tracker', d: 'The best breaks ahead for the days you have.', on: 'Open tracker' });
  return L;
}

export function perksHTML() {
  const L = perks();
  const in_ = !!S.email;
  return '<details class="perks3"' + (in_ ? ' open' : '') + '><summary><span><b>'
    + (in_ ? 'Your plan, working for you' : 'More with a free account') + '</b><small>'
    + esc(L.map((x) => x.t).slice(0, 4).join(' · ')) + '</small></span><em>'
    + (in_ ? 'Show' : "See what's included") + '</em></summary><div class="pkg">'
    + L.map((x) => '<button class="pk' + (in_ ? ' on' : '') + '" data-action="perk" data-id="' + x.id + '"><span class="ic">' + ic(x.ic) + '</span>' + (in_ ? '' : '<span class="lk">' + ic('lock') + '</span>') + '<b>' + esc(x.t) + '</b><span class="pd">' + esc(x.d) + '</span><span class="pa">' + (in_ ? esc(x.on) : 'Free with an account →') + '</span></button>').join('')
    + '</div></details>';
}
