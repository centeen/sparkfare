import { withRegistryFields, partnersForSurface } from './meters.js';
import { staleLinkForDeal } from './digestArchive.js';
import 'dotenv/config';
import { buildTripTapUrls, ANSWER_LABELS } from './tripSelfReport.js';
import CARE_COPY from '../content/emails/care.json' with { type: 'json' };
import { signPrefsToken } from './postClickEmail.js';
import { lifecycleV2Enabled, pickLifecyclePartner } from './lifecycleV2.js';
import LIFECYCLE_COPY from '../content/emails/lifecycle_v2.json' with { type: 'json' };
import { tripStreamV2Enabled, answerLabels, stageCopy, V2_ANSWER_LABELS } from './tripStream.js';
import TRIP_COPY from '../content/emails/trip_stream.json' with { type: 'json' };
import { formatShortDate, formatLongDate, formatAsOf, buildChecklist, renderV2Html, renderV2Text, isAviasalesLink, signUnsubscribeToken, signReactivateToken, FARES_CHANGE_TEXT } from './postClickEmail.js';
import { isTransactional, postalAddressOf, withPostalAddress, logBlockedNoPostalAddress, BLOCKED_NO_POSTAL_MESSAGE, POSTAL_FOOTER_MARKER } from './emailCompliance.js';
import { EMAIL_FOOTER_LINE, bookingReportedSubject, bookingReportedOpening } from './referralCopy.js';
import { Resend } from 'resend';
import { renderDailyDigest } from './emailTemplates/dailyDigest.js';
import { originCity, escapeHtml, formatAsOf as formatAsOfZoned } from './emailTemplates/helpers.js';
import { nextLongWeekend, formatWindowRange } from './ptoCalendar.js';
import { isPtoOrigin } from './ptoPages.js';
import DESTINATION_BLURBS from '../content/destinations.json' with { type: 'json' };
import { htmlToText } from './htmlToText.js';
import { fareStillShowable, fareNote } from './priceFreshness.js';
import { claimSendSlot, releaseSendSlot, confirmSendSlot, claimBulkFareSlots, releaseBulkSlots } from './sendBudget.js';
import { ORIGIN_TIME_ZONES } from './originZones.js';
import { tagsFor, isStreamPaused } from './emailStreams.js';
import { prefsUrl, withPrefsLink } from './prefs.js';
import FARE_TIPS from '../content/fare_tips.json' with { type: 'json' };
import { EMAIL_LIGHT, EMAIL_NIGHT } from './emailTokens.js';
import WELCOME_COPY from '../content/emails/welcome.json' with { type: 'json' };

function getResendClient(env) {
  const apiKey = env?.RESEND_API_KEY || process.env.RESEND_API_KEY;
  if (!apiKey) {
    return null;
  }

  return new Resend(apiKey);
}

// Workplan Step 100 (2026-09-12): brand styling for transactional emails, values taken directly
// from sparkfare_style_guide.md. Inline styles throughout, not a <style> block -- several major
// email clients (Outlook desktop, some webmail) strip <style> blocks or apply them
// unreliably, so inline is the only styling approach guaranteed to render everywhere. Every
// branded font declares a web-safe fallback so a client that can't load the Google Font still
// gets a reasonable sans-serif/monospace instead of a broken layout.
const EMAIL_COLORS = {
  paper: EMAIL_LIGHT.paper,
  ledger: EMAIL_LIGHT.ink,
  ledgerMuted: EMAIL_LIGHT.ink2,
  line: EMAIL_LIGHT.line,
  card: EMAIL_LIGHT.card,
  // Sage is the action colour (links and buttons); onSage is the text on a Sage fill.
  sage: EMAIL_LIGHT.sage,
  onSage: EMAIL_LIGHT.onSage,
};
// Workplan Step 112 (GTM Plan Update, Phase 18). The system-font names in this stack are for
// clients that strip web fonts entirely (many do) -- '-apple-system'/BlinkMacSystemFont match San
// Francisco on Apple Mail/iOS, 'Segoe UI' matches Outlook/Windows Mail, so a client with no
// Space Grotesk support still gets a real system sans instead of a generic serif default.
const FONT_HEADLINE = "'Space Grotesk', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
const FONT_BODY = "'Inter', Helvetica, Arial, sans-serif";
const FONT_NUMERALS = "'IBM Plex Mono', 'Courier New', monospace";

// Dark-mode equivalents of the Paper/Ledger palette above -- not in sparkfare_style_guide.md
// (a light-only "paper" theme), so these are a reasoned inversion (dark ledger-brown background,
// paper-toned text) rather than a documented brand value. Applied via a <style> block + class
// hooks alongside the inline styles every element already carries, since @media queries can't
// target inline style="" attributes directly -- clients that strip <style> blocks (Outlook
// desktop) just keep rendering the light inline styles, which is a safe, correct fallback, not a
// broken one.
const EMAIL_DARK_COLORS = {
  bg: EMAIL_NIGHT.paper,
  ledger: EMAIL_NIGHT.ink,
  ledgerMuted: EMAIL_NIGHT.ink2,
  line: EMAIL_NIGHT.line,
};

function darkModeStyleTag() {
  return `
    <style>
      @media (prefers-color-scheme: dark) {
        .sf-bg { background: ${EMAIL_DARK_COLORS.bg} !important; }
        .sf-text, .sf-text a { color: ${EMAIL_DARK_COLORS.ledger} !important; }
        .sf-muted, .sf-muted a { color: ${EMAIL_DARK_COLORS.ledgerMuted} !important; }
        .sf-line { border-color: ${EMAIL_DARK_COLORS.line} !important; }
      }
    </style>
  `;
}

function emailShell(bodyHtml) {
  return `
    ${darkModeStyleTag()}
    <div class="sf-bg" style="background:${EMAIL_COLORS.paper};padding:24px 16px;font-family:${FONT_BODY};">
      <div style="max-width:520px;margin:0 auto;">
        <p class="sf-text" style="font-family:${FONT_HEADLINE};font-weight:500;font-size:18px;color:${EMAIL_COLORS.ledger};margin:0 0 20px;">Sparkfare</p>
        ${bodyHtml}
        ${POSTAL_FOOTER_MARKER}
      </div>
    </div>
  `;
}

export const AFFILIATE_DISCLOSURE_TEXT = "Sparkfare may earn a commission if you buy through this link, at no extra cost to you.";


let sendingGuardBlocked = null;
let sendingGuardCheckedAt = null;
export function _resetSendingGuardForTests() { sendingGuardBlocked = null; sendingGuardCheckedAt = null; }

// Bounce/complaint circuit breaker thresholds (Addendum Q, Q4.4, D-049). The point of the breaker is to stop hammering inboxes when list quality has
// genuinely collapsed, not to react to one unlucky address, so a rate only means something once there are enough sends behind it.
//
// - Over the last 7 days, with at least GUARD_MIN_SAMPLE (200) guarded sends behind it, trip on a bounce rate above 5% or a complaint rate above 0.3%.
//   0.3% is the line Gmail/Yahoo enforce against bulk senders (0.1% is their *target*).
// - Below that sample size a percentage is noise (1 bounce in 10 sends reads as 10%) and the breaker NEVER trips. A complaint still suppresses that address
//   (the Resend webhook does it) and reaches the owner as a data alert (src/dataAlerts.js), but no other mail is blocked.
// - Transactional mail (verification, confirmations, the support reply) is never blocked by the breaker, at any volume.
// `sent` is alert_email_sent events, which not every send path logs, so it undercounts real sends; at today's volume that keeps the breaker off, which is
// the intended direction (a false trip stops all mail; a missed trip is caught by the owner alert and the suppression list).
export const SENDING_GUARD = {
  windowDays: 7,
  minSample: 200,
  bounceRate: 0.05,
  complaintRate: 0.003,
  cacheMs: 10 * 60 * 1000,
};

// Pure decision, separate from the D1 read so the thresholds can be tested directly.
export function evaluateSendingGuard({ bounces = 0, complaints = 0, sent = 0 } = {}) {
  const g = SENDING_GUARD;
  if (sent < g.minSample) return { tripped: false, reason: null };
  const bounceRate = bounces / sent;
  const complaintRate = complaints / sent;
  if (bounceRate > g.bounceRate) return { tripped: true, reason: `bounce rate ${(bounceRate * 100).toFixed(2)}% over ${sent} sends` };
  if (complaintRate > g.complaintRate) return { tripped: true, reason: `complaint rate ${(complaintRate * 100).toFixed(2)}% over ${sent} sends` };
  return { tripped: false, reason: null };
}

// Live bounce/complaint status straight from D1, no cache and no side effects. Shared by the cached
// check below and by the daily health monitor, which needs to know when the guard is silently blocking
// every guarded email. Returns null when there is no database; throws if the query fails.
export async function readSendingGuardStatus(env) {
  if (!env?.DB) return null;
  const stats = await env.DB.prepare(`
    SELECT 
      SUM(CASE WHEN event_type = 'email_bounce' THEN 1 ELSE 0 END) as bounces,
      SUM(CASE WHEN event_type = 'email_complaint' THEN 1 ELSE 0 END) as complaints,
      SUM(CASE WHEN event_type = 'alert_email_sent' THEN 1 ELSE 0 END) as sent
    FROM events 
    WHERE ts > datetime('now', '-${SENDING_GUARD.windowDays} days')
  `).first();
  const bounces = stats?.bounces || 0;
  const complaints = stats?.complaints || 0;
  const sent = stats?.sent || 0;
  return { ...evaluateSendingGuard({ bounces, complaints, sent }), bounces, complaints, sent };
}

// Shared by sendEmailWithGuard() and the Sunday newsletter's batch path (which can't go through
// sendEmailWithGuard per recipient). The verdict is cached for SENDING_GUARD.cacheMs, so a trip
// clears on its own once the window improves instead of lasting for the life of the isolate.
async function isSendingGuardTripped(env) {
  const now = Date.now();
  const fresh = sendingGuardCheckedAt !== null && now - sendingGuardCheckedAt < SENDING_GUARD.cacheMs;
  if (!fresh && env?.DB) {
    // Fails open: if the stats query errors (for example the `events` table doesn't exist in this
    // database), the guard can't judge bounce/complaint rates, so it logs and lets the send
    // proceed. Throwing here would silently stop every guarded email, the daily digest included.
    try {
      const verdict = await readSendingGuardStatus(env);
      sendingGuardBlocked = verdict.tripped;
      sendingGuardCheckedAt = now;
      if (verdict.tripped) console.error(`Sending guard tripped: ${verdict.reason}`);
    } catch (error) {
      console.error('Sending guard stats query failed; allowing the send:', error);
    }
  }
  return !!sendingGuardBlocked;
}


// Unsubscribe link for a recipient. When UNSUBSCRIBE_SECRET is set this is the signed-token form: the
// link proves the recipient got the email (a bare ?email= link lets anyone unsubscribe any address),
// and its GET only shows a confirm page, so mail scanners that follow links cannot unsubscribe anyone.
// Without the secret it falls back to the legacy ?email= link so a missing secret never breaks an email.
export async function buildUnsubscribeUrl(env, email) {
  const appUrl = env?.APP_URL || 'https://sparkfare.com';
  const secret = env?.UNSUBSCRIBE_SECRET || null;
  if (secret && email) {
    const token = await signUnsubscribeToken(email, secret);
    return `${appUrl}/api/unsubscribe?token=${encodeURIComponent(token)}`;
  }
  return `${appUrl}/api/unsubscribe?email=${encodeURIComponent(email)}`;
}
async function sendEmailWithGuard(resend, env, options) {
  // F2: neither `events` (shared with T0, see CLAUDE.md's F1 entry) nor `email_suppressions`
  // (T7's own) had a CREATE TABLE IF NOT EXISTS guard anywhere -- and unlike F1's silent
  // analytics gap, this function runs before every one of the ~12 guarded email sends in this
  // file with no try/catch of its own, so a missing table here doesn't degrade gracefully: it
  // throws and blocks the send entirely. If either table was ever missing in production, this
  // could have meant zero outbound email of any kind, not just missing deliverability signals.
  if (env?.DB) {
    await env.DB.prepare(`
      CREATE TABLE IF NOT EXISTS email_suppressions (
        email TEXT PRIMARY KEY,
        reason TEXT,
        created_at TEXT DEFAULT (datetime('now'))
      )
    `).run();
    await env.DB.prepare(`
      CREATE TABLE IF NOT EXISTS events (
        id TEXT PRIMARY KEY,
        event_type TEXT NOT NULL,
        user_id TEXT,
        anon_id TEXT,
        origin TEXT,
        route TEXT,
        partner TEXT,
        sub_id TEXT,
        source TEXT,
        meta TEXT,
        ts TEXT DEFAULT (datetime('now'))
      )
    `).run();
  }

  // Q4: `stream` says what kind of email this is (see src/emailCompliance.js). Transactional mail is exempt from the postal-address rule and from the
  // circuit breaker; everything else, including a call that forgot to say, is held to both.
  const stream = options.stream;
  delete options.stream;
  // Q1: `kind` names which email this is, for the send budget (src/sendBudget.js). A non-transactional send without one is not counted.
  const kind = options.kind;
  delete options.kind;
  const origin = options.budgetOrigin;
  delete options.budgetOrigin;
  // The clock the send budget uses for the recipient's local day. A caller that runs on a given day (the reminder jobs) passes it; otherwise it is now.
  const budgetNow = options.budgetNow;
  delete options.budgetNow;
  const transactional = isTransactional(stream);
  let postalAddress = null;
  if (!transactional) {
    postalAddress = postalAddressOf(env);
    if (!postalAddress) {
      await logBlockedNoPostalAddress(env, stream);
      console.error('EMAIL_POSTAL_ADDRESS is not set. Skipping a non-transactional email.');
      return { error: { message: BLOCKED_NO_POSTAL_MESSAGE } };
    }
  }

  if (!transactional && await isSendingGuardTripped(env)) {
    console.error("Sending guard is active. Skipping email send.");
    return { error: { message: "Sending guard tripped due to high bounce/complaint rates." } };
  }
  // Q8: a stream the guardrails paused (complaints or hard bounces over the limit) sends nothing until the owner resumes it. Transactional is never paused.
  if (!transactional && await isStreamPaused(env, stream)) {
    console.error(`Email stream "${stream}" is paused by the guardrails. Skipping email send.`);
    return { error: { message: `The ${stream} email stream is paused.` } };
  }

  if (env?.DB) {
    const isSuppressed = await env.DB.prepare('SELECT 1 FROM email_suppressions WHERE email = ?').bind(options.to).first();
    if (isSuppressed) {
      console.log(`Skipping email to ${options.to} (suppressed)`);
      return { data: { id: 'suppressed' } };
    }
  }

  const appUrl = env?.APP_URL || 'https://sparkfare.com';
  const unsubscribeUrl = await buildUnsubscribeUrl(env, options.to);
  
  // Q4: the postal address goes in every non-transactional email, whichever template built it.
  // C1.1: every commercial email links to the signed settings page (flag-gated; nothing is added while ENABLE_SIGNED_PREFS is off).
  if (!transactional && (options.html || options.text)) {
    const link = await prefsUrl(env, options.to);
    if (link) { const withLink = withPrefsLink({ html: options.html, text: options.text }, link); options.html = withLink.html; options.text = withLink.text; }
  }
  if (postalAddress && options.html) options.html = withPostalAddress({ html: options.html }, postalAddress).html;
  if (transactional && options.html) options.html = options.html.split(POSTAL_FOOTER_MARKER).join('');

  // Every guarded email gets a plain-text part unless its caller wrote one.
  if (options.html && !options.text) options.text = htmlToText(options.html);
  if (postalAddress && options.text) options.text = withPostalAddress({ text: options.text }, postalAddress).text;

  options.headers = options.headers || {};
  // Q8: every send is tagged with its stream and kind; Resend returns the tags on the delivered, clicked, bounced and complained events.
  if (!options.tags) options.tags = tagsFor(stream, kind);
  // A caller may supply its own (signed-token) unsubscribe headers; otherwise use the legacy link.
  if (!options.headers['List-Unsubscribe']) {
    options.headers['List-Unsubscribe'] = `<${unsubscribeUrl}${unsubscribeUrl.includes('?') ? '&' : '?'}stream=${encodeURIComponent(stream || '')}>`;
    options.headers['List-Unsubscribe-Post'] = 'List-Unsubscribe=One-Click';
  }

  // Q1: the send budget. Claimed last, after every check that can refuse the send, so a suppressed address or a tripped guard never uses up a slot.
  let slot = null;
  if (!transactional && kind) {
    slot = await claimSendSlot(env, { email: options.to, stream, kind, origin, now: budgetNow instanceof Date ? budgetNow : new Date() });
    if (!slot.allow) return { deferred: true, reason: slot.reason, kind, data: null, error: null };
  }
  let sendResult;
  try {
    sendResult = await resend.emails.send(options);
  } catch (error) {
    if (slot?.localDate) await releaseSendSlot(env, { email: options.to, kind: slot.ledgerKind || kind, localDate: slot.localDate });
    throw error;
  }
  if (slot?.localDate) {
    if (sendResult?.error) await releaseSendSlot(env, { email: options.to, kind: slot.ledgerKind || kind, localDate: slot.localDate });
    else await confirmSendSlot(env, { email: options.to, kind: slot.ledgerKind || kind, localDate: slot.localDate });
  }
  return sendResult;
}

/** What a sender returns when the send budget deferred its email: not an error, not sent. Callers treat it as "try again on a later run". */
export function deferredResult(response) {
  return { ok: false, deferred: true, mocked: false, reason: response.reason, kind: response.kind };
}


export function disclosureHtml(textOverride = null) {
  const text = textOverride || AFFILIATE_DISCLOSURE_TEXT;
  return `
    <p style="font-size: 13px; color: ${EMAIL_COLORS.ledgerMuted}; margin: 0 0 24px; padding-bottom: 20px; border-bottom: 1px dashed ${EMAIL_COLORS.line}; font-style: italic;">
      ${text}
    </p>
  `;
}

function paragraphHtml(text) {
  return `<p class="sf-text" style="color:${EMAIL_COLORS.ledger};font-size:15px;line-height:1.6;margin:0 0 16px;">${text}</p>`;
}

function linkHtml(href, text) {
  return `<a href="${href}" style="color:${EMAIL_COLORS.sage};">${text}</a>`;
}

