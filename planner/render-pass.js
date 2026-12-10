import {
  S, saving, fmt, getToday, esc, ic, cap1,
  trip, petN, wl, helperIds, wantsFlights, wantsWatch,
} from './state.js';
import { MONTHS, airName, knownCode } from './places.js';
import { decisionsOpen, laterTopics } from './topics.js';
import {
  stepsOut, phase, dLabel, railDate, railGroup,
  whoN, whoChip, introLine, remPlan, remSample, packList, linkHTML,
} from './steps.js';
import { askBtn } from './ask.js';
import { calendarItems } from './calendar.js';
import { account, signInHref } from './account.js';
import { noteSecs, noteCard } from './notes.js';
import { kit, destStrip, perksHTML, kitLink, GROUP_DISCLOSURE, PLAIN_LANE_LINE, destGuide, destTipsHTML } from './kit.js';
import { renderNextToDecide, renderAnythingElse } from './render-next.js';

export function stepAct(x) {
  return (x.ask ? askBtn(x.ask) : '')
    + (x.link ? linkHTML(x.link, x) : x.share ? '<button class="sv" data-action="set-tab" data-tab="helpers">Open care notes</button>' : '');
}

export function saveBox() {
  if (!saving.on) {
    return '<div class="keep2 k3" id="saveBox"><h2 class="k2h">Your plan stays in this browser.</h2></div>';
  }
  const r = saving.result;
  if (r && (r.kind === 'saved' || r.kind === 'confirm')) {
    return '<div class="keep2 k3 ok" id="saveBox" role="status"><h2 class="k2h">' + (r.kind === 'saved' ? '✓ ' : '') + esc(r.message) + '</h2></div>';
  }
  const note = r ? '<p class="fine" role="status">' + esc(r.message) + '</p>' : '';
  if (account.signedIn && !saving.other) {
    return '<form class="keep2 k3" id="saveBox" aria-labelledby="k3H" data-submit="send-plan"><h2 class="k2h" id="k3H">Keep this plan</h2>'
      + '<button class="b1" type="submit"' + (saving.busy ? ' disabled' : '') + '>Save this plan to ' + esc(account.email) + '</button>' + note
      + '<p class="fine"><button class="link" type="button" data-action="save-other">Use a different address</button></p>'
      + '<p class="fine">Free. Anyone with the plan link can open it. Delete it any time.</p></form>';
  }
  return '<form class="keep2 k3" id="saveBox" aria-labelledby="k3H" data-submit="send-plan"><h2 class="k2h" id="k3H">Keep this plan</h2>'
    + '<label class="k2l" for="kIn">Your email</label>'
    + '<div class="ef"><input type="email" id="kIn" autocomplete="email" required><button class="b1" type="submit"' + (saving.busy ? ' disabled' : '') + '>Save &amp; send</button></div>' + note
    + '<p class="fine">' + (account.signedIn ? "We'll email that address first to confirm." : "We'll email you first to confirm. Nothing is saved until you do.")
    + (account.signedIn ? ' <button class="link" type="button" data-action="save-self">Use ' + esc(account.email) + '</button>' : ' <a class="link" href="' + esc(signInHref()) + '">Sign in to Sparkfare</a>')
    + '</p><p class="fine">Free. No password. Anyone with the plan link can open it. Delete it any time.</p></form>';
}

