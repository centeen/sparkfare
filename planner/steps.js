import {
  S, add, sh, fmt, getToday, money, esc, cap1, rel,
  trip, petN, wl, hasX, coldHome, hotHome, helperIds, mailPage, wantsFlights,
} from './state.js';
import { COLD, HOT, UD, NEAR, MONTHS, polFind, airName, faresFor } from './places.js';

export function linkBtn(x) {
  const t = x[1] === 'p' ? '' : x[1] === 'o' ? '<em class="o">Official</em>' : '<em class="f">Free link</em>';
  return '<button class="sv" data-action="toast" data-stop="1" data-msg="Opens ' + esc(x[0]) + ' (prototype)">' + esc(x[0]) + ' ↗ ' + t + '</button>';
}

export function linkHTML(l) {
  const t = l[1] === 'p' ? '' : l[1] === 'o' ? '<em class="o">Official</em>' : '<em class="f">Free</em>';
  return '<button class="sv go3" data-action="toast" data-msg="Opens the site (prototype)">' + esc(l[0]) + ' ↗ ' + t + '</button>';
}

export function whoN(w) {
  return cap1(String(w || 'You').replace(/^(your|the) /i, ''));
}

export function whoChip(w) {
  w = cap1(String(w).replace(/^your /, ''));
  return '<span class="who2' + (w === 'You' ? ' you' : '') + '">' + esc(w) + '</span>';
}

