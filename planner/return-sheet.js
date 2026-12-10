// S6 (D-190): after someone comes back from a partner or fare link, offer once to email them a link to the plan. Never before the click, never in its way.
// Nothing leaves the page here: the note about the click lives in sessionStorage (this tab only) and holds a time and a surface word, nothing else.
import { S, saving, flags } from './state.js';

const OUT = 'sf_out';
const SHOWN = 'sf_return_shown';
export const MIN_AWAY_MS = 10000;

export function surfaceOf(el) {
  if (!el || !el.closest) return 'other';
  if (el.closest('#panel-kit, .kg')) return 'kit';
  if (el.closest('[data-action="search-flights"], #card-flights') || (el.dataset && el.dataset.action === 'search-flights')) return 'flights';
  return 'step';
}

// A pure decision, so it can be tested without a browser. `s` is { out: {t, s}|null, now, shown, made, saveOn, flagOn, alreadySaved }.
export function shouldOfferReturn(s) {
  if (!s.flagOn || !s.saveOn || !s.made || s.shown || s.alreadySaved) return false;
  if (!s.out || typeof s.out.t !== 'number') return false;
  return s.now - s.out.t >= MIN_AWAY_MS;
}

export function initReturnSheet(openSheet) {
  if (typeof document === 'undefined') return;
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[target="_blank"], [data-action="search-flights"], [data-action="open-guide"]');
    if (!a) return;
    try { sessionStorage.setItem(OUT, JSON.stringify({ t: Date.now(), s: surfaceOf(a) })); } catch (err) { /* private mode: no sheet */ }
  }, true);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    let out = null; let shown = false;
    try { out = JSON.parse(sessionStorage.getItem(OUT) || 'null'); sessionStorage.removeItem(OUT); shown = !!sessionStorage.getItem(SHOWN); } catch (err) { return; }
    const r = saving.result;
    if (shouldOfferReturn({ out, now: Date.now(), shown, made: !!S.made, saveOn: saving.on, flagOn: flags.returnSheet, alreadySaved: !!(r && (r.kind === 'saved' || r.kind === 'confirm')) })) {
      try { sessionStorage.setItem(SHOWN, '1'); } catch (err) { /* ignore */ }
      openSheet();
    }
  });
}