// Workplan Step 106b (roadmap "The Group Travel Multiplier"). Only rendered when passengerCount
// is a real party of more than 1 -- a solo traveler (the common case, and the default whenever
// this preference was never set) gets the plain, unmodified copy each function already had.
export function groupTravelHtml(passengerCount) {
  const n = Number(passengerCount);
  if (!Number.isFinite(n) || n <= 1) return '';
  return paragraphHtml(`You're traveling with ${n - 1} other${n - 1 === 1 ? '' : 's'} — worth covering the whole group, not just yourself: ask your health insurer and home insurer what they cover for all ${n} of you on a long trip.`);
}

// Workplan Step 106b, second half (roadmap "Dynamic Contextual Upsell Injection", scoped down to
// just trip_length -- the roadmap's own destination/international-visa half has no live partner
// to pitch yet, see AWAY_MODE_PARTNERS' Airalo/Holafly notes). Reorders (never removes) a
// partner list so the single most relevant partner for a trip's actual length leads: a short
// "weekend" trip leads with Bounce (luggage storage matters more, mail forwarding barely does for
// 2-3 days); a long trip (11-14 days or 2+ weeks) leads with US Global Mail (the opposite problem
// -- mail piling up for two-plus weeks is the real worry). Middle-length trips (4-6, 7-10) and any
// trip_length this project doesn't recognize get no reordering -- there's no strong enough signal
// either way to justify picking a lead partner for those.
export function prioritizePartners(partners, tripLength, context = null) {
  if (context) return pickLifecyclePartner(partners, { tripLength, ...context });
  const leadSlug = tripLength === 'weekend' ? 'bounce'
    : (tripLength === '11-14' || tripLength === '2+ weeks' || tripLength === '30_plus') ? 'us-global-mail'
    : null;
  if (!leadSlug) return partners;
  const lead = partners.find((partner) => partner.slug === leadSlug);
  if (!lead) return partners;
  return [lead, ...partners.filter((partner) => partner.slug !== leadSlug)];
}

// C1.4 (G116): the one v2 anatomy for every lifecycle email: hidden preheader, a heading and short body, ONE button, at most one
// partner (chosen by trip length, party size and days to departure) with the commission disclosure directly above it, then the footer.
function lifecycleV2Html({ kind, heading, paragraphs = [], buttonLabel, buttonHref, partners = [], appUrl, tripId, partnerId, src, passengerCount, unsubscribeUrl, tripLength, daysUntil = null }) {
  const [partner] = prioritizePartners(partners, tripLength, { passengerCount, daysUntil });
  const preheader = LIFECYCLE_COPY.preheaders[kind] || '';
  const button = `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 20px;"><tr><td style="background:${EMAIL_COLORS.sage};border-radius:6px;"><a href="${buttonHref}" style="display:inline-block;padding:14px 22px;font-size:16px;font-weight:700;color:${EMAIL_COLORS.onSage};text-decoration:none;">${buttonLabel}</a></td></tr></table>`;
  const partnerBlock = partner ? `
    <div class="sf-line" style="border-top:1px solid ${EMAIL_COLORS.line};padding-top:14px;margin:0 0 16px;">
      <p class="sf-muted" style="margin:0 0 6px;color:${EMAIL_COLORS.ledgerMuted};font-size:13px;line-height:1.5;">${AFFILIATE_DISCLOSURE_TEXT}</p>
      ${paragraphHtml(LIFECYCLE_COPY.partner_intro)}
      ${partnersListHtml([partner], { appUrl, tripId, partnerId, src })}
    </div>` : '';
  return emailShell(`
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;font-size:1px;line-height:1px;">${preheader}</div>
    <p class="sf-text" style="font-family:${FONT_HEADLINE};font-weight:500;font-size:20px;line-height:1.3;color:${EMAIL_COLORS.ledger};margin:0 0 12px;">${heading}</p>
    ${paragraphs.map(paragraphHtml).join('')}
    ${groupTravelHtml(passengerCount)}
    ${button}
    ${partnerBlock}
    ${unsubscribeHtml(unsubscribeUrl)}
  `);
}

function partnersListHtml(partners, { appUrl, tripId, partnerId, src } = {}) {
  const items = partners.map((partner) => {
    const href = appUrl ? buildAwayModeLink(appUrl, partner.slug, { tripId, partnerId, src }) : partner.link;
    return `
    <li class="sf-text" style="margin:0 0 10px;color:${EMAIL_COLORS.ledger};font-size:15px;line-height:1.5;">
      <strong>${partner.name}</strong> — <span class="sf-muted" style="color:${EMAIL_COLORS.ledgerMuted};">${partner.blurb}</span> ${linkHtml(href, 'Learn more')}
    </li>
  `;
  }).join('');
  return `<ul style="margin:0 0 16px;padding-left:20px;">${items}</ul>`;
}

function openAppHtml(appUrl) {
  return `<p style="margin:0 0 16px;">${linkHtml(appUrl, 'Open Sparkfare')}</p>`;
}

function unsubscribeHtml(url, label = 'Unsubscribe from Sparkfare emails') {
  return `<p class="sf-line" style="margin:20px 0 0;border-top:1px solid ${EMAIL_COLORS.line};padding-top:16px;"><small class="sf-muted" style="color:${EMAIL_COLORS.ledgerMuted};font-size:12px;">${linkHtml(url, label)}</small></p><p class="sf-muted" style="margin:8px 0 0;color:${EMAIL_COLORS.ledgerMuted};font-size:12px;line-height:1.5;">${EMAIL_FOOTER_LINE}</p>`;
}

// The verification email carries no referral ask (Hub, 2026-10-27): it is transactional, goes to an address that cannot earn a reward
// yet, and a second ask there could change how it is treated as commercial email. The ask lives on the confirmation page and the digest.
export async function sendVerificationEmail({ email, verificationUrl, origin = null }, env = {}) {
  const resend = getResendClient(env);
  if (!resend) {
    return { ok: true, mocked: true, message: 'RESEND_API_KEY not set; email mocked' };
  }

  const response = await sendEmailWithGuard(resend, env, {
    stream: 'transactional',
    from: env.EMAIL_FROM || process.env.EMAIL_FROM || 'Sparkfare <hello@sparkfare.com>',
    to: email,
    // Q5: the new copy ships with the welcome email, behind the same flag (proposed copy, Hub Guard read first).
    subject: welcomeEmailEnabled(env) ? verificationCopy(origin).subject : 'Verify your Sparkfare account',
    html: welcomeEmailEnabled(env)
      ? emailShell(`
      ${paragraphHtml(verificationCopy(origin).body)}
      <p style="margin:0 0 16px;">${linkHtml(verificationUrl, verificationCopy(origin).button)}</p>
    `)
      : emailShell(`
      ${paragraphHtml('Welcome to Sparkfare.')}
      ${paragraphHtml('Verify your email to start receiving fare alerts.')}
      <p style="margin:0 0 16px;">${linkHtml(verificationUrl, 'Verify my email')}</p>
    `),
  });

  if (response.deferred) return deferredResult(response);

  if (response.error) {
    throw new Error(`Resend rejected the send: ${response.error.message || JSON.stringify(response.error)}`);
  }

  // N2 (2026-09-25): this call used to be `logAwayModeEmail(env, { email, partnerId:
  // partner.slug, emailType: 'pre_departure_day_' + daysUntil })` followed by a return including
  // `partner_slug: partner.slug` -- neither `partner` nor `daysUntil` is ever defined in this
  // function's scope (a copy-paste from sendPreDepartureSequenceEmail, the one function where
  // that pattern IS correct -- commit 91038f2, 2026-09-23). This verification email has no
  // partner/affiliate content at all, so `ReferenceError: partner is not defined` threw on every
  // single real (non-mocked) send, right after Resend had already accepted and sent the email --
  // meaning every real signup verification email since 2026-09-23 reported as a failure to its
  // caller despite actually being delivered. Found while investigating N2 (revenue health) and
  // fixed here since it's the same bug repeated across several functions in this file -- see the
  // matching fixes in sendRouteRetrospectiveEmail, sendSunsetEmail, and sendSupportAutoResponder.
  return { ok: true, mocked: false, response };
}

// Away Mode partner links -- only list a partner here once its real, approved affiliate
// link is in hand. A guessed or placeholder URL silently fails to track (same lesson as the
// Aviasales booking links: manually verify before trusting a link format).
//
// `slug` (Workplan Step 113, GTM Plan Update Phase 19) is the /go/:affiliate path segment used
// for privacy-first server-side click attribution -- see buildAwayModeLink() below and the
// GET /go/:affiliate route in src/index.js. It's a stable identifier independent of the partner's
// own URL, so the real affiliate link can change without touching every email template that
// own URL, so the real affiliate link can change without touching every email template that
// links to it.
// `surface` ('away_mode' | 'email' | 'route_page') applies the category placement rule from meters.js; omitted, every
// live partner is returned (callers that are already curated by slug do not need it).
export async function getAwayModePartners(env, { surface = null } = {}) {
  const limit = (list) => (surface ? partnersForSurface(list, surface) : list);
  if (env?.DB) {
    try {
      const { results } = await env.DB.prepare(`SELECT slug, name, category, url_template as link, commission_note as blurb FROM partners WHERE status = 'live'`).all();
      return limit(results.map(withRegistryFields));
    } catch (e) { console.error('Failed to load partners from DB', e); }
  }
  return limit(AWAY_MODE_PARTNERS);
}

export const AWAY_MODE_PARTNERS = [
  {
    slug: 'timekettle',
    meter: 'leave',
    category_slug: 'travel_gear',
    attribution: 'none',
    name: 'Timekettle',
    blurb: 'Translator earbuds for real conversations abroad, from ordering dinner to asking directions.',
    link: 'https://www.awin1.com/cread.php?awinmid=97799&awinaffid=3086775&ued=https%3A%2F%2Ftimekettle.co',
  },
  {
    slug: 'parking-access',
    meter: 'leave',
    category_slug: 'parking',
    attribution: 'none',
    name: 'Parking Access',
    blurb: 'Compare airport parking before you go and skip the gate-price surprise when you\'re heading out.',
    link: 'https://parkingaccess.com/?rfid=UoznfWZeo8',
  },
  {
    slug: 'airhelp',
    meter: 'leave',
    category_slug: 'flight_compensation',
    attribution: 'none',
    name: 'AirHelp',
    blurb: 'Flight delay, cancellation, and overbooking compensation — they handle the airline claim so you don\'t have to.',
    link: 'https://airhelp.tpo.lu/znw4dRjM',
  },
  {
    slug: 'yesim',
    meter: 'leave',
    category_slug: 'esim',
    attribution: 'none',
    name: 'Yesim',
    blurb: 'An eSIM for wherever you\'re landing. Data from the moment you land, on a supported network, no local SIM card hunt.',
    link: 'https://yesim.tpo.lu/DaBlyOCx',
  },
  {
    // Approved via Partnerize 2026-09-18, per user directly. Eighth real, live Away Mode partner.
    // FinTech / multi-currency spending without foreign transaction fees.
    slug: 'wise',
    meter: 'leave',
    category_slug: 'currency',
    attribution: 'none',
    name: 'Wise',
    blurb: 'Hold and spend in local currencies with no foreign transaction fees — real exchange rates wherever you travel.',
    link: 'https://wise.prf.hn/click/camref:1011l5R5kP',
  },
  {
    slug: 'us-global-mail',
    meter: 'leave',
    category_slug: 'mail',
    attribution: 'none',
    name: 'US Global Mail',
    blurb: 'A virtual mailbox that opens, scans, and forwards your physical mail — so nothing piles up at home while you\'re away.',
    link: 'https://www.usglobalmail.com/?via=coby',
  },
  {
    slug: 'nordvpn',
    meter: 'leave',
    category_slug: 'vpn',
    attribution: 'none',
    name: 'NordVPN',
    blurb: 'Keep your data off public airport and hotel Wi-Fi — set it up before you leave, not once you\'re already connected.',
    link: 'https://go.nordvpn.net/aff_c?aff_id=2495&offer_id=314&url_id=7264',
  },
  {
    slug: 'bounce',
    meter: 'leave',
    category_slug: 'luggage_storage',
    attribution: 'none',
    name: 'Bounce',
    blurb: 'Luggage storage by the hour, wherever you land — no need to kill time dragging a bag around.',
    link: 'https://go.bounce.com/SPARKFARE96253961631',
  },
  {
    // Workplan Step 73 (language learning -- replaces Babbel, per user 2026-09-16).
    // Approved via CJ 2026-09-16; first Content/upsell partner wired live. Pre-trip language
    // prep is a genuine Away Mode use case (know a few phrases before you land) without
    // overlapping any of the existing logistics/insurance/connectivity partners.
    slug: 'rocket-languages',
    meter: 'leave',
    category_slug: 'language',
    attribution: 'none',
    name: 'Rocket Languages',
    blurb: 'Learn the language before you land — interactive courses built for real conversation, not just vocabulary lists.',
    link: 'https://www.rocketlanguages.com/?ref=cj&cjevent=7755712',
  },
  {
    // N1 ("Complete the trip"), flipped live 2026-09-25 with real tracking links supplied
    // directly by Coby -- see migrations/0010_complete_trip_partners_live.sql. Activities/
    // tickets, distinct from the existing leaving-home-logistics partners above.
    slug: 'tiqets',
    meter: 'leave',
    category_slug: 'activities',
    attribution: 'none',
    name: 'Tiqets',
    blurb: 'Skip-the-line tickets and tours at your destination, sorted before you land.',
    link: 'https://tiqets.tpo.lu/p0pwNloI',
  },
  {
    slug: 'gocity',
    meter: 'leave',
    category_slug: 'city_pass',
    attribution: 'none',
    name: 'GoCity',
    blurb: 'One pass, several attractions — worth it if you\'re packing a lot into one city.',
    link: 'https://gocity.tpo.lu/n8KrVAZY',
  },
  {
    slug: 'qeeq',
    meter: 'leave',
    category_slug: 'car_rental',
    attribution: 'none',
    name: 'QEEQ',
    blurb: 'Car rental comparison at your destination, so you\'re not negotiating at the counter.',
    link: 'https://qeeq.tpo.lu/UjZTOlwU',
  },
  {
    slug: 'welcome-pickups',
    meter: 'leave',
    category_slug: 'transfers',
    attribution: 'none',
    name: 'Welcome Pickups',
    blurb: 'A driver waiting at arrivals with your name on a sign — set up ahead, fixed price.',
    link: 'https://tpo.lu/kuJ7K9NS',
  },
  // Airalo (eSIM connectivity): Impact.com application declined 2026-09-11 -- a soft decline,
  // not permanent (they invited reapplying once there's more traffic/content). Add its tracking
  // link here only if a future application is actually approved.
  // Holafly (eSIM connectivity): was the chosen Airalo replacement as of 2026-09-11, but Yesim
  // (above) is now the primary eSIM partner as of 2026-09-13, per the user directly -- Holafly is
  // the designated fallback if Yesim's coverage or terms don't work out, not dropped entirely.
  // Its application was still PENDING as of this date. Add its tracking link here only once
  // actually approved, and only if Yesim needs a genuine fallback -- do not guess a link.
];

// Workplan Step 113. Builds a /out/:partner link instead of linking straight to a partner's raw
// URL, so the real click (not just "an email was sent") gets logged server-side before the
// redirect. tripId/partnerId are optional -- away-mode.html's anonymous, no-session page omits
// both and still gets a valid (if less specific) click record.

export function buildAwayModeLink(appUrl, slug, { tripId, partnerId, iata, src } = {}) {
  const params = new URLSearchParams();
  if (tripId) params.set('trip_id', tripId);
  if (partnerId) params.set('partner_id', partnerId);
  if (iata) params.set('iata', iata);
  if (src) params.set('src', src);
  const query = params.toString();
  return `${appUrl}/out/${slug}${query ? `?${query}` : ''}`;
}


// Records which publisher (if any) referred the recipient, for internal revenue-share
// accounting. This does NOT modify the actual outbound affiliate URLs above -- SafetyWing,
// Bounce, and US Global Mail's links are Coby's own personal referral links, not sub-ID-capable
// through a network, so an arbitrary partner_id query param would just be silently ignored by
// them (see workplan Step 91's own open dependency note). This log is Sparkfare's own separate
// record of "this send is attributable to partner X", used to manually reconcile what Sparkfare
// owes a publisher out of its own affiliate earnings -- a different, internal accounting
// question from what the affiliate networks themselves track.
async function logAwayModeEmail(env, { email, partnerId, emailType }) {
  if (!env?.DB) return;
  try {
    await env.DB.prepare(`
      CREATE TABLE IF NOT EXISTS away_mode_email_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT NOT NULL,
        partner_id TEXT,
        email_type TEXT NOT NULL,
        sent_at TEXT DEFAULT (datetime('now'))
      )
    `).run();
    await env.DB.prepare(`
      INSERT INTO away_mode_email_log (email, partner_id, email_type) VALUES (?, ?, ?)
    `).bind(email, partnerId || null, emailType).run();
  } catch (error) {
    console.error('Away Mode email log write failed:', error);
  }
}

// Phase A honesty fix (2026-10-04). A "Book this fare" click is not a booking: the traveller has
// been sent to the booking site, and nothing here confirms they finished. The copy and subject
// below therefore never state or imply a completed booking.
export const FOLLOW_UP_DISCLOSURE_TEXT = 'Sparkfare may earn a commission if you buy through the links in this email, at no extra cost to you.';

export { formatShortDate };

// Q4.2 (D-049): no departure date in a subject (it shows on a lock screen); the date stays in the body. `departure_at` is kept as a parameter so callers do not change.
export function followUpSubject(destination, _departure_at) {
  return `${destination}: your pre-flight checklist`;
}

export function followUpIntro(destination, departure_at) {
  const when = formatShortDate(departure_at);
  return `You were looking at ${destination}${when ? ` on ${when}` : ''}. If you haven't bought your fare yet, your trip is saved in My Trips. Here's what else is worth handling before you go:`;
}

// One row per follow-up send (T0 events table). Not logged for a suppressed send, which never left.
async function logChecklistEmailSent(env, { tripId, variant, itemKeys, days }) {
  if (!env?.DB) return;
  try {
    await env.DB.prepare(`
      INSERT INTO events (id, event_type, sub_id, source, meta)
      VALUES (lower(hex(randomblob(16))), 'checklist_email_sent', ?, ?, ?)
    `).bind(tripId || null, 'email_followup', JSON.stringify({ variant, items: itemKeys, days_to_departure: days })).run();
  } catch (error) {
    console.error('checklist_email_sent log failed:', error);
  }
}

