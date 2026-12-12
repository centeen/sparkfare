// The "Keep your plan" sheet (D-201, PR A). Dark behind ENABLE_PLAN_SIGNIN_GATE: with the flag off nothing here is reached.
// One sheet over the plan, with Clerk's own sign-in form mounted in it (Continue with Google, Continue with email). The sheet never leaves
// the page for email sign-in, and nothing about the plan, its dates or the action the visitor pressed goes in any address: the only address
// Clerk is given to come back to is the bare /start page.
// Signing in here creates no subscription, no consent row and no Sparkfare users row; it only gives this tab a session.
import { showSheet, closeRv } from './dialogs.js';
import { setSignedInEmail, setSession } from './auth.js';

export const KEEP = {
  title: 'Keep your plan',
  small: "Signing in doesn't sign you up for fare emails.",
  notNow: 'Not now',
  returnUrl: 'https://sparkfare.com/start', // no query, no plan data
  hostedUrl: 'https://accounts.sparkfare.com/sign-in?redirect_url=' + encodeURIComponent('https://sparkfare.com/start'),
};

// Only the actions that are really live are named. calendar and wallet stay false until those features ship.
export function keepBody({ calendar = false, wallet = false } = {}) {
  const adds = calendar && wallet ? 'add it to your calendar or Wallet' : calendar ? 'add it to your calendar' : wallet ? 'add it to your Wallet' : null;
  const parts = ['print it', adds, 'open it on any device'].filter(Boolean);
  const list = parts.length === 2 ? parts.join(' and ') : parts.slice(0, -1).join(', ') + ', and ' + parts[parts.length - 1];
  return 'Sign in once and your plan is saved. Then ' + list + '.';
}

export function keepSheetHTML(caps = {}) {
  return '<div class="rvs"><h2 id="keepH" style="font-size:1.6rem">' + KEEP.title + '</h2>'
    + '<p class="tiny" style="margin:4px 0 12px">' + keepBody(caps) + '</p>'
    + '<div id="keepClerk" class="keepclerk" aria-live="polite"></div>'
    + '<p class="tiny" style="margin:10px 0 0">' + KEEP.small + '</p>'
    + '<button class="link quiet" style="margin-top:8px" data-action="close-rv">' + KEEP.notNow + '</button></div>';
}

// The fallback shown if Clerk cannot be loaded: the same hosted sign-in the old sheet used.
const fallbackHTML = () => '<div class="pbr"><a class="b1 sgo" href="' + KEEP.hostedUrl + '">Continue with Google</a><a class="b1 sgo" href="' + KEEP.hostedUrl + '">Continue with email</a></div>';

const variablesFrom = (styles) => {
  const read = (n) => ((styles && styles.getPropertyValue(n)) || '').trim();
  const map = { colorPrimary: '--sage', colorText: '--ink', colorTextSecondary: '--ink-2', colorBackground: '--card', colorInputBackground: '--card', colorInputText: '--ink', colorDanger: '--clay', colorTextOnPrimaryBackground: '--on-sage' };
  const out = { fontFamily: "Inter, 'Segoe UI', system-ui, -apple-system, sans-serif", borderRadius: '6px' };
  for (const k of Object.keys(map)) { const v = read(map[k]); if (v) out[k] = v; }
  return out;
};

function loadScript(src, attrs = {}) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src; s.crossOrigin = 'anonymous';
    for (const [k, v] of Object.entries(attrs)) s.setAttribute(k, v);
    s.onload = resolve; s.onerror = () => reject(new Error('load failed'));
    document.body.appendChild(s);
  });
}

// Clerk with its UI bundle, loaded only when the sheet opens. A page that already loaded clerk-js without the UI cannot mount a component,
// so in that case the hosted fallback is shown rather than loading Clerk a second time.
async function clerkWithUi() {
  if (window.Clerk && window.Clerk.loaded && !window.__internal_ClerkUICtor) return null;
  if (!window.Clerk) {
    await loadScript('https://clerk.sparkfare.com/npm/@clerk/ui@1/dist/ui.browser.js');
    await loadScript('https://clerk.sparkfare.com/npm/@clerk/clerk-js@6/dist/clerk.browser.js', { 'data-clerk-publishable-key': 'pk_live_Y2xlcmsuc3BhcmtmYXJlLmNvbSQ' });
  }
  if (!window.Clerk.loaded) await window.Clerk.load({ ui: { ClerkUI: window.__internal_ClerkUICtor } });
  return window.Clerk;
}

/** Open the sheet. `afterSignIn(email)` runs once when this tab has a session; the sheet is closed first. */
export async function openKeepSheet(caps = {}, afterSignIn = () => {}, onDismiss = () => {}) {
  const d = document.createElement('dialog');
  d.className = 'rv'; d.id = 'rv';
  d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-labelledby', 'keepH');
  d.innerHTML = keepSheetHTML(caps);
  showSheet(d);
  let signedIn = false;
  // Closed without signing in (Not now, Esc, backdrop): count it once.
  const watch = new MutationObserver(() => { if (!document.body.contains(d)) { watch.disconnect(); if (!signedIn) onDismiss(); } });
  watch.observe(document.body, { childList: true });
  const box = d.querySelector('#keepClerk');
  try {
    const clerk = await clerkWithUi();
    if (!clerk) throw new Error('no ui');
    if (clerk.session && clerk.user) { done(clerk); return; }
    clerk.mountSignIn(box, {
      routing: 'virtual',
      fallbackRedirectUrl: KEEP.returnUrl,
      signUpFallbackRedirectUrl: KEEP.returnUrl,
      appearance: { variables: variablesFrom(getComputedStyle(document.documentElement)), layout: { socialButtonsPlacement: 'top', socialButtonsVariant: 'blockButton' }, elements: { rootBox: 'width: 100%;' } },
    });
    clerk.addListener(({ session }) => { if (session && clerk.user) done(clerk); });
  } catch {
    box.innerHTML = fallbackHTML();
  }
  function done(clerk) {
    const email = clerk.user && clerk.user.primaryEmailAddress && clerk.user.primaryEmailAddress.emailAddress;
    if (!email || signedIn) return;
    signedIn = true;
    const ext = (clerk.user.externalAccounts || []).map((a) => String(a.provider || ''));
    const method = ext.length === 0 ? 'email' : ext.some((p) => p.includes('google')) ? 'google' : 'other'; // a word only, never the account
    setSession(clerk.session);
    setSignedInEmail(email);
    closeRv();
    afterSignIn(email, method);
  }
}
