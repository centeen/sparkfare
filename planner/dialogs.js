import {
  S, saving, sh, esc, cap1, getToday, trip, petN, wl, helperIds, wantsFlights,
} from './state.js';
import { airName, knownCode } from './places.js';
import { signInHref, account } from './account.js';
import { decisionsOpen } from './topics.js';
import { stepsOut } from './steps.js';
import { parseBooking, SAMPLE } from './booking.js';
import { looksLikeSecret } from './secret-check.js';
import { SECRET_WARNING } from './ask.js';
import { readWords, finishPlanState } from './reader.js';
import { drawAsk } from './ask.js';

let _activeCleanup = null;
let _confirmCb = null;

export function closeRv() {
  const d = document.getElementById('rv');
  const bd = document.getElementById('sheetBackdrop');
  if (_activeCleanup) {
    _activeCleanup();
    _activeCleanup = null;
  }
  if (bd) bd.remove();
  const top = document.querySelector('header.top');
  const main = document.getElementById('main');
  if (top) top.inert = false;
  if (main) main.inert = false;
  if (!d) return;
  const from = d._from;
  if (d.open && d.close) d.close();
  d.remove();
  if (from && from.focus && document.contains(from)) from.focus();
}

export function showSheet(d) {
  closeRv();
  const from = document.activeElement;
  d._from = from;
  const top = document.querySelector('header.top');
  const main = document.getElementById('main');
  if (top) top.inert = true;
  if (main) main.inert = true;
  const bd = document.createElement('div');
  bd.className = 'sheet-backdrop';
  bd.id = 'sheetBackdrop';
  bd.addEventListener('click', closeRv);
  document.body.appendChild(bd);
  document.body.appendChild(d);

  const onKey = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      closeRv();
      return;
    }
    if (e.key === 'Tab') {
      const f = Array.from(d.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'));
      if (!f.length) return;
      const first = f[0];
      const last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  };
  document.addEventListener('keydown', onKey);
  d.addEventListener('click', (e) => { if (e.target === d) closeRv(); });
  _activeCleanup = () => document.removeEventListener('keydown', onKey);

  if (d.show) d.show();
  else d.setAttribute('open', '');
}

export function openPaste() {
  closeRv();
  const d = document.createElement('dialog');
  d.className = 'rv';
  d.id = 'rv';
  d.setAttribute('role', 'dialog');
  d.setAttribute('aria-modal', 'true');
  d.setAttribute('aria-labelledby', 'pbH');
  d.innerHTML = '<div class="rvs pbs"><p class="kicker" style="margin:0 0 6px">Already have confirmations?</p>'
    + '<h2 id="pbH" style="font-size:1.5rem">Paste your confirmation</h2>'
    + '<p class="tiny" style="margin:4px 0 10px">Copy the email from the airline, hotel or booking site and paste it here. We read the dates, places and number of travelers, and drop the rest.</p>'
    + '<label class="sr" for="pbIn">Your confirmation email</label>'
    + '<textarea id="pbIn" class="pbin" placeholder="Paste the whole email here"></textarea>'
    + '<div class="pbr"><button class="link" data-action="pb-sample">Try a sample</button><button class="b1" data-action="read-paste">Read my confirmation</button></div>'
    + '<p class="fine">We never keep confirmation codes, card numbers or passport details. What you paste is read on this page and goes nowhere.</p>'
    + '<button class="link quiet" data-action="close-rv">Cancel</button></div>';
  showSheet(d);
  setTimeout(() => { const e = document.getElementById('pbIn'); if (e) e.focus(); }, 50);
}

export function fillPasteSample() {
  const e = document.getElementById('pbIn');
  if (e) { e.value = SAMPLE; e.focus(); }
}