export function stepsOut() {
  const t = trip();
  const c = S.ch;
  const out = [];
  const ab = S.abroad;
  const m = S.mode;
  const wh = wl() || 'your destination';
  const home = airName(S.home);
  const N = t.nights;
  const kind = S.pet.kind;
  function A(o) { out.push(o); }
  const H = (id) => S.helper[id] || '';
  const careWhy = (S.pet.diet ? 'Include the special diet. ' : '')
    + (kind === 'cat'
      ? "Feeding, litter, the vet's number and the little quirks, all on one page."
      : kind === 'dog'
        ? "Feeding, walks, the vet's number and the little quirks, all on one page."
        : "Feeding, the vet's number and the little quirks, all on one page.");

  if (c.papers === 'renew') A({ off: -90, ic: 'pass', t: 'Start the passport renewal', why: 'Routine renewals can take weeks.', who: 'You', link: ['Renew online', 'o'] });
  if (c.papers === 'unsure') A({ off: -60, ic: 'pass', t: "Check every passport's expiry date", why: "Many countries want 6 months left after you get home. Check the kids' too.", who: 'You', link: ['Passport rules', 'o'] });
  if (c.papers === 'ok') A({ off: -30, ic: 'pass', t: 'Check the entry rules for ' + wh, why: 'Some places want a form or a fee before you land.', who: 'You', link: ['Entry rules', 'o'] });
  if (wantsFlights() && c.flights !== 'have') {
    const l = (S.where || '').toLowerCase();
    const d = UD.filter((u) => u.c.toLowerCase() === l)[0];
    const nr = NEAR[l];
    const ref = d ? d.c : nr;
    const f = ref && S.home ? faresFor(S.home, t.leave).filter((x) => x.c === ref)[0] : null;
    A({
      off: -60, ic: 'plane', t: 'Get your flights to ' + (S.where || 'your destination'),
      why: f ? "Lowest we've seen from " + home + ': ' + money(f.p) + ' round trip.' : 'Your dates and airports are already filled in.',
      who: 'You', link: ['Search flights', 'p'],
    });
  }
  if (c.pet === 'known') {
    A({ off: -30, ic: 'paw', t: 'Check the dates with ' + (H('pet') || "whoever's taking " + petN()), why: 'Easier to sort now than the week you leave.', who: H('pet') || 'Helper', ask: 'pet' });
    A({ off: -3, ic: 'paw', t: 'Send ' + (H('pet') || 'them') + ' the care notes for ' + petN(), why: careWhy, who: 'You', share: 'pet' });
  }
  if (c.pet === 'paid') {
    A({ off: -42, ic: 'paw', t: 'Find a sitter for ' + petN() + ' and meet them', why: "Good sitters fill up early. Sparkfare doesn't vet sitters, so read reviews.", who: 'You', link: ['Find a sitter', 'f'] });
    A({ off: -3, ic: 'paw', t: 'Send the sitter the care notes', why: careWhy, who: 'You', share: 'pet' });
  }
  if (c.pet === 'usual') {
    A({ off: -42, ic: 'paw', t: 'Ask ' + (H('pet') || 'your sitter') + " if they're free on your dates", why: "Good sitters fill up early, holidays first. If they're booked, look for a backup now.", who: 'You', link: ['Find a backup sitter', 'f'], ask: 'pet' });
    A({ off: -3, ic: 'paw', t: 'Send ' + (H('pet') || 'your sitter') + ' the care notes for ' + petN(), why: careWhy, who: 'You', share: 'pet' });
  }
  if (S.w.pet && !c.pet) A({ off: -42, ic: 'paw', t: "Decide who's looking after " + petN(), why: 'Family, a sitter or boarding. Good sitters fill up early.', who: 'You', link: ['Find a sitter', 'f'] });
  if (S.w.house && !c.house) A({ off: -21, ic: 'home', t: "Decide who'll look in on the house", why: 'A neighbor or friend, a house-check service, or your city police vacation check.', who: 'You', link: ['Find house help', 'f'] });
  if (S.w.mail && !c.mail) A({ off: -7, ic: 'mail', t: 'Put your mail on hold', why: 'Free, about two minutes on the USPS site.', who: 'You', link: ['Hold mail', 'o'] });
  if (S.w.papers && !c.papers && S.abroad) A({ off: -60, ic: 'pass', t: "Check every passport's expiry date", why: 'Many countries want 6 months left after you get home.', who: 'You', link: ['Passport rules', 'o'] });
  if (c.pet === 'board') A({ off: -42, ic: 'paw', t: 'Reserve a boarding spot for ' + petN(), why: 'Bring the vaccination records. Most kennels ask for them.', who: 'You', link: ['Kennels near you', 'f'] });
  if (c.house === 'known') {
    A({ off: -21, ic: 'home', t: H('house') ? 'Ask ' + H('house') + ' to look in on the house' : 'Ask a neighbor or friend to look in on the house', why: 'Twice a week is plenty for most homes.', who: H('house') || 'You', ask: 'house' });
    A({ off: -3, ic: 'home', t: H('house') ? 'Send ' + H('house') + ' the house notes' : "Send the house notes to whoever's looking in", why: 'Trash day, where the water shutoff is, who to call.', who: 'You', share: 'house' });
  }
  if (c.house === 'police') {
    const pr = polFind(S.polCity);
    A({
      off: -(pr && pr.lead ? Math.max(pr.lead, 3) : 14), ic: 'home',
      t: pr ? 'Sign up for the ' + pr.c.split(',')[0] + ' police vacation check' : "Find out if your city's police check on empty homes",
      why: pr ? pr.lim.join('. ') + '.' : "Many cities do it free. Search your city's website for 'vacation house check'.",
      who: 'You', link: [pr ? 'City police page' : "Your city's website", 'o'],
    });
  }
  if (c.house === 'check') A({ off: -28, ic: 'home', t: 'Line up a house-check service', why: 'Agree how often they come and what they check. Meet or call them first.', who: 'You', link: ['House-check services near you', 'f'] });
  if (N >= 14 && S.w.house && !S.renter) {
    A({ off: -3, ic: 'home', t: 'Decide about the main water valve', why: 'Gone ' + N + ' nights: some people shut it off; leave it on if the pool or sprinklers need it. Show your helper where it is.', who: 'You' });
    A({ off: -2, ic: 'home', t: 'Put a few lights on timers', why: "So the house doesn't sit dark for " + N + ' nights.', who: 'You' });
    if (coldHome(COLD)) A({ off: -7, ic: 'home', t: 'Ask who clears snow from the driveway', why: "A cleared drive is one less sign nobody's home.", who: 'You' });
  }
  if (c.house === 'find') A({ off: -21, ic: 'home', t: 'Line up someone to look in on the house', why: "A neighbor, friend or family. Once you pick, we'll write their notes.", who: 'You' });
  if (c.house === 'nobody' && N >= 14) A({ off: -21, ic: 'home', t: 'Think about someone looking in now and then', why: 'The house will be empty for ' + N + ' nights. A neighbor, friend or family could check once a week.', who: 'You' });
  if (c.house === 'paid') A({ off: -30, ic: 'home', t: 'Find a house-sitter', why: 'They stay over, so the house never sits empty.', who: 'You', link: ['Find a house-sitter', 'f'] });
  if (c.money === 'wise') A({ off: -21, ic: 'card', t: 'Order a travel card with no foreign fees', why: 'Order now so it arrives in time.', who: 'You', link: ['Get the card', 'p'] });
  if (c.money === 'usual') A({ off: -7, ic: 'card', t: 'Tell your bank your travel dates', why: "So your card doesn't get blocked abroad.", who: 'You' });
  if (c.money === 'bills') A({ off: -7, ic: 'card', t: "Pay bills due while you're away", why: '', who: 'You' });
  if (c.getting === 'park') A({ off: -14, ic: 'car', t: 'Reserve parking' + (m === 'boat' ? ' at the port' : (S.home ? ' at ' + home + ' airport (' + S.home + ')' : ' at the airport')), why: 'Reserving ahead is usually cheaper than the drive-up rate.', who: 'You', link: ['Compare parking', 'p'] });
  if (c.getting === 'pick') A({ off: -7, ic: 'car', t: 'Arrange a ride from the airport in ' + wh, why: 'A driver meets you at arrivals with your name on a sign.', who: 'You', link: ['See rides', 'p'] });
  if (c.getting === 'ride') A({ off: -1, ic: 'car', t: 'Line up your ride to ' + (S.home ? home + ' airport' : 'the airport'), why: 'Set a pickup time for the morning you leave.', who: 'You' });
  if (c.getting === 'drop') A({ off: -3, ic: 'car', t: "Confirm who's driving you to the airport", why: '', who: 'You' });
  if (c.getting === 'need') A({ off: -21, ic: 'bus', t: 'Get your train or bus tickets', why: '', who: 'You' });
  if (c.getting === 'chk') A({ off: -7, ic: 'car', t: 'Quick car check', why: 'Tires, oil and wipers.', who: 'You' });
  if (c.mail === 'hold') A({ off: -7, ic: 'mail', t: 'Put your mail on hold', why: N > 30 ? "Holds stop at 30 days and you're away " + N + ' nights. Start it as late as you can, and ask someone to grab what comes after.' : 'Free, about two minutes on the USPS site.', who: 'You', link: ['Hold mail', 'o'] });
  if (c.mail === 'scan') A({ off: -21, ic: 'mail', t: 'Set up mail forwarding and scanning', why: 'For trips longer than 30 days.', who: 'You', link: ['Set it up', 'p'] });
  if (c.mail === 'grab' && !mailPage()) A({ off: -3, ic: 'mail', t: 'Ask someone to grab the mail and packages', why: "A neighbor or friend. Pick who, and we'll put it on their page.", who: 'You' });
  if (c.mail === 'grab' && mailPage()) A({ off: -3, ic: 'mail', t: 'Mail and packages are on ' + (H(mailPage()) || 'your helper') + "'s page", why: 'What to bring in and where to put it.', who: 'You', share: mailPage() });
  if (hasX('bags')) A({ off: -1, ic: 'plane', t: "Weigh the bags and check your airline's bag rules", why: 'You mentioned suitcases.', who: 'You', link: ['Airline bag rules', 'o'] });
  if (hasX('sump')) A({ off: -3, ic: 'home', t: 'Show ' + (H('house') || 'whoever looks in') + ' the sump pump', why: "You mentioned it. It's on the house notes too.", who: 'You' });
  if (hasX('rx')) A({ off: -14, ic: 'card', t: 'Refill prescriptions for the whole trip', why: 'You mentioned prescriptions. Ask your pharmacy about a supply for ' + N + ' nights.', who: 'You' });
  if (hasX('pool')) A({ off: -7, ic: 'home', t: 'Give the pool service your dates', why: "You mentioned the pool. Leave them a contact while you're away.", who: 'You' });
  if (hasX('mow') && c.plants !== 'self' && c.plants !== 'grab') A({ off: -2, ic: 'plant', t: 'Mow the lawn before you go', why: 'You mentioned the lawn.', who: 'You' });
  if (hasX('mow') && c.plants === 'grab') A({ off: -14, ic: 'plant', t: "Agree who mows while you're away", why: "It's on their page.", who: 'You' });
  if (hasX('pkg')) A({ off: -3, ic: 'mail', t: 'Pause or redirect deliveries', why: "A post office hold doesn't stop UPS, FedEx or Amazon. Pause orders, or send them to a pickup point.", who: 'You' });
  if (hasX('hoa')) A({ off: -14, ic: 'home', t: 'Tell the HOA your dates, if they ask', why: 'You mentioned the HOA.', who: 'You' });
  if (hasX('pipes') || coldHome(COLD)) A({ off: 0, ic: 'home', t: 'Keep the heat on low, not off', why: (hasX('pipes') ? 'You mentioned pipes. ' : "It's winter where you live. ") + 'Know where the water shutoff is.', who: 'You' });
  if (hasX('ac') || hotHome(HOT)) A({ off: 0, ic: 'home', t: 'Set the AC higher, not off', why: "Keeps the house from heating up while it's empty.", who: 'You' });
  if (c.phone === 'esim') A({ off: -5, ic: 'sim', t: 'Install your eSIM', why: 'Do it at home on Wi-Fi. It switches on when you land.', who: 'You', link: ['Get an eSIM', 'p'] });
  if (c.plants === 'self') A({ off: -1, ic: 'plant', t: S.lawn ? 'Mow, and water the yard and plants deeply' : 'Water the plants deeply and group them', why: 'Out of direct sun, so they dry out slower.', who: 'You' });
  if (m === 'plane' && t.leave) A({ off: -1, ic: 'plane', t: 'Check in online', why: 'Most airlines open check-in 24 hours before.', who: 'You' });
  const tempDone = hasX('pipes') || coldHome(COLD) || hasX('ac') || hotHome(HOT);
  A({ off: 0, ic: 'lock', t: 'Lock up' + (c.house === 'nobody' ? ', lamp on a timer' : '') + (tempDone ? '' : ', heat or AC on low'), why: '', who: 'You' });
  if (c.mail === 'hold' && N <= 30) {
    let mb = N + 1;
    if (t.leave && add(t.leave, mb).getUTCDay() === 0) mb++;
    A({ off: mb, ic: 'mail', t: 'Mail delivery starts again', why: "The hold ends the day after you're home (no mail on Sundays).", who: 'USPS' });
  }
  if (m === 'plane' && ab) A({ off: N + 1, ic: 'plane', t: 'Flight delayed or canceled?', why: 'You may be able to claim compensation. Takes a minute to check.', who: 'You', link: ['Check a flight', 'p'] });

  // v13 new topic steps (lines 1989-2002)
  const hp = S.helper.house || S.helper.pet || '';
  if (c.visa === 'need') A({ off: -75, ic: 'globe', t: 'Check visa and entry rules for ' + wh, why: 'Rules depend on your passport. Some permits take weeks.', who: 'You', link: ['Official entry rules', 'o'] });
  if (c.visa === 'checked') A({ off: -30, ic: 'globe', t: 'Look at the entry rules again', why: 'Rules change. A quick recheck a month out.', who: 'You', link: ['Official entry rules', 'o'] });
  if (c.visa === 'applied') A({ off: -21, ic: 'globe', t: 'Check your visa or permit came through', why: 'Keep the approval with your passport.', who: 'You' });
  if (c.security === 'alarm') A({ off: -7, ic: 'shield', t: 'Tell your alarm company your dates', why: "And who has a key while you're away.", who: 'You' });
  if (c.security === 'lights') A({ off: -10, ic: 'shield', t: 'Put two lamps on timers', why: 'Rooms you use in the evening look lived-in.', who: 'You', link: ['Smart plugs', 'p'] });
  if (c.pool === 'service') A({ off: -14, ic: 'pool', t: 'Tell your pool service your dates', why: 'Ask them to keep their usual visits.', who: 'You' });
  if (c.pool === 'someone') A({ off: -3, ic: 'pool', t: 'Add pool checks to ' + (hp ? hp + "'s" : "your helper's") + ' page', why: 'Skimmer, water level and the pump timer.', who: 'You', share: 1 });
  if (c.pool === 'self') A({ off: -1, ic: 'pool', t: 'Balance the pool and set the pump timer', why: 'A day before you leave.', who: 'You' });
  if (c.car === 'drive') A({ off: -7, ic: 'key', t: 'Ask someone to move the car now and then', why: "A car that moves looks like someone's home.", who: 'You' });
  if (c.car === 'garage' && N >= 21) A({ off: -2, ic: 'key', t: 'Hook up a battery maintainer', why: "So the car starts when you're back after " + N + ' nights.', who: 'You' });

  return out.sort((a, b) => a.off - b.off);
}

