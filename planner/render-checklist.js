import { S, sh, esc, ic, cap1, getToday, trip, petN, wl, wantsFlights } from './state.js';
import { MONTHS, airName, airOpts, knownCode } from './places.js';
import { partyCount } from './people.js';
import { W, wById, topicsAll, inPlan, fits, laterTopics, mention, counts } from './topics.js';
import { optByKey, handled, status, cardHTML, whenRow } from './questions.js';

export function needsMore(id) {
  if (id === 'flights') return false;
  if (id === 'papers' && S.pp && S.pp.m && S.pp.y) return true;
  const k = S.ch[id];
  const o = k && optByKey(id, k);
  return !!(o && o[5] === 'page' && !S.helper[id]);
}

export function tcard(id) {
  const w = id === 'flights' ? { l: 'Flights', ic: 'plane' } : wById(id);
  const men = mention(id);
  const o = handled(id);
  if (o && !needsMore(id)) {
    const st = id === 'flights'
      ? (S.ch.flights === 'have' ? (S.booked ? 'From your confirmation' : 'You have them') : S.ch.flights === 'search' ? 'Searching, not bought yet' : 'Sorted')
      : (status(id, S.ch[id]) || [0, 'Sorted'])[1];
    const nm = id === 'pet' ? cap1(petN()) : w.l;
    return '<div class="tk fd" id="card-' + id + '"><span class="tki ok" aria-hidden="true">' + ic('check') + '</span><div class="tkt"><b>' + esc(nm) + '</b><span>' + esc(st) + '</span></div><button class="link" data-action="change" data-id="' + id + '">Change<span class="sr"> ' + esc(nm) + '</span></button></div>';
  }
  const h = cardHTML(id);
  return '<div class="tk' + (o ? ' ok' : '') + (men ? ' men' : '') + '">' + (men ? '<span class="tkm">From what you said</span>' : '') + h + '</div>';
}

export function datesCard() {
  return '<div class="tk men"><div class="wk" id="card-dates"><div class="wkh"><span class="ic">' + ic('plane') + '</span><h3>Dates</h3></div><div class="wkb">' + whenRow() + '</div></div></div>';
}

export function codeB(c, l) {
  return c ? '<b>' + esc(c) + '</b>' : '<b class="bpn">' + esc(l) + '</b>';
}

export function bpFields(t) {
  const n = S.trav || 1;
  const f = [
    ['dates', 'Dates', t.leave ? sh(t.leave) + ' – ' + sh(t.back) : S.month != null ? MONTHS[S.month].slice(0, 3) + ', dates open' : 'Add dates'],
    ['dates', 'Nights', String(t.nights)],
    ['trav', 'Travelers', String(n) + (S.travGuess ? '?' : '')],
    ['where', 'Trip', S.abroad ? 'Abroad' : S.abroad === false ? 'In the US' : 'Abroad?'],
  ];
  return '<div class="bpf">' + f.map((x, i) => '<button class="bpx' + (S.edit === x[0] && i !== 1 ? ' on' : '') + '" data-action="edit-fact" data-key="' + x[0] + '"><small>' + x[1] + '</small><b>' + esc(x[2]) + '</b><span class="sr">, change ' + x[1].toLowerCase() + '</span></button>').join('') + '</div>';
}

export function peopleRow() {
  const p = S.party && S.party.length ? S.party : ['You'];
  const n = S.trav || 1;
  const extra = Math.max(0, n - partyCount(p));
  return '<div class="ppl" role="group" aria-label="Who\'s going">'
    + p.map((x) => {
      const nm = x.replace(/^your /i, '');
      const k = /^\d+ kids?/.test(x);
      return '<span class="pp' + (k ? ' kid' : '') + '"><span class="av" aria-hidden="true">' + (k ? x.match(/^\d+/)[0] : esc(nm.charAt(0).toUpperCase())) + '</span>' + esc(cap1(nm)) + '</span>';
    }).join('')
    + (extra ? '<span class="pp"><span class="av" aria-hidden="true">+' + extra + '</span>' + extra + ' more</span>' : '')
    + '<button class="link" data-action="edit-fact" data-key="trav">Edit<span class="sr"> who\'s going</span></button></div>';
}

export function uedit(k) {
  let h = '';
  if (k === 'where') {
    h += '<label class="sr" for="edW">Where are you going?</label>'
      + '<input id="edW" value="' + esc(wl() || '') + '" placeholder="City or country" data-keydown="save-where">'
      + '<button class="b1" type="button" data-action="save-fact" data-key="where">Save</button>'
      + '<div class="urc"><span class="tiny">This trip is</span>'
      + '<button class="chip" aria-pressed="' + (!!S.abroad) + '" data-action="set-abroad" data-val="true">Abroad</button>'
      + '<button class="chip" aria-pressed="' + (S.abroad === false) + '" data-action="set-abroad" data-val="false">In the US</button></div>';
    if (wantsFlights() && S.ch.flights !== 'have') {
      h += '<label class="urc"><span class="tiny">Flying from</span><select aria-label="Your home airport" data-change="home">' + airOpts(S.home) + '</select></label>';
    }
  }
  if (k === 'dates') h += whenRow();
  if (k === 'trav') {
    h += '<div class="urc"><span class="tiny">How many, you included?</span>'
      + [1, 2, 3, 4, 5, 6].map((n) => '<button class="chip" aria-pressed="' + ((S.trav || 1) === n) + '" data-action="set-trav" data-val="' + n + '">' + n + (n === 6 ? '+' : '') + '</button>').join('')
      + '</div>'
      + '<div class="urc"><span class="tiny">Kids coming?</span>'
      + '<button class="chip" aria-pressed="' + (!!S.kids) + '" data-action="set-kids" data-val="true">Yes</button>'
      + '<button class="chip" aria-pressed="' + (!S.kids) + '" data-action="set-kids" data-val="false">No</button></div>';
  }
  return h;
}

