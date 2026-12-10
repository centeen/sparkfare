import {
  S, add, iso, fmt, getToday, esc, cap1, rel,
  trip, petN, wl, hasX, coldHome, hotHome, mailPage, wantsFlights,
} from './state.js';
import { routeFare } from './fares.js';
import { COLD, HOT, MONTHS, polFind, airName, resolveCountry } from './places.js';
import { buildPlanSteps } from './plan-steps.js';
import { resolveLink, SITTER_NOTE, LANE_NOTE } from './plan-links.js';
import { livePartners } from './partners.js';
import { bucketForDays } from '../leave-by-rules.js';

// The vetting line and the lane line sit directly under a named sitter link (D-088c).
const brandNote = (r) => (r.kind === 'brand' ? '<p class="tiny brandn">' + esc(SITTER_NOTE) + ' ' + esc(LANE_NOTE) + '</p>' : '');

export function linkBtn(x, ruleId) {
  const r = resolveStepLink(x, { id: ruleId || 'question' });
  if (!r || !r.href) return '';
  const t = r.tag ? '<em class="' + (r.kind === 'official' ? 'o' : 'f') + '">' + (r.kind === 'free' ? 'Free link' : r.tag) + '</em>' : '';
  return '<a class="sv" href="' + esc(r.href) + '" target="_blank" rel="' + r.rel + '">' + esc(r.label || x[0]) + ' ↗ ' + t + '</a>' + brandNote(r);
}

// A step's link, resolved (T3.1): official pages and free searches get a real link; a partner only when it is live, through /out with the step id and
// trip-length bucket; anything else shows no button. `x` is the step (id, officialUrl); `res` is the already-resolved link when the caller has it.
export const LINK_TYPES = { o: 'official', p: 'partner', f: 'free' };
export function resolveStepLink(l, x) {
  const nights = trip().nights;
  return resolveLink({ type: LINK_TYPES[l[1]] || 'free', target: l[2] || '' }, { livePartners, ruleId: x && x.id, bucket: bucketForDays(nights), officialUrl: x && x.officialUrl });
}
export function linkHTML(l, x) {
  const r = resolveStepLink(l, x);
  if (!r || !r.href) return '';
  const t = r.tag ? '<em class="' + (r.kind === 'official' ? 'o' : 'f') + '">' + r.tag + '</em>' : '';
  return '<a class="sv go3" href="' + esc(r.href) + '" target="_blank" rel="' + r.rel + '">' + esc(r.label || l[0]) + ' ↗ ' + t + '</a>' + brandNote(r);
}

export function whoN(w) {
  return cap1(String(w || 'You').replace(/^(your|the) /i, ''));
}

export function whoChip(w) {
  w = cap1(String(w).replace(/^your /, ''));
  return '<span class="who2' + (w === 'You' ? ' you' : '') + '">' + esc(w) + '</span>';
}