export function phase(off) {
  const t = trip();
  const today = getToday();
  if (off > 0) return "When you're back";
  if (off === 0) return 'Leaving day';
  if (t.leave) {
    const d = Math.round((add(t.leave, off) - today) / 864e5);
    if (d < 0) return 'Do these now';
    if (d <= 7) return 'This week';
    if (d <= 28) return 'In the next few weeks';
    return 'Later on';
  }
  if (off >= -7) return 'The week you leave';
  if (off >= -27) return 'A few weeks out';
  return 'Start now';
}

export function dLabel(off) {
  const t = trip();
  const today = getToday();
  if (t.leave) {
    const dd = add(t.leave, off);
    return dd < today ? 'Do it now' : fmt(dd, { weekday: 'short', month: 'short', day: 'numeric' });
  }
  if (off > 0) return "After you're back";
  return rel(off);
}

export function railDate(x, t) {
  const today = getToday();
  if (!t.leave) return x.off > 0 ? ['After', 'back'] : x.off === 0 ? ['Go', 'day'] : ['Flex', ''];
  const d = add(t.leave, x.off);
  if (x.off < 0 && d < today) return ['Now', ''];
  return [String(d.getUTCDate()), fmt(d, { weekday: 'short' })];
}

export function railGroup(x, t) {
  const today = getToday();
  if (x.off > 0) return "When you're back";
  if (x.off === 0) return 'Leaving day';
  if (!t.leave) return phase(x.off);
  const d = add(t.leave, x.off);
  if (d < today) return 'Do these now';
  return MONTHS[d.getUTCMonth()] + (d.getUTCFullYear() !== today.getUTCFullYear() ? ' ' + d.getUTCFullYear() : '');
}