export function renderChecklist() {
  const t = trip();
  const today = getToday();
  const w = wl();
  const from = (wantsFlights() && S.home) || '';
  const to = w ? knownCode(w) : '';
  const tops = topicsAll();
  const K = counts();
  const done = K.done;
  const left = K.left;
  const APP = K.app;

  let h = '<div class="v13"><div class="obar"><button class="link quiet" data-action="to-top">← Home</button><span class="obr"><button class="link" data-action="start-over">↺ Start over</button></span></div>';
  h += '<h1 id="ucH" class="uch">Here\'s what I understood</h1><p class="ucs">Tap anything on the pass that\'s wrong.</p>';
  h += '<section class="bp" aria-label="Your trip pass"><div class="bpt"><span class="bpk">Sparkfare · Trip pass</span><span class="bpk">' + (t.leave ? Math.max(0, Math.round((t.leave - today) / 864e5)) + ' days to go' : '') + '</span></div>'
    + '<button class="bpr" data-action="edit-fact" data-key="where"><span class="bpc"><small>From</small>' + codeB(from, 'Home') + '<em>' + esc(S.home && wantsFlights() ? airName(S.home) : 'Home') + '</em></span><span class="bpa" aria-hidden="true">' + ic('plane') + '</span><span class="bpc r"><small>To</small>' + codeB(to, w ? cap1(w) : 'Where to?') + '<em>' + esc(w ? cap1(w) : 'Add where') + '</em></span><span class="sr">, change destination</span></button>'
    + bpFields(t)
    + (S.edit && S.edit !== 'home' ? '<div class="bped" role="group" aria-label="Change this detail">' + uedit(S.edit) + '<button class="b1" data-action="edit-done">Done</button></div>' : '')
    + '<div class="bpperf" aria-hidden="true"></div><div class="bps">' + peopleRow()
    + (S.text ? '<p class="bpq"><span>You said</span> “' + esc(String(S.text).length > 160 ? String(S.text).slice(0, 150).replace(/\s+\S*$/, '') + '…' : S.text) + '” <button class="link" data-action="edit-text">Edit text</button></p>' : '')
    + '</div></section>';

  const mine = tops.filter(inPlan);
  const lat = laterTopics();
  h += '<div class="clh"><h2>' + (APP ? 'From what you told us' : 'Your plan') + '</h2>'
    + (APP > 1 ? '<div class="clp"><div class="pbar" role="progressbar" aria-label="Sorted" aria-valuemin="0" aria-valuemax="' + APP + '" aria-valuenow="' + done + '"><i style="width:' + Math.round(done / Math.max(1, APP) * 100) + '%"></i></div><b>' + esc(done + ' of ' + APP + ' sorted') + '</b></div>' : '')
    + '</div>';
  if (!t.leave && S.edit !== 'dates') h += '<div class="tkg">' + datesCard() + '</div>';
  if (mine.length) {
    const cards = [];
    const list = [];
    mine.forEach((i) => {
      const x = tcard(i);
      (/^<div class="tk fd"/.test(x) ? list : cards).push(x);
    });
    h += (cards.length ? '<div class="tkg">' + cards.join('') + '</div>' : '') + (list.length ? '<div class="rwl">' + list.join('') + '</div>' : '');
  }
  // The services not picked yet, as the same tap-to-add chips the home page shows under "Or tap what needs sorting": four, then "More…" (the same S.qmore switch the home page uses).
  // No chip for a topic already in the plan, or one that does not fit this trip (a tap would add nothing). Flights fits once tapped.
  const rest = W.filter((w) => !S.w[w.id] && !inPlan(w.id) && (w.id === 'flights' || fits(w.id)));
  if (rest.length) {
    h += '<div class="also"><h2>Also needs sorting</h2><div class="row" id="alsoRow">'
      + (S.qmore ? rest : rest.slice(0, 4)).map((w) => '<button class="chip" data-action="also-add" data-id="' + w.id + '">' + ic(w.ic) + w.l + '</button>').join('')
      + (!S.qmore && rest.length > 4 ? '<button class="chip" data-action="q-more">More…</button>' : '')
      + '</div></div>';
  }
  if (lat.length) {
    h += '<p class="later">' + ic('check') + '<span>' + (() => {
      const n = lat.map((i) => (i === 'flights' ? 'Flights' : wById(i).l));
      const a = n.slice(0, 3).join(', ');
      return esc(lat.length > 3 ? a + ' and ' + (lat.length - 3) + ' more' : n.length > 1 ? n.slice(0, -1).join(', ') + ' and ' + n[n.length - 1] : n[0]);
    })() + ' come later, on your plan. Add only what fits your trip.</span></p>';
  }
  h += '<button class="bmp" data-action="to-pass">Build my plan →</button><p class="bmf">' + (left ? left + ' still open. That\'s fine, they go on your plan. ' : '') + 'Free · No account to start · Dates stay private</p>';
  h += '<div class="bbar"><span>' + (APP ? '<b>' + done + '</b> of ' + APP + ' sorted' : 'Ready when you are') + '</span><button class="b1" data-action="to-pass">Build my plan →</button></div>';
  h += '<p class="disc">Some links here earn Sparkfare a small commission, at no cost to you. We never book or take payment.</p></div>';
  return h;
}
