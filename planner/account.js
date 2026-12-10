// Saving a plan by email and the planner's sign-in (G1, G2; D-194). Nothing here runs until /api/planner/status says saving is on.
// The server decides who is signed in and whether their address is verified: this file only reads Clerk for a label and sends the
// session token. It never sends a "signed in" flag, and a typed address is always treated as unconfirmed.
import { S, saving, flags } from './state.js';
import { storedPlan } from './stored-plan.js';

export const account = { signedIn: false, email: '' };

const CLERK_KEY = 'pk_live_Y2xlcmsuc3BhcmtmYXJlLmNvbSQ';

// Clerk sets __client_uat (0 when signed out) and __session on this domain. Only a hint for whether loading Clerk is worthwhile.
export function sessionHint() {
  return document.cookie.split(';').some((part) => {
    const [name, ...rest] = part.trim().split('=');
    const v = rest.join('=');
    if (name.startsWith('__client_uat')) return !!v && v !== '0';
    return name.startsWith('__session') && !!v;
  });
}

function loadClerk() {
  return new Promise((resolve) => {
    if (window.Clerk && window.Clerk.loaded) { resolve(window.Clerk); return; }
    const s = document.createElement('script');
    s.src = 'https://clerk.sparkfare.com/npm/@clerk/clerk-js@6/dist/clerk.browser.js';
    s.setAttribute('data-clerk-publishable-key', CLERK_KEY);
    s.crossOrigin = 'anonymous';
    s.addEventListener('load', async () => { try { await window.Clerk.load(); resolve(window.Clerk); } catch { resolve(null); } });
    s.addEventListener('error', () => resolve(null));
    document.body.appendChild(s);
  });
}

export function signInHref() {
  return '/sign-in?redirect_to=' + encodeURIComponent('/start');
}

export async function initAccount(refresh) {
  try {
    const r = await fetch('/api/planner/status', { cache: 'no-store' });
    if (r.ok) { const j = await r.json(); saving.on = j.saving === true; flags.plainLinks = j.plainLinks === true; flags.resumeBar = j.resumeBar === true; flags.returnSheet = j.returnSheet === true; }
  } catch { /* leave saving off */ }
  if (saving.on && sessionHint()) {
    const clerk = await loadClerk();
    const p = clerk && clerk.session && clerk.user && clerk.user.primaryEmailAddress;
    if (p && p.verification && p.verification.status === 'verified') {
      account.signedIn = true;
      account.email = String(p.emailAddress || '').toLowerCase();
      S.email = account.email;
    }
  }
  if (typeof refresh === 'function') refresh();
}

async function sessionToken() {
  try { return window.Clerk && window.Clerk.session ? await window.Clerk.session.getToken() : null; } catch { return null; }
}

// Messages are the server's own words where it gives them, so the page never claims more than happened.
export async function savePlan({ email } = {}) {
  if (!saving.on || saving.busy) return;
  saving.busy = true; saving.result = null;
  const headers = { 'Content-Type': 'application/json' };
  const body = { plan: storedPlan() };
  if (email) body.email = email;
  else {
    const t = await sessionToken();
    if (t) headers.Authorization = 'Bearer ' + t;
  }
  if (email && account.signedIn) { const t = await sessionToken(); if (t) headers.Authorization = 'Bearer ' + t; }
  try {
    const r = await fetch('/api/plan', { method: 'POST', headers, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) saving.result = { kind: 'error', message: r.status === 400 ? "We couldn't save this plan as it is. Check the trip details and try again." : 'Saving is not available right now. Your plan is still in this browser.' };
    else if (j.saved === true) saving.result = { kind: 'saved', message: j.message || "Saved. We've emailed you the link to this plan." };
    else if (j.saved === false) saving.result = { kind: 'note', message: j.message || 'Not saved.' };
    else saving.result = { kind: 'confirm', message: 'Check your email to confirm this plan. Nothing is saved until you do.' };
  } catch {
    saving.result = { kind: 'error', message: 'Saving is not available right now. Your plan is still in this browser.' };
  }
  saving.busy = false;
}
