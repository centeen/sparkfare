export const SKEY = 'sparkfare_v13_plan';

// Whether saving a plan by email is really switched on. Never persisted. Stays false until the page is wired to /api/plan (G2);
// while false the page must not offer, imply or show any email save, reminder or fare watch.
// Switches the page learns from /api/planner/status. False until it says otherwise.
export const flags = { plainLinks: false, resumeBar: false, returnSheet: false };
export const saving = { on: false, result: null, other: false, busy: false };

export function D(y, m, d) {
  return new Date(Date.UTC(y, m, d));
}

export function iso(d) {
  return d.toISOString().slice(0, 10);
}

export function P(s) {
  const a = String(s).split('-');
  return D(+a[0], a[1] - 1, +a[2]);
}

export function add(d, n) {
  return new Date(d.getTime() + n * 864e5);
}

export function sh(d) {
  return d.toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' });
}

export function fmt(d, o) {
  return d.toLocaleDateString('en-US', Object.assign({ timeZone: 'UTC' }, o));
}

let _today = P(iso(new Date()));

export function getToday() {
  return _today;
}

export function setToday(d) {
  _today = d instanceof Date ? new Date(d.getTime()) : P(iso(new Date(d)));
  return _today;
}

export function money(n) {
  return '$' + Math.round(n).toLocaleString('en-US');
}

export function hash(s) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

export function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[c]));
}

export function ic(n) {
  return '<svg class="i" aria-hidden="true" focusable="false"><use href="#i-' + n + '"/></svg>';
}

export function cap(s) {
  return String(s || '').replace(/\b\w/g, (c) => c.toUpperCase());
}

