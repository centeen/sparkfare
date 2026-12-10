import {
  S, P, iso, fmt, sh, esc, ic, cap1,
  setState, resetState, trip, wl, wantsFlights,
  save, loadSaved, snapshot, restoreSnap, keepUser,
} from './state.js';
import { MONTHS, airName, airOpts, guessAbroad, badge, fareArt } from './places.js';
import {
  ensureFares, faresState, stripFor, onFaresChange, searchLink, dataRetrievedNote, faresData, fareNow, FARE_DISCLAIMER,
} from './fares.js';
import { chooseOpensUrl } from './plan-links.js';
import { ensurePhotos, onPhotosReady, photoImgHTML, creditHTML } from './photos.js';
import { partyCount } from './people.js';
import { readWords, finishPlanState } from './reader.js';
import { W, counts, laterTopics } from './topics.js';
import { isValidAnswerId } from './plan-answers.js';
import { getPto, setPto, isOff, holName, windows, wname, optByKey, ppCheckForState } from './questions.js';
import { drawAsk, sendAsk, SECRET_WARNING } from './ask.js';
import { looksLikeSecret } from './secret-check.js';
import { planner } from './events.js';
import { loadLivePartners, loadPoliceHolds } from './partners.js';
import { renderChecklist } from './render-checklist.js';
import { decLater, addTopic } from './render-next.js';
import { renderPass, renderPrint } from './render-pass.js';
import {
  closeRv, openPaste, fillPasteSample, readPaste, usePaste,
  signSheet, askSheet, openPass, confirmStartOver, runConfirmStartOver,
} from './dialogs.js';
import { initMic, toggleMic, stopMic } from './speech.js';
import { WALLET_SOON } from './wallet.js';