export function readPaste(toast) {
  const el = document.getElementById('pbIn');
  const v = el ? el.value : '';
  if (!v.trim()) { toast('Paste your confirmation first'); return; }
  const r = parseBooking(v);
  window.__pb = r;
  if (!r.where && !r.leave) {
    toast("We couldn't find a place or dates. Try the full email, or type your trip instead.");
    return;
  }
  const it = (ok, lab, val) => '<li class="' + (ok ? 'ok' : 'no') + '"><span>' + (ok ? '✓' : '?') + '</span><b>' + lab + '</b>' + esc(val) + '</li>';
  const homeChips = [['pet', 'Pets'], ['house', 'The house'], ['mail', 'Mail & packages'], ['plants', 'Plants & garden']];
  window.__pbw = {};
  const h = '<p class="kicker" style="margin:0 0 6px">Here\'s what we found</p>'
    + '<h2 id="pbH" style="font-size:1.5rem">' + esc(cap1(r.where || 'Your trip')) + '</h2>'
    + '<ul class="pbf">'
    + it(!!r.where, 'Going to ', r.where || "not found, we'll ask")
    + it(!!r.leave, 'Dates ', r.leave ? sh(r.leave) + ' to ' + sh(r.back) + (r.nights ? ' · ' + r.nights + ' nights' : '') : "not found, we'll ask")
    + it(!!r.home, 'Flying from ', r.home ? airName(r.home) + ' (' + r.home + ')' : 'not found')
    + it(!!r.trav, 'Travelers ', r.trav ? String(r.trav) : 'not found')
    + (r.flights ? it(true, 'Flights ', 'in your email') : '')
    + (r.stay ? it(true, 'Place to stay ', 'in your email') : '')
    + '</ul>'
    + '<p class="qq" style="margin:12px 0 6px">What do you need help with at home?</p>'
    + '<div class="row" id="pbChips">' + homeChips.map((c) => '<button class="chip" aria-pressed="false" data-action="pb-chip" data-id="' + c[0] + '">' + c[1] + '</button>').join('') + '</div>'
    + '<label class="sr" for="pbNote">Anything else</label><input id="pbNote" class="pbnote" placeholder="Anything else? e.g. the dog stays with my sister">'
    + '<div class="pbr"><button class="link" data-action="open-paste">← Paste again</button><button class="b1" data-action="use-paste">Make my plan →</button></div>'
    + '<p class="fine">We kept only what\'s listed above. The rest of what you pasted is dropped.</p>';
  const box = document.querySelector('#rv .rvs');
  if (box) box.innerHTML = h;
}

export function usePaste(onFinish, toast) {
  const r = window.__pb;
  const noteEl = document.getElementById('pbNote');
  const note = (noteEl ? noteEl.value : '').trim();
  if (looksLikeSecret(note)) { if (toast) toast(SECRET_WARNING); return; }
  Object.keys(window.__pbw || {}).forEach((k) => { if (window.__pbw[k]) S.w[k] = true; });
  if (note) readWords(note);
  if (r.where) { S.where = r.where; S.stops = [r.where]; S.abroad = r.abroad; }
  if (r.home) S.home = r.home;
  if (r.leave) { S.leave = r.leave; S.nights = r.nights || S.nights; S.month = null; }
  if (r.trav) S.trav = r.trav;
  if (r.flights) { S.mode = 'plane'; S.ch.flights = 'have'; S.w.getting = true; }
  S.booked = { flights: r.flights, stay: r.stay };
  closeRv();
  finishPlanState(true);
  onFinish();
}

export function signSheet() {
  const d = document.createElement('dialog');
  d.className = 'rv';
  d.id = 'rv';
  d.setAttribute('role', 'dialog');
  d.setAttribute('aria-modal', 'true');
  d.setAttribute('aria-labelledby', 'sgH');
  d.innerHTML = saving.on
    ? '<div class="rvs"><h2 id="sgH" style="font-size:1.6rem">Sign in to Sparkfare</h2>'
      + '<p class="tiny" style="margin:4px 0 12px">Your plan stays in this browser until you save it.</p>'
      + '<p><a class="b1" href="' + esc(signInHref()) + '">Continue with Google</a></p>'
      + '<p><a class="link" href="' + esc(signInHref()) + '">Continue with email</a></p>'
      + '<button class="link quiet" style="margin-top:4px" data-action="close-rv">Not now</button></div>'
    : '<div class="rvs"><h2 id="sgH" style="font-size:1.6rem">Your plan stays in this browser</h2>'
      + '<p class="tiny" style="margin:4px 0 12px">Saving a plan by email is not switched on yet. Nothing you type here is sent anywhere.</p>'
      + '<button class="link quiet" style="margin-top:4px" data-action="close-rv">Close</button></div>';
  showSheet(d);
}

// S6: offered once after the person comes back from a partner or fare link (see return-sheet.js).
export function returnSheet() {
  const d = document.createElement('dialog');
  d.className = 'rv';
  d.id = 'rv';
  d.setAttribute('role', 'dialog');
  d.setAttribute('aria-modal', 'true');
  d.setAttribute('aria-labelledby', 'rtH');
  const self = account.signedIn;
  d.innerHTML = '<div class="rvs"><h2 id="rtH" style="font-size:1.6rem">Welcome back. Want a link to this plan?</h2>'
    + (self
      ? '<p><button class="b1" data-action="return-save">Save this plan to ' + esc(account.email) + '</button></p>'
      : '<label class="k2l" for="rtIn">Your email</label><div class="ef" style="margin-top:8px"><input type="email" id="rtIn" autocomplete="email"><button class="b1" data-action="return-save">Email me the link</button></div>'
        + '<p class="fine" style="margin:8px 0 0">We\'ll email you first to confirm. Nothing is saved until you do.</p>')
    + '<button class="link quiet" style="margin-top:4px" data-action="close-rv">Not now</button></div>';
  showSheet(d);
}