// Thin browser adapter over the unified step library (src/data/planSteps.js -> planner/plan-steps.js).
export function stepsOut() {
  const t = trip();
  const c = S.ch || {};
  const ab = S.abroad !== false;
  const wh = wl() || 'your destination';
  const primaryStop = (S.stops && S.stops[0]) || S.where || '';
  const country = ab ? (S.country || resolveCountry(S.where, S.abroad) || resolveCountry(primaryStop, S.abroad)) : 'US';
  const pr = c.house === 'police' ? polFind(S.polCity) : null;
  const rf = wantsFlights() && c.flights !== 'have' ? routeFare({ where: S.where, home: S.home, abroad: S.abroad, leave: t.leave }) : null;
  const est = rf && rf.kind === 'fare' ? { fare: rf.fare } : null;

  const worries = Object.assign({}, S.w || {});
  if (S.said) Object.keys(S.said).forEach((k) => { if (S.said[k]) worries[k] = true; });
  if (S.added) Object.keys(S.added).forEach((k) => { if (S.added[k]) worries[k] = true; });

  const { steps } = buildPlanSteps({
    destination: S.where || '',
    whereLabel: wh,
    country,
    abroad: ab,
    departureDate: t.leave ? iso(t.leave) : null,
    nights: t.nights,
    mode: S.mode || null,
    homeCode: S.home || null,
    homeCity: airName(S.home),
    worries,
    answers: c,
    pet: S.pet || {},
    helpers: S.helper || {},
    extras: S.extras || [],
    renter: !!S.renter,
    lawn: !!S.lawn,
    coldHome: coldHome(COLD),
    hotHome: hotHome(HOT),
    policeProgram: pr || null,
    fareEstimate: est || null,
    today: iso(getToday()),
    overrides: S.overrides || null,
    includeLegacyLeaveBy: false,
  });

  return steps.map((s) => {
    const out = {
      id: s.id,
      off: s.off,
      ic: s.icon,
      t: s.title,
      why: s.why || '',
      who: s.who,
      status: s.status,
      actByDate: s.actByDate,
      actByText: s.actByText,
      source: s.source,
      heldNotice: s.heldNotice,
      officialUrl: s.officialUrl || null,
    };
    if (s.link) {
      out.link = [
        s.link.label,
        s.link.type === 'official' ? 'o' : s.link.type === 'partner' ? 'p' : 'f',
      ];
      if (s.link.target) out.link.push(s.link.target);
    }
    if (s.ask) out.ask = s.ask;
    if (s.share) out.share = s.share === 'pet' || s.share === 'house' ? s.share : 1;
    return out;
  });
}

export function phase(off) {
  if (off == null) return 'Good to know';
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
  if (off == null) return 'Anytime';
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
  if (x.off == null || !t.leave) {
    return x.off != null && x.off > 0 ? ['After', 'back'] : x.off === 0 ? ['Go', 'day'] : ['Flex', ''];
  }
  const d = add(t.leave, x.off);
  if (x.off < 0 && d < today) return ['Now', ''];
  return [String(d.getUTCDate()), fmt(d, { weekday: 'short' })];
}

export function railGroup(x, t) {
  if (x.off == null) return 'Good to know';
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
  const left = stepsOut().filter((x) => x.off != null && x.off <= 0).length;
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
  const tlv = S.home === 'TLV';
  const pr = !tlv && c.house === 'police' ? polFind(S.polCity) : null;
  const L = [];
  const st = stepsOut().filter((x) => x.off != null && x.off <= 0 && x.off >= -7);
  if (S.w.house) {
    if (!tlv && c.house === 'police') {
      const ah = pr ? pr.lim.filter((x) => /ahead|before/.test(x))[0] : '';
      L.push(["Who's checking on the house?", pr ? 'Sign up for the ' + pr.c.split(',')[0] + ' police vacation check.' + (ah ? ' ' + ah + '.' : '') : 'Check whether your city\'s police offer a free vacation check.']);
    } else if (!c.house || c.house === 'find' || c.house === 'nobody') {
      L.push(["Who's checking on the house?", tlv ? 'A neighbor, friend or family, or a local house-check service.' : "A neighbor, friend or family, or your city's free police vacation check, where there is one."]);
    }
  }
  if (S.w.pet && (!c.pet || c.pet === 'paid' || c.pet === 'usual')) {
    L.push(['Pet care sorted?', (c.pet === 'usual' ? 'Check your sitter is free on your dates. ' : '') + 'Still need someone? Look for a local pet sitter and read reviews first.']);
  }
  if (S.w.mail || hasX('pkg')) {
    L.push(['Packages', tlv ? 'Pause deliveries or switch them to pickup while you are away.' : "A mail hold doesn't stop UPS, FedEx or Amazon. Switch deliveries to pickup, or pause them."]);
  }
  st.forEach((x) => { if (L.length < 6 && !/^Lock up/.test(x.t)) L.push([x.t, dLabel(x.off)]); });
  return `<div class="remail" role="region" aria-label="Sample reminder email"><div class="rh"><small>Sample email · subject line</small><b>Still open before you leave</b></div>${L.map((l) => `<div class="rl"><b>${esc(l[0])}</b>${esc(l[1])}</div>`).join('')}<div class="rf">You asked for reminders for this trip. Separate from fare emails. Unsubscribe anytime.</div></div>`;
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