const $ = (id) => document.getElementById(id);
const motionBehavior = () => (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');

let tt;
export function toast(m) {
  const t = $('toast');
  if (!t) return;
  t.textContent = m;
  t.classList.add('on');
  clearTimeout(tt);
  tt = setTimeout(() => { t.classList.remove('on'); }, 2400);
}

let undoT;
let lastUndo = null;
function undoBar(msg, snap, view) {
  const u = $('undo');
  if (!u) return;
  $('undoMsg').textContent = msg;
  u.hidden = false;
  clearTimeout(undoT);
  lastUndo = { snap, view };
  undoT = setTimeout(() => { u.hidden = true; lastUndo = null; }, 8000);
}

const EX = [
  ['pass', 'Passports checked', 'Good past next summer', 'Oct 20'],
  ['paw', 'Dog stays with the neighbor', 'Care notes sent', 'Nov 20'],
  ['home', 'Neighbor looks in on the house', 'House notes sent', 'Nov 29'],
  ['card', 'Travel card ordered', 'No foreign fees', 'Dec 1'],
  ['car', 'Airport parking lined up', "O'Hare, long-term lot", 'Dec 5'],
  ['mail', 'Mail on hold at USPS', 'Free, up to 30 days', 'Dec 12'],
];

function renderEx() {
  const exl = $('exl');
  if (!exl) return;
  exl.innerHTML = EX.map((e) => '<div class="exi"><span class="ic">' + ic(e[0]) + '</span><span class="t">' + e[1] + (e[2] ? '<small>' + e[2] + '</small>' : '') + '</span><span class="s">' + e[3] + '</span></div>').join('');
  const items = [].slice.call(document.querySelectorAll('#exl .exi')).filter((e) => getComputedStyle(e).display !== 'none');
  const n = items.length;
  let k = 0;
  function set(j) {
    $('exPct').textContent = j + '/' + n;
    const wrap = $('exRingWrap');
    if (wrap) wrap.setAttribute('aria-label', j + ' of ' + n + ' example steps done');
    $('exRing').setAttribute('stroke-dasharray', Math.round(j / n * 100) + ' 100');
  }
  function done(e) {
    e.classList.add('ok');
    e.querySelector('.s').textContent = '✓ Done';
  }
  set(0);
  const still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (still || !('IntersectionObserver' in window)) {
    items.forEach(done);
    set(n);
    return;
  }
  const io = new IntersectionObserver((es) => {
    if (!es.some((x) => x.isIntersecting)) return;
    io.disconnect();
    const t = setInterval(() => {
      if (k < n) { done(items[k]); k++; set(k); }
      else clearInterval(t);
    }, 700);
  }, { threshold: 0.6 });
  io.observe(exl);
}

function renderQuick() {
  const qk = $('quick');
  if (!qk) return;
  const F = ['pet', 'house', 'mail', 'plants'];
  const L = W.filter((w) => S.qmore || F.indexOf(w.id) >= 0 || S.w[w.id]);
  qk.innerHTML = L.map((w) => '<button class="chip" aria-pressed="' + !!S.w[w.id] + '" data-action="tap-q" data-id="' + w.id + '">' + ic(w.ic) + w.l + '</button>').join('')
    + (L.length < W.length ? '<button class="chip" data-action="q-more">More…</button>' : '');
}

function renderWins() {
  const ptoEl = $('pto');
  const winsEl = $('wins');
  if (!ptoEl || !winsEl) return;
  const pto = getPto();
  ptoEl.textContent = pto;
  const w = windows(pto);
  window.__wins = w;
  winsEl.innerHTML = w.length
    ? w.map((x, i) => {
      let strip = '';
      for (let q = new Date(x.b); q <= x.e; q = new Date(q.getTime() + 864e5)) {
        strip += '<i class="' + (holName(q) ? 'h' : isOff(q) ? 'o' : 'p') + '"></i>';
      }
      return '<button class="wc2" data-action="use-break" data-idx="' + i + '"><span class="big">' + x.len + '</span><span class="lbl">days away</span><span class="for">for ' + x.pto + ' day' + (x.pto > 1 ? 's' : '') + ' off</span><span class="strip">' + strip + '</span><span class="nm2">' + esc(wname(x)) + '</span><span class="dd2">' + fmt(x.b, { month: 'short', day: 'numeric' }) + ' to ' + fmt(x.e, { month: 'short', day: 'numeric' }) + '</span><span class="go4">Plan this trip →</span></button>';
    }).join('')
    : '<p class="tiny">Add a day or two to see options.</p>';
}

function renderDeals() {
  const df = $('dealFrom');
  const hd = $('dealsH');
  const fg = $('fgrid');
  if (!df || !hd || !fg) return;
  df.innerHTML = airOpts(S.home);
  const origin = S.home || 'JFK';
  const city = airName(origin) || 'your city';
  if (S.made && wantsFlights() && S.where) hd.textContent = 'More fares from ' + city;
  else hd.textContent = 'Going abroad? Fares worth a look';
  const sub = $('dealsSub');
  if (sub) sub.textContent = (S.home ? '' : 'Showing ' + city + '. Pick your airport to change it. ') + "Lowest round-trip fares in our search data. Not quotes.";
  const foot = $('dealsFoot');
  ensureFares(origin);
  ensurePhotos();
  const st = faresState(origin);
  if (st !== 'ready') {
    fg.innerHTML = '<p class="tiny">' + (st === 'error' ? 'Fares are not available right now.' : 'Looking up fares…') + '</p>';
    if (foot) foot.textContent = '';
    return;
  }
  const strip = stripFor(origin, 4);
  fg.innerHTML = strip.length
    ? strip.map((d) => '<div class="fcw"><button class="fc" data-action="deal-pick" data-city="' + esc(d.city) + '" data-from="' + esc(city) + '"><div class="th">' + fareArt(d.city) + photoImgHTML(d.display) + '</div><div class="in"><div class="pr"><span class="num">$' + d.price.toLocaleString('en-US') + '</span>' + badge(d.verdict) + '</div><div class="tiny">' + esc(d.city) + ', round trip from ' + esc(city) + '</div>' + (d.verdict && d.verdict.basis ? '<div class="tiny">' + esc(d.verdict.basis) + '</div>' : '') + '<div class="tiny">' + esc(d.note) + '</div></div></button>' + creditHTML(d.display) + '</div>').join('')
    : '<p class="tiny">No current fares from ' + esc(city) + ' in our search data.</p>';
  if (foot) foot.textContent = [dataRetrievedNote(faresData(origin), fareNow()), FARE_DISCLAIMER].filter(Boolean).join(' ');
}

function renderResume() {
  const ns = $('navSign');
  if (ns) ns.textContent = S.email ? "You're in" : S.made ? 'Save plan' : 'Start a plan';
  const r = $('resume');
  const lb = $('startLbl');
  if (lb) lb.textContent = S.made ? (S.editing ? 'Update my plan' : 'Start a new plan') : 'Start my plan';
  if (!r) return;
  if (!S.made) { r.innerHTML = ''; return; }
  const t = trip();
  const w = wl() || 'your trip';
  const when = t.leave ? sh(t.leave) + ' to ' + sh(t.back) : (S.month != null ? MONTHS[S.month] : 'Dates to pick');
  r.innerHTML = '<div class="resume"><div class="rt"><b>' + (S.editing ? 'Editing your plan: ' : 'Your plan: ') + esc(cap1(w)) + '</b><span>' + esc(when) + ' · kept on this device only</span></div>'
    + (S.editing
      ? '<button class="link" data-action="cancel-edit">Cancel</button>'
      : '<button class="b1" data-action="go" data-view="' + (S.lastView || 'plan') + '">Open my plan</button><button class="link quiet" data-action="start-over">Start a new one</button>')
    + '</div>';
}

export function renderPlan() {
  save();
  const pi = $('planIn');
  if (!pi) return;
  if (S.view === 'print') pi.innerHTML = renderPrint();
  else if (S.view === 'pass') pi.innerHTML = renderPass();
  else pi.innerHTML = renderChecklist();
}

function applyView(v) {
  if (v === 'home' || !S.made) {
    document.body.classList.remove('inplan');
    $('plan').classList.remove('on');
    renderResume();
    return;
  }
  S.view = v;
  S.lastView = v;
  $('plan').classList.add('on');
  document.body.classList.add('inplan');
  renderPlan();
  const hd = document.querySelector('#planIn h1');
  if (hd) {
    hd.setAttribute('tabindex', '-1');
    hd.focus({ preventScroll: true });
  }
}

export function go(v, o = {}) {
  if (v !== 'home' && !S.made) v = 'home';
  applyView(v);
  if (v === 'home') window.scrollTo({ top: 0, behavior: o.instant ? 'auto' : motionBehavior() });
  else window.scrollTo(0, 0);
  save();
  renderResume();
}

function resetPlan(quiet) {
  document.body.classList.remove('inplan');
  document.body.classList.remove('made');
  const keep = S.email;
  const home = S.home;
  resetState({ view: 'plan', home, email: keep });
  $('plan').classList.remove('on');
  $('planIn').innerHTML = '';
  const tb = $('tellIn');
  if (tb) { tb.value = ''; tb.style.height = ''; }
  stopMic();
  const mn = $('micNote');
  if (mn) mn.textContent = 'Free. No sign-up to start.';
  renderQuick();
  save();
  if (!quiet) {
    renderResume();
    window.scrollTo({ top: 0, behavior: motionBehavior() });
  }
}

function makePlan() {
  const tb = $('tellIn');
  const s = (tb ? tb.value : '').trim();
  let old = null;
  let snap = null;
  let editing = false;
  if (S.made) {
    if (!s && !S.editing) {
      toast('Tell us about the new trip first');
      if (tb) tb.focus();
      return;
    }
    old = S;
    snap = snapshot();
    editing = !!S.editing;
    const k = editing ? keepUser(old) : null;
    const deal = old.dealPending;
    resetPlan(true);
    if (k) setState(Object.assign(S, k));
    if (!editing && deal) {
      S.fromDeal = true;
      S.w.flights = true;
      S.mode = 'plane';
    }
  }
  if (s) {
    readWords(s);
    S.text = s;
  }
  if (!W.some((w) => S.w[w.id]) && !s) {
    toast("Tell us a little, or tap what's on your mind");
    if (tb) tb.focus();
    return;
  }
  S.editing = false;
  finishPlanState(!!s);
  if (tb) { tb.value = ''; tb.style.height = ''; }
  document.body.classList.add('made');
  renderQuick();
  renderDeals();
  go('plan');
  planner.plan();
  if (old && !editing) {
    undoBar('New plan started. Your ' + cap1((old.stops && old.stops.length > 1 ? old.stops.join(' and ') : old.where) || 'earlier') + ' plan was replaced.', snap, old.lastView);
  }
  if (editing) toast('Plan updated from what you wrote.');
}

function choose(id, k) {
  if (!isValidAnswerId(id, k)) return;
  if (k.indexOf('m:') === 0) {
    S.mode = k.slice(2);
    S.w.getting = true;
    renderPlan();
    renderDeals();
    return;
  }
  S.ansW = S.ansW || {};
  if (!S.w[id]) S.ansW[id] = 1;
  S.w[id] = true;
  S.ch[id] = k;
  (S.userCh = S.userCh || {})[id] = 1;
  planner.question(id, k);
  if (S.decFirst === id) S.decFirst = null;
  renderPlan();

  if (S.view !== 'pass' && S.view !== 'print') {
    const c = $('card-' + id);
    const K = counts();
    if (c && c.classList.contains('fd')) {
      const b = c.querySelector('button');
      if (b) b.focus({ preventScroll: true });
      const nm = c.querySelector('.tkt b');
      toast((nm ? nm.textContent : 'Done') + ' sorted · ' + K.done + ' of ' + K.app);
    }
  } else if (S.view === 'pass') {
    const n = $('ntdH');
    if (n) n.focus({ preventScroll: true });
    toast('Added to your plan');
  }
}

function change(id) {
  delete S.ch[id];
  if (S.userCh) delete S.userCh[id];
  if (id === 'papers') S.pp = null;
  S.open = S.open || {};
  S.open[id] = true;
  renderPlan();
  setTimeout(() => {
    const c = $('card-' + id);
    if (c) {
      c.scrollIntoView({ block: 'center' });
      const b = c.querySelector('.an,.b1,input,select,button');
      if (b) b.focus({ preventScroll: true });
    }
  }, 40);
}

function editFact(k) {
  S.edit = S.edit === k ? null : k;
  if (k === 'dates' && S.edit) S.dmode = S.dmode || 'exact';
  renderPlan();
  setTimeout(() => {
    const e = document.querySelector('.bped input,.bped select,.bped .chip,.bped button');
    if (e && S.edit) e.focus();
  }, 40);
}

function saveFact(k) {
  if (k === 'where') {
    const v = ($('edW').value || '').trim();
    if (!v) { toast("Add where you're going"); return; }
    S.where = cap1(v);
    S.stops = [S.where];
    S.userWhere = 1;
    const g = guessAbroad(v);
    if (g != null && !S.userAbroad) S.abroad = g;
  }
  S.edit = null;
  renderPlan();
  renderDeals();
}

function signup(v) {
  if (!/\S+@\S+\.\S+/.test(v || '')) { toast('Add an email address'); return; }
  S.email = v;
  renderResume();
  toast('Saved in this browser. Nothing is emailed yet.');
  if (S.made) renderPlan();
}

function k3pick(v) {
  const l = $('kLink');
  const r = $('kRem');
  const f = $('kFw');
  if (l && !l.checked && !(r && r.checked) && !(f && f.checked)) {
    toast('Tick at least one thing to email you');
    return false;
  }
  if (r && r.checked) S.remind = v;
  if (f && f.checked) S.watch = v;
  return true;
}

function handleAction(el, e) {
  const act = el.dataset.action;
  if (el.dataset.stop) e.stopPropagation();
  switch (act) {
    case 'skip-content': {
      e.preventDefault();
      const m = document.querySelector('body.inplan #planIn h1') || $('tellIn');
      if (m) { m.setAttribute('tabindex', m.getAttribute('tabindex') || '-1'); m.focus(); }
      break;
    }
    case 'to-top':
      e.preventDefault();
      go('home');
      break;
    case 'go-sec': {
      e.preventDefault();
      if (S.made && document.body.classList.contains('inplan')) go('home', { instant: true });
      else document.body.classList.remove('inplan');
      const sec = $(el.dataset.sec);
      if (sec) {
        requestAnimationFrame(() => requestAnimationFrame(() => {
          const y = sec.getBoundingClientRect().top + window.pageYOffset - 64;
          window.scrollTo({ top: y, behavior: motionBehavior() });
        }));
      }
      break;
    }
    case 'back-to-my-plan':
      if (!S.made) window.scrollTo({ top: 0, behavior: motionBehavior() });
      else go(S.lastView || 'plan');
      break;
    case 'toggle-text': {
      const on = document.documentElement.classList.toggle('big');
      $('tsBtn').setAttribute('aria-pressed', on);
      break;
    }
    case 'sign-nav':
      if (S.email) { toast('Signed in as ' + S.email); break; }
      if (S.made) {
        S.tab = S.tab || 'todo';
        go('pass');
        setTimeout(() => {
          const b = $('saveBox');
          if (b) {
            b.scrollIntoView({ behavior: motionBehavior(), block: 'center' });
            const i = $('kIn');
            if (i) i.focus({ preventScroll: true });
          }
        }, 60);
      } else {
        go('home');
        setTimeout(() => { const ti = $('tellIn'); if (ti) ti.focus(); }, 300);
      }
      break;
    case 'open-paste': openPaste(); break;
    case 'pb-sample': fillPasteSample(); break;
    case 'read-paste': readPaste(toast); break;
    case 'pb-chip': {
      const p = el.getAttribute('aria-pressed') !== 'true';
      el.setAttribute('aria-pressed', p);
      window.__pbw = window.__pbw || {};
      window.__pbw[el.dataset.id] = p;
      break;
    }
    case 'use-paste':
      usePaste(() => {
        document.body.classList.add('made');
        renderQuick();
        renderDeals();
        go('plan');
        planner.plan();
      }, toast);
      break;
    case 'toggle-mic': toggleMic(toast); break;
    case 'make-plan': makePlan(); break;
    case 'use-ex': {
      const ta = $('tellIn');
      if (ta) {
        ta.value = el.textContent;
        ta.dispatchEvent(new Event('input', { bubbles: true }));
        ta.focus();
      }
      break;
    }
    case 'tap-q': {
      const id = el.dataset.id;
      S.w[id] = !S.w[id];
      (S.tapW = S.tapW || {})[id] = S.w[id];
      S.late = (S.late || []).filter((x) => x !== id);
      if (S.w[id] && S.made) {
        S.late.push(id);
        S.open = S.open || {};
        S.open[id] = true;
      }
      renderQuick();
      if (S.made && !S.editing) {
        if (!document.body.classList.contains('inplan')) go('plan');
        else renderPlan();
      }
      break;
    }
    case 'q-more': S.qmore = true; renderQuick(); if (S.made && document.body.classList.contains('inplan')) renderPlan(); break;
    case 'bump': setPto(getPto() + (+el.dataset.delta)); renderWins(); break;
    case 'bump-plan': setPto(getPto() + (+el.dataset.delta)); renderPlan(); break;
    case 'use-break': {
      const x = (window.__wins || [])[+el.dataset.idx];
      if (!x) break;
      S.leave = x.b;
      S.userDates = 1;
      S.nights = x.len - 1;
      S.month = null;
      if (S.made) {
        go('plan');
        toast('Dates set. Every step now has its day.');
      } else {
        window.scrollTo({ top: 0, behavior: motionBehavior() });
        const ta = $('tellIn');
        if (ta) {
          ta.value = 'Leaving ' + fmt(x.b, { month: 'long', day: 'numeric' }) + ' for ' + (x.len - 1) + ' nights. ';
          setTimeout(() => { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }, 400);
        }
        toast("Dates added. Now tell us what's on your mind.");
      }
      break;
    }
    case 'deal-pick': {
      const c = el.dataset.city;
      const from = el.dataset.from;
      // The pick becomes one plain sentence in the box ("Flying from Boston to Bogota."), replacing an earlier pick's sentence.
      const sentence = from ? 'Flying from ' + from + ' to ' + c + '. ' : 'Thinking about ' + c + '. ';
      window.scrollTo({ top: 0, behavior: motionBehavior() });
      const ta = $('tellIn');
      if (ta) {
        const prior = ta.value.replace(/(?:Flying from [^.]+? to [^.]+?|Thinking about [^.]+?)\.\s*/g, '').replace(/\s+$/, '');
        ta.value = (prior ? prior + ' ' : '') + sentence;
        ta.dispatchEvent(new Event('input', { bubbles: true }));
        ta.focus();
      }
      break;
    }
    case 'tap-q': {
      const id = el.dataset.id;
      S.w[id] = !S.w[id];
      (S.tapW = S.tapW || {})[id] = S.w[id];
      S.late = (S.late || []).filter((x) => x !== id);
      if (S.w[id] && S.made) {
        S.late.push(id);
        S.open = S.open || {};
        S.open[id] = true;
      }
      renderQuick();
      if (S.made && !S.editing) {
        if (!document.body.classList.contains('inplan')) go('plan');
        else renderPlan();
      }
      break;
    }
    case 'q-more': S.qmore = true; renderQuick(); break;
    case 'bump': setPto(getPto() + (+el.dataset.delta)); renderWins(); break;
    case 'bump-plan': setPto(getPto() + (+el.dataset.delta)); renderPlan(); break;
    case 'use-break': {
      const x = (window.__wins || [])[+el.dataset.idx];
      if (!x) break;
      S.leave = x.b;
      S.userDates = 1;
      S.nights = x.len - 1;
      S.month = null;
      if (S.made) {
        go('plan');
        toast('Dates set. Every step now has its day.');
      } else {
        window.scrollTo({ top: 0, behavior: motionBehavior() });
        const ta = $('tellIn');
        if (ta) {
          ta.value = 'Leaving ' + fmt(x.b, { month: 'long', day: 'numeric' }) + ' for ' + (x.len - 1) + ' nights. ';
          setTimeout(() => { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }, 400);
        }
        toast("Dates added. Now tell us what's on your mind.");
      }
      break;
    }
    case 'deal-pick': {
      const c = el.dataset.city;
      const from = el.dataset.from;
      // The pick becomes one plain sentence in the box ("Flying from Boston to Bogota."), replacing an earlier pick's sentence.
      const sentence = from ? 'Flying from ' + from + ' to ' + c + '. ' : 'Thinking about ' + c + '. ';
      window.scrollTo({ top: 0, behavior: motionBehavior() });
      const ta = $('tellIn');
      if (ta) {
        const prior = ta.value.replace(/(?:Flying from [^.]+? to [^.]+?|Thinking about [^.]+?)\.\s*/g, '').replace(/\s+$/, '');
        if (prior.toLowerCase().indexOf(c.toLowerCase()) < 0) ta.value = (prior ? prior + ' ' : '') + sentence;
        else ta.value = prior ? prior + ' ' : '';
        if (prior.toLowerCase().indexOf(c.toLowerCase()) >= 0) ta.value += sentence;
        ta.dispatchEvent(new Event('input', { bubbles: true }));
        setTimeout(() => ta.focus(), 400);
      }
      if (S.made) S.dealPending = 1;
      else { S.w.flights = true; S.fromDeal = true; S.mode = 'plane'; }
      renderQuick();
      toast((from ? from + ' to ' + c : c) + ' added. Tell us what else is on your mind.');
      break;
    }
    case 'cancel-edit': S.editing = false; go(S.lastView || 'plan'); break;
    case 'go': go(el.dataset.view); break;
    case 'to-pass': S.tab = S.tab || 'todo'; go('pass'); break;
    case 'start-over':
      if (!S.made) resetPlan();
      else confirmStartOver(() => {
        const snap = snapshot();
        const v = S.view;
        resetPlan();
        undoBar('Plan cleared.', snap, v);
      });
      break;
    case 'confirm-start-over': runConfirmStartOver(); break;
    case 'close-rv': closeRv(); break;
    case 'edit-fact': editFact(el.dataset.key); break;
    case 'edit-done': S.edit = null; renderPlan(); break;
    case 'save-fact': saveFact(el.dataset.key); break;
    case 'set-abroad': S.abroad = el.dataset.val === 'true'; S.userAbroad = 1; S.edit = null; renderPlan(); break;
    case 'set-trav': {
      const n = +el.dataset.val;
      S.trav = n;
      S.userTrav = 1;
      S.travGuess = false;
      if (S.party && S.party.length && partyCount(S.party) !== n) S.party = null;
      renderPlan();
      break;
    }
    case 'set-kids':
      if (el.dataset.val === 'true') { S.kids = true; S.userTrav = 1; }
      else {
        S.kids = false; S.nKids = 0; S.userTrav = 1;
        if (S.party) S.party = S.party.filter((p) => !/kids?\b/.test(p));
      }
      renderPlan();
      break;
    case 'edit-text': {
      S.editing = true;
      const ta = $('tellIn');
      if (ta) ta.value = S.text || '';
      go('home');
      setTimeout(() => { if (ta) { ta.dispatchEvent(new Event('input', { bubbles: true })); ta.focus(); } }, 350);
      break;
    }
    case 'change': change(el.dataset.id); break;
    case 'choose': {
      const was = S.ch[el.dataset.id];
      choose(el.dataset.id, el.dataset.key);
      // Picking "A new sitter" or "A house-sitter stays" also opens Rover or TrustedHousesitters in a new tab (only on a new pick).
      const site = chooseOpensUrl(el.dataset.id, el.dataset.key);
      if (site && was !== el.dataset.key && S.ch[el.dataset.id] === el.dataset.key) window.open(site, '_blank', 'noopener,noreferrer');
      break;
    }
    case 'more-opts': S.more = S.more || {}; S.more[el.dataset.id] = 1; renderPlan(); break;
    case 'dmode': S.dmode = el.dataset.mode; renderPlan(); break;
    case 'dmode-clear': S.dmode = null; S.edit = null; renderPlan(); break;
    case 'pick-month': S.month = +el.dataset.month; S.dmode = null; renderPlan(); break;
    case 'diff-month': S.month = null; S.dmode = 'month'; renderPlan(); break;
    case 'pick-break': {
      const x = (window.__pw || [])[+el.dataset.idx];
      if (!x) break;
      const was = S.nights;
      S.leave = x.b;
      S.userDates = 1;
      S.nights = was || x.len - 1;
      S.month = null;
      S.dmode = null;
      renderPlan();
      toast(x.len + ' days away for ' + x.pto + ' vacation days' + (was && was !== S.nights ? '. That\'s ' + S.nights + ' nights, not the ' + was + ' you said. Change the dates on the Flights card if you need to.' : '. Dates set.'));
      break;
    }
    case 'find-pol': {
      const inp = $('polIn');
      S.polCity = inp ? inp.value : '';
      renderPlan();
      setTimeout(() => { const e2 = $('card-house'); if (e2) e2.scrollIntoView({ block: 'center' }); }, 40);
      break;
    }
    case 'search-flights': {
      if (!S.home) { toast("Pick the airport you're flying from"); break; }
      const t = trip();
      const url = searchLink({ home: S.home, where: S.where, leave: t.leave ? iso(t.leave) : '', back: t.back ? iso(t.back) : '', travelers: S.trav || 2 });
      if (!url) { toast('Add your dates and a destination to search flights'); break; }
      window.open(url, '_blank', 'noopener,noreferrer');
      S.ch.flights = 'search';
      (S.userCh = S.userCh || {}).flights = 1;
      renderPlan();
      break;
    }
    case 'dec-later':
      decLater(el.dataset.id);
      renderPlan();
      if ($('ntdH')) $('ntdH').focus({ preventScroll: true });
      break;
    case 'add-topic':
      addTopic(el.dataset.id);
      renderPlan();
      setTimeout(() => {
        const n = $('ntd');
        if (n) {
          n.scrollIntoView({ block: 'center' });
          const b = n.querySelector('.an,select,input,button');
          if (b) b.focus({ preventScroll: true });
        }
      }, 40);
      break;
    case 'set-pf': {
      S.pf = el.dataset.pf || null;
      renderPlan();
      const b = [].slice.call(document.querySelectorAll('.pf button')).filter((x) => x.getAttribute('aria-pressed') === 'true')[0];
      if (b) b.focus();
      break;
    }
    case 'mark-done': {
      const k = el.dataset.key;
      S.done2 = S.done2 || {};
      S.done2[k] = !S.done2[k];
      S.done = Object.keys(S.done2).filter((id) => S.done2[id]);
      renderPlan();
      if (el.dataset.fromUp) {
        toast("Done. Here's what's next.");
        if ($('upnH')) $('upnH').focus({ preventScroll: true });
      } else {
        const b = document.querySelector('[data-action="mark-done"][data-key="' + k + '"]:not([data-from-up])');
        if (b) b.focus({ preventScroll: true });
      }
      break;
    }
    case 'set-tab': {
      S.tab = el.dataset.tab;
      renderPlan();
      const b = $('tab-' + S.tab);
      if (b) b.focus();
      break;
    }
    case 'ask-sheet': askSheet(el.dataset.id); break;
    case 'ask-tone': S.askT.tone = el.dataset.tone; drawAsk(el.dataset.id); break;
    case 'ask-bk': S.askT.bk = !S.askT.bk; drawAsk(el.dataset.id); break;
    case 'copy-ask': {
      const v = $('akIn') ? $('akIn').value : '';
      if (looksLikeSecret(v)) { toast(SECRET_WARNING); break; }
      try { navigator.clipboard.writeText(v); } catch (err) {}
      planner.ask(el.dataset.id, (S.askT && S.askT.tone) || 'short');
      S.asked = S.asked || {};
      S.asked[el.dataset.id] = true;
      closeRv();
      toast('Copied. Paste it into a text or WhatsApp. It stays on your list until they say yes.');
      renderPlan();
      break;
    }
    case 'send-ask': {
      const id = el.dataset.id;
      sendAsk($('akIn') ? $('akIn').value : '', navigator).then((how) => {
        if (how === 'blocked') { toast(SECRET_WARNING); return; }
        if (how === 'empty') { toast('Write your message first'); return; }
        if (how === 'cancelled') return;
        if (how === 'failed') { toast('Select the message and copy it, then paste it into a text.'); return; }
        planner.ask(id, (S.askT && S.askT.tone) || 'short');
        S.asked = S.asked || {};
        S.asked[id] = true;
        closeRv();
        toast((how === 'shared' ? 'Sent from your phone.' : 'Copied. Paste it into a text or WhatsApp.') + ' It stays on your list until they say yes.');
        renderPlan();
      });
      break;
    }
    case 'open-pass': openPass(); break;
    case 'print-from-pass': closeRv(); go('print'); break;
    case 'wallet-soon': toast(WALLET_SOON[el.dataset.wallet] || WALLET_SOON.apple); break;
    case 'do-print':
      planner.print();
      try { window.print(); } catch (err) {}
      toast("If no print window opened, use your browser's Print or Share menu.");
      break;
    case 'need-acct':
      if (S.email) toast(el.dataset.msg);
      else signSheet();
      break;
    case 'signup-email': {
      const inp = $('rvIn');
      signup(inp ? inp.value : '');
      if (S.email) closeRv();
      break;
    }
    case 'toggle-rem-sample': {
      const s = $('remS');
      if (!s) break;
      const o = s.hidden;
      s.hidden = !o;
      el.setAttribute('aria-expanded', o);
      el.textContent = o ? 'Hide the sample reminder' : 'See a sample reminder';
      break;
    }
    case 'perk': {
      const id = el.dataset.id;
      if (!S.email) { signSheet(); break; }
      if (id === 'pages') {
        S.tab = 'helpers';
        renderPlan();
        const ot = document.querySelector('.otabs');
        if (ot) ot.scrollIntoView({ behavior: motionBehavior() });
        break;
      }
      toast('Not available yet.');
      break;
    }
    case 'open-guide': window.open(el.dataset.url, '_blank', 'noopener'); break;
    case 'undo-restore': {
      const u = $('undo');
      if (u) u.hidden = true;
      clearTimeout(undoT);
      if (lastUndo) {
        const { snap, view } = lastUndo;
        lastUndo = null;
        restoreSnap(snap);
        document.body.classList.add('made');
        renderQuick();
        renderDeals();
        go(view && view !== 'home' ? view : 'plan');
        toast('Plan restored.');
      }
      break;
    }
    case 'toast': toast(el.dataset.msg || ''); break;
  }
}

function handleChange(el) {
  const ch = el.dataset.change;
  switch (ch) {
    case 'deal-from':
      S.home = el.value;
      S.userHome = 1;
      renderDeals();
      if (S.made) renderPlan();
      break;
    case 'home':
      S.home = el.value;
      S.userHome = 1;
      renderPlan();
      renderDeals();
      break;
    case 'helper':
      S.helper[el.dataset.id] = el.value;
      (S.userHelper = S.userHelper || {})[el.dataset.id] = 1;
      renderPlan();
      break;
    case 'pp': {
      const m = $('ppM').value;
      const y = $('ppY').value;
      S.pp = { m: m === '' ? null : +m, y: y ? +y : null };
      const res = ppCheckForState(S);
      if (res && res.ok) {
        (S.userCh = S.userCh || {}).papers = 1;
        S.ch.papers = res.result === 'fine' ? 'ok' : res.result === 'renew' ? 'renew' : 'unsure';
      }
      renderPlan();
      break;
    }
    case 'dLchg': {
      const b = $('dB');
      if (!el.value) break;
      if (b && (b.value || S.nights)) { handleChange({ dataset: { change: 'set-exact' } }); break; }
      if (b) { b.min = el.value; b.focus(); try { b.showPicker(); } catch (err) {} }
      break;
    }
    case 'set-exact': {
      const l = $('dL').value;
      const b = $('dB').value;
      if (!l) { toast('Add the day you leave'); break; }
      S.leave = P(l);
      S.userDates = 1;
      S.edit = null;
      if (b && P(b) > S.leave) S.nights = Math.round((P(b) - S.leave) / 864e5);
      S.month = null;
      S.dmode = null;
      renderPlan();
      toast('Dates set. Every step now has its day.');
      break;
    }
    case 'set-in-month': {
      const v = $('dM').value;
      if (!v) { toast('Pick the day you leave'); break; }
      S.leave = P(v);
      S.userDates = 1;
      S.edit = null;
      S.month = null;
      S.dmode = null;
      renderPlan();
      toast('Dates set. Every step now has its day.');
      break;
    }
    case 'flight-where': S.where = el.value; renderPlan(); break;
    case 'flight-leave':
      if (el.value) { S.leave = P(el.value); S.userDates = 1; S.month = null; renderPlan(); }
      break;
    case 'flight-back':
      if (el.value && S.leave) {
        S.userDates = 1;
        S.nights = Math.max(1, Math.round((P(el.value) - S.leave) / 864e5));
        renderPlan();
      }
      break;
    case 'flight-trav': S.trav = +el.value; S.userTrav = 1; break;
  }
}

export function initPlanner() {
  if (typeof document === 'undefined') return;
  window.S = S;
  planner.start();
  loadLivePartners(() => { if (S.made) renderPlan(); });
  loadPoliceHolds(() => { if (S.made) renderPlan(); });
  onFaresChange(() => { renderDeals(); if (S.made) renderPlan(); });
  onPhotosReady(() => renderDeals());
  // A photo that fails to load is dropped, which leaves the drawn card art underneath it (error events do not bubble, so capture).
  document.addEventListener('error', (e) => { if (e.target && e.target.classList && e.target.classList.contains('fph')) e.target.remove(); }, true);

  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-action]');
    if (el) handleAction(el, e);
  });

  document.addEventListener('change', (e) => {
    const el = e.target.closest('[data-change]');
    if (el) handleChange(el);
  });

  document.addEventListener('input', (e) => {
    const el = e.target.closest('[data-input]');
    if (el && el.dataset.input === 'autosize') {
      el.style.height = 'auto';
      el.style.height = Math.min(el.scrollHeight, 200) + 'px';
    }
  });

  document.addEventListener('keydown', (e) => {
    const el = e.target.closest('[data-keydown]');
    if (!el) return;
    const kd = el.dataset.keydown;
    if (kd === 'tell-key' && e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      makePlan();
    } else if (kd === 'save-where' && e.key === 'Enter') {
      saveFact('where');
    } else if (kd === 'pol' && e.key === 'Enter') {
      const inp = $('polIn');
      S.polCity = inp ? inp.value : '';
      renderPlan();
      setTimeout(() => { const c = $('card-house'); if (c) c.scrollIntoView({ block: 'center' }); }, 40);
    } else if (kd === 'tab-key') {
      const ks = [].slice.call(document.querySelectorAll('.otabs [role=tab]')).map((b) => b.id.slice(4));
      const i = ks.indexOf(S.tab);
      let n = null;
      if (e.key === 'ArrowRight') n = ks[(i + 1) % ks.length];
      else if (e.key === 'ArrowLeft') n = ks[(i - 1 + ks.length) % ks.length];
      else if (e.key === 'Home') n = ks[0];
      else if (e.key === 'End') n = ks[ks.length - 1];
      if (n) {
        e.preventDefault();
        S.tab = n;
        renderPlan();
        const b = $('tab-' + n);
        if (b) b.focus();
      }
    }
  });

  document.addEventListener('submit', (e) => {
    const form = e.target.closest('[data-submit]');
    if (!form) return;
    if (form.dataset.submit === 'send-plan') {
      e.preventDefault();
      const v = ($('kIn').value || '').trim();
      if (!/\S+@\S+\.\S+/.test(v)) { toast('Add an email address'); $('kIn').focus(); return; }
      if (k3pick(v)) signup(v);
    }
  });

  renderEx();
  renderQuick();
  renderWins();
  renderDeals();
  initMic();

  const sv = loadSaved();
  if (sv) {
    setState(sv);
    document.body.classList.add('made');
    renderQuick();
    renderDeals();
    go(sv.lastView || 'plan', { instant: true });
  } else {
    renderResume();
  }
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initPlanner);
  else initPlanner();
}