export function introLine() {
  const t = trip();
  const c = S.ch;
  const bits = [];
  const N = t.nights;
  const left = stepsOut().filter((x) => x.off <= 0).length;
  const w = wl();
  if (c.pet === 'known') bits.push(petN() + ' is with ' + (S.helper.pet || 'family or a friend'));
  else if (c.pet === 'paid') bits.push("you'll line up a sitter for " + petN());
  else if (c.pet === 'usual') bits.push("you'll check your sitter is free for " + petN());
  else if (c.pet === 'board') bits.push(petN() + ' is going to boarding');
  else if (c.pet === 'with') bits.push(petN() + ' is coming with you');

  if (c.house === 'known') bits.push((S.helper.house || 'someone you know') + ' will look in on the house');
  else if (c.house === 'paid') bits.push('a house-sitter will stay over');
  else if (c.house === 'nobody' && N >= 14) bits.push('nobody is checking the house yet');
  else if (c.house === 'find') bits.push('you still need someone for the house');
  else if (c.house === 'police') bits.push("you'll sign up for your city's vacation house check");

  if (c.mail === 'hold') bits.push(N > 30 ? 'the mail hold needs a second look, since holds stop at 30 days' : 'the mail will be held');
  else if (c.mail === 'grab') bits.push((mailPage() ? (S.helper[mailPage()] || 'your helper') : 'someone') + ' will grab the mail');

  const lead = cap1(S.occ && w ? S.occ + ' in ' + w : w ? w : 'Your trip') + (t.leave ? ' in ' + fmt(t.leave, { month: 'long' }) : S.month != null ? ' in ' + MONTHS[S.month] : '') + '. ';
  const mid = bits.length ? cap1(bits.length > 1 ? bits.slice(0, -1).join(', ') + ' and ' + bits[bits.length - 1] : bits[0]) + '. ' : '';
  return lead + mid + (left ? 'That leaves ' + left + ' thing' + (left > 1 ? 's' : '') + ' to do before you go' + (t.leave ? ', each on its own date.' : '. Add your dates and each one gets a day.') : '');
}