export function renderPass() {
  const t = trip();
  const today = getToday();
  const st = stepsOut();
  const w = wl();
  const days = t.leave ? Math.max(0, Math.round((t.leave - today) / 864e5)) : null;
  S.done2 = S.done2 || {};
  const doneSet = new Set(Array.isArray(S.done) ? S.done : []);
  st.forEach((x, i) => {
    x.key = x.id || ('o' + i + x.t.length);
    if (doneSet.has(x.key)) S.done2[x.key] = true;
    x.wn = whoN(x.who);
  });
  const N = st.length;
  const nDone = st.filter((x) => S.done2[x.key]).length;
  const dec = decisionsOpen();
  const from = (wantsFlights() && S.home) || '';
  const to = w ? knownCode(w) : '';

  const people = [];
  st.forEach((x) => { if (people.indexOf(x.wn) < 0) people.push(x.wn); });
  people.sort((a, b) => (a === 'You' ? -1 : b === 'You' ? 1 : 0));
  const showF = ((S.trav || 1) > 1 || helperIds().length > 0) && people.length > 1;
  const f = showF && S.pf && people.indexOf(S.pf) >= 0 ? S.pf : null;
  const vis = st.filter((x) => !f || x.wn === f);
  const nx = vis.find((x) => x.off != null && x.off <= 0 && !S.done2[x.key])
    || vis.find((x) => x.off == null && !S.done2[x.key])
    || null;
  if (!S.tab || S.tab === 'know') S.tab = 'todo';
  if (S.tab === 'helpers' && !helperIds().length) S.tab = 'todo';

  let h = '<div class="v13 p2"><div class="obar"><button class="link" data-action="go" data-view="plan">← Edit details</button><span class="obr"><button class="link" data-action="go" data-view="print">Print</button>' + (calendarItems(st, { done: S.done2 || {} }).length ? '<button class="link" data-action="download-ics">Add dated steps to your calendar</button>' : '') + '<button class="link" data-action="start-over">↺ Start over</button></span></div>';
  h += '<section class="bp" aria-labelledby="p2H"><div class="bpt"><span class="bpk">Sparkfare · Getaway plan</span><button class="bpw" data-action="open-pass">Away Pass ↗</button></div>'
    + (to ? '' : '<!--noroute-->')
    + '<div class="bpr st' + (to ? '' : ' nort') + '" aria-hidden="true"><span class="bpc"><small>From</small>' + (from ? '<b>' + esc(from) + '</b>' : '<b class="bpn">Home</b>') + '</span><span class="bpa">' + ic('plane') + '</span><span class="bpc r"><small>To</small>' + (to ? '<b>' + esc(to) + '</b>' : '<b class="bpn">' + esc(w ? cap1(w) : 'Where to?') + '</b>') + '</span></div>'
    + '<h1 id="p2H" class="bph">' + esc(cap1(w || 'Your trip')) + '</h1><p class="bpd">' + (t.leave ? esc(fmt(t.leave, { weekday: 'short', month: 'short', day: 'numeric' }) + ' to ' + fmt(t.back, { weekday: 'short', month: 'short', day: 'numeric' })) : S.month != null ? 'Sometime in ' + MONTHS[S.month] + ', dates to pick' : 'Dates to pick') + '</p>'
    + '<div class="bpf ro"><div class="bpx"><small>Days to go</small><b>' + (days != null ? days + ' days' : '—') + '</b></div><div class="bpx"><small>Nights</small><b>' + t.nights + '</b></div><div class="bpx"><small>Travelers</small><b>' + (S.trav || 1) + '</b></div><div class="bpx"><small>To decide</small><b>' + dec.length + '</b></div></div>'
    + '<div class="bpperf" aria-hidden="true"></div><div class="bps"><div class="pbar gold" role="progressbar" aria-label="Steps done" aria-valuemin="0" aria-valuemax="' + N + '" aria-valuenow="' + nDone + '"><i style="width:' + (N ? Math.round(nDone / N * 100) : 0) + '%"></i></div><p class="pbt"><b>' + nDone + ' of ' + N + ' steps done</b></p></div></section>';

  h += renderNextToDecide(dec);

  if (showF) {
    h += '<div class="pf" role="group" aria-label="Show steps for"><button aria-pressed="' + (!f) + '" data-action="set-pf" data-pf="">Everyone</button>'
      + people.map((p) => {
        const c = st.filter((x) => x.wn === p).length;
        return '<button aria-pressed="' + (f === p) + '" data-action="set-pf" data-pf="' + esc(p) + '"><span class="av" aria-hidden="true">' + esc(p.charAt(0)) + '</span>' + esc(p) + ' <span class="pfc">' + c + '</span></button>';
      }).join('') + '</div>';
  }

  if (nx) {
    h += '<section class="upn" aria-labelledby="upnH"><div class="upl"><p class="upk">Up next</p><b class="upd8">' + esc(railDate(nx, t).join(' ')) + '</b></div><div class="upr"><p class="upk2">' + esc(dLabel(nx.off)) + (showF ? ' · ' + esc(nx.wn) : '') + '</p><h2 id="upnH" tabindex="-1">' + esc(nx.t) + '</h2>' + (nx.why ? '<p class="uw">' + esc(nx.why) + '</p>' : '') + '<div class="upa">' + stepAct(nx) + '<button class="upd" data-action="mark-done" data-key="' + esc(nx.key) + '" data-from-up="1">Mark done</button></div></div></section>';
  } else if (N) {
    h += '<section class="upn" aria-labelledby="upnH"><div class="upr"><p class="upk2">Up next</p><h2 id="upnH" tabindex="-1">' + (f ? 'Nothing left for ' + esc(f) + ' before you leave' : 'Everything before you leave is done') + '</h2></div></section>';
  }

  const tabs = [['todo', 'To do'], ['helpers', 'Helpers'], ['kit', 'Tips & Trip kit']].filter((x) => x[0] !== 'helpers' || helperIds().length);
  h += '<div class="otabs" role="tablist" aria-label="Getaway plan sections" data-keydown="tab-key">'
    + tabs.map((x) => {
      const on = S.tab === x[0];
      return '<button role="tab" id="tab-' + x[0] + '" aria-controls="panel-' + x[0] + '" aria-selected="' + on + '" tabindex="' + (on ? 0 : -1) + '" class="' + (on ? 'on' : '') + '" data-action="set-tab" data-tab="' + x[0] + '">' + x[1] + '</button>';
    }).join('') + '</div>';

  let td = '';
  let cur = null;
  vis.forEach((x) => {
    const g = railGroup(x, t);
    if (g !== cur) {
      td += '<h3 class="rgh">' + esc(g) + '</h3>';
      cur = g;
    }
    const dn = !!S.done2[x.key];
    const rd = railDate(x, t);
    td += '<div class="tr' + (dn ? ' dn' : '') + (rd[0] === 'Flex' ? ' nod' : '') + '"><div class="trd" aria-hidden="true"><b>' + esc(rd[0]) + '</b><small>' + esc(rd[1]) + '</small></div><div class="trc"><button class="ck2" aria-label="Done: ' + esc(x.t) + '" aria-pressed="' + dn + '" data-action="mark-done" data-key="' + esc(x.key) + '">' + ic('check') + '</button><div class="tlt"><b>' + esc(x.t) + '</b>' + (x.why ? '<span>' + esc(x.why) + '</span>' : '') + (t.leave ? (showF ? '<span class="trm"><span class="sr">' + esc(dLabel(x.off)) + '. </span>' + whoChip(x.who) + '</span>' : '<span class="sr">' + esc(dLabel(x.off)) + '</span>') : '<span class="trm">' + esc(dLabel(x.off)) + (showF ? ' ' + whoChip(x.who) : '') + '</span>') + '</div>' + (stepAct(x) ? '<div class="tra">' + stepAct(x) + '</div>' : '') + '</div></div>';
  });
  if (!vis.length) td += '<p class="gsub">No steps for ' + esc(f || 'this filter') + ' yet.</p>';

  const lat = laterTopics();
  const more = renderAnythingElse(lat);
  h += '<div class="opanel" id="panel-todo" role="tabpanel" aria-labelledby="tab-todo" tabindex="0"' + (S.tab === 'todo' ? '' : ' hidden') + '><div class="tl2">' + td + '</div>' + more + '</div>';

  if (helperIds().length) {
    h += '<div class="opanel" id="panel-helpers" role="tabpanel" aria-labelledby="tab-helpers" tabindex="0"' + (S.tab === 'helpers' ? '' : ' hidden') + '><p class="gsub">A private page for each person helping out. Fill in the blanks, then copy the link and send it however you like.</p><div class="hpv">' + helperIds().map(noteCard).join('') + '</div></div>';
  }

  // T3.2: tips only from an approved country guide; with no guide the packing list stands alone.
  const hasGuide = !!destGuide();
  let kh = hasGuide ? destTipsHTML() : (w ? '' : '<p class="gsub">Tell us where you\'re going and we\'ll add money, plugs, language and weather where we have a guide.</p>');
  if (!hasGuide) kh += '<div class="kg"><h3>Don\'t forget to pack</h3><ul class="pack">' + packList(null).map((p) => '<li>' + esc(p) + '</li>').join('') + '</ul></div>';
  kh += destStrip();

  const g = kit();
  const ks = Object.keys(g);
  if (ks.length) {
    kh += '<p class="gsub">Picked for ' + esc(w || 'this trip') + '. Some of these links earn us a small commission, at no cost to you.</p>'
      + ks.map((k) => {
        const tiles = g[k].map((x) => ({ x, r: kitLink(x) }));
        const firstSponsored = tiles.findIndex((t) => t.r && t.r.sponsored);
        const hasPlain = tiles.some((t) => t.r && t.r.kind === 'plain');
        return '<div class="kg"><h3>' + esc(k) + '</h3>' + (firstSponsored >= 0 ? '<p class="tiny">' + esc(GROUP_DISCLOSURE) + '</p>' : '') + (hasPlain ? '<p class="tiny">' + esc(PLAIN_LANE_LINE) + '</p>' : '') + '<div class="kgrid">' + tiles.map(({ x, r }) => {
          const tg = r && r.sponsored ? '' : r && r.kind === 'free' ? '<em class="f">Free link</em>' : r && r.kind === 'official' ? '<em class="o">Official</em>' : '';
          const btn = r && r.href ? '<a class="sv go3" href="' + esc(r.href) + '" target="_blank" rel="' + r.rel + '">' + esc(x.btn) + ' ↗</a>' : '';
          return '<div class="kc"><span class="ic">' + ic(x.ic) + '</span><b>' + esc(x.t) + '</b><span>' + esc(x.why) + '</span>' + (tg ? '<em class="kt">' + tg + '</em>' : '') + btn + '</div>';
        }).join('') + '</div></div>';
      }).join('');
  }
  if (S.abroad) kh += '<p class="tiny">Entry rules change. Check the official page before you go.</p>';
  h += '<div class="opanel" id="panel-kit" role="tabpanel" aria-labelledby="tab-kit" tabindex="0"' + (S.tab === 'kit' ? '' : ' hidden') + '>' + kh + '</div>';

  h += saveBox() + (saving.on && S.email ? perksHTML() : '');
  h += '<p class="disc" style="margin-top:14px">Some links here earn Sparkfare a small commission, at no cost to you. We never book or take payment. Your travel dates are never made public.</p></div>';
  return h;
}