function daysToDepartureOf(departure_at, now) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(departure_at || ''));
  if (!m) return null;
  return Math.floor((Date.UTC(+m[1], +m[2] - 1, +m[3]) - Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())) / 86400000);
}

// C1.2: "Got your ticket?" with three one-tap answers. Empty strings unless ENABLE_TRIP_STREAM_V2 is on (it needs the self-report taps).
export async function gotYourTicketBlocks(env, tripId, appUrl) {
  const none = { html: '', text: '', paragraph: '' };
  if (!tripStreamV2Enabled(env)) return none;
  const urls = await buildTripTapUrls(env, tripId, appUrl);
  if (!urls) return none;
  const q = TRIP_COPY.got_your_ticket;
  const answers = Object.keys(V2_ANSWER_LABELS);
  const links = answers.map((a) => `<a href="${urls[a]}" rel="noopener noreferrer" style="color:${EMAIL_COLORS.sage};font-weight:700;">${V2_ANSWER_LABELS[a]}</a>`).join(' &middot; ');
  const html = `<tr><td style="padding:0 4px;"><div style="font-size:17px;line-height:24px;font-weight:500;color:${EMAIL_COLORS.ledger};">${q.question}</div><div style="font-size:15px;line-height:24px;margin-top:6px;">${links}</div><div style="font-size:14px;line-height:20px;color:${EMAIL_COLORS.ledgerMuted};margin-top:4px;">${q.note}</div></td></tr><tr><td style="height:16px;font-size:0;">&nbsp;</td></tr>`;
  const text = [q.question, ...answers.map((a) => `${V2_ANSWER_LABELS[a]}: ${urls[a]}`), q.note].join('\n');
  const paragraph = paragraphHtml(`<strong>${q.question}</strong> ${links}. ${q.note}`);
  return { html, text, paragraph };
}