export function askSheet(id) {
  S.askT = S.askT || { tone: 'short', bk: false };
  const d = document.createElement('dialog');
  d.className = 'rv';
  d.id = 'rv';
  d.setAttribute('role', 'dialog');
  d.setAttribute('aria-modal', 'true');
  d.setAttribute('aria-labelledby', 'akH');
  d.innerHTML = '<div class="rvs pbs"></div>';
  showSheet(d);
  drawAsk(id);
  setTimeout(() => { const e = document.getElementById('akIn'); if (e) e.focus(); }, 50);
}

export function openPass() {
  const t = trip();
  const today = getToday();
  const st = stepsOut();
  const w = wl() || 'Your trip';
  const dec = decisionsOpen().length;
  const days = t.leave ? Math.max(0, Math.round((t.leave - today) / 864e5)) : null;
  const fromCode = wantsFlights() && S.home ? S.home : '';
  const toCode = wl() ? knownCode(wl()) : '';
  const hl = helperIds().map((id) => [
    S.helper[id] ? cap1(String(S.helper[id]).replace(/^your /i, '')) : S.ch[id] === 'paid' ? 'A paid sitter' : S.ch[id] === 'usual' ? 'Your usual sitter' : 'Someone you know',
    id === 'pet' ? cap1(petN()) : 'The house',
  ]);
  const d = document.createElement('dialog');
  d.className = 'rv apd';
  d.id = 'rv';
  d.setAttribute('role', 'dialog');
  d.setAttribute('aria-modal', 'true');
  d.setAttribute('aria-labelledby', 'apH');
  d.innerHTML = '<div class="rvs"><div class="apass"><div class="apt"><span class="apk">Sparkfare · Away Pass</span><button class="apx" data-action="close-rv" aria-label="Close the Away Pass">×</button></div>'
    + '<h2 id="apH" class="apr">'
    + (fromCode ? '<span>' + esc(fromCode) + '</span>' : '<span class="bpn">Home</span>')
    + '<i aria-hidden="true">→</i>'
    + (toCode ? '<span>' + esc(toCode) + '</span>' : '<span class="bpn">' + esc(cap1(w)) + '</span>')
    + '</h2>'
    + '<p class="apw">' + esc(cap1(w)) + (t.leave ? ' · ' + esc(sh(t.leave) + ' to ' + sh(t.back)) : ' · dates to pick') + '</p>'
    + '<div class="apg"><div><small>Days to go</small><b>' + (days != null ? days + ' days' : '—') + '</b></div><div><small>Steps</small><b>' + st.length + '</b></div><div><small>To decide</small><b>' + dec + '</b></div><div><small>Travelers</small><b>' + (S.trav || 1) + '</b></div></div>'
    + (hl.length ? '<div class="aph"><small>Helpers</small>' + hl.map((x) => '<span><b>' + esc(x[0]) + '</b> · ' + esc(x[1]) + '</span>').join('') + '</div>' : '')
    + '<div class="apperf" aria-hidden="true"></div><div class="apbar" aria-hidden="true"></div><p class="apn">Summary of your plan on this device.</p></div>'
    + '<div class="apac"><button class="sv" data-action="print-from-pass">Print</button></div></div>';
  showSheet(d);
  setTimeout(() => { const x = d.querySelector('.apx'); if (x) x.focus(); }, 30);
}

export function confirmStartOver(onConfirm) {
  const nm = wl() || 'this';
  _confirmCb = onConfirm;
  const d = document.createElement('dialog');
  d.className = 'cfm';
  d.id = 'rv';
  d.setAttribute('role', 'dialog');
  d.setAttribute('aria-modal', 'true');
  d.setAttribute('aria-labelledby', 'soH');
  d.innerHTML = '<h2 id="soH">Start a new plan?</h2>'
    + '<p>This clears your ' + esc(cap1(nm)) + ' plan from this device. You can undo it for a few seconds.</p>'
    + '<div class="pbr"><button class="link" data-action="close-rv">Keep my plan</button><button class="b1" data-action="confirm-start-over">Clear it</button></div>';
  showSheet(d);
  setTimeout(() => { const b = d.querySelector('[data-action="close-rv"]'); if (b) b.focus(); }, 30);
}

export function runConfirmStartOver() {
  const cb = _confirmCb;
  _confirmCb = null;
  closeRv();
  if (cb) cb();
}
