import { S, sh, esc, cap1, trip, petN, wl } from './state.js';
import { MONTHS } from './places.js';
import { looksLikeSecret } from './secret-check.js';

export const SECRET_WARNING = "This looks like it has a code or password in it. Take it out and tell them in person.";

// Send the ask from the visitor's own phone: the share sheet when there is one, otherwise the clipboard. Sparkfare sends nothing.
// Resolves to 'blocked' (looks like a code), 'empty', 'shared', 'cancelled' (they closed the share sheet), 'copied' or 'failed'.
export async function sendAsk(text, nav) {
  const v = String(text || '').trim();
  if (!v) return 'empty';
  if (looksLikeSecret(v)) return 'blocked';
  const n = nav || {};
  if (typeof n.share === 'function') {
    try { await n.share({ text: v }); return 'shared'; } catch (e) { return e && e.name === 'AbortError' ? 'cancelled' : copyAsk(v, n); }
  }
  return copyAsk(v, n);
}

async function copyAsk(v, n) {
  try {
    if (n.clipboard && typeof n.clipboard.writeText === 'function') { await n.clipboard.writeText(v); return 'copied'; }
  } catch (e) { /* fall through */ }
  return 'failed';
}

export function askDraft(id, tone, bk) {
  const t = trip();
  const H0 = String(S.helper[id] || '');
  const rel = /^(your|the|my|our) /i.test(H0);
  const H = H0.replace(/^your /, '');
  const hi = H && !rel ? 'Hi ' + cap1(H) + '!' : 'Hi!';
  const w = wl();
  const lead = "We'll be " + (w ? 'in ' + w : 'away') + (t.leave ? ' from ' + sh(t.leave) + ' to ' + sh(t.back) : S.month != null ? ' in ' + MONTHS[S.month] : ', dates to come') + '.';
  const p = petN();
  const pet = id === 'pet';
  const usual = pet && S.ch.pet === 'usual';
  const b = bk ? " No worries if you can't, just let me know and I'll line up someone else." : '';
  if (pet) {
    if (tone === 'warm') {
      return hi + " Hope you're well. " + lead + ' ' + (usual ? 'Are you free to look after ' + p + ' again?' : 'Would you be up for looking after ' + p + " while we're gone?") + " I'll send you a page with feeding, the vet's number and the little quirks, so it's all in one place. Thank you so much!" + b;
    }
    return hi + ' ' + lead + ' ' + (usual ? 'Are you free to look after ' + p + '?' : 'Could you look after ' + p + '?') + " I'll send you " + p + "'s care notes with everything written down." + b;
  }
  if (tone === 'warm') {
    return hi + " Hope you're well. " + lead + " Would you be able to look in on the house a couple of times while we're gone? I'll send a short page with what to check and who to call. Thank you!" + b;
  }
  return hi + ' ' + lead + " Could you look in on the house a couple of times? I'll send a short page with what to check and who to call." + b;
}

export function askBtn(id) {
  const H0 = String(S.helper[id] || '');
  const H = /^(your|the|my|our) /i.test(H0) ? H0 : cap1(H0);
  return '<button class="sv go3" data-action="ask-sheet" data-id="' + id + '">'
    + (S.asked && S.asked[id] ? '✓ Asked · write again' : 'Write the ask' + (H ? ' for ' + esc(H) : ''))
    + '</button>';
}

export function drawAsk(id) {
  const a = S.askT || { tone: 'short', bk: false };
  const H0 = String(S.helper[id] || (id === 'pet' ? 'your helper' : 'your neighbor'));
  const H = /^(your|the|my|our) /i.test(H0) ? H0 : cap1(H0);
  const txt = askDraft(id, a.tone, a.bk);
  const box = document.querySelector('#rv .rvs');
  if (!box) return;
  box.innerHTML = '<p class="kicker" style="margin:0 0 6px">Ask ' + esc(H) + '</p>'
    + '<h2 id="akH" style="font-size:1.5rem">Here\'s a message you can send</h2>'
    + '<p class="tiny" style="margin:4px 0 10px">Written from your plan. Change anything, then send it from your phone.</p>'
    + '<div class="row" style="margin-bottom:8px">'
    + '<button class="chip" aria-pressed="' + (a.tone === 'short') + '" data-action="ask-tone" data-id="' + id + '" data-tone="short">Short</button>'
    + '<button class="chip" aria-pressed="' + (a.tone === 'warm') + '" data-action="ask-tone" data-id="' + id + '" data-tone="warm">Warmer</button>'
    + '<button class="chip" aria-pressed="' + a.bk + '" data-action="ask-bk" data-id="' + id + '">Give them an easy out</button>'
    + '</div>'
    + '<label class="sr" for="akIn">Your message</label>'
    + '<textarea id="akIn" class="pbin" style="min-height:140px">' + esc(txt) + '</textarea>'
    + '<div class="pbr">'
    + '<button class="link" data-action="copy-ask" data-id="' + id + '">Copy</button>'
    + '<button class="b1" data-action="send-ask" data-id="' + id + '">Send as a text</button>'
    + '</div>'
    + '<p class="fine">Written from your plan. Check it before you send. Sparkfare doesn\'t send it: it goes from your phone. Leave out door and alarm codes.</p>'
    + '<button class="link quiet" data-action="close-rv">Not now</button>';
}