export async function sendAwayModeFollowUpEmail({ email, destination, departure_at, return_at, origin_iata, price_at_click, booking_link, partner_id, trip_id, trip_length, passenger_count }, env = {}) {
  const resend = getResendClient(env);
  if (!resend) {
    return { ok: true, mocked: true, message: 'RESEND_API_KEY not set; away mode email mocked' };
  }

  const appUrl = env.APP_URL || process.env.APP_URL || 'https://sparkfare.com';
  const unsubscribeUrl = await buildUnsubscribeUrl(env, email);
  const activePartners = await getAwayModePartners(env, { surface: 'email' });
  const from = env.EMAIL_FROM || process.env.EMAIL_FROM || 'Sparkfare <hello@sparkfare.com>';
  const now = new Date();

  // v2 (flagged). If anything it needs is missing we send v1 rather than a half-built email:
  // no postal address, no signing secret, or no usable booking link.
  if (env.ENABLE_EMAIL_CHECKLIST_V2 === 'true') {
    const postalAddress = env.EMAIL_POSTAL_ADDRESS || process.env.EMAIL_POSTAL_ADDRESS || null;
    const secret = env.UNSUBSCRIBE_SECRET || null;
    if (!postalAddress || !secret || !isAviasalesLink(booking_link)) {
      console.warn('Checklist v2 requested but a prerequisite is missing (postal address, UNSUBSCRIBE_SECRET or booking link); sending v1.');
    } else {
      const trip = { destination, origin_iata, departure_at, return_at, price_at_click };
      const items = buildChecklist(trip, activePartners, now);
      const token = await signUnsubscribeToken(email, secret);
      const signedUnsub = `${appUrl}/api/unsubscribe?token=${encodeURIComponent(token)}`;
      const tickets = await gotYourTicketBlocks(env, trip_id, appUrl);
      const view = { trip, items, appUrl, tripId: trip_id, bookingLink: booking_link, postalAddress, unsubscribeUrl: signedUnsub, clickedDate: formatShortDate(now.toISOString()), ticketHtml: tickets.html, ticketText: tickets.text };
      const response = await sendEmailWithGuard(resend, env, {
        stream: 'trip',
        kind: 'checklist',
        from,
        to: email,
        subject: followUpSubject(destination, departure_at),
        html: renderV2Html(view),
        text: renderV2Text(view),
        headers: { 'List-Unsubscribe': `<${signedUnsub}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
      });
      if (response.deferred) return deferredResult(response);
      if (response.error) {
        throw new Error(`Resend rejected the send: ${response.error.message || JSON.stringify(response.error)}`);
      }
      if (response.data?.id !== 'suppressed') {
        await logAwayModeEmail(env, { email, partnerId: partner_id, emailType: 'follow_up' });
        await logChecklistEmailSent(env, { tripId: trip_id, variant: 'v2', itemKeys: items.map((i) => i.item_key), days: daysToDepartureOf(departure_at, now) });
      }
      return { ok: true, mocked: false, response };
    }
  }

  const partners = prioritizePartners(activePartners, trip_length);
  const ticketsV1 = await gotYourTicketBlocks(env, trip_id, appUrl);
  const response = await sendEmailWithGuard(resend, env, {
    stream: 'trip',
    kind: 'checklist',
    from,
    to: email,
    subject: followUpSubject(destination, departure_at),
    html: emailShell(`
      ${disclosureHtml(FOLLOW_UP_DISCLOSURE_TEXT)}
      ${paragraphHtml(followUpIntro(destination, departure_at))}
      ${groupTravelHtml(passenger_count)}
      ${ticketsV1.paragraph}
      ${partnersListHtml(partners, { appUrl, tripId: trip_id, partnerId: partner_id, src: 'email_followup' })}
      ${openAppHtml(appUrl)}
      ${unsubscribeHtml(unsubscribeUrl)}
    `),
  });
  if (response.deferred) return deferredResult(response);
  if (response.error) {
    throw new Error(`Resend rejected the send: ${response.error.message || JSON.stringify(response.error)}`);
  }
  if (response.data?.id !== 'suppressed') {
    await logAwayModeEmail(env, { email, partnerId: partner_id, emailType: 'follow_up' });
    await logChecklistEmailSent(env, { tripId: trip_id, variant: 'v1_fixed', itemKeys: partners.map((p) => p.slug), days: daysToDepartureOf(departure_at, now) });
  }
  return { ok: true, mocked: false, response };
}

// Workplan Step 110 (GTM Plan Update, Phase 18 -- "The Stress Valve"), resolved 2026-09-13 per
// the user directly: this is a NEW, additional touchpoint, not a replacement of
// sendAwayModeFollowUpEmail's existing immediate-send behavior (Step 52/54, CONFIRMED live). It
// fires separately, 2 days after a trip click (see sendStressValveAlerts in src/index.js for the
// scheduled lookup), and is deliberately curated to just 2 partners rather than the full
// AWAY_MODE_PARTNERS list -- the source doc's own framing ("the stress valve") is specifically
// about the two logistics worries (health coverage, mail piling up) that are still unresolved a
// couple of days after booking, not a repeat of the full checklist already shown immediately.
const STRESS_VALVE_PARTNER_SLUGS = ['us-global-mail'];

export async function sendStressValveEmail({ email, destination, departure_at, partner_id, trip_id, trip_length, passenger_count }, env = {}) {
  const resend = getResendClient(env);
  if (!resend) {
    return { ok: true, mocked: true, message: 'RESEND_API_KEY not set; stress-valve email mocked' };
  }

  const appUrl = env.APP_URL || process.env.APP_URL || 'https://sparkfare.com';
  const unsubscribeUrl = await buildUnsubscribeUrl(env, email);
  const departureDate = formatLongDate(departure_at);
  const activePartners = await getAwayModePartners(env, { surface: 'email' });
  const partners = prioritizePartners(
    activePartners.filter((partner) => STRESS_VALVE_PARTNER_SLUGS.includes(partner.slug)),
    trip_length
  );
  // Away Move 2: one-tap "did this trip happen?" links. Null (no block at all) unless ENABLE_TRIP_SELF_REPORT is on,
  // the signing secret exists and there is a trip id.
  const tapUrls = await buildTripTapUrls(env, trip_id, appUrl);

  const response = await sendEmailWithGuard(resend, env, {
    stream: 'trip',
    kind: 'stress_valve',
    from: env.EMAIL_FROM || process.env.EMAIL_FROM || 'Sparkfare <hello@sparkfare.com>',
    to: email,
    // No count in the subject: this goes out 2 to 4 days after the click (STRESS_VALVE_MIN_DAYS / MAX_DAYS), so
    // "Two days in" was sometimes wrong.
    subject: `Is ${destination} actually handled?`,
    html: lifecycleV2Enabled(env) ? lifecycleV2Html({ kind: 'stress_valve', heading: `Is ${destination} actually handled?`, paragraphs: [`If you've bought your fare, pick when each job gets done. When you set your out-of-office, tell whoever has a key. When you pack your bag, sort the mail.`, `Your trip to ${destination}${departureDate ? ` on ${departureDate}` : ''} was on your radar.`, ...(tapUrls ? [`Did this trip happen? ${Object.keys(V2_ANSWER_LABELS).map((a) => `<a href="${tapUrls[a]}" rel="noopener noreferrer" style="color:${EMAIL_COLORS.sage};">${answerLabels(env, ANSWER_LABELS)[a]}</a>`).join(' / ')}. One tap, so we only send what's useful.`] : [])], buttonLabel: LIFECYCLE_COPY.buttons.checklist, buttonHref: `${appUrl}/away-mode`, partners: activePartners.filter((partner) => STRESS_VALVE_PARTNER_SLUGS.includes(partner.slug)), appUrl, tripId: trip_id, partnerId: partner_id, src: 'email_stress', passengerCount: passenger_count, unsubscribeUrl, tripLength: trip_length }) : emailShell(`
      ${disclosureHtml()}
      ${paragraphHtml(`If you've bought your fare, pick when each job gets done. When you set your out-of-office, tell whoever has a key. When you pack your bag, sort the mail.`)}
      ${paragraphHtml(`Your trip to ${destination}${departureDate ? ` on ${departureDate}` : ''} was on your radar. One thing is easier to sort now than in a scramble later:`)}
      ${groupTravelHtml(passenger_count)}
      ${tapUrls ? paragraphHtml(`Did this trip happen? ${['booked', 'not_yet', 'not_going'].map((a) => `<a href="${tapUrls[a]}" rel="noopener noreferrer" style="color:${EMAIL_COLORS.sage};">${answerLabels(env, ANSWER_LABELS)[a]}</a>`).join(' / ')}. One tap, so we only send what's useful.`) : ''}
      ${partnersListHtml(partners, { appUrl, tripId: trip_id, partnerId: partner_id, src: 'email_stress' })}
      ${openAppHtml(appUrl)}
      ${unsubscribeHtml(unsubscribeUrl)}
    `),
  });

  if (response.deferred) return deferredResult(response);

  if (response.error) {
    throw new Error(`Resend rejected the send: ${response.error.message || JSON.stringify(response.error)}`);
  }

  await logAwayModeEmail(env, { email, partnerId: partner_id, emailType: 'stress_valve' });

  return { ok: true, mocked: false, response };
}

// Workplan Step 111 (GTM Plan Update, Phase 18 -- "The Departure Briefing"), refined 2026-09-13
// by sparkfare_launch_plan.md: an ADDITION alongside the existing Day-3 sendDepartingSoonEmail
// (Step 68, CONFIRMED live), not a change to DEPARTING_SOON_WINDOW_DAYS. Fires exactly 7 days
// before departure (see sendDepartureBriefingAlerts in src/index.js), curated to the 3 partners
// most relevant that close to a trip (connectivity, luggage, delay/cancellation coverage) rather
// than the full list.
const DEPARTURE_BRIEFING_PARTNER_SLUGS = ['yesim', 'bounce', 'airhelp'];

export async function sendDepartureBriefingEmail({ email, destination, departure_at, partner_id, trip_id, trip_length, passenger_count }, env = {}) {
  const resend = getResendClient(env);
  if (!resend) {
    return { ok: true, mocked: true, message: 'RESEND_API_KEY not set; departure-briefing email mocked' };
  }

  const appUrl = env.APP_URL || process.env.APP_URL || 'https://sparkfare.com';
  const unsubscribeUrl = await buildUnsubscribeUrl(env, email);
  const departureDate = formatLongDate(departure_at);
  const activePartners = await getAwayModePartners(env, { surface: 'email' });
  const partners = prioritizePartners(
    activePartners.filter((partner) => DEPARTURE_BRIEFING_PARTNER_SLUGS.includes(partner.slug)),
    trip_length
  );

  const response = await sendEmailWithGuard(resend, env, {
    stream: 'trip',
    kind: 'briefing',
    from: env.EMAIL_FROM || process.env.EMAIL_FROM || 'Sparkfare <hello@sparkfare.com>',
    to: email,
    subject: `${destination}: three cues to set`, // Q4.2 (Guard read: no "now"): no relative timing of the reader's own departure in a subject
    html: lifecycleV2Enabled(env) ? lifecycleV2Html({ kind: 'briefing', heading: `${destination}: three cues to set`, paragraphs: [`${destination}${departureDate ? ` (${departureDate})` : ''} is one week out. Three cues worth setting now: when you pack, water the plants and set the mail hold. When you charge your phone the night before, check the water shutoff and the thermostat. When you lock the door, text the person checking in.`], buttonLabel: LIFECYCLE_COPY.buttons.checklist, buttonHref: `${appUrl}/away-mode`, partners: activePartners.filter((partner) => DEPARTURE_BRIEFING_PARTNER_SLUGS.includes(partner.slug)), appUrl, tripId: trip_id, partnerId: partner_id, src: 'email_briefing', passengerCount: passenger_count, unsubscribeUrl, tripLength: trip_length, daysUntil: 7 }) : emailShell(`
      ${disclosureHtml()}
      ${paragraphHtml(`${destination}${departureDate ? ` (${departureDate})` : ''} is one week out. Three cues worth setting now: when you pack, water the plants and set the mail hold. When you charge your phone the night before, check the water shutoff and the thermostat. When you lock the door, text the person checking in.`)}
      ${paragraphHtml(`And for the trip itself:`)}
      ${groupTravelHtml(passenger_count)}
      ${partnersListHtml(partners, { appUrl, tripId: trip_id, partnerId: partner_id, src: 'email_briefing' })}
      ${openAppHtml(appUrl)}
      ${unsubscribeHtml(unsubscribeUrl)}
    `),
  });

  if (response.deferred) return deferredResult(response);

  if (response.error) {
    throw new Error(`Resend rejected the send: ${response.error.message || JSON.stringify(response.error)}`);
  }

  await logAwayModeEmail(env, { email, partnerId: partner_id, emailType: 'departure_briefing' });

  return { ok: true, mocked: false, response };
}

// Workplan Step 114 (GTM Plan Update, Phase 19 -- "Route Retrospective"). Fires once per trip,
// ~2 days after its return_at, comparing the price the user clicked through at against that
// route's current 30-day median -- a re-engagement hook, not an action item, so there's
// no partner list or disclosure-before-links concern here (no affiliate link in this email at
// all). pctDiff > 0 means the locked price was cheaper than today's median (a "nice call" framing);
// pctDiff <= 0 means prices have since dropped below what was paid.
export async function sendRouteRetrospectiveEmail({ email, origin, destination, lockedPrice, currentMedian, pctDiff }, env = {}) {
  const resend = getResendClient(env);
  if (!resend) {
    return { ok: true, mocked: true, message: 'RESEND_API_KEY not set; route retrospective email mocked' };
  }

  const appUrl = env.APP_URL || process.env.APP_URL || 'https://sparkfare.com';
  const unsubscribeUrl = await buildUnsubscribeUrl(env, email);
  const lockedHtml = `<span style="font-family:${FONT_NUMERALS};">$${Number(lockedPrice).toLocaleString('en-US')}</span>`;
  const currentHtml = `<span style="font-family:${FONT_NUMERALS};">$${Number(currentMedian).toLocaleString('en-US')}</span>`;
  const pctLabel = `${Math.abs(Math.round(pctDiff * 100))}%`;
  const verdict = pctDiff > 0
    ? `The fare you clicked through at was ${lockedHtml}, ${pctLabel} below today's 30-day median of ${currentHtml}.`
    : `The fare you clicked through at was ${lockedHtml}. Today's 30-day median for that route is ${currentHtml}, ${pctLabel} lower — worth knowing for next time.`;

  const response = await sendEmailWithGuard(resend, env, {
    stream: 'trip',
    kind: 'retrospective',
    from: env.EMAIL_FROM || process.env.EMAIL_FROM || 'Sparkfare <hello@sparkfare.com>',
    to: email,
    subject: `How your ${destination} fare held up`,
    html: emailShell(`
      ${paragraphHtml(`Hope ${destination} was worth the trip. A quick look back at ${origin} → ${destination}:`)}
      ${paragraphHtml(verdict)}
      ${openAppHtml(appUrl)}
      ${unsubscribeHtml(unsubscribeUrl)}
    `),
  });

  if (response.deferred) return deferredResult(response);

  if (response.error) {
    throw new Error(`Resend rejected the send: ${response.error.message || JSON.stringify(response.error)}`);
  }

  // N2: this email has no partner/affiliate content at all (its own doc comment: "No affiliate
  // links or disclosure in this email -- it's a pure re-engagement/trust-building send"), so the
  // `partner.slug`/`daysUntil` references a stray copy-paste left here (commit 91038f2,
  // 2026-09-23) always threw a ReferenceError, after the real email had already sent. See the
  // matching fix note in sendVerificationEmail above for the full story.
  return { ok: true, mocked: false, response };
}

export async function sendBookingConfirmedEmail({ email, destination, partner_id, trip_id, trip_length, passenger_count }, env = {}) {
  const resend = getResendClient(env);
  if (!resend) {
    return { ok: true, mocked: true, message: 'RESEND_API_KEY not set; booking-confirmed email mocked' };
  }

  const appUrl = env.APP_URL || process.env.APP_URL || 'https://sparkfare.com';
  const unsubscribeUrl = await buildUnsubscribeUrl(env, email);
  const activePartners = await getAwayModePartners(env, { surface: 'email' });
  const partners = prioritizePartners(activePartners, trip_length);

  const response = await sendEmailWithGuard(resend, env, {
    stream: 'trip',
    kind: 'purchase_reported',
    from: env.EMAIL_FROM || process.env.EMAIL_FROM || 'Sparkfare <hello@sparkfare.com>',
    to: email,
    subject: bookingReportedSubject(destination, 'Aviasales'),
    html: lifecycleV2Enabled(env) ? lifecycleV2Html({ kind: 'purchase_reported', heading: bookingReportedSubject(destination, 'Aviasales'), paragraphs: [bookingReportedOpening('Aviasales')], buttonLabel: LIFECYCLE_COPY.buttons.trip, buttonHref: `${appUrl}/trips`, partners: activePartners, appUrl, tripId: trip_id, partnerId: partner_id, src: 'email_booked', passengerCount: passenger_count, unsubscribeUrl, tripLength: trip_length }) : emailShell(`
      ${paragraphHtml(bookingReportedOpening('Aviasales'))}
      ${disclosureHtml()}
      ${paragraphHtml('Still time to handle the rest before you go:')}
      ${groupTravelHtml(passenger_count)}
      ${partnersListHtml(partners, { appUrl, tripId: trip_id, partnerId: partner_id, src: 'email_booked' })}
      ${openAppHtml(appUrl)}
      ${unsubscribeHtml(unsubscribeUrl)}
    `),
  });

  if (response.deferred) return deferredResult(response);

  if (response.error) {
    throw new Error(`Resend rejected the send: ${response.error.message || JSON.stringify(response.error)}`);
  }

  await logAwayModeEmail(env, { email, partnerId: partner_id, emailType: 'booking_confirmed' });

  return { ok: true, mocked: false, response };
}

// Workplan Step 68. Distinct from the immediate post-click follow-up above (sendAwayMode
// FollowUpEmail) -- this fires close to the actual departure date, as a last-chance nudge for
// anything not yet handled, not right after booking. daysUntil is computed by the caller (see
// sendDepartingSoonAlerts in src/index.js) from the trip's real departure_at, not hardcoded,
// since the caller's query window can catch a trip anywhere from 0-3 days out depending on when
// the daily Cron first sees it.
export async function sendDepartingSoonEmail({ email, destination, departure_at, daysUntil, partner_id, trip_id, trip_length, passenger_count }, env = {}) {
  const resend = getResendClient(env);
  if (!resend) {
    return { ok: true, mocked: true, message: 'RESEND_API_KEY not set; departing-soon email mocked' };
  }

  const appUrl = env.APP_URL || process.env.APP_URL || 'https://sparkfare.com';
  const unsubscribeUrl = await buildUnsubscribeUrl(env, email);
  const departureDate = formatLongDate(departure_at);
  const timing = daysUntil <= 0 ? 'today' : daysUntil === 1 ? 'tomorrow' : `in ${daysUntil} days`;
  const activePartners = await getAwayModePartners(env, { surface: 'email' });
  const partners = prioritizePartners(activePartners, trip_length);

  const response = await sendEmailWithGuard(resend, env, {
    stream: 'trip',
    kind: 'departing_soon',
    from: env.EMAIL_FROM || process.env.EMAIL_FROM || 'Sparkfare <hello@sparkfare.com>',
    to: email,
    subject: `Your ${destination} checklist`, // Q4.2: no relative timing of the reader's own departure in a subject
    html: lifecycleV2Enabled(env) ? lifecycleV2Html({ kind: 'departing_soon', heading: `Your ${destination} checklist`, paragraphs: [`Your trip to ${destination}${departureDate ? ` (${departureDate})` : ''} departs ${timing}. Last pass: home (water, mail, who has a key), pets or plants, phone and data. Anything still open, do it at your next cue, then you're done.`], buttonLabel: LIFECYCLE_COPY.buttons.checklist, buttonHref: `${appUrl}/away-mode`, partners: activePartners, appUrl, tripId: trip_id, partnerId: partner_id, src: 'email_departing', passengerCount: passenger_count, unsubscribeUrl, tripLength: trip_length, daysUntil }) : emailShell(`
      ${disclosureHtml()}
      ${paragraphHtml(`Your trip to ${destination}${departureDate ? ` (${departureDate})` : ''} departs ${timing}. Last pass: home (water, mail, who has a key), pets or plants, phone and data. Anything still open, do it at your next cue, then you're done.`)}
      ${paragraphHtml(`If any of it needs a hand:`)}
      ${groupTravelHtml(passenger_count)}
      ${partnersListHtml(partners, { appUrl, tripId: trip_id, partnerId: partner_id, src: 'email_departing' })}
      ${openAppHtml(appUrl)}
      ${unsubscribeHtml(unsubscribeUrl)}
    `),
  });

  if (response.deferred) return deferredResult(response);

  if (response.error) {
    throw new Error(`Resend rejected the send: ${response.error.message || JSON.stringify(response.error)}`);
  }

  await logAwayModeEmail(env, { email, partnerId: partner_id, emailType: 'departing_soon' });

  return { ok: true, mocked: false, response };
}

// Workplan Step 126 (Business Plan V2.0, Module A -- the 45-day sunset policy). Sent once, the
// same moment a user's is_subscribed flag flips to 0 for inactivity (see the pruning check in
// sendDailyAlerts). The body started as the copy in sparkfare_project_updates.md and was reworded 2026-10-11 so it
// states what is measured (no opened emails in 45 days) and that open tracking can be wrong.
// Deliberately includes both a reactivation link (the primary CTA) and the standard unsubscribe
// footer -- someone who doesn't want to reactivate should still be able to opt out completely,
// same "make leaving easy" discipline as every other email's unsubscribe link.
export async function sendSunsetEmail({ email }, env = {}) {
  const resend = getResendClient(env);
  if (!resend) {
    return { ok: true, mocked: true, message: 'RESEND_API_KEY not set; sunset email mocked' };
  }

  const appUrl = env.APP_URL || process.env.APP_URL || 'https://sparkfare.com';
  // A signed, reactivate-only token: a bare ?email= link would let any mail scanner (or anyone) switch an
  // address back on. Without the secret there is no safe one-click link, so point at preferences instead.
  const reactivateUrl = env.UNSUBSCRIBE_SECRET
    ? `${appUrl}/api/reactivate?token=${encodeURIComponent(await signReactivateToken(email, env.UNSUBSCRIBE_SECRET))}`
    : `${appUrl}/account`;
  const unsubscribeUrl = await buildUnsubscribeUrl(env, email);

  const response = await sendEmailWithGuard(resend, env, {
    stream: 'care',
    kind: 'sunset',
    from: env.EMAIL_FROM || process.env.EMAIL_FROM || 'Sparkfare <hello@sparkfare.com>',
    to: email,
    // Guard read 2026-10-29, condition 19: no click can be recorded until Resend click tracking is on, so the email claims only the open check. The pause rule still
    // also needs no click in 90 days and a 90-day-old account. When email.clicked events are confirmed arriving, the longer sentence ("...a click from you in 90 days, and no opened...") can return.
    subject: "We've paused your Sparkfare alerts",
    html: emailShell(`
      ${paragraphHtml("You haven't opened a Sparkfare email in the last 45 days, so we've paused your alerts to keep your inbox clean. Opens aren't always visible to us, so if we got this wrong, one tap turns them back on.")}
      <p style="margin:0 0 16px;">${linkHtml(reactivateUrl, 'Turn my alerts back on')}</p>
      ${unsubscribeHtml(unsubscribeUrl, "No thanks, unsubscribe me completely")}
    `),
  });

  if (response.deferred) return deferredResult(response);

  if (response.error) {
    throw new Error(`Resend rejected the send: ${response.error.message || JSON.stringify(response.error)}`);
  }

  // N2: this is the 45-day-sunset goodbye email (Module A, Step 126) -- no partner content, so
  // the same stray copy-paste (see sendVerificationEmail above) always threw here too.
  return { ok: true, mocked: false, response };
}

// Everything the v2 template needs that isn't in the deal list. Away Mode partner names and
// blurbs always come from the in-code list, matched by slug against the live rows in the
// `partners` table: that table's `blurb` column is really the internal commission note, which must
// never appear in an email.
async function pickAwayModePartner(env, appUrl, seed) {
  const live = await getAwayModePartners(env);
  const liveSlugs = new Set((live || []).map((p) => p.slug));
  const candidates = AWAY_MODE_PARTNERS.filter((p) => liveSlugs.has(p.slug) && p.blurb);
  if (candidates.length === 0) return null;
  const partner = candidates[seed % candidates.length];
  return { name: partner.name, blurb: partner.blurb, href: buildAwayModeLink(appUrl, partner.slug, { src: 'digest_block' }) };
}

// Config for the public archive render: no user, so no unsubscribe link, referral link or
// personal data of any kind.
export async function buildArchiveConfig(env, { appUrl = 'https://sparkfare.com', now = new Date() } = {}) {
  const day = Math.floor(now.getTime() / 86400000);
  return {
    appUrl,
    destinations: DESTINATION_BLURBS,
    tips: FARE_TIPS,
    awayMode: await pickAwayModePartner(env, appUrl, day),
  };
}

export function buildPtoPromo({ env, origin, appUrl, today } = {}) {
  if (env?.ENABLE_PTO_DIGEST_BLOCK !== 'true' || env?.ENABLE_PTO_CALENDAR !== 'true') return null;
  if (!origin) return null;
  const lw = nextLongWeekend({ today });
  if (!lw) return null;
  const city = originCity(origin);
  const range = formatWindowRange(lw.start, lw.end);
  const originSlug = origin.toLowerCase();
  const href = isPtoOrigin(origin) ? `${appUrl}/time-off/${originSlug}?src=digest` : `${appUrl}/time-off?src=digest`;
  return {
    leadingText: `Next long weekend from ${city}: ${range}.`,
    dateRange: range,
    linkText: 'See your time-off plan',
    href,
  };
}

// F0 (ENABLE_FARE_ROUTING): an Aviasales fare link in an email goes through /out/aviasales so the click is logged with
// its surface. Anything that is not an Aviasales URL is returned untouched; with the flag off nothing changes.
export function routeFareLink(env, appUrl, link, src) {
  if (env?.ENABLE_FARE_ROUTING !== 'true' || !link) return link;
  try {
    const u = new URL(String(link));
    if (u.protocol !== 'https:' || u.hostname !== 'www.aviasales.com') return link;
  } catch { return link; }
  return `${appUrl}/out/aviasales?url=${encodeURIComponent(link)}&src=${src}`;
}

// `prefetched` (N4): a batch send looks the referral code and the Away Mode partner up once for the whole run instead of once per
// recipient; keys present in it are used as they are, keys absent fall back to the per-recipient lookup.
export async function buildDigestConfig({ env, appUrl, unsubscribeUrl, userId, now = new Date(), viewInBrowserUrl, origin = null, prefetched = {} }) {
  const postalAddress = env?.EMAIL_POSTAL_ADDRESS || process.env.EMAIL_POSTAL_ADDRESS || null;
  if (!postalAddress) console.warn('EMAIL_POSTAL_ADDRESS is not set; the daily email footer will have no postal address.');

  let referralUrl = null;
  if ('referralUrl' in prefetched) {
    referralUrl = prefetched.referralUrl;
  } else if (env?.ENABLE_T3_REFERRALS === 'true' && env.DB && userId) {
    try {
      const row = await env.DB.prepare('SELECT code FROM referral_codes WHERE user_id = ?').bind(userId).first();
      if (row?.code) referralUrl = `${appUrl}/r/${encodeURIComponent(row.code)}`;
    } catch (e) { console.error('referral code lookup failed:', e); }
  }

  const day = Math.floor(now.getTime() / 86400000);
  const today = (now || new Date()).toISOString().slice(0, 10);
  const ptoPromo = buildPtoPromo({ env, origin, appUrl, today });

  return {
    appUrl,
    unsubscribeUrl,
    postalAddress,
    referralUrl,
    viewInBrowserUrl,
    destinations: DESTINATION_BLURBS,
    tips: FARE_TIPS,
    awayMode: 'awayMode' in prefetched ? prefetched.awayMode : await pickAwayModePartner(env, appUrl, day),
    ...(env?.ENABLE_FARE_ROUTING === 'true' ? { linkForDeal: (deal) => routeFareLink(env, appUrl, deal.booking_link, 'digest') } : {}),
    ptoPromo,
    getPtoPromo: (o) => buildPtoPromo({ env, origin: o, appUrl, today }),
    enableReferralPrompt: env?.ENABLE_REFERRAL_PROMPT === 'true',
  };
}

// Builds one daily digest message (no sending). `shared` (N4, batch sends) carries what is the same for the whole run or was
// looked up for many recipients at once: { awayMode, referralUrl, edition: { number, url } }. Without it every value is looked up
// here, exactly as before.
async function buildDailyDealMessage({ email, origin, deals, userId, weekly = null, alerts = null }, env = {}, shared = {}) {
  const appUrl = env.APP_URL || process.env.APP_URL || 'https://sparkfare.com';
  const unsubscribeUrl = await buildUnsubscribeUrl(env, email);

  // Q2 (D-049b): the Sunday weekly edition. Always the v2 template (the weekly layout only exists there), rendered from the stored
  // edition's fares, with route-page links (every fare in one is days old) and the reader's own unsubscribe and footer.
  if (weekly) {
    const now = new Date();
    const viewInBrowserUrl = env.ENABLE_DIGEST_ARCHIVE === 'true' ? `${appUrl}/digest/${origin}/${weekly.weekEnding}/weekly` : null;
    const config = await buildDigestConfig({ env, appUrl, unsubscribeUrl, userId, now, viewInBrowserUrl, origin, prefetched: shared.prefetched || {} });
    const rendered = renderDailyDigest({
      origin, deals, edition: weekly.edition ?? null, user: { id: userId || null }, now,
      config: { ...config, linkForDeal: staleLinkForDeal(appUrl) }, weekly: { weekEnding: weekly.weekEnding },
    });
    return {
      unsubscribeUrl,
      message: { from: env.EMAIL_FROM || process.env.EMAIL_FROM || 'Sparkfare <hello@sparkfare.com>', to: email, subject: rendered.subject, html: rendered.html, text: rendered.text },
    };
  }

  if (env.ENABLE_EMAIL_V2 === 'true') {
    const now = new Date();
    // When the web archive is on, today's stored edition supplies the edition number and the
    // "View in browser" link, so the email and the archived page always match.
    let edition = null;
    let viewInBrowserUrl = null;
    if (shared.edition !== undefined) {
      edition = shared.edition?.number ?? null;
      viewInBrowserUrl = shared.edition?.url ?? null;
    } else if (env.ENABLE_DIGEST_ARCHIVE === 'true' && env.DB) {
      try {
        const date = now.toISOString().slice(0, 10);
        const row = await env.DB.prepare(
          'SELECT edition_number FROM digest_editions WHERE origin = ? AND edition_date = ? AND kind = ?'
        ).bind(origin, date, 'daily').first();
        if (row) {
          edition = row.edition_number;
          viewInBrowserUrl = `${appUrl}/digest/${origin}/${date}`;
        }
      } catch (e) { console.error('digest edition lookup failed:', e); }
    }
    const rendered = renderDailyDigest({
      origin,
      deals,
      edition,
      user: { id: userId || null },
      now,
      config: { ...(await buildDigestConfig({ env, appUrl, unsubscribeUrl, userId, now, viewInBrowserUrl, origin, prefetched: shared.prefetched || {} })), ...(alerts && alerts.length ? { alerts } : {}) },
    });
    return {
      unsubscribeUrl,
      message: {
        from: env.EMAIL_FROM || process.env.EMAIL_FROM || 'Sparkfare <hello@sparkfare.com>',
        to: email,
        subject: rendered.subject,
        html: rendered.html,
        text: rendered.text,
      },
    };
  }

  const dealHtml = (deals || []).slice(0, 3).map((deal) => `
    <li style="margin:0 0 12px;color:${EMAIL_COLORS.ledger};font-size:15px;line-height:1.5;">
      <strong>${deal.display_name}</strong> — <span style="font-family:${FONT_NUMERALS};">${deal.price ? '$' + Number(deal.price).toLocaleString('en-US') : 'N/A'}</span>
      <div>${deal.booking_link ? linkHtml(deal.booking_link, 'View fare') : ''}</div>
    </li>
  `).join('');

  const today = new Date().toISOString().slice(0, 10);
  const ptoPromo = buildPtoPromo({ env, origin, appUrl, today });
  const ptoHtml = ptoPromo
    ? `<p style="margin:0 0 16px;color:${EMAIL_COLORS.ledger};font-size:15px;line-height:1.5;">${escapeHtml(ptoPromo.leadingText)} <a href="${escapeHtml(ptoPromo.href)}" style="color:${EMAIL_COLORS.sage};text-decoration:underline;">${escapeHtml(ptoPromo.linkText)}</a>.</p>`
    : '';

  return {
    unsubscribeUrl,
    message: {
    from: env.EMAIL_FROM || process.env.EMAIL_FROM || 'Sparkfare <hello@sparkfare.com>',
    to: email,
    subject: `Sparkfare deals from ${origin}`,
    html: emailShell(`
      ${paragraphHtml(`Your saved origin is ${origin}.`)}
      
      ${disclosureHtml('Fare links go to Aviasales, which handles booking and payment. Sparkfare may earn a commission if you buy through links in this email, at no extra cost to you.')}
      <ul style="margin:0 0 16px;padding-left:20px;">${dealHtml}</ul>${ptoHtml ? `\n      ${ptoHtml}` : ''}
      ${openAppHtml(appUrl)}
      ${unsubscribeHtml(unsubscribeUrl, 'Unsubscribe from daily deal emails')}
    `),
    },
  };
}

export async function sendDailyDealEmail(args, env = {}) {
  const resend = getResendClient(env);
  if (!resend) {
    return { ok: true, mocked: true, message: 'RESEND_API_KEY not set; daily email mocked' };
  }
  const { message } = await buildDailyDealMessage(args, env);
  message.stream = 'digest';
  message.kind = 'digest';
  const response = await sendEmailWithGuard(resend, env, message);
  if (response.deferred) return deferredResult(response);
  if (response.error) {
    throw new Error(`Resend rejected the send: ${response.error.message || JSON.stringify(response.error)}`);
  }
  return { ok: true, mocked: false, response };
}

// N4 (Addendum N, ROADMAP step 152): the daily digest for many recipients with a handful of D1 queries instead of about eleven
// per recipient (Workers Paid allows 1,000 D1 queries per invocation, so the per-recipient way stopped working at roughly 90
// subscribers). Same message, same guard, same suppression and unsubscribe headers as sendDailyDealEmail; one Resend batch call
// per 100 recipients with `batchValidation: 'permissive'`, so one bad address cannot fail the other 99.
//
// items: [{ email, origin, deals, userId }].  Returns one result per item, same order:
//   { ok: true, mocked: true } | { ok: true, suppressed: true } | { ok: true } | { ok: false, error: '...' }
export const DIGEST_BATCH_SIZE = 100;
const GUARD_TABLES_READY = new WeakSet();

export async function ensureGuardTables(env) {
  if (!env?.DB || GUARD_TABLES_READY.has(env.DB)) return;
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS email_suppressions (email TEXT PRIMARY KEY, reason TEXT, created_at TEXT DEFAULT (datetime('now')))`).run();
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS events (
        id TEXT PRIMARY KEY, event_type TEXT NOT NULL, user_id TEXT, anon_id TEXT, origin TEXT, route TEXT, partner TEXT,
        sub_id TEXT, source TEXT, meta TEXT, ts TEXT DEFAULT (datetime('now')))`).run();
  GUARD_TABLES_READY.add(env.DB);
}

async function jsonEach(env, sql, values) {
  const out = await env.DB.prepare(sql).bind(JSON.stringify(values)).all();
  return out?.results || [];
}

async function batchKey(date, emails) {
  const data = new TextEncoder().encode([...emails].sort().join('\n'));
  const digest = await crypto.subtle.digest('SHA-256', data);
  const hex = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
  return `daily-digest-${date}-${hex.slice(0, 24)}`;
}

export async function sendDailyDealEmailBatch(items, env = {}) {
  const resend = getResendClient(env);
  if (!resend) return items.map(() => ({ ok: true, mocked: true }));
  if (!items.length) return [];
  await ensureGuardTables(env);

  if (await isSendingGuardTripped(env)) {
    const error = 'Resend rejected the send: Sending guard tripped due to high bounce/complaint rates.';
    return items.map(() => ({ ok: false, error }));
  }

  // Q4: a commercial email without the postal address is not sent (fail closed). The batch path does not go through sendEmailWithGuard().
  const postalAddress = postalAddressOf(env);
  if (!postalAddress) {
    await logBlockedNoPostalAddress(env, 'digest');
    console.error('EMAIL_POSTAL_ADDRESS is not set. Skipping the digest batch.');
    return items.map(() => ({ ok: false, error: BLOCKED_NO_POSTAL_MESSAGE }));
  }
  // Q8: a paused digest stream sends nothing.
  if (await isStreamPaused(env, 'digest')) {
    console.error('Email stream "digest" is paused by the guardrails. Skipping the digest batch.');
    return items.map(() => ({ ok: false, error: 'The digest email stream is paused.' }));
  }

  const results = new Array(items.length);
  const suppressed = new Set();
  if (env.DB) {
    const rows = await jsonEach(env, 'SELECT email FROM email_suppressions WHERE email IN (SELECT value FROM json_each(?))', items.map((i) => i.email));
    for (const row of rows) suppressed.add(row.email);
  }

  // Q1: the send budget. At most one email carrying fares per recipient per local day, and the two-a-day ceiling. Claimed in bulk, one read and one write for
  // the whole call (N4). A recipient who is over budget gets { ok: false, deferred: true } and is not sent; a failed send gives its slot back below.
  const claimed = new Map(); // item index -> { email, localDate, kind }
  {
    const live = items.map((item, i) => ({ item, i })).filter(({ item }) => !suppressed.has(item.email));
    for (const kind of ['digest', 'weekly_digest']) {
      const group = live.filter(({ item }) => (item.weekly ? 'weekly_digest' : 'digest') === kind);
      if (!group.length) continue;
      const claim = await claimBulkFareSlots(env, group.map(({ item }) => ({ email: item.email, origin: item.origin })), { stream: 'digest', kind });
      for (const { item, i } of group) {
        if (claim.denied.has(item.email)) results[i] = { ok: false, deferred: true, reason: claim.denied.get(item.email) };
        else claimed.set(i, { email: item.email, localDate: claim.dates.get(item.email), kind });
      }
    }
  }

  const appUrl = env.APP_URL || process.env.APP_URL || 'https://sparkfare.com';
  const now = new Date();
  const date = now.toISOString().slice(0, 10);
  const prefetched = {};
  if (env.ENABLE_EMAIL_V2 === 'true') prefetched.awayMode = await pickAwayModePartner(env, appUrl, Math.floor(now.getTime() / 86400000));
  const referralByUser = new Map();
  if (env.ENABLE_EMAIL_V2 === 'true' && env.ENABLE_T3_REFERRALS === 'true' && env.DB) {
    const ids = [...new Set(items.map((i) => i.userId).filter(Boolean))];
    try {
      const rows = await jsonEach(env, 'SELECT user_id, code FROM referral_codes WHERE user_id IN (SELECT value FROM json_each(?))', ids);
      for (const row of rows) if (row.code) referralByUser.set(row.user_id, `${appUrl}/r/${encodeURIComponent(row.code)}`);
    } catch (e) { console.error('referral code lookup failed:', e); }
  }
  const editionByOrigin = new Map();
  if (env.ENABLE_EMAIL_V2 === 'true' && env.ENABLE_DIGEST_ARCHIVE === 'true' && env.DB) {
    for (const origin of new Set(items.map((i) => i.origin))) {
      let value = null;
      try {
        const row = await env.DB.prepare('SELECT edition_number FROM digest_editions WHERE origin = ? AND edition_date = ? AND kind = ?').bind(origin, date, 'daily').first();
        if (row) value = { number: row.edition_number, url: `${appUrl}/digest/${origin}/${date}` };
      } catch (e) { console.error('digest edition lookup failed:', e); }
      editionByOrigin.set(origin, value);
    }
  }

  const payloads = [];
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (suppressed.has(item.email)) { results[i] = { ok: true, suppressed: true }; continue; }
    if (results[i]) continue; // deferred by the send budget
    try {
      const shared = { prefetched: { ...prefetched, ...(env.ENABLE_T3_REFERRALS === 'true' && item.userId ? { referralUrl: referralByUser.get(item.userId) ?? null } : {}) } };
      if (editionByOrigin.size) shared.edition = editionByOrigin.get(item.origin) ?? null;
      const { message, unsubscribeUrl } = await buildDailyDealMessage(item, env, shared);
      message.tags = tagsFor('digest', item.weekly ? 'weekly_digest' : 'digest');
      { const link = await prefsUrl(env, item.email); if (link) { const w = withPrefsLink({ html: message.html, text: message.text }, link); message.html = w.html; message.text = w.text; } } // C1.1
      if (message.html) message.html = withPostalAddress({ html: message.html }, postalAddress).html;
      if (message.html && !message.text) message.text = htmlToText(message.html);
      if (message.text) message.text = withPostalAddress({ text: message.text }, postalAddress).text;
      message.headers = { 'List-Unsubscribe': `<${unsubscribeUrl}${unsubscribeUrl.includes('?') ? '&' : '?'}stream=digest>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' };
      payloads.push({ index: i, message });
    } catch (error) {
      results[i] = { ok: false, error: String(error?.message || error) };
    }
  }

  for (let start = 0; start < payloads.length; start += DIGEST_BATCH_SIZE) {
    const chunk = payloads.slice(start, start + DIGEST_BATCH_SIZE);
    let res = null;
    try {
      res = await resend.batch.send(chunk.map((p) => p.message), { batchValidation: 'permissive', idempotencyKey: await batchKey(date, chunk.map((p) => p.message.to)) });
    } catch (error) {
      res = { error: { message: String(error?.message || error) } };
    }
    if (res?.error) {
      // The batch call itself failed (not one recipient): fall back to one send each so a single bad recipient cannot sink the rest.
      for (const p of chunk) {
        try {
          const one = await resend.emails.send(p.message);
          results[p.index] = one?.error ? { ok: false, error: `Resend rejected the send: ${one.error.message || JSON.stringify(one.error)}` } : { ok: true };
        } catch (error) {
          results[p.index] = { ok: false, error: String(error?.message || error) };
        }
      }
      continue;
    }
    const failed = new Map(((res?.data?.errors) || []).map((e) => [e.index, e.message]));
    chunk.forEach((p, k) => {
      results[p.index] = failed.has(k) ? { ok: false, error: `Resend rejected the send: ${failed.get(k)}` } : { ok: true };
    });
  }
  // Give back the slot of every recipient whose send did not happen.
  for (const kind of ['digest', 'weekly_digest']) {
    const back = [...claimed.entries()].filter(([i, c]) => c.kind === kind && !(results[i] && results[i].ok)).map(([, c]) => ({ email: c.email, localDate: c.localDate }));
    await releaseBulkSlots(env, back, { kind });
  }
  return results;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function ptoWindowDates(start, end) {
  const s = new Date(start + 'T00:00:00Z');
  const e = new Date(end + 'T00:00:00Z');
  const sMonth = MONTHS[s.getUTCMonth()];
  const eMonth = MONTHS[e.getUTCMonth()];
  return sMonth === eMonth ? `${sMonth} ${s.getUTCDate()}–${e.getUTCDate()}` : `${sMonth} ${s.getUTCDate()} – ${eMonth} ${e.getUTCDate()}`;
}

// Q1: a watch hit or a long-weekend fare due the same day as the digest is rendered as the top block of that digest (one email carrying fares a day).
// These build the block's text from the same facts the stand-alone emails use; nothing here is sent.
export function watchHitAlertBlock({ origin, destination, price, targetPrice, bookingLink, foundAt }, env = {}) {
  const appUrl = env.APP_URL || process.env.APP_URL || 'https://sparkfare.com';
  const asOfText = foundAt ? formatAsOf(foundAt, ORIGIN_TIME_ZONES[origin]) : null;
  const money = (n) => '$' + Number(n).toLocaleString('en-US');
  return {
    heading: 'Your watched route reached your price',
    body: `${destination} from ${origin} is ${money(price)}, at or below the ${money(targetPrice)} target you set.${asOfText ? ` Search data retrieved ${asOfText}.` : ''} This is the latest price we have, not a forecast, and fares change fast. The booking site confirms the final fare.`,
    href: bookingLink || `${appUrl}/watchlists`,
    linkLabel: bookingLink ? 'View fare' : 'See your watchlist',
  };
}

export function ptoAlertBlock(it, env = {}) {
  const appUrl = env.APP_URL || process.env.APP_URL || 'https://sparkfare.com';
  const seenDate = it.foundAt ? new Date(it.foundAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : 'recently';
  const fare = it.bookingLink ? `/out/aviasales?url=${encodeURIComponent(it.bookingLink)}&src=pto_email` : `/flight/${String(it.origin).toLowerCase()}/${encodeURIComponent(it.destination)}?src=pto_email`;
  return {
    heading: 'A fare for the long weekend you are watching',
    body: `${it.destination}, ${ptoWindowDates(it.windowStart, it.windowEnd)}: from $${Number(it.price).toLocaleString('en-US')}, lowest fare in search data retrieved ${seenDate}, for these exact dates.`,
    href: fare.startsWith('http') ? fare : `${appUrl}${fare}`,
    linkLabel: 'View fare ↗',
    secondaryHref: it.cancelToken ? `${appUrl}/api/pto-watch/cancel?token=${encodeURIComponent(it.cancelToken)}` : null,
    secondaryLabel: 'Stop watching this weekend',
  };
}

// Workplan Step 115 (Business Plan V2.0, Module B). Fires once per watchlist, the moment
// checkWatchlists() finds a real price at or below the user's target. High-priority framing --
// this is meant to prompt an immediate look, not sit in a digest.
export async function sendTargetReachedEmail({ email, origin, destination, price, targetPrice, bookingLink, foundAt }, env = {}) {
  const resend = getResendClient(env);
  if (!resend) {
    return { ok: true, mocked: true, message: 'RESEND_API_KEY not set; target-reached email mocked' };
  }

  const appUrl = env.APP_URL || process.env.APP_URL || 'https://sparkfare.com';
  const unsubscribeUrl = await buildUnsubscribeUrl(env, email);
  const priceHtml = `<span style="font-family:${FONT_NUMERALS};">$${Number(price).toLocaleString('en-US')}</span>`;
  const targetHtml = `<span style="font-family:${FONT_NUMERALS};">$${Number(targetPrice).toLocaleString('en-US')}</span>`;
  const asOfText = foundAt ? formatAsOf(foundAt, ORIGIN_TIME_ZONES[origin]) : null;

  const response = await sendEmailWithGuard(resend, env, {
    stream: 'alert',
    kind: 'watch_hit',
    from: env.EMAIL_FROM || process.env.EMAIL_FROM || 'Sparkfare <hello@sparkfare.com>',
    to: email,
    subject: `Target reached — ${destination} from ${origin}`,
    html: emailShell(`
      ${disclosureHtml('Fare links go to Aviasales, which handles booking and payment. Sparkfare may earn a commission if you buy through links in this email, at no extra cost to you.')}
      ${paragraphHtml(`${destination} from ${origin} is ${priceHtml}, at or below the ${targetHtml} target you set.${asOfText ? ` Search data retrieved ${asOfText}.` : ''} This is the latest price we have, not a forecast, and fares change fast. The booking site confirms the final fare.`)}
      <p style="margin:0 0 16px;">${bookingLink ? linkHtml(bookingLink, 'View fare') : linkHtml(appUrl, 'See today\'s board')}</p>
      ${unsubscribeHtml(unsubscribeUrl)}
    `),
  });

  if (response.deferred) return deferredResult(response);

  if (response.error) {
    throw new Error(`Resend rejected the send: ${response.error.message || JSON.stringify(response.error)}`);
  }

  return { ok: true, mocked: false, response };
}

export async function sendSupportAutoResponder(env, toEmail) {
  const resend = getResendClient(env);
  if (!resend) return { ok: false, mocked: true };

  const response = await sendEmailWithGuard(resend, env, {
    stream: 'transactional',
    from: env.EMAIL_FROM || process.env.EMAIL_FROM || 'Sparkfare <hello@sparkfare.com>',
    to: toEmail,
    subject: 'Thanks for writing to Sparkfare',
    html: emailShell(`
      ${paragraphHtml('Thanks for writing to Sparkfare. We are an automated deal-information service. We cannot book flights, offer custom route advice, or manage cancellations, and we do not provide price predictions.')}
      ${paragraphHtml('If you are experiencing a technical issue with your account, please reply to this email with details and we will review it.')}
    `),
  });

  if (response.deferred) return deferredResult(response);

  if (response.error) {
    throw new Error(`Resend rejected the send: ${response.error.message || JSON.stringify(response.error)}`);
  }

  // N2: same stray copy-paste as sendVerificationEmail above -- this one was doubly broken, since
  // neither `partner`/`daysUntil` NOR `email` (this function's recipient param is `toEmail`) are
  // in scope here. Every real auto-response threw immediately after sending.
  return { ok: true, mocked: false, response };
}

// N2 (2026-09-25): revenue health monitor. Plain internal ops alert to hello@sparkfare.com --
// deliberately NOT routed through sendEmailWithGuard(), since that helper's suppression-list/
// List-Unsubscribe machinery exists for real subscribers, not an internal address that will never
// unsubscribe from its own operator's alerts. Called from checkRevenueHealth() in src/index.js.
export async function sendRevenueHealthAlertEmail(env, problems) {
  const resend = getResendClient(env);
  if (!resend) {
    return { ok: true, mocked: true, message: 'RESEND_API_KEY not set; revenue health alert mocked' };
  }

  const to = env.OPS_ALERT_EMAIL || process.env.OPS_ALERT_EMAIL || 'hello@sparkfare.com';
  const listHtml = problems.map(p => `<li style="margin:0 0 8px;">${p}</li>`).join('');

  const response = await resend.emails.send({
    from: env.EMAIL_FROM || process.env.EMAIL_FROM || 'Sparkfare <hello@sparkfare.com>',
    to,
    subject: `Sparkfare health check: ${problems.length} issue${problems.length === 1 ? '' : 's'} found`,
    html: `<div style="font-family:Arial,sans-serif;font-size:14px;color:${EMAIL_COLORS.ledger};"><p>The daily health check (revenue, data freshness and email delivery) found ${problems.length} issue${problems.length === 1 ? '' : 's'}:</p><ul>${listHtml}</ul></div>`,
  });

  if (response.deferred) return deferredResult(response);

  if (response.error) {
    // Don't throw here -- this is the alert path itself; a failed alert send shouldn't crash the
    // scheduled job that's trying to report a *different* problem. Log and move on.
    console.error('Revenue health alert email failed:', response.error);
    return { ok: false, mocked: false, response };
  }

  return { ok: true, mocked: false, response };
}

// N8 (Addendum N): the same-day data alert. One email listing every breach with its value, its limit and the runbook section to open.
// Plain internal mail straight through Resend, like the health alert above: it must never be blocked by the guard it may be reporting.
export async function sendDataAlertEmail(env, breaches) {
  const resend = getResendClient(env);
  if (!resend) return { ok: true, mocked: true, message: 'RESEND_API_KEY not set; data alert mocked' };
  const to = env.OPS_ALERT_EMAIL || process.env.OPS_ALERT_EMAIL || 'hello@sparkfare.com';
  const first = breaches[0];
  const subject = `Sparkfare data alert: ${first.title}${breaches.length > 1 ? ` (+${breaches.length - 1} more)` : ''}`;
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const items = breaches.map((b) => `<li style="margin:0 0 12px;"><strong>${b.level === 'critical' ? 'CRITICAL' : 'Warning'}: ${esc(b.title)}</strong><br>Now: ${esc(b.value)}<br>Limit: ${esc(b.threshold)}<br>What to do: open <code>docs/data/RUNBOOK.md</code>, section "${esc(b.runbook)}".</li>`).join('');
  const text = breaches.map((b) => `${b.level === 'critical' ? 'CRITICAL' : 'Warning'}: ${b.title}
  Now: ${b.value}
  Limit: ${b.threshold}
  What to do: docs/data/RUNBOOK.md, section "${b.runbook}"`).join(String.fromCharCode(10, 10));
  const response = await resend.emails.send({
    from: env.EMAIL_FROM || process.env.EMAIL_FROM || 'Sparkfare <hello@sparkfare.com>',
    to,
    subject,
    html: `<div style="font-family:Arial,sans-serif;font-size:14px;color:${EMAIL_COLORS.ledger};"><p>The daily data check (09:30 UTC) found ${breaches.length} thing${breaches.length === 1 ? '' : 's'} to look at. You get at most one of these emails a day, and none when everything is fine.</p><ul style="padding-left:20px;">${items}</ul></div>`,
    text: `The daily data check (09:30 UTC) found ${breaches.length} thing${breaches.length === 1 ? '' : 's'} to look at. At most one of these emails a day, none when everything is fine.

${text}`,
  });
  if (response.deferred) return deferredResult(response);
  if (response.error) {
    console.error('Data alert email failed:', response.error);
    return { ok: false, mocked: false, response };
  }
  return { ok: true, mocked: false, response };
}

// Addendum G task G2: one summary email per rule-watcher run, listing the rules newly put on hold. Same shape as the
// health alert above: plain internal mail straight through Resend, never throws on a failed send.
export async function sendRuleWatcherSummaryEmail(env, { runAt, groups, cannotCheck = [] }) {
  const resend = getResendClient(env);
  if (!resend) {
    return { ok: true, mocked: true, message: 'RESEND_API_KEY not set; rule watcher summary mocked' };
  }
  const to = env.OPS_ALERT_EMAIL || process.env.OPS_ALERT_EMAIL || 'hello@sparkfare.com';
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const total = groups.reduce((n, g) => n + g.ruleIds.length, 0);
  const items = groups.map((g) => `<li style="margin:0 0 10px;"><strong>${esc(g.ruleIds.join(', '))}</strong><br>${esc(g.reason)}<br><a href="${esc(g.url)}">${esc(g.url)}</a></li>`).join('');
  const text = groups.map((g) => `${g.ruleIds.join(', ')}: ${g.reason} (${g.url})`).join('\n');
  const blockedHtml = cannotCheck.length
    ? `<p>These pages refuse automated visits, so the watcher cannot check them and no rule was held for them. Check them by hand now and then:</p><ul style="padding-left:18px;">${cannotCheck.map((u) => `<li><a href="${esc(u)}">${esc(u)}</a></li>`).join('')}</ul>`
    : '';
  const blockedText = cannotCheck.length ? `\n\nCannot be checked automatically (check by hand):\n${cannotCheck.join('\n')}` : '';
  const response = await resend.emails.send({
    from: env.EMAIL_FROM || process.env.EMAIL_FROM || 'Sparkfare <hello@sparkfare.com>',
    to,
    subject: `Sparkfare rule watcher: ${total} rule${total === 1 ? '' : 's'} held`,
    html: `<div style="font-family:Arial,sans-serif;font-size:14px;color:${EMAIL_COLORS.ledger};"><p>The weekly rule check (${esc(runAt)}) put these leave-by rules on hold. Held rules show only "Check the official page" until you confirm them.</p><ul style="padding-left:18px;">${items}</ul>${blockedHtml}<p>Review and confirm at <a href="${esc((env.APP_URL || 'https://sparkfare.com') + '/admin/rules')}">/admin/rules</a>.</p></div>`,
    text: `The weekly rule check (${runAt}) put these leave-by rules on hold:\n\n${text}\n${blockedText}`,
  });
  if (response.deferred) return deferredResult(response);
  if (response.error) {
    console.error('Rule watcher summary email failed:', response.error);
    return { ok: false, mocked: false, response };
  }
  return { ok: true, mocked: false, response };
}

// Addendum G task G7: the leave-by plan reminder emails. Both carry a one-click List-Unsubscribe that stops ALL plan emails to the address
// (src/planReminders.js), and neither has a date in its subject or in any link. The reminder lists each due item with its official page,
// the day that page was checked, and, only where a partner does the job, the commission line BEFORE the sponsored link.
export function planReminderSubject(items) {
  const first = items[0]?.title || 'your leave-by plan';
  return items.length > 1 ? 'Due: ' + first + ' and ' + (items.length - 1) + ' more' : 'Due: ' + first;
}

// One item of a plan email: its title, why line, official page, the day that page was checked, a "Mark done" link when there is one, and, only
// where a partner does the job, that item's own commission line BEFORE its sponsored link. Used by the reminders and by "You're set".
function planItemBlockHtml(it, appUrl, bucket) {
  const links = [];
  if (it.officialUrl) links.push(linkHtml(escapeHtml(it.officialUrl), 'Official page'));
  if (it.internalUrl) links.push(linkHtml(escapeHtml(appUrl + it.internalUrl), 'Read the sheet'));
  if (it.doneUrl) links.push(linkHtml(escapeHtml(it.doneUrl), 'Mark done'));
  let partner = '';
  if (it.partner) {
    const href = appUrl + '/out/' + encodeURIComponent(it.partner.slug) + '?src=away-plan&rule=' + encodeURIComponent(it.id) + '&bucket=' + encodeURIComponent(bucket || '');
    partner = `<p class="sf-muted" style="color:${EMAIL_COLORS.ledgerMuted};font-size:13px;margin:6px 0 4px;">${escapeHtml(it.partner.disclosure || AFFILIATE_DISCLOSURE_TEXT)}</p><p style="margin:0 0 4px;"><a href="${escapeHtml(href)}" rel="sponsored nofollow noopener" style="color:${EMAIL_COLORS.sage};">${escapeHtml(it.partner.name)}</a></p>`;
  }
  const checked = it.asOf && it.sourceName ? `<p class="sf-muted" style="color:${EMAIL_COLORS.ledgerMuted};font-size:13px;margin:0 0 4px;">Source: ${escapeHtml(it.sourceName)}. Checked on ${escapeHtml(it.asOf)}.</p>` : '';
  return `<div class="sf-line" style="margin:0 0 18px;padding:0 0 14px;border-bottom:1px solid ${EMAIL_COLORS.line};">
      <p class="sf-text" style="color:${EMAIL_COLORS.ledger};font-size:16px;font-weight:600;margin:0 0 4px;">${escapeHtml(it.title)}</p>
      ${it.why ? paragraphHtml(escapeHtml(it.why)) : ''}
      ${links.length ? '<p style="margin:0 0 8px;">' + links.join(' &middot; ') + '</p>' : ''}
      ${checked}${partner}
    </div>`;
}

function planEmailHeaders(stopUrl) {
  return { 'List-Unsubscribe': '<' + stopUrl + '>', 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' };
}

export async function sendPlanConfirmEmail({ email, confirmUrl, stopUrl }, env = {}) {
  const resend = getResendClient(env);
  if (!resend) return { ok: true, mocked: true, message: 'RESEND_API_KEY not set; plan confirmation mocked' };
  const response = await sendEmailWithGuard(resend, env, {
    stream: 'transactional',
    from: env.EMAIL_FROM || process.env.EMAIL_FROM || 'Sparkfare <hello@sparkfare.com>',
    to: email,
    subject: 'Confirm your leave-by reminders',
    headers: planEmailHeaders(stopUrl),
    html: emailShell(`
      ${paragraphHtml("Click to confirm. We'll email you on the day each item in your leave-by plan is due, at most six emails in all. You can stop at any time.")}
      <p style="margin:0 0 16px;">${linkHtml(escapeHtml(confirmUrl), 'Confirm my reminders')}</p>
      ${paragraphHtml("If you didn't ask for this, ignore this email. Nothing starts until you confirm, and an unconfirmed plan is deleted after a week.")}
      ${unsubscribeHtml(stopUrl, 'Stop all plan emails')}
    `),
    text: "Click to confirm. We'll email you on the day each item in your leave-by plan is due, at most six emails in all. You can stop at any time.\n\n" + confirmUrl + "\n\nIf you didn't ask for this, ignore this email. Nothing starts until you confirm, and an unconfirmed plan is deleted after a week.\n\nStop all plan emails: " + stopUrl + "\n",
  });
  if (response.deferred) return deferredResult(response);
  if (response.error) return { ok: false, mocked: false, error: response.error };
  return { ok: true, mocked: false, response };
}

export async function sendTripPlanConfirmEmail({ email, confirmUrl, stopUrl, viewUrl }, env = {}) {
  const resend = getResendClient(env);
  if (!resend) return { ok: true, mocked: true, message: 'RESEND_API_KEY not set; trip plan confirmation mocked' };
  const response = await sendEmailWithGuard(resend, env, {
    stream: 'transactional',
    from: env.EMAIL_FROM || process.env.EMAIL_FROM || 'Sparkfare <hello@sparkfare.com>',
    to: email,
    subject: 'Keep your trip plan?',
    headers: planEmailHeaders(stopUrl),
    html: emailShell(`
      ${paragraphHtml("Confirm and we'll keep your plan so you can open it again. Nothing is saved until you confirm, and an unconfirmed plan is deleted after a week.")}
      <p style="margin:0 0 16px;">${linkHtml(escapeHtml(confirmUrl), 'Keep my plan')}</p>
      ${paragraphHtml('Your private plan link, which works once you confirm: ' + escapeHtml(viewUrl))}
      ${paragraphHtml("If you didn't ask for this, ignore this email.")}
      ${unsubscribeHtml(stopUrl, 'Stop and delete this plan')}
    `),
    text: "Confirm and we'll keep your plan so you can open it again. Nothing is saved until you confirm, and an unconfirmed plan is deleted after a week.\n\n" + confirmUrl + '\n\nYour private plan link, which works once you confirm: ' + viewUrl + "\n\nIf you didn't ask for this, ignore this email.\n\nStop and delete this plan: " + stopUrl + '\n',
  });
  if (response.deferred) return deferredResult(response);
  if (response.error) return { ok: false, mocked: false, error: response.error };
  return { ok: true, mocked: false, response };
}

// G2 (D-194): the plan was saved straight away for a signed-in person whose address Clerk reports as verified. One email with the private
// link and the stop link; nothing to confirm. No fares, no partner links.
export async function sendTripPlanSavedEmail({ email, stopUrl, viewUrl }, env = {}) {
  const resend = getResendClient(env);
  if (!resend) return { ok: true, mocked: true, message: 'RESEND_API_KEY not set; trip plan saved email mocked' };
  const response = await sendEmailWithGuard(resend, env, {
    stream: 'transactional',
    from: env.EMAIL_FROM || process.env.EMAIL_FROM || 'Sparkfare <hello@sparkfare.com>',
    to: email,
    subject: 'Your trip plan',
    headers: planEmailHeaders(stopUrl),
    html: emailShell(`
      ${paragraphHtml('Your plan is saved. This is its private link. Anyone who has it can open the plan, so keep it to yourself: ' + escapeHtml(viewUrl))}
      ${paragraphHtml("If you didn't save a plan, use the link below to delete it.")}
      ${unsubscribeHtml(stopUrl, 'Stop and delete this plan')}
    `),
    text: 'Your plan is saved. This is its private link. Anyone who has it can open the plan, so keep it to yourself: ' + viewUrl + "\n\nIf you didn't save a plan, use the link below to delete it.\n\nStop and delete this plan: " + stopUrl + '\n',
  });
  if (response.deferred) return deferredResult(response);
  if (response.error) return { ok: false, mocked: false, error: response.error };
  return { ok: true, mocked: false, response };
}

// Addendum T, T2.5: the one email before a fare watch starts. A confirmation link only (the button on the page it opens POSTs); no fares, no partner links.
export async function sendTripFareWatchConfirmEmail({ email, destination, confirmUrl, cancelUrl }, env = {}) {
  const resend = getResendClient(env);
  if (!resend) return { ok: true, mocked: true, message: 'RESEND_API_KEY not set; fare watch confirmation mocked' };
  const response = await sendEmailWithGuard(resend, env, {
    stream: 'transactional',
    from: env.EMAIL_FROM || process.env.EMAIL_FROM || 'Sparkfare <hello@sparkfare.com>',
    to: email,
    subject: 'Watch fares to ' + destination + '?',
    headers: planEmailHeaders(cancelUrl),
    html: emailShell(`
      ${paragraphHtml('Confirm and we will check the search data each day for ' + escapeHtml(destination) + ' and email you only when the lowest fare we see drops. At most one email a day. Nothing starts until you confirm, and an unconfirmed watch is deleted after a week.')}
      <p style="margin:0 0 16px;">${linkHtml(escapeHtml(confirmUrl), 'Yes, watch this fare')}</p>
      ${paragraphHtml("If you didn't ask for this, ignore this email.")}
      ${unsubscribeHtml(cancelUrl, 'Stop and delete this watch')}
    `),
  });
  if (response.deferred) return deferredResult(response);
  if (response.error) return { ok: false, mocked: false, error: response.error };
  return { ok: true, mocked: false, response };
}

// Addendum T, T2.5: a watched fare dropped. A fare email (stream 'alert'), so the one-fare-email-a-day budget applies. The commission line comes
// before the fare link; the fare is "lowest seen in search data", not a quote; dates stay out of the subject.
export async function sendTripFareWatchEmail({ email, origin, fare, cancelUrl, now }, env = {}) {
  const resend = getResendClient(env);
  if (!resend) return { ok: true, mocked: true, message: 'RESEND_API_KEY not set; fare watch alert mocked' };
  const appUrl = env?.APP_URL || 'https://sparkfare.com';
  const price = '$' + Number(fare.price).toLocaleString('en-US');
  const from = originCity(origin);
  const href = fare.bookingLink
    ? appUrl + '/out/aviasales?url=' + encodeURIComponent(fare.bookingLink) + '&src=trip_watch'
    : appUrl + '/flight/' + encodeURIComponent(origin) + '/' + encodeURIComponent(fare.display) + '?src=trip_watch';
  const dates = fare.departureDay ? fare.departureDay + (fare.returnDay ? ' to ' + fare.returnDay : '') : '';
  const response = await sendEmailWithGuard(resend, env, {
    stream: 'alert',
    kind: 'trip_fare_watch',
    budgetNow: now,
    from: env.EMAIL_FROM || process.env.EMAIL_FROM || 'Sparkfare <hello@sparkfare.com>',
    to: email,
    subject: 'A lower fare to ' + fare.city + ' from ' + from + ': ' + price,
    headers: planEmailHeaders(cancelUrl),
    html: emailShell(`
      ${disclosureHtml('Fare links lead to the site that handles purchase and payment. Sparkfare may earn a commission if you buy through links in this email, at no extra cost to you. Fares come from search data and can change or disappear; this is not a quote. Sparkfare does not sell travel.')}
      ${paragraphHtml('The lowest fare we have seen for ' + escapeHtml(fare.display) + ' from ' + escapeHtml(from) + ' is now <strong style="font-family:' + FONT_NUMERALS + ';">' + price + '</strong>' + (dates ? ', for ' + escapeHtml(dates) : '') + '.')}
      ${fare.note ? paragraphHtml(escapeHtml(fare.note)) : ''}
      <p style="margin:0 0 16px;">${linkHtml(escapeHtml(href), 'View fare ↗')}</p>
      ${paragraphHtml("We'll only email you again if the lowest fare drops further.")}
      ${unsubscribeHtml(cancelUrl, 'Stop watching this fare')}
    `),
    text: 'The lowest fare we have seen for ' + fare.display + ' from ' + from + ' is now ' + price + (dates ? ', for ' + dates : '') + '.\n\nSparkfare may earn a commission if you buy through the link. Fares come from search data and are not a quote.\n\n' + href + '\n\nStop watching this fare: ' + cancelUrl + '\n',
  });
  if (response.deferred) return deferredResult(response);
  if (response.error) return { ok: false, mocked: false, error: response.error };
  return { ok: true, mocked: false, response };
}

export async function sendPlanReminderEmail({ email, items, stopUrl, bucket, now }, env = {}) {
  const resend = getResendClient(env);
  if (!resend) return { ok: true, mocked: true, message: 'RESEND_API_KEY not set; plan reminder mocked' };
  const appUrl = env?.APP_URL || 'https://sparkfare.com';
  const blocks = items.map((it) => planItemBlockHtml(it, appUrl, bucket)).join('');
  const text = items.map((it) => it.title + (it.why ? '\n' + it.why : '') + (it.officialUrl ? '\nOfficial page: ' + it.officialUrl : '')).join('\n\n');
  const response = await sendEmailWithGuard(resend, env, {
    stream: 'trip',
    kind: 'plan_reminder',
    budgetNow: now,
    from: env.EMAIL_FROM || process.env.EMAIL_FROM || 'Sparkfare <hello@sparkfare.com>',
    to: email,
    subject: planReminderSubject(items),
    headers: planEmailHeaders(stopUrl),
    html: emailShell(`
      ${paragraphHtml("Here's what's due.")}
      ${blocks}
      ${paragraphHtml('Rules change. Check each official page before you go. Sparkfare does not give legal, immigration or insurance advice.')}
      ${unsubscribeHtml(stopUrl, 'Stop all plan emails')}
    `),
    text: "Here's what's due.\n\n" + text + "\n\nStop all plan emails: " + stopUrl + "\n",
  });
  if (response.deferred) return deferredResult(response);
  if (response.error) return { ok: false, mocked: false, error: response.error };
  return { ok: true, mocked: false, response };
}

// K-C2 (Brand v1 5.2, peak 2): a quiet headline that says only what is true. "You're set." only when nothing is open; otherwise a plain count.
export function youreSetHeadline(doneCount, openCount) {
  if (openCount === 0) return "You're set.";
  return doneCount + ' of ' + (doneCount + openCount) + ' done.';
}

export function youreSetSubject(destination) {
  return 'Your plan for ' + destination + ": what's done and what's open";
}

// Addendum G task G8: the evening-before email. Done items are named; open items carry their official page and (only where a partner does the
// job) their own disclosed partner; the Home card line appears only when the traveler made one. No date in the subject or any link.
export async function sendYoureSetEmail({ email, destination, doneItems = [], openItems = [], homeCard = null, stopUrl, bucket, now }, env = {}) {
  const resend = getResendClient(env);
  if (!resend) return { ok: true, mocked: true, message: "RESEND_API_KEY not set; You're set email mocked" };
  const appUrl = env?.APP_URL || 'https://sparkfare.com';
  const doneHtml = doneItems.length
    ? `<p class="sf-text" style="color:${EMAIL_COLORS.ledger};font-size:15px;font-weight:600;margin:0 0 6px;">Done</p><ul style="margin:0 0 18px;padding-left:20px;">${doneItems.map((i) => `<li class="sf-text" style="color:${EMAIL_COLORS.ledger};font-size:15px;">${escapeHtml(i.title)}</li>`).join('')}</ul>`
    : '';
  const openHtml = openItems.length
    ? `<p class="sf-text" style="color:${EMAIL_COLORS.ledger};font-size:15px;font-weight:600;margin:0 0 10px;">Still open</p>${openItems.map((i) => planItemBlockHtml(i, appUrl, bucket)).join('')}`
    : paragraphHtml('Everything in your plan is done.');
  const cardHtml = homeCard && Array.isArray(homeCard.lines) && homeCard.lines.length
    ? `<p class="sf-text" style="color:${EMAIL_COLORS.ledger};font-size:15px;font-weight:600;margin:0 0 6px;">Your Home card</p>${homeCard.lines.map((l) => paragraphHtml(escapeHtml(l))).join('')}`
    : '';
  const headline = youreSetHeadline(doneItems.length, openItems.length);
  const headlineHtml = `<p class="sf-text" style="font-family:${FONT_HEADLINE};font-weight:500;font-size:28px;line-height:1.2;color:${EMAIL_COLORS.ledger};margin:0 0 14px;">${escapeHtml(headline)}</p>`;
  const text = [
    headline,
    "Here's where your plan for " + destination + ' stands.',
    doneItems.length ? 'Done: ' + doneItems.map((i) => i.title).join('; ') : '',
    openItems.length ? 'Still open: ' + openItems.map((i) => i.title + (i.officialUrl ? ' (' + i.officialUrl + ')' : '')).join('; ') : 'Everything in your plan is done.',
    homeCard && homeCard.lines && homeCard.lines.length ? 'Your Home card: ' + homeCard.lines.join(' ') : '',
    'Stop all plan emails: ' + stopUrl,
  ].filter(Boolean).join('\n\n') + '\n';
  const response = await sendEmailWithGuard(resend, env, {
    stream: 'trip',
    kind: 'youre_set',
    budgetNow: now,
    from: env.EMAIL_FROM || process.env.EMAIL_FROM || 'Sparkfare <hello@sparkfare.com>',
    to: email,
    subject: youreSetSubject(destination),
    headers: planEmailHeaders(stopUrl),
    html: emailShell(`
      ${headlineHtml}
      ${paragraphHtml("Here's where your plan for " + escapeHtml(destination) + ' stands.')}
      ${doneHtml}${openHtml}${cardHtml}
      ${paragraphHtml('Rules change. Check each official page before you go. Sparkfare does not give legal, immigration or insurance advice.')}
      ${unsubscribeHtml(stopUrl, 'Stop all plan emails')}
    `),
    text,
  });
  if (response.deferred) return deferredResult(response);
  if (response.error) return { ok: false, mocked: false, error: response.error };
  return { ok: true, mocked: false, response };
}

// ROADMAP step 65: the weekly standup brief to the owner. Same shape and rationale as the health alert above:
// plain internal mail straight through Resend (not sendEmailWithGuard, which is for real subscribers), never
// throws on a failed send. The content is aggregate counts only.
export async function sendWeeklyStandupEmail(env, { subject, html, text }) {
  const resend = getResendClient(env);
  if (!resend) return { ok: true, mocked: true, message: 'RESEND_API_KEY not set; weekly standup mocked' };
  const to = env.OPS_ALERT_EMAIL || process.env.OPS_ALERT_EMAIL || 'hello@sparkfare.com';
  const response = await resend.emails.send({
    from: env.EMAIL_FROM || process.env.EMAIL_FROM || 'Sparkfare <hello@sparkfare.com>',
    to, subject, html, text,
  });
  if (response.deferred) return deferredResult(response);
  if (response.error) {
    console.error('Weekly standup email failed:', response.error);
    return { ok: false, mocked: false, response };
  }
  return { ok: true, mocked: false, response };
}

// G179: monthly country-guide freshness report to the owner (stale facts, failing official links). Direct via Resend like the weekly standup.
export async function sendGuideFreshnessEmail(env, { subject, html, text }) {
  const resend = getResendClient(env);
  if (!resend) return { ok: true, mocked: true, message: 'RESEND_API_KEY not set; guide freshness email mocked' };
  const to = env.OPS_ALERT_EMAIL || process.env.OPS_ALERT_EMAIL || 'hello@sparkfare.com';
  const response = await resend.emails.send({ from: env.EMAIL_FROM || process.env.EMAIL_FROM || 'Sparkfare <hello@sparkfare.com>', to, subject, html, text });
  if (response.deferred) return deferredResult(response);
  if (response.error) { console.error('Guide freshness email failed:', response.error); return { ok: false, mocked: false, response }; }
  return { ok: true, mocked: false, response };
}

// Step 117: internal ops alert when the weekly affiliate link health check finds a dead partner
// link. Same shape/rationale as sendRevenueHealthAlertEmail above (plain internal mail, not routed
// through sendEmailWithGuard, never throws on a failed send).
export async function sendLinkHealthAlertEmail(env, broken) {
  const resend = getResendClient(env);
  if (!resend) {
    return { ok: true, mocked: true, message: 'RESEND_API_KEY not set; link health alert mocked' };
  }

  const escapeHtml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const to = env.OPS_ALERT_EMAIL || process.env.OPS_ALERT_EMAIL || 'hello@sparkfare.com';
  const plural = broken.length === 1 ? '' : 's';
  const listHtml = broken.map(b =>
    `<li style="margin:0 0 8px;"><strong>${escapeHtml(b.name || b.slug || 'Unknown partner')}</strong> &mdash; ${escapeHtml(b.reason)}<br><span style="color:${EMAIL_COLORS.ledgerMuted};word-break:break-all;">${escapeHtml(b.url)}</span></li>`
  ).join('');

  const response = await resend.emails.send({
    from: env.EMAIL_FROM || process.env.EMAIL_FROM || 'Sparkfare <hello@sparkfare.com>',
    to,
    subject: `Sparkfare affiliate links: ${broken.length} broken link${plural}`,
    html: `<div style="font-family:Arial,sans-serif;font-size:14px;color:${EMAIL_COLORS.ledger};"><p>The weekly affiliate link health check found ${broken.length} broken partner link${plural}. Visitors clicking these are not earning commission:</p><ul>${listHtml}</ul></div>`,
  });

  if (response.deferred) return deferredResult(response);

  if (response.error) {
    console.error('Link health alert email failed:', response.error);
    return { ok: false, mocked: false, response };
  }

  return { ok: true, mocked: false, response };
}

// Mechanic 6: Auto-Generated Sunday Newsletter
export async function sendSundayNewsletter(env, users, originData) {
  const resend = getResendClient(env);
  if (!resend) {
    console.warn('RESEND_API_KEY missing, skipping Sunday newsletter');
    return;
  }

  const { intro, subjectA, subjectB } = originData;
  const allDeals = originData.deals;
  if (!allDeals || allDeals.length === 0) return;
  // Render-time guard (J1 A2/A3). The subject lines were written about the FIRST deal; if that one is no longer showable the subject would
  // be wrong, so the whole origin is skipped rather than sent with a mismatched subject.
  const nowMs = Date.now();
  const zone = ORIGIN_TIME_ZONES[originData.origin] || 'UTC'; // the reader's home-airport zone
  const deals = allDeals.filter((d) => fareStillShowable(d, nowMs));
  if (deals.length === 0 || deals[0] !== allDeals[0]) {
    console.warn('Sunday newsletter skipped for an origin: its first fare is no longer showable');
    return;
  }

  const dealsHtml = deals.map(d => `
    <div style="margin-bottom:20px; padding:15px; border:1px solid ${EMAIL_COLORS.line}; border-radius:6px; background:${EMAIL_COLORS.card};">
      <p style="margin:0 0 5px; font-weight:bold; font-size:16px;">${d.display_name}</p>
      <p style="margin:0 0 10px; color:${EMAIL_COLORS.sage}; font-weight:bold; font-size:18px;">$${d.price} <span style="font-size:12px; font-weight:normal; color:${EMAIL_COLORS.ledgerMuted};">round trip</span></p>
      ${fareNote(d, nowMs, zone) ? `<p style="margin:0 0 10px; font-size:13px; color:${EMAIL_COLORS.ledgerMuted};">${fareNote(d, nowMs, zone)}</p>` : ''}
      <a href="${routeFareLink(env, env.APP_URL || 'https://sparkfare.com', d.booking_link, 'newsletter')}" style="display:inline-block; padding:8px 16px; background:${EMAIL_COLORS.sage}; color:${EMAIL_COLORS.onSage}; text-decoration:none; border-radius:4px; font-weight:bold; font-size:14px;">View Dates</a>
    </div>
  `).join('');

  const bodyHtml = `
    ${paragraphHtml(intro || 'We found some great flight deals from your home airport this week.')}
    <div style="margin: 30px 0;">
      ${dealsHtml}
    </div>
    ${paragraphHtml(FARES_CHANGE_TEXT)}
    ${disclosureHtml(`Prices update daily and may change. ${env?.AWAY_MODE_DISCLAIMER || ''}`)}
  `;

  // Q4: no postal address, no commercial email (the newsletter's batch path does not go through sendEmailWithGuard()).
  const postalAddress = postalAddressOf(env);
  if (!postalAddress) {
    await logBlockedNoPostalAddress(env, 'digest');
    console.error('EMAIL_POSTAL_ADDRESS is not set. Skipping the Sunday newsletter.');
    return;
  }
  const html = withPostalAddress({ html: emailShell(bodyHtml) }, postalAddress).html;

  // F2: the batch path used to skip the bounce/complaint circuit breaker entirely.
  if (await isSendingGuardTripped(env)) {
    console.error('Sending guard is active. Skipping Sunday newsletter.');
    return;
  }

  // Split users 50/50 for A/B testing subject lines based on user ID parity.
  let emailUsers = users.filter(user => user.notify_email !== 0); // default to true if undefined

  // F2: this batch send goes straight to resend.batch.send(), completely bypassing
  // sendEmailWithGuard() -- the only place that checks email_suppressions or attaches
  // List-Unsubscribe headers. The caller's own users query already excludes unsubscribed_at,
  // but a bounced or spam-complained address (suppressed via the Resend webhook, a *separate*
  // signal from unsubscribed_at) had no protection here at all, a direct violation of T7's own
  // "suppressed address never receives an email" acceptance criterion. Filtered out here instead
  // of routing 100s of individual sends through sendEmailWithGuard, since a batch call is the
  // whole point of resend.batch.send().
  if (env?.DB && emailUsers.length > 0) {
    await env.DB.prepare(`
      CREATE TABLE IF NOT EXISTS email_suppressions (
        email TEXT PRIMARY KEY,
        reason TEXT,
        created_at TEXT DEFAULT (datetime('now'))
      )
    `).run();
    // D1 caps a single query at 100 bound parameters, so look suppressions up in chunks -- one
    // big IN (...) list would throw for any origin with more than ~100 subscribers.
    const suppressedSet = new Set();
    const LOOKUP_CHUNK = 90;
    for (let i = 0; i < emailUsers.length; i += LOOKUP_CHUNK) {
      const chunkEmails = emailUsers.slice(i, i + LOOKUP_CHUNK).map((u) => u.email);
      const placeholders = chunkEmails.map(() => '?').join(',');
      const suppressed = await env.DB.prepare(
        `SELECT email FROM email_suppressions WHERE email IN (${placeholders})`
      ).bind(...chunkEmails).all();
      for (const r of suppressed.results || []) suppressedSet.add(r.email);
    }
    emailUsers = emailUsers.filter((u) => !suppressedSet.has(u.email));
  }

  const appUrl = env?.APP_URL || 'https://sparkfare.com';
  const batchRequests = await Promise.all(emailUsers.map(async user => {
    const isEven = user.id.charCodeAt(user.id.length - 1) % 2 === 0;
    const subject = isEven ? subjectA : subjectB;
    const unsubscribeUrl = await buildUnsubscribeUrl(env, user.email);

    return {
      from: env.EMAIL_FROM || process.env.EMAIL_FROM || 'Sparkfare Deals <hello@sparkfare.com>',
      to: [user.email],
      subject: subject || 'Your Sunday Deals are here',
      html: html,
      headers: {
        'X-Entity-Ref-ID': 'newsletter-' + Date.now(),
        'X-AB-Test-Variant': isEven ? 'A' : 'B',
        'List-Unsubscribe': `<${unsubscribeUrl}>`,
        'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
      }
    };
  }));

  const chunkSize = 100;
  for (let i = 0; i < batchRequests.length; i += chunkSize) {
    const chunk = batchRequests.slice(i, i + chunkSize);
    try {
      await resend.batch.send(chunk);
    } catch (e) {
      console.error('Failed to send newsletter batch for origin:', e);
    }
  }

  // Push notifications
  if (env.ENABLE_T7B_PUSH === 'true' && env.DB) {
    const pushUsers = users.filter(user => user.notify_push === 1);
    if (pushUsers.length > 0) {
      const { sendWebPush } = await import('./push.js');
      // User ids are bound parameters, not interpolated into the SQL: an id containing a quote would
      // otherwise break (or inject into) the query. D1 also caps a query at 100 bound parameters, so
      // look subscriptions up in chunks, the same way the suppression lookup above does.
      const subscriptions = [];
      const LOOKUP_CHUNK = 90;
      for (let i = 0; i < pushUsers.length; i += LOOKUP_CHUNK) {
        const chunkIds = pushUsers.slice(i, i + LOOKUP_CHUNK).map(u => u.id);
        const placeholders = chunkIds.map(() => '?').join(',');
        const subs = await env.DB.prepare(`SELECT * FROM push_subscriptions WHERE user_id IN (${placeholders})`).bind(...chunkIds).all();
        subscriptions.push(...(subs.results || []));
      }

      if (subscriptions.length > 0) {
        const title = 'Sparkfare Weekly Deals';
        const body = `We found ${deals.length} great flight deals from your home airport. Check them out!`;
        const pushPayload = { title, body, url: 'https://sparkfare.com' };
        
        await Promise.allSettled(subscriptions.map(sub => {
          return sendWebPush(env, { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, pushPayload);
        }));
      }
    }
  }
}


export async function sendPreDepartureSequenceEmail({ email, destination, departure_at, daysUntil, excludedPartnerIds = [], trip_id, trip_length, passenger_count }, env = {}) {
  const activePartners = await getAwayModePartners(env, { surface: 'email' });
  let available = activePartners;
  if (excludedPartnerIds.length > 0) {
    const filtered = activePartners.filter(p => !excludedPartnerIds.includes(p.slug));
    if (filtered.length > 0) available = filtered;
  }
  const partners = prioritizePartners(available, trip_length);
  const partner = partners[0];
  if (!partner) {
    return { ok: false, error: new Error('No live partners available') };
  }

  const resend = getResendClient(env);
  if (!resend) {
    await logAwayModeEmail(env, { email, partnerId: partner.slug, emailType: 'pre_departure_day_' + daysUntil });
    return { ok: true, mocked: true, message: 'RESEND_API_KEY not set; sequence email mocked', partner_slug: partner.slug };
  }


  const appUrl = env.APP_URL || process.env.APP_URL || 'https://sparkfare.com';
  const unsubscribeUrl = await buildUnsubscribeUrl(env, email);
  const departureDate = formatLongDate(departure_at);

  const title = `Your trip to ${destination} is in ${daysUntil} days`;
  const partnerHtml = partnersListHtml([partner], { appUrl, tripId: trip_id, partnerId: partner.slug, src: 'email_sequence' });

  const response = await sendEmailWithGuard(resend, env, {
    stream: 'trip',
    kind: `prep_${daysUntil}`,
    from: env.EMAIL_FROM || process.env.EMAIL_FROM || 'Sparkfare <hello@sparkfare.com>',
    to: email,
    subject: `Prep for ${destination}: ${partner.name}`,
    html: lifecycleV2Enabled(env) ? lifecycleV2Html({ kind: 'prep', heading: `Prep for ${destination}`, paragraphs: [title + `. Here's one thing to check off your list before you go.`], buttonLabel: LIFECYCLE_COPY.buttons.checklist, buttonHref: `${appUrl}/away-mode`, partners: [partner], appUrl, tripId: trip_id, partnerId: partner.slug, src: 'email_sequence', passengerCount: passenger_count, unsubscribeUrl, tripLength: trip_length, daysUntil }) : emailShell(`
      ${disclosureHtml()}
      ${paragraphHtml(title + `. Here's one thing to check off your list before you go. Pick when you'll do it, such as when you pack your bag:`)}
      ${partnerHtml}
      ${openAppHtml(appUrl)}
      ${unsubscribeHtml(unsubscribeUrl)}
    `),
  });

  if (response.deferred) return deferredResult(response);

  if (response.error) {
    throw new Error(`Resend rejected the send: ${response.error.message || JSON.stringify(response.error)}`);
  }

  await logAwayModeEmail(env, { email, partnerId: partner.slug, emailType: 'pre_departure_day_' + daysUntil });

  return { ok: true, mocked: false, response, partner_slug: partner.slug };
}

// ROADMAP step 74 (Track C of claude_code_pto_fare_calendar_2026-10-09.md).
// Sends an alert email when a watched long weekend's fare drops or appears for the first time.
export async function sendPtoWindowEmail({ email, origin, items }, env = {}) {
  const resend = getResendClient(env);
  if (!resend) {
    return { ok: true, mocked: true, message: 'RESEND_API_KEY not set; PTO window alert mocked' };
  }

  const appUrl = env.APP_URL || process.env.APP_URL || 'https://sparkfare.com';
  const unsubscribeUrl = await buildUnsubscribeUrl(env, email);
  const lead = items[0];
  const originCityName = originCity(origin);

  const formatWindowDates = ptoWindowDates;

  // Q4.2: the watched window's dates stay in the body, not the subject.
  const subject = `A long-weekend fare from ${originCityName}: $${Number(lead.price).toLocaleString('en-US')}`;

  const itemsHtml = items.map((it) => {
    const winDates = formatWindowDates(it.windowStart, it.windowEnd);
    const seenDate = it.foundAt ? new Date(it.foundAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : 'at the last fetch';
    const fareLink = it.bookingLink
      ? `/out/aviasales?url=${encodeURIComponent(it.bookingLink)}&src=pto_email`
      : `/flight/${it.origin.toLowerCase()}/${encodeURIComponent(it.destination)}?src=pto_email`;
    const fullFareUrl = fareLink.startsWith('http') ? fareLink : `${appUrl}${fareLink}`;
    const cancelUrl = `${appUrl}/api/pto-watch/cancel?token=${encodeURIComponent(it.cancelToken)}`;

    return `
      <div style="background:${EMAIL_COLORS.card};border:1px solid ${EMAIL_COLORS.line};border-radius:6px;padding:16px;margin:0 0 16px;">
        <h3 style="font-family:${FONT_HEADLINE};font-size:16px;margin:0 0 6px;color:${EMAIL_COLORS.ledger};">${it.destination} · ${winDates}</h3>
        <p class="sf-text" style="color:${EMAIL_COLORS.ledger};font-size:15px;line-height:1.5;margin:0 0 10px;">
          From <strong style="font-family:${FONT_NUMERALS};">$${Number(it.price).toLocaleString('en-US')}</strong>, lowest fare in search data retrieved ${seenDate}, for these exact dates.
        </p>
        <p style="margin:0 0 12px;">
          ${linkHtml(fullFareUrl, 'View fare ↗')}
        </p>
        <p style="margin:0;font-size:12px;">
          <a href="${cancelUrl}" style="color:${EMAIL_COLORS.ledgerMuted};text-decoration:underline;">Stop watching this weekend</a>
        </p>
      </div>
    `;
  }).join('');

  const response = await sendEmailWithGuard(resend, env, {
    stream: 'alert',
    kind: 'pto_watch',
    from: env.EMAIL_FROM || process.env.EMAIL_FROM || 'Sparkfare <hello@sparkfare.com>',
    to: email,
    subject,
    html: emailShell(`
      ${disclosureHtml('Fare links go to Aviasales, which handles booking and payment. Sparkfare may earn a commission if you buy through links in this email, at no extra cost to you. Fares come from search data and can change or disappear; this is not a quote.')}
      ${paragraphHtml(`Here is the latest fare we have seen for the long-weekend window you asked us to watch from ${originCityName}:`)}
      ${itemsHtml}
      ${paragraphHtml(`Search data is updated daily. We'll only email you again if this fare drops further by at least $15 or 5%.`)}
      ${unsubscribeHtml(unsubscribeUrl)}
    `),
  });

  if (response.deferred) return deferredResult(response);

  if (response.error) {
    throw new Error(`Resend rejected the send: ${response.error.message || JSON.stringify(response.error)}`);
  }

  return { ok: true, mocked: false, response };
}


// ROADMAP step 22e: the one email the Plus waitlist sends before an address is confirmed. A confirmation link only;
// no deals, no partner links, no promotion. Goes through sendEmailWithGuard like every subscriber email, so a
// suppressed address is never mailed and the unsubscribe headers are attached.
export async function sendPlusWaitlistVerifyEmail({ email, verifyUrl }, env = {}) {
  const resend = getResendClient(env);
  if (!resend) {
    return { ok: true, mocked: true, message: 'RESEND_API_KEY not set; Plus waitlist email mocked' };
  }

  const response = await sendEmailWithGuard(resend, env, {
    stream: 'transactional',
    from: env.EMAIL_FROM || process.env.EMAIL_FROM || 'Sparkfare <hello@sparkfare.com>',
    to: email,
    subject: 'Confirm your spot on the Sparkfare Plus waitlist',
    html: emailShell(`
      ${paragraphHtml('Someone, hopefully you, asked to join the Sparkfare Plus waitlist with this address.')}
      ${paragraphHtml('Plus is not available yet and nothing is charged. Confirm below to stay on the list; if you do nothing, you will not be added.')}
      <p style="margin:0 0 16px;">${linkHtml(verifyUrl, 'Confirm my email')}</p>
      ${paragraphHtml('If this was not you, ignore this email.')}
    `),
  });

  if (response.deferred) return deferredResult(response);

  if (response.error) {
    throw new Error(`Resend rejected the send: ${response.error.message || JSON.stringify(response.error)}`);
  }
  return { ok: true, mocked: false, response };
}

// Q5 (Addendum Q, ROADMAP step 171-174, G111): the welcome email W1 and the new verification email. All of it is behind ENABLE_WELCOME_EMAIL ("false");
// the copy is PROPOSED and lives in content/emails/welcome.json so the Hub can review text without reading code.
export function welcomeEmailEnabled(env) {
  return env?.ENABLE_WELCOME_EMAIL === 'true';
}

const fillPlaceholders = (text, values) => String(text).replace(/\{(\w+)\}/g, (m, k) => (k in values ? values[k] : m));

// The verification email with the Q5 copy. `origin` is the signup's home airport (falls back to a generic phrase).
export function verificationCopy(origin) {
  const c = WELCOME_COPY.verification;
  const city = origin ? originCity(origin) : 'your home airport';
  return { subject: c.subject, body: fillPlaceholders(c.body, { City: city }), button: c.button };
}

// Pure: builds the welcome email for one reader. `deals` are the digest's showable deals for the reader's origin (already filtered by
// fareStillShowable); the card is the lowest of them. The basis line appears only when the record carries one (it only does for a verified deal).
export function buildWelcomeEmail({ origin, deals = [], env = {}, now = new Date(), frequency = 'daily' } = {}) {
  const c = WELCOME_COPY.welcome;
  const appUrl = env.APP_URL || 'https://sparkfare.com';
  const city = originCity(origin);
  const values = { City: city, IATA: String(origin || '').toUpperCase() };
  // Guard read 2026-10-29, condition 17: the promise must match what the reader chose. A weekly reader is not told "at most one email a day".
  const weekly = frequency === 'weekly';
  const zone = ORIGIN_TIME_ZONES[origin];
  const nowMs = now.getTime();
  const best = deals
    .filter((d) => d && Number(d.price) > 0 && fareStillShowable(d, nowMs))
    .sort((a, b) => Number(a.price) - Number(b.price))[0] || null;

  let cardHtml = '';
  let cardText = '';
  let routeUrl = null;
  if (best) {
    const asOf = best.found_at ? formatAsOfZoned(best.found_at, zone) : null;
    const basis = best.status === 'deal' && best.basis_text ? best.basis_text : null;
    routeUrl = `${appUrl}/flight/${encodeURIComponent(origin)}/${encodeURIComponent(best.display_name)}`;
    cardHtml = `
      <div class="sf-line" style="margin:0 0 20px;padding:16px;border:1px solid ${EMAIL_COLORS.line};border-radius:8px;background:${EMAIL_COLORS.card};">
        <p class="sf-text" style="margin:0 0 4px;font-size:16px;line-height:24px;color:${EMAIL_COLORS.ledger};">${escapeHtml(originCity(origin))} → ${escapeHtml(best.display_name)}</p>
        <p class="sf-text" style="margin:0 0 4px;font-family:${FONT_NUMERALS};font-size:28px;line-height:36px;color:${EMAIL_COLORS.ledger};">$${Math.round(Number(best.price)).toLocaleString('en-US')} <span style="font-family:${FONT_BODY};font-size:14px;">round trip</span></p>
        ${basis ? `<p class="sf-text" style="margin:0 0 4px;font-size:16px;line-height:24px;color:${EMAIL_COLORS.ledger};">${escapeHtml(basis)}</p>` : ''}
        ${asOf ? `<p class="sf-muted" style="margin:8px 0 0;font-size:14px;line-height:20px;color:${EMAIL_COLORS.ledgerMuted};">Search data retrieved ${escapeHtml(asOf)}.</p>` : ''}
      </div>`;
    cardText = [`${originCity(origin)} -> ${best.display_name}: $${Math.round(Number(best.price))} round trip`, basis, asOf ? `Search data retrieved ${asOf}.` : null].filter(Boolean).join('\n');
  }

  const button = (href, label, primary) => `<p style="margin:0 0 12px;"><a href="${href}" style="display:inline-block;min-height:44px;line-height:44px;padding:0 20px;border-radius:8px;text-decoration:none;font-weight:600;font-size:16px;${primary ? `background:${EMAIL_COLORS.sage};color:${EMAIL_COLORS.onSage};` : `border:1px solid ${EMAIL_COLORS.sage};color:${EMAIL_COLORS.sage};`}">${label}</a></p>`;
  const watchUrl = `${appUrl}/watchlists?origin=${encodeURIComponent(origin)}`;
  const accountUrl = `${appUrl}/account`;
  const postal = postalAddressOf(env);

  // Condition 16: the preheader names "today's board", which only a daily reader with a fare to show can be told; the other cases say what is true.
  const preheader = fillPlaceholders(weekly ? c.preheader_weekly : (best ? c.preheader : c.preheader_no_fare), values);
  const line1 = weekly ? c.line1_weekly : c.line1;
  const noFare = weekly ? c.no_fare_weekly : c.no_fare;
  const subject = fillPlaceholders(weekly ? c.subject_weekly : c.subject, values);

  const bodyHtml = `
    <p class="sf-muted" style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(preheader)}</p>
    ${paragraphHtml(escapeHtml(fillPlaceholders(line1, values)))}
    ${best ? cardHtml + button(routeUrl, escapeHtml(c.primary_link), true) : paragraphHtml(escapeHtml(noFare))}
    ${button(watchUrl, escapeHtml(c.secondary_link), false)}
    ${paragraphHtml(`${escapeHtml(c.pace_line)} ${linkHtml(accountUrl, escapeHtml(c.pace_link))}`)}
  `;

  const text = [
    fillPlaceholders(line1, values),
    '',
    best ? cardText : noFare,
    best ? `${c.primary_link}: ${routeUrl}` : null,
    `${c.secondary_link}: ${watchUrl}`,
    `${c.pace_line} ${c.pace_link}: ${accountUrl}`,
  ].filter((l) => l !== null).join('\n');

  return { subject, preheader, bodyHtml, text, postal, hasCard: Boolean(best) };
}

// Sends W1 once per address, right after a successful confirmation. Returns { sent, reason }.
export async function sendWelcomeEmail({ userId, email, origin, deals = [], frequency = 'daily' }, env = {}) {
  if (!welcomeEmailEnabled(env)) return { sent: false, reason: 'flag_off' };
  if (!env?.DB || !email || !userId) return { sent: false, reason: 'no_db_or_user' };
  if (!origin || !ORIGIN_TIME_ZONES[origin]) return { sent: false, reason: 'no_origin' };
  // Condition 18: the welcome email is commercial in effect (it invites the reader to watch routes), so it fails closed without the postal address, like the digest.
  // Checked before the once-per-address claim, so the reader still gets it after the address is set.
  if (!postalAddressOf(env)) {
    await logBlockedNoPostalAddress(env, 'welcome');
    return { sent: false, reason: 'no_postal_address' };
  }

  try {
    await env.DB.prepare('ALTER TABLE users ADD COLUMN welcome_sent_at TEXT').run();
  } catch (error) {
    if (!/duplicate column/i.test(String(error?.message || error))) throw error;
  }
  // Claim first so two verification clicks cannot both send; released again if the send fails.
  const claim = await env.DB.prepare("UPDATE users SET welcome_sent_at = datetime('now') WHERE id = ? AND welcome_sent_at IS NULL").bind(userId).run();
  if (!claim?.meta?.changes) return { sent: false, reason: 'already_sent' };

  const resend = getResendClient(env);
  if (!resend) {
    await env.DB.prepare('UPDATE users SET welcome_sent_at = NULL WHERE id = ?').bind(userId).run();
    return { sent: false, reason: 'mocked' };
  }
  const built = buildWelcomeEmail({ origin, deals, env, frequency });
  const unsubscribeUrl = await buildUnsubscribeUrl(env, email);
  const footer = `${built.postal ? `<p class="sf-muted" style="margin:16px 0 0;color:${EMAIL_COLORS.ledgerMuted};font-size:12px;line-height:1.5;">${escapeHtml(built.postal)}</p>` : ''}`;
  try {
    // Guard read item 22: W1 invites the reader to watch routes and shows a fare, so it is not transactional. It goes on the care stream (the bounce/complaint
    // guard and stream pauses apply, and it counts toward the two-a-day ceiling) but takes no fare or lifecycle slot. No partner block, no referral block, no affiliate link.
    const response = await sendEmailWithGuard(resend, env, {
      stream: 'care',
      kind: 'welcome',
      from: env.EMAIL_FROM || process.env.EMAIL_FROM || 'Sparkfare <hello@sparkfare.com>',
      to: email,
      subject: built.subject,
      html: `<!doctype html><html lang="en"><body>${emailShell(built.bodyHtml + unsubscribeHtml(unsubscribeUrl) + footer)}</body></html>`,
      text: `${built.text}\n\nUnsubscribe: ${unsubscribeUrl}\n${EMAIL_FOOTER_LINE}${built.postal ? `\n${built.postal}` : ''}`,
    });
    if (response.error) throw new Error(response.error.message || JSON.stringify(response.error));
    if (response.deferred) throw new Error('deferred');
    return { sent: true, hasCard: built.hasCard };
  } catch (error) {
    await env.DB.prepare('UPDATE users SET welcome_sent_at = NULL WHERE id = ?').bind(userId).run();
    console.error('Welcome email failed:', error?.message || error);
    return { sent: false, reason: 'error' };
  }
}

// Q8: tells the owner a stream was paused by the guardrails (complaints or hard bounces over the limit). Direct to the ops address, like the other ops mail.
export async function sendStreamPausedEmail(env, breaches) {
  const resend = getResendClient(env);
  if (!resend) return { ok: true, mocked: true, message: 'RESEND_API_KEY not set; stream pause notice mocked' };
  const to = env.OPS_ALERT_EMAIL || process.env.OPS_ALERT_EMAIL || 'hello@sparkfare.com';
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const names = breaches.map((b) => b.stream).join(', ');
  const response = await resend.emails.send({
    from: env.EMAIL_FROM || process.env.EMAIL_FROM || 'Sparkfare <hello@sparkfare.com>',
    to,
    subject: `Sparkfare paused an email stream: ${names}`,
    html: `<div style="font-family:Arial,sans-serif;font-size:14px;color:${EMAIL_COLORS.ledger};"><p>The guardrails paused these streams. Nothing in them sends until you resume them (transactional mail is never paused).</p><ul style="padding-left:18px;">${breaches.map((b) => `<li><strong>${esc(b.stream)}</strong>: ${esc(b.reason)}</li>`).join('')}</ul><p>Resume with <code>POST /api/resume-email-stream</code> (admin secret, body <code>{"stream":"digest"}</code>) once you have looked into it.</p></div>`,
    text: `The guardrails paused these streams:\n\n${breaches.map((b) => `${b.stream}: ${b.reason}`).join('\n')}\n\nResume with POST /api/resume-email-stream (admin secret, body {"stream":"digest"}) once you have looked into it.`,
  });
  if (response.error) {
    console.error('Stream pause email failed:', response.error);
    return { ok: false, mocked: false, response };
  }
  return { ok: true, mocked: false, response };
}

// C1.2 / C1.3: the trip stream v2 (see src/tripStream.js). One short email per stage, sent only to a traveler who tapped Yes.
// `due` comes from collectTripStreamDue(); the copy is in content/emails/trip_stream.json.
export async function sendTripStreamEmail(due, env = {}) {
  const { email, destination, departure_at, trip_id, trip_length, passenger_count, partner_id } = due;
  const resend = getResendClient(env);
  if (!resend) return { ok: true, mocked: true, message: 'RESEND_API_KEY not set; trip stream email mocked' };
  const appUrl = env.APP_URL || process.env.APP_URL || 'https://sparkfare.com';
  const unsubscribeUrl = await buildUnsubscribeUrl(env, email);
  const copy = stageCopy(due, { destination, departureDate: formatLongDate(departure_at) });
  const all = await getAwayModePartners(env, { surface: 'email' });
  const partners = prioritizePartners(all.filter((p) => copy.partnerSlugs.includes(p.slug)), trip_length);
  const response = await sendEmailWithGuard(resend, env, {
    stream: 'trip',
    kind: 'trip_stream',
    from: env.EMAIL_FROM || process.env.EMAIL_FROM || 'Sparkfare <hello@sparkfare.com>',
    to: email,
    subject: copy.subject,
    html: lifecycleV2Enabled(env) ? lifecycleV2Html({ kind: 'trip_stream', heading: copy.subject, paragraphs: [copy.body], buttonLabel: LIFECYCLE_COPY.buttons.checklist, buttonHref: `${appUrl}/away-mode`, partners, appUrl, tripId: trip_id, partnerId: partner_id, src: 'email_trip_stream', passengerCount: passenger_count, unsubscribeUrl, tripLength: trip_length, daysUntil: due.daysUntil ?? null }) : emailShell(`
      ${partners.length ? disclosureHtml() : ''}
      ${paragraphHtml(copy.body)}
      ${groupTravelHtml(passenger_count)}
      ${partners.length ? partnersListHtml(partners, { appUrl, tripId: trip_id, partnerId: partner_id, src: 'email_trip_stream' }) : ''}
      ${openAppHtml(appUrl)}
      ${unsubscribeHtml(unsubscribeUrl)}
    `),
  });
  if (response.deferred) return deferredResult(response);
  if (response.error) throw new Error(`Resend rejected the send: ${response.error.message || JSON.stringify(response.error)}`);
  return { ok: true, mocked: false, response };
}

// C1.3: the same stage as a block at the top of the daily digest, in place of a separate email.
export function tripStreamAlertBlock(due, env = {}) {
  const appUrl = env.APP_URL || process.env.APP_URL || 'https://sparkfare.com';
  const copy = stageCopy(due, { destination: due.destination, departureDate: formatLongDate(due.departure_at) });
  return { heading: copy.subject, body: copy.body, href: `${appUrl}/away-mode`, linkLabel: 'Open your checklist' };
}

// C1.5: the care email (see src/careEmail.js). Three signed links to /prefs; each opens a confirm page and changes nothing until a button is pressed.
export async function sendCareEmail({ email }, env = {}) {
  const resend = getResendClient(env);
  if (!resend) return { ok: true, mocked: true, message: 'RESEND_API_KEY not set; care email mocked' };
  if (!env.UNSUBSCRIBE_SECRET) return { ok: false, error: new Error('UNSUBSCRIBE_SECRET not set') };
  const appUrl = env.APP_URL || process.env.APP_URL || 'https://sparkfare.com';
  const token = encodeURIComponent(await signPrefsToken(email, env.UNSUBSCRIBE_SECRET));
  const link = (choose, label) => `<li class="sf-text" style="margin:0 0 10px;font-size:15px;line-height:1.5;">${linkHtml(`${appUrl}/prefs?token=${token}&choose=${choose}`, label)}</li>`;
  const unsubscribeUrl = await buildUnsubscribeUrl(env, email);
  const response = await sendEmailWithGuard(resend, env, {
    stream: 'care',
    kind: 'care_checkin',
    from: env.EMAIL_FROM || process.env.EMAIL_FROM || 'Sparkfare <hello@sparkfare.com>',
    to: email,
    subject: CARE_COPY.subject,
    html: emailShell(`
      <div style="display:none;max-height:0;overflow:hidden;opacity:0;font-size:1px;line-height:1px;">${CARE_COPY.preheader}</div>
      ${paragraphHtml(CARE_COPY.intro)}
      <ul style="margin:0 0 16px;padding-left:20px;">${link('daily', CARE_COPY.daily)}${link('weekly', CARE_COPY.weekly)}${link('pause', CARE_COPY.pause)}</ul>
      ${paragraphHtml(CARE_COPY.note)}
      ${unsubscribeHtml(unsubscribeUrl)}
    `),
  });
  if (response.deferred) return deferredResult(response);
  if (response.error) throw new Error(`Resend rejected the send: ${response.error.message || JSON.stringify(response.error)}`);
  return { ok: true, mocked: false, response };
}