export function printList(st) {
  const g = [];
  const idx = {};
  st.forEach((x) => {
    const p = phase(x.off);
    if (idx[p] == null) { idx[p] = g.length; g.push({ p, L: [] }); }
    g[idx[p]].L.push(x);
  });
  return g.map((G) => `<section class="pdg"><h2>${esc(G.p)}</h2>${G.L.map((x) => `<div class="pdr"><span class="pdx" aria-hidden="true"></span><div><span class="pdt">${esc(x.t)}</span>${x.why ? `<span class="pdw">${esc(x.why)}</span>` : ''}<div class="pdm"><em>${esc(dLabel(x.off))}</em><em class="who">${esc(cap1(String(x.who).replace(/^your /, '')))}</em></div></div></div>`).join('')}</section>`).join('');
}

export function renderPrint() {
  const t = trip();
  const st = stepsOut();
  const w = wl();
  return '<div class="obar"><button class="link" data-action="go" data-view="pass">← Back to the plan</button><button class="b1" data-action="do-print">Print</button></div><div class="printdoc"><p class="pdk">Sparkfare getaway plan</p><h1>' + esc(cap1(w || 'Your trip')) + '</h1><p class="pd1">' + (t.leave ? fmt(t.leave, { weekday: 'long', month: 'long', day: 'numeric' }) + ' to ' + fmt(t.back, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }) : 'Dates to pick') + ' · ' + t.nights + ' nights</p><p>' + esc(introLine()) + '</p>' + printList(st)
    + helperIds().map((id) => '<h2>' + (id === 'pet' ? esc(cap1(petN())) + "'s care notes" : (S.renter ? 'Home notes' : 'House notes')) + ' · for ' + esc(cap1(String(S.helper[id] || 'your helper').replace(/^your /, ''))) + '</h2>' + noteSecs(id).map((s) => '<p><b>' + s[0] + ':</b> <span class="blank"></span></p>').join('')).join('')
    + '<h2>Who to call</h2><p><b>Us:</b> <span class="blank"></span></p><p><b>Backup nearby:</b> <span class="blank"></span></p>'
    + (S.extras && S.extras.indexOf('pool') >= 0 ? '<p><b>Pool service:</b> <span class="blank"></span></p>' : '')
    + (S.extras && S.extras.indexOf('hoa') >= 0 ? '<p><b>HOA:</b> <span class="blank"></span></p>' : '')
    + '<p class="tiny">Leave out door and alarm codes. Tell them in person.</p></div>';
}