export function cap1(s) {
  s = String(s || '');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function norm(x) {
  return String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

export function rel(off) {
  if (off === 0) return 'Leaving day';
  if (off === -1) return 'Day before';
  const a = -off;
  return a >= 14 ? Math.round(a / 7) + ' wks before' : a >= 7 ? '1 wk before' : a + ' days before';
}

export function gsvg() {
  return '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81z"/></svg>';
}

export function createEmptyState(overrides = {}) {
  return Object.assign({
    w: {},
    ch: {},
    helper: {},
    home: null,
    where: '',
    leave: null,
    nights: null,
    month: null,
    mode: null,
    abroad: null,
    pet: { kind: null, name: '', who: null, helper: '' },
    house: { who: null, helper: '' },
    email: null,
    hoOpen: {},
    ho: {},
    made: false,
  }, overrides);
}

export let S = createEmptyState();

export function setState(next) {
  S = next;
  if (typeof window !== 'undefined') window.S = S;
  return S;
}

export function resetState(keep = {}) {
  return setState(createEmptyState(keep));
}

export function trip() {
  const n = S.nights || 7;
  return { leave: S.leave, nights: n, back: S.leave ? add(S.leave, n) : null };
}

export function monthsOf(t) {
  if (!t.leave) return S.month != null ? [S.month] : [];
  const ms = [];
  for (let d = new Date(t.leave); d <= t.back; d = add(d, 3)) {
    if (ms.indexOf(d.getUTCMonth()) < 0) ms.push(d.getUTCMonth());
  }
  return ms;
}

export function crossesHol(t, HOL) {
  if (!t.leave) return S.month === 11 || S.month === 10;
  for (let d = new Date(t.leave); d <= t.back; d = add(d, 1)) {
    if (HOL && HOL[iso(d)]) return true;
  }
  return false;
}

export function petN() {
  if (!S.pet.name && S.pet.kinds && S.pet.kinds.length > 1) return 'your animals';
  return S.pet.name || (S.pet.kind && S.pet.kind !== 'pet' ? 'the ' + S.pet.kind : 'your pet');
}

export function wl() {
  return S.stops && S.stops.length > 1 ? S.stops.join(' and ') : S.where;
}

export function hasX(k) {
  return (S.extras || []).indexOf(k) >= 0;
}

export function seasonMonth() {
  const t = trip();
  return t.leave ? t.leave.getUTCMonth() : S.month;
}

export function coldHome(COLD) {
  const m = seasonMonth();
  return S.w.house && COLD.indexOf(S.home) >= 0 && m != null && [10, 11, 0, 1, 2].indexOf(m) >= 0;
}

export function hotHome(HOT) {
  const m = seasonMonth();
  return S.w.house && HOT.indexOf(S.home) >= 0 && m != null && m >= 3 && m <= 8;
}

export function helperIds() {
  return ['pet', 'house'].filter((id) => ['known', 'paid', 'usual'].indexOf(S.ch[id]) >= 0);
}

export function mailPage() {
  if (S.ch.mail !== 'grab') return null;
  const h = helperIds();
  return h.indexOf('house') >= 0 ? 'house' : h.indexOf('pet') >= 0 ? 'pet' : null;
}

export function helperOf(id) {
  const h = (S.helper[id] || '').trim();
  return h ? h.replace(/^your /, 'your ') : '';
}

export function wantsFlights() {
  return S.mode === 'plane' || !!S.w.flights;
}

export function wantsWatch() {
  return S.abroad && wantsFlights() && S.ch.flights !== 'have' && S.where;
}

export function destLabel() {
  return S.where || 'your destination';
}

export function save() {
  try {
    if (typeof localStorage === 'undefined') return;
    if (!S.made) {
      localStorage.removeItem(SKEY);
      return;
    }
    const toStore = Object.assign({}, S);
    delete toStore.pp;
    localStorage.setItem(SKEY, JSON.stringify(toStore));
  } catch (e) {}
}

export function loadSaved() {
  try {
    if (typeof localStorage === 'undefined') return null;
    const o = JSON.parse(localStorage.getItem(SKEY) || 'null');
    if (!o || !o.made) return null;
    if (o.leave) o.leave = new Date(o.leave);
    o.editing = false;
    return o;
  } catch (e) {
    return null;
  }
}

export function snapshot() {
  try {
    return JSON.stringify(S);
  } catch (e) {
    return null;
  }
}

export function restoreSnap(j) {
  if (!j) return null;
  const o = JSON.parse(j);
  if (o.leave) o.leave = new Date(o.leave);
  o.editing = false;
  return setState(o);
}

export function keepUser(o) {
  const k = {
    w: Object.assign({}, o.tapW || {}),
    tapW: Object.assign({}, o.tapW || {}),
    ch: {},
    userCh: {},
    helper: {},
    userHelper: Object.assign({}, o.userHelper || {}),
    pp: o.pp,
    polCity: o.polCity,
    done2: o.done2,
    conf: o.conf,
    asked: o.asked,
    watch: o.watch,
    remind: o.remind,
    tab: o.tab,
    email: o.email,
    lastView: 'plan',
  };
  Object.keys(o.userCh || {}).forEach((i) => {
    if (o.ch[i]) {
      k.ch[i] = o.ch[i];
      k.userCh[i] = 1;
    }
  });
  Object.keys(k.userHelper).forEach((i) => {
    if (o.helper[i]) k.helper[i] = o.helper[i];
  });
  if (o.userHome) {
    k.home = o.home;
    k.userHome = 1;
  }
  if (o.userDates) {
    k.leave = o.leave;
    k.nights = o.nights;
    k.month = null;
    k.userDates = 1;
  } else if (o.userNights) {
    k.nights = o.nights;
    k.userNights = 1;
  }
  if (o.userTrav) {
    k.trav = o.trav;
    k.userTrav = 1;
    k.party = o.party;
    k.kids = o.kids;
    k.nKids = o.nKids;
    k.kidAges = o.kidAges;
  }
  if (o.userWhere) {
    k.where = o.where;
    k.stops = o.stops;
    k.userWhere = 1;
  }
  if (o.userAbroad) {
    k.abroad = o.abroad;
    k.userAbroad = 1;
  }
  return k;
}