export function remPlan() {
  const N = trip().nights;
  return N >= 30 ? ['about 5 weeks before', 'a week before', 'the day before'] : N >= 8 ? ['a week before', 'the day before'] : ['a week before'];
}

export function remSample() {
  const c = S.ch;
  const pr = c.house === 'police' ? polFind(S.polCity) : null;
  const L = [];
  const st = stepsOut().filter((x) => x.off <= 0 && x.off >= -7);
  if (S.w.house) {
    if (c.house === 'police') {
      const ah = pr ? pr.lim.filter((x) => /ahead|before/.test(x))[0] : '';
      L.push(["Who's checking on the house?", pr ? 'Sign up for the ' + pr.c.split(',')[0] + ' police vacation check.' + (ah ? ' ' + ah + '.' : '') : 'Check whether your city\'s police offer a free vacation check.']);
    } else if (!c.house || c.house === 'find' || c.house === 'nobody') {
      L.push(["Who's checking on the house?", "A neighbor, friend or family, or your city's free police vacation check, where there is one."]);
    }
  }
  L.push(['If a hard freeze is forecast at home', 'Set the heat to at least 55°F and know where your main water valve is.', 1]);
  if (S.w.pet && (!c.pet || c.pet === 'paid' || c.pet === 'usual')) {
    L.push(['Pet care sorted?', (c.pet === 'usual' ? 'Check your sitter is free on your dates. ' : '') + 'Still need someone? Rover ↗ (Sparkfare may earn a commission, at no cost to you).']);
  }
  if (S.w.mail || hasX('pkg')) {
    L.push(['Packages', "A mail hold doesn't stop UPS, FedEx or Amazon. Switch deliveries to pickup, or pause them."]);
  }
  st.forEach((x) => { if (L.length < 6 && !/^Lock up/.test(x.t)) L.push([x.t, dLabel(x.off)]); });
  return `<div class="remail" aria-label="Sample reminder email"><div class="rh"><small>Sample email · subject line</small><b>Still open before you leave</b></div>${L.map((l) => `<div class="rl${l[2] ? ' dim' : ''}"><b>${esc(l[0])}</b>${esc(l[1])}${l[2] ? ' Sent only when one is forecast.' : ''}</div>`).join('')}<div class="rf">You asked for reminders for this trip. Separate from fare emails. Unsubscribe anytime.</div></div>`;
}

