import {
  S, fmt, getToday, esc, ic, cap1,
  trip, wl, helperIds, wantsFlights, wantsWatch,
} from './state.js';
import { MONTHS, airName, knownCode, info } from './places.js';
import { decisionsOpen, laterTopics } from './topics.js';
import {
  stepsOut, phase, dLabel, railDate, railGroup,
  whoN, whoChip, introLine, remPlan, remSample, packList, linkHTML,
} from './steps.js';
import { askBtn } from './ask.js';
import { noteSecs, noteCard } from './notes.js';
import { kit, destStrip, perksHTML } from './kit.js';
import { renderNextToDecide, renderAnythingElse } from './render-next.js';

export function stepAct(x) {
  return (x.ask ? askBtn(x.ask) : '')
    + (x.link ? linkHTML(x.link) : x.share ? '<button class="sv" data-action="set-tab" data-tab="helpers">Open care notes</button>' : '');
}

export function saveBox() {
  const fw = wantsWatch();
  const ap = airName(S.home) || 'your airport';
  const wn = remPlan();
  const wj = wn.length > 1 ? wn.slice(0, -1).join(', ') + ' and ' + wn[wn.length - 1] : wn[0];
  const wal = '<div class="k3w">'
    + '<button class="wbtn sm" type="button" data-action="need-acct" data-msg="Added to Apple Wallet (prototype)"><span class="wl">Add to</span>Apple Wallet</button>'
    + '<button class="wbtn sm" type="button" data-action="need-acct" data-msg="Saved to Google Wallet (prototype)"><span class="wl">Save to</span>Google Wallet</button>'
    + '<button class="sv cal" type="button" data-action="need-acct" data-msg="Your steps are in your calendar (prototype)">Add to calendar</button></div>';

  if (S.email) {
    return '<div class="keep2 k3 ok" id="saveBox"><h2 class="k2h">✓ Plan sent to ' + esc(S.email) + '</h2><p>'
      + (S.remind ? 'Reminders on: ' + wj + ", with only what's still open. " : '')
      + (S.watch ? 'Fare watch on from ' + esc(ap) + '. ' : '')
      + "Put your steps where you'll see them:</p>" + wal + '</div>';
  }
  return '<form class="keep2 k3" id="saveBox" aria-labelledby="k3H" data-submit="send-plan"><h2 class="k2h" id="k3H">Keep this plan</h2>'
    + '<fieldset class="k2o"><legend class="sr">What to email you</legend>'
    + '<label class="k2c"><input type="checkbox" id="kLink" checked><span>Email me a link to this plan<small>Unlocks Apple and Google Wallet and your calendar</small></span></label>'
    + '<label class="k2c"><input type="checkbox" id="kRem" checked><span>Email me reminders before I leave<small>' + esc(cap1(wj)) + ", with only what's still open</small></span></label>"
    + '<button class="link k2s" type="button" aria-expanded="false" aria-controls="remS" data-action="toggle-rem-sample">See a sample reminder</button>'
    + '<div id="remS" hidden>' + remSample() + '</div>'
    + (fw ? '<label class="k2c"><input type="checkbox" id="kFw"><span>Watch round-trip fares from ' + esc(ap) + '<small>At most one email a day, only if the lowest fare to ' + esc(wl()) + ' drops</small></span></label>' : '')
    + '</fieldset><label class="k2l" for="kIn">Your email</label>'
    + '<div class="ef"><input type="email" id="kIn" autocomplete="email" required><button class="b1" type="submit">Save &amp; send</button></div>'
    + '<div class="k2or"><span>or</span></div>'
    + '<button class="gbtn" type="button" data-action="google-save">' + ic('check').replace('<svg class="i"><use href="#i-check"/></svg>', '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81z"/></svg>') + 'Continue with Google</button>'
    + wal
    + '<p class="fine">Free. No password. Unsubscribe anytime. Sparkfare shows everyone the same fares, account or not.</p></form>';
}

