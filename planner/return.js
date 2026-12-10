// The return sheet (S6, D-190), dark behind ENABLE_PLAN_RETURN_SHEET. After a partner or fare link opens in a new tab and the visitor
// comes back, it offers to save the plan by email. Never before the click, never in its way, once per plan per session.
import { S, esc, planId } from './state.js';
import { savingOn, returnSheetOn, savePlan } from './save.js';
import { signedInEmail } from './auth.js';
import { planner } from './events.js';

export const MIN_AWAY_MS = 10000;
const AWAY = 'sparkfare_away';
const SHOWN = 'sparkfare_return_shown';

export function surfaceOf(href) {
  const h = String(href || '');
  if (/^https:\/\/www\.aviasales\.com\/|^\/out\/aviasales\b/.test(h)) return 'fare';
  return h.startsWith('/out/') ? 'partner' : null;
}

const get = (k, store) => { try { return store.getItem(k); } catch { return null; } };
const set = (k, v, store) => { try { store.setItem(k, v); } catch { /* storage blocked: no sheet */ } };
const drop = (k, store) => { try { store.removeItem(k); } catch { /* nothing to drop */ } };

export function noteClick(href, store = sessionStorage, now = Date.now()) {
  const surface = surfaceOf(href);
  if (!surface || !S.made || !returnSheetOn()) return;
  set(AWAY, JSON.stringify({ t: now, surface, id: planId() }), store);
}

// True once, on the first return after a click, when every condition holds.
export function shouldShow(store = sessionStorage, now = Date.now()) {
  let away = null;
  try { away = JSON.parse(get(AWAY, store)); } catch { /* unreadable: ignore */ }
  if (!away) return false;
  drop(AWAY, store);
  if (!returnSheetOn() || !savingOn() || !S.made || away.id !== planId() || now - away.t < MIN_AWAY_MS) return false;
  if (S.savedFor === planId() || get(SHOWN, store) === planId()) return false;
  set(SHOWN, planId(), store);
  return true;
}

export function sheetHTML() {
  const who = signedInEmail();
  return '<p>Welcome back. Want a link to this plan?</p>'
    + '<button class="b1" type="button" data-rs="email">' + (who ? 'Save this plan to ' + esc(who) : 'Email me the link') + '</button>'
    + '<button class="link" type="button" data-rs="no">Not now</button>';
}

const toSaveBox = () => {
  const box = document.getElementById('saveBox');
  if (!box) return;
  box.scrollIntoView({ block: 'center' });
  document.getElementById('kIn')?.focus({ preventScroll: true });
};

export function showSheet(redraw) {
  document.getElementById('rsheet')?.remove();
  const el = document.createElement('div');
  el.id = 'rsheet';
  el.setAttribute('role', 'region');
  el.setAttribute('aria-label', 'Save your plan');
  el.innerHTML = sheetHTML();
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-rs]');
    if (!b) return;
    el.remove();
    planner.returned(b.dataset.rs === 'email' ? 'email' : 'dismiss');
    if (b.dataset.rs !== 'email') return;
    const who = signedInEmail();
    if (who) savePlan(who, {}, () => { redraw(); toSaveBox(); });
    else toSaveBox();
  });
  document.body.appendChild(el);
  planner.returned('shown');
}

export function initReturnSheet(redraw, doc = document) {
  const note = (e) => { const a = e.target.closest?.('a[href]'); if (a) noteClick(a.getAttribute('href')); };
  doc.addEventListener('click', note, true);
  doc.addEventListener('auxclick', note, true);
  doc.addEventListener('visibilitychange', () => {
    if (doc.visibilityState === 'visible' && doc.body.classList.contains('inplan') && shouldShow()) showSheet(redraw);
  });
}
