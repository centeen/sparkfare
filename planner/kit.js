import { S, esc, ic, cap1, petN, wl, helperIds } from './state.js';
import { SPANISH, airName, guideFor, countryFor } from './places.js';

export function kit() {
  const c = S.ch;
  const ab = S.abroad;
  const m = S.mode;
  const wh = wl() || 'your trip';
  const home = S.home ? airName(S.home) + ' airport (' + S.home + ')' : 'the airport';
  const g = {};
  function A(grp, ic2, t, why, btn, type) {
    (g[grp] = g[grp] || []).push({ ic: ic2, t, why, btn, type });
  }
  if (m === 'plane' && ab && c.flights !== 'have') A('Getting there', 'plane', 'Flights to ' + S.where, 'Search with your dates and airport filled in.', 'Search flights', 'p');
  if (m === 'plane' && (!c.getting || c.getting === 'park')) A('Getting there', 'car', 'Parking at ' + home, 'Reserving ahead is usually cheaper than driving up.', 'Compare parking', 'p');
  if (ab && m === 'plane' && (!c.getting || c.getting === 'pick')) A('Getting there', 'car', 'A driver waiting when you land', 'Meets you at arrivals with your name on a sign.', 'See rides', 'p');
  if (ab) A('Money and phone', 'card', 'Spend like a local', 'A card with no foreign fees and the real exchange rate.', 'Get the card', 'p');
  if (ab) A('Money and phone', 'sim', 'Phone data from the moment you land', 'An eSIM: keep your number, skip the roaming bill.', 'Get an eSIM', 'p');
  if (ab) A('Money and phone', 'lock', "A VPN for airport and hotel Wi-Fi", "Handy if you'll be on public Wi-Fi a lot.", 'Get a VPN', 'p');
  if (ab && !S.family) A("While you're there", 'pass', 'Things to do in ' + wh, 'Skip-the-line tickets for tours, museums and parks.', 'See tickets', 'p');
  if (ab && !S.family) A("While you're there", 'pass', 'A city pass', "One pass for the big attractions, if you're doing several.", 'See passes', 'p');
  if (ab && !S.family && SPANISH.indexOf((S.where || '').toLowerCase()) >= 0) A("While you're there", 'sim', 'Learn some Spanish before you go', 'Short lessons you can do on your commute.', 'Start learning', 'p');
  if (ab && !S.family) A("While you're there", 'sim', 'A pocket translator', 'Talk to anyone, even with spotty signal.', 'See translators', 'p');
  if (ab && !S.family && !(S.booked && S.booked.stay === false)) A("While you're there", 'home', 'Somewhere to leave your bags', 'Drop your luggage for a few hours on check-out day.', 'Find storage', 'p');
  if (S.w.pet && c.pet !== 'known' && c.pet !== 'with') A('At home', 'paw', S.w.pet ? 'A sitter for ' + petN() : "Pet care while you're away", "Read reviews and meet them first. Sparkfare doesn't vet sitters.", 'Find a sitter', 'f');
  if (c.house !== 'known' && c.house !== 'paid') A('At home', 'home', 'A house-sitter', "Free sitters who stay over while you're away.", 'Find a house-sitter', 'f');
  if (c.house !== 'check' && c.house !== 'known') A('At home', 'home', 'A house-check service', "Someone local looks in on a schedule. Meet or call them first. Sparkfare doesn't vet them.", 'Find one near you', 'f');
  if (c.mail !== 'grab' && c.mail !== 'scan') A('At home', 'mail', 'Hold your mail', 'Free on the USPS site, for up to 30 days.', 'Hold mail', 'o');
  if ((S.nights || 7) > 21) A('At home', 'mail', 'Your mail, online', 'A virtual mailbox scans your letters so you can read them anywhere. Check how they handle your mail before you sign up.', 'Get a mailbox', 'p');
  if (m === 'plane' && ab) A('After the trip', 'plane', 'Flight delayed or canceled?', 'You may be able to claim compensation. Takes a minute to check.', 'Check a flight', 'p');
  return g;
}

export function tile(icn, t, why, btn, tg, url) {
  const attrs = url
    ? `data-action="open-guide" data-url="${esc(url)}"`
    : 'data-action="toast" data-msg="Opens the site (prototype)"';
  return `<div class="awt"><span class="aic">${ic(icn)}</span><p class="att">${esc(t)}</p><p class="awy">${esc(why)}${tg ? ` <span class="awtg">${tg}</span>` : ''}</p><button class="sv go3 abtn" ${attrs}>${esc(btn)} ↗</button></div>`;
}

export function destStrip() {
  const w = S.where;
  if (!w) return '';
  const gs = guideFor(w);
  const T = [];
  const cg = countryFor(w);
  if (cg) T.push(tile('pass', 'Our ' + cg[0] + ' travel guide', 'Entry, money, phones, plugs, tipping and getting around, written for U.S. travelers. Free to read.', 'Read the ' + cg[0] + ' guide', '<em class="f">Free</em>', 'https://sparkfare.com/blog/' + cg[1] + '-travel-guide'));
  if (gs) T.push(tile('pass', 'Our ' + w + ' guide', "Sparkfare's own guide to " + w + ', on our blog. Free to read.', 'Read the guide', '<em class="f">Free</em>', 'https://sparkfare.com/blog/' + gs));
  T.push(tile('check', 'Tours and tickets in ' + w, 'Skip-the-line tickets, day trips and tours. Compare them before you go.', 'See tours and tickets'));
  return `<section class="dest" aria-labelledby="dsH"><h3 id="dsH">Once you're in ${esc(w)}</h3><p>Our guides, and things to see and do when you get there.</p><div class="awl">${T.join('')}</div></section>`;
}

export function perks() {
  const helperName = S.helper.pet || S.helper.house || '';
  const L = [];
  if (helperIds().length) L.push({ id: 'pages', ic: 'paw', t: 'Live pages for your helpers', d: (helperName ? cap1(helperName.replace(/^your /, '')) + ' gets' : 'Your helpers get') + ' a private link. Change a detail and their page updates.', on: 'Open helper pages' });
  L.push({ id: 'wallet', ic: 'card', t: 'Wallet and calendar', d: 'Each step pops up on your phone on the right day.', on: 'Add to Wallet' });
  if (S.mode === 'plane' || (S.abroad && !S.mode)) L.push({ id: 'delay', ic: 'plane', t: 'Flight delay check', d: "Add your flight. If it lands 3+ hours late, we'll show you how to claim.", on: 'Add my flight' });
  L.push({ id: 'next', ic: 'home', t: 'Your next trip, already started', d: 'Pets, helpers and your home airport carry over.', on: '✓ Saved for next time' });
  L.push({ id: 'days', ic: 'check', t: 'Days-off tracker', d: 'See how many vacation days you have left and the best breaks ahead.', on: 'Open tracker' });
  L.push({ id: 'share', ic: 'mail', t: 'Plan it together', d: "Share with whoever's coming. You both tick things off.", on: 'Invite someone' });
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