export function renderPass() {
  const t = trip();
  const today = getToday();
  const st = stepsOut();
  const w = wl();
  const inf = info(S.where);
  const days = t.leave ? Math.max(0, Math.round((t.leave - today) / 864e5)) : null;
  S.done2 = S.done2 || {};
  st.forEach((x, i) => {
    x.key = 'o' + i + x.t.length;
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
  const nx = vis.filter((x) => x.off <= 0 && !S.done2[x.key])[0] || null;
  if (!S.tab || S.tab === 'know') S.tab = 'todo';
  if (S.tab === 'helpers' && !helperIds().length) S.tab = 'todo';

  let h = '<div class="v13 p2"><div class="obar"><button class="link" data-action="go" data-view="plan">← Edit details</button><span class="obr"><button class="link" data-action="go" data-view="print">Print</button><button class="link" data-action="start-over">↺ Start over</button></span></div>';
  h += '<section class="bp" aria-labelledby="p2H"><div class="bpt"><span class="bpk">Sparkfare · Getaway plan</span><button class="bpw" data-action="open-pass">Away Pass ↗</button></div>'
    + (to ? '' : '<!--noroute-->')
    + '<div class="bpr st' + (to ? '' : ' nort') + '" aria-hidden="true"><span class="bpc"><small>From</small>' + (from ? '<b>' + esc(from) + '</b>' : '<b class="bpn">Home</b>') + '</span><span class="bpa">' + ic('plane') + '</span><span class="bpc r"><small>To</small>' + (to ? '<b>' + esc(to) + '</b>' : '<b class="bpn">' + esc(w ? cap1(w) : 'Where to?') + '</b>') + '</span></div>'
    + '<h1 id="p2H" class="bph">' + esc(cap1(w || 'Your trip')) + '</h1><p class="bpd">' + (t.leave ? esc(fmt(t.leave, { weekday: 'short', month: 'short', day: 'numeric' }) + ' to ' + fmt(t.back, { weekday: 'short', month: 'short', day: 'numeric' })) : S.month != null ? 'Sometime in ' + MONTHS[S.month] + ', dates to pick' : 'Dates to pick') + '</p>'
    + '<div class="bpf ro"><div class="bpx"><small>Countdown</small><b>' + (days != null ? days + ' days' : '—') + '</b></div><div class="bpx"><small>Nights</small><b>' + t.nights + '</b></div><div class="bpx"><small>Travelers</small><b>' + (S.trav || 1) + '</b></div><div class="bpx"><small>To decide</small><b>' + dec.length + '</b></div></div>'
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

  let kh = inf
    ? '<div class="know"><div><small>Money</small><b>' + esc(inf[0]) + '</b></div><div><small>Plugs</small><b>' + esc(inf[1]) + '</b></div><div><small>Language</small><b>' + esc(inf[2]) + '</b></div><div><small>Weather</small><b>' + esc(inf[3]) + '</b></div></div>'
    : '<p class="gsub">' + (w ? "We don't have local basics for " + esc(w) + ' yet.' : "Tell us where you're going and we'll add money, plugs, language and weather.") + '</p>';
  kh += '<div class="kg"><h4>Don\'t forget to pack</h4><ul class="pack">' + packList(inf).map((p) => '<li>' + esc(p) + '</li>').join('') + '</ul></div>' + destStrip();

  const g = kit();
  const ks = Object.keys(g);
  if (ks.length) {
    kh += '<p class="gsub">Picked for ' + esc(w || 'this trip') + '. Some of these links earn us a small commission, at no cost to you.</p>'
      + ks.map((k) => '<div class="kg"><h4>' + k + '</h4><div class="kgrid">' + g[k].map((x) => {
        const tg = x.type === 'p' ? '' : x.type === 'o' ? '<em class="o">Official</em>' : '<em class="f">Free link</em>';
        return '<div class="kc"><span class="ic">' + ic(x.ic) + '</span><b>' + esc(x.t) + '</b><span>' + esc(x.why) + '</span><button class="sv go3" data-action="toast" data-msg="Opens the site (prototype)">' + esc(x.btn) + ' ↗ ' + tg + '</button></div>';
      }).join('') + '</div></div>').join('');
  }
  if (S.abroad) kh += '<p class="tiny">Entry rules change. Check the official page before you go. <button class="link" data-action="toast" data-msg="Opens the official entry rules page (prototype)">Entry rules ↗</button></p>';
  h += '<div class="opanel" id="panel-kit" role="tabpanel" aria-labelledby="tab-kit" tabindex="0"' + (S.tab === 'kit' ? '' : ' hidden') + '>' + kh + '</div>';

  h += saveBox() + (S.email ? perksHTML() : '');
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
  return g.map((G) => `<section class="pdg"><h3>${esc(G.p)}</h3>${G.L.map((x) => `<div class="pdr"><span class="pdx" aria-label="Not done"></span><div><span class="pdt">${esc(x.t)}</span>${x.why ? `<span class="pdw">${esc(x.why)}</span>` : ''}<div class="pdm"><em>${esc(dLabel(x.off))}</em><em class="who">${esc(cap1(String(x.who).replace(/^your /, '')))}</em></div></div></div>`).join('')}</section>`).join('');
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
