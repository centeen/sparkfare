// Sign-in on /start (G1, D-194). Clerk's hosted page does the signing in and comes back here; this file only reads the session, with the same
// loader the nav uses (nav-auth.js). Signing in sends nothing to Sparkfare: no subscription, consent or users row, and nothing about the plan.
export const SIGN_IN_URL = 'https://accounts.sparkfare.com/sign-in?redirect_url=' + encodeURIComponent('https://sparkfare.com/start');

// Held in memory only: never part of the saved plan, so a signed-out visitor can never be shown as signed in.
let email = '';
export const signedInEmail = () => email;
export function setSignedInEmail(v) { email = typeof v === 'string' ? v : ''; }

// A fresh token for the one request that needs it; null means the save takes the confirmation path.
let session = null;
export function setSession(s) { session = s || null; }
export async function sessionToken() {
  try { return (session && (await session.getToken())) || null; } catch { return null; }
}

// Clerk is only downloaded when its cookies say a session may exist.
export async function loadSession(afterSignIn, win = typeof window === 'undefined' ? null : window) {
  if (!win || !win.hasClerkSessionHint || !win.hasClerkSessionHint()) return;
  try {
    const clerk = await win.loadClerkLight();
    const found = clerk && clerk.session && clerk.user && clerk.user.primaryEmailAddress;
    if (!found || !found.emailAddress) return;
    session = clerk.session;
    setSignedInEmail(found.emailAddress);
    if (typeof afterSignIn === 'function') afterSignIn();
  } catch { /* blocked or offline: stay signed out */ }
}