export function packList(inf) {
  const k = inf ? inf[4] : null;
  const l = ['Phone charger and a power bank'];
  if (S.abroad) l.unshift(S.trav === 1 ? 'Your passport' : (S.kids ? 'Passports for everyone, kids too' : 'Passports for everyone'));
  if (inf && /adapter/i.test(inf[1])) l.push('A plug adapter');
  if (k === 'beach') l.push('Reef-safe sunscreen', 'Bug spray', 'A light rain jacket', 'Water shoes');
  if (k === 'cold') l.push('Warm layers and a hat', 'Boots with grip');
  if (k === 'city') l.push('Comfortable walking shoes');
  if (S.kids) l.push('A bag for each kid: clothes, a favorite toy, chargers');
  if (S.mode === 'car') l.push('Snacks and water for the drive', 'A phone mount and car charger');
  if (hasX('rx')) l.push('Prescriptions, in your carry-on');
  if (['known', 'paid', 'usual'].indexOf(S.ch.pet) >= 0) {
    l.push('Leave out ' + petN() + "'s " + (S.pet.kind === 'dog' ? 'food, leash and meds' : S.pet.kind === 'cat' ? 'food, litter and meds' : 'food and supplies') + ' for ' + (S.helper.pet || 'the helper'));
  }
  if (S.w.pet && S.ch.pet === 'with') l.push(cap1(petN()) + "'s food, meds and papers");
  if (S.ch.phone === 'esim') l.push('Your eSIM QR code, saved offline');
  return l;
}
