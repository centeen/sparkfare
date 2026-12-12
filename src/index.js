
// Workplan Step 96-98: Sparkline generation for 30-day price history
function generateSparklineSvg(prices) {
  if (!prices || prices.length === 0) return '';
  const validPrices = prices.filter(p => typeof p === 'number' && !isNaN(p));
  if (validPrices.length < 2) return '';

  const w = 120;
  const h = 32;
  const paddingY = 4;
  const max = Math.max(...validPrices);
  const min = Math.min(...validPrices);
  const range = max === min ? 1 : max - min;

  const points = validPrices.map((p, i) => {
    const x = (i / (validPrices.length - 1)) * w;
    const y = h - paddingY - ((p - min) / range) * (h - 2 * paddingY);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');

  const lastY = h - paddingY - ((validPrices[validPrices.length - 1] - min) / range) * (h - 2 * paddingY);

  return `
<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="30-day price trend">
  <polyline points="${points}" fill="none" stroke="#2B2620" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/>
  <circle cx="${w}" cy="${lastY.toFixed(1)}" r="2.5" fill="#E8B930"/>
</svg>`.trim();
}

function renderRoutePage(deal, origin, destination, partnersHtml, isThin, env = {}, fare = { state: 'current', note: '' }, notEnoughHistory = false) {
  // F3: `destination` here is the real display_name text (e.g. "Larnaca, Cyprus") -- fine to
  // embed raw in visible text (h1/title/JSON-LD), but a URL needs it percent-encoded, or the
  // comma/space in most real destination names would produce an invalid/mismatched link. The
  // canonical URL in particular must exactly match what the sitemap emits and what the
  // /flight/:origin/:destination handler below expects to decode back out.
  const destPath = encodeURIComponent(destination);
  const metaRobots = isThin ? '<meta name="robots" content="noindex">' : '';
  const canonical = isThin ? '' : `<link rel="canonical" href="https://sparkfare.com/flight/${origin}/${destPath}">`;
  const prices = (deal.observations || []).map(o => o.price);
  const sparklineSvg = generateSparklineSvg(prices);

  const bestPrice = deal.price || 0;
  const basis = deal.basis_text || '';
  // The button says "Get fare alerts", so it goes to the alert signup form on the homepage. It must
  // never go to /departing/: that is the booking interstitial, which treats the path segment as a
  // trip id, tells the visitor "Check your inbox for your pre-trip guide" when they have signed up
  // for nothing, and logs an interstitial_view for a trip that does not exist.
  const ctaLink = `/?origin=${encodeURIComponent(origin)}#signup-form`;

  // JSON-LD
  const jsonLd = isThin ? '' : `
  <script type="application/ld+json">
  {
    "@context": "https://schema.org/",
    "@type": "Product",
    "name": "Flight Deal from ${origin} to ${destination}",
    "offers": {
      "@type": "Offer",
      "priceCurrency": "USD",
      "price": "${bestPrice}",
      "availability": "https://schema.org/InStock"
    }
  }
  </script>`;

  const enableAds = env.ENABLE_T5B_ADS === 'true' && !isThin;
  const adHtml = enableAds ? `
    <div class="ad-slot" style="margin-top: 48px; text-align: center; background: #E3D9C4; padding: 24px; border-radius: 8px;">
      <span style="color: var(--ink-2); font-size: 0.85rem; display: block; margin-bottom: 12px; font-family: Arial, sans-serif;">Advertisement</span>
      <!-- Placeholder for self-serve ad network tag (e.g. AdSense) -->
      <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"></script>
      <ins class="adsbygoogle"
           style="display:block; min-height: 90px;"
           data-ad-client="ca-pub-0000000000000000"
           data-ad-slot="0000000000"
           data-ad-format="auto"
           data-full-width-responsive="true"></ins>
      <script>
           (adsbygoogle = window.adsbygoogle || []).push({});
      </script>
    </div>
  ` : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Cheap flights from ${origin} to ${destination} | Sparkfare</title>
  ${metaRobots}
  ${canonical}
  ${jsonLd}
  <link rel="stylesheet" href="/brand/tokens.css">
<link rel="stylesheet" href="/brand/fonts.css">
<style>
    body {
      margin: 0;
      padding: 0;
      background-color: var(--paper);
      color: var(--ink);
      font-family: var(--font-body);
    }
    header {
      padding: 24px 32px;
      border-bottom: 1px solid var(--line);
    }
    .site-nav { display: flex; gap: 18px; font-size: 0.85rem; margin: 0 0 16px; flex-wrap: wrap; }
    .site-nav a { color: var(--ink-2); text-decoration: none; }
    /* nav tap targets */ @media (max-width: 768px) { .site-nav { gap: 0 18px; } .site-nav a { display: inline-block; padding: 11px 0; } }
    .site-nav a:hover { text-decoration: underline; }
    .site-nav a.brand-link { display: inline-flex; align-items: center; gap: 6px; }
    .brand-mark { width: 16px; height: 16px; flex-shrink: 0; }
    .tagline {
      font-family: var(--font-display);
      font-weight: 500;
      font-size: 1.1rem;
      margin: 0;
    }
    main {
      padding: 48px 32px;
      max-width: 1000px;
      margin: 0 auto;
    }
    h1 {
      font-family: var(--font-display);
      font-weight: 500;
      font-size: 2.5rem;
      margin-top: 0;
      margin-bottom: 48px;
    }
    .columns {
      display: flex;
      gap: 48px;
      flex-wrap: wrap;
    }
    .col {
      flex: 1;
      min-width: 320px;
      background: var(--paper-deep);
      padding: 32px;
      border-radius: 8px;
      box-sizing: border-box;
    }
    .col h2 {
      font-family: var(--font-display);
      font-size: 1.5rem;
      margin-top: 0;
      margin-bottom: 24px;
    }
    .price-display {
      font-family: var(--font-mono);
      font-size: 2rem;
      font-weight: 500;
      margin-bottom: 8px;
    }
    .sparkline-container {
      margin-bottom: 24px;
    }
    .basis {
      color: var(--ink-2);
      font-size: 0.9rem;
      margin-bottom: 32px;
    }
    .cta {
      display: inline-block;
      background: var(--sage);
      color: var(--on-sage);
      text-decoration: none;
      font-weight: 600;
      padding: 14px 32px;
      border-radius: 6px;
      font-size: 1.1rem;
      transition: filter 0.2s;
    }
    .cta:hover {
      filter: brightness(1.05);
    }
    .partners-list {
      list-style: none;
      padding: 0;
      margin: 0;
    }
    .partners-list li {
      margin-bottom: 16px;
      padding-bottom: 16px;
      border-bottom: 1px solid var(--line);
    }
    .partners-list li:last-child {
      border-bottom: none;
      margin-bottom: 0;
      padding-bottom: 0;
    }
    .partner-name {
      font-weight: bold;
      margin-right: 8px;
    }
    .partner-blurb {
      color: var(--ink-2);
      font-size: 0.9rem;
      margin-top: 4px;
      margin-bottom: 8px;
      display: block;
    }
    .partner-link {
      color: var(--ink);
      text-decoration: underline;
      font-size: 0.9rem;
      font-weight: bold;
    }
  </style>
</head>
<body>
<a class="skip-link" href="#main">Skip to content</a>
  <header>
    ${siteNavHtml(env)}
    <p class="tagline">It only sparks when the fare's real.</p>
  </header>
  <main id="main">
    <h1>Flight deals to ${destination}</h1>
    <div class="columns">
      <div class="col">
        <h2>The Fare</h2>
        <div class="price-display">${fare.state === 'gone' ? 'No current fare' : '$' + bestPrice}</div>
        ${fare.note ? `<div class="basis" style="margin-bottom: 12px;">${fare.note}</div>` : ''}
        <div class="sparkline-container">
          ${sparklineSvg}
        </div>
        ${notEnoughHistory
          ? `<div class="basis">We haven't seen enough fares for ${origin} to ${destination} yet.</div>
        <a href="${ctaLink}" class="cta">Get alerts from ${origin}</a>`
          : `<div class="basis">${basis}</div>
        <a href="${ctaLink}" class="cta">Get fare alerts</a>`}
        <p style="font-size: 0.85rem; margin-top: 14px;"><a href="/how-it-works" style="color: var(--ink-2);">How we judge deals</a></p>
      </div>
      
      <div class="col">
        <h2>Everything else, handled.</h2>
        ${env.ENABLE_LEAVE_BY_PLAN === 'true' ? '<p style="font-size: 0.9rem; margin: -4px 0 12px;">Leaving the country? <a href="/plan?src=route">Make your leave-by plan</a>.</p>' : ''}
        <p class="planner-entry" data-planner-entry hidden style="font-size: 0.9rem; margin: -4px 0 12px;">Planning the rest of the trip? <a href="/start">Make a plan for the house, pets, mail and paperwork</a>.</p>
        ${env.ENABLE_LEAVE_READY === 'true' ? '<p style="font-size: 0.9rem; margin: -4px 0 12px;">Leaving soon? <a href="/leave?src=route">Run the leave-ready checklist</a>.</p>' : ''}
        <p class="affiliate-disclosure" style="font-size: 0.85rem; color: var(--ink-2); margin: -8px 0 16px;">Sparkfare may earn a commission if you buy through these partner links, at no extra cost to you. <a href="/disclosure" style="color: inherit;">Read our disclosure</a>.</p>
        <ul class="partners-list">
          ${partnersHtml}
        </ul>
      </div>
    </div>
    ${adHtml}
  </main>
<script src="/nav-auth.js"></script><script>syncNavAuthStateLazy();</script>
<script src="/site-footer.js" defer></script>
<script src="/as-of-local.js" defer></script>
</body>
</html>`;
}


import 'dotenv/config';
import { SITE_NAV_HTML, siteNavHtml } from './siteHeader.js';
import { checkBackupState } from './backupHealth.js';
import { readShadowDiff } from './shadowDiff.js';
import { streamOfTags, checkStreamGuardrails } from './emailStreams.js';
import { isRegistered, missingRequired, uaClassOf, EVENT_REGISTRY } from './events/registry.js';
import { retryWithEventColumns } from './events/schema.js';
import { retentionEnabled, runRetentionAndRecord } from './retention.js';
import { signedPrefsEnabled, signupFrequencyEnabled, handlePrefsGet, handlePrefsPost } from './prefs.js';
import { R2_SERVED_PATHS, serveRankedFile, readLatestFromR2, R2_SERVED_FILES } from './r2Serving.js';
import { localMorningEnabled, hourlyPlan, claimDailyRun, HOURLY_CRON } from './localMorning.js';
import { runDataAlerts, dataAlertsEnabled, DATA_ALERT_CRON } from './dataAlerts.js';
import { writeMetricsDaily } from './metrics/daily.js';
import { normalizeAirportRequest, sanitizeRequestSource, hashIp, rankRequests, MAX_REQUESTS_PER_IP_PER_DAY } from './originRequests.js';
import { sendDailyDealEmailBatch, DIGEST_BATCH_SIZE, ensureGuardTables } from './email.js';
import { sendVerificationEmail, sendDailyDealEmail, sendAwayModeFollowUpEmail, sendBookingConfirmedEmail, sendDepartingSoonEmail, sendSunsetEmail, sendTargetReachedEmail, watchHitAlertBlock, ptoAlertBlock, sendStressValveEmail, sendDepartureBriefingEmail, sendRouteRetrospectiveEmail, sendPreDepartureSequenceEmail, buildArchiveConfig, sendRevenueHealthAlertEmail, sendPlusWaitlistVerifyEmail, sendWelcomeEmail, welcomeEmailEnabled, sendCareEmail, sendTripStreamEmail, tripStreamAlertBlock } from './email.js';
import { sendCareEmails } from './careEmail.js';
import { tripStreamV2Enabled, answerLabels, collectTripStreamDue, markTripStreamSent } from './tripStream.js';
import { Webhook } from 'standardwebhooks';
import { Resend } from 'resend';
import { getEntitlements, watchlistLimitFor, WATCHLIST_LIMIT_REFERRED, REFERRALS_FOR_MORE_WATCHLISTS } from './rewards.js';
import { dealQuality, EMAIL_DEAL_QUALITY_OPTIONS, targetFareFreshness } from './dealQuality.js';
import { freshnessState, fareNote, fareStillShowable } from './priceFreshness.js';
import { ORIGIN_TIME_ZONES } from './originZones.js';
import { computePriceCheck, parseCheckPrice, routeHasHistory } from './priceCheck.js';
import { viewOnPartnerLabel } from './referralCopy.js';
import { readSendingGuardStatus } from './email.js';
import { buildLeaveReadyPlan, normalizeAnswers, QUESTION_KEYS } from './leaveReady.js';
import { verifyReactivateToken, verifyTripTapToken, signTripTapToken, TRIP_TAP_ANSWERS, calendarDaysUntil } from './postClickEmail.js';
import { tripSelfReportEnabled, allTripsExceptNotGoing, allBookedTrips, ANSWER_LABELS } from './tripSelfReport.js';
import { outboundClickMeta } from './botClass.js';
import { signWelcomeToken, verifyWelcomeToken, welcomeUrl } from './welcome.js';
import { longLeaveEnabled, normalizeTripLength, buildLongLeaveLead, tripLengthFromLeaveLength, isLongLeave } from './longLeave.js';
import { meterForPartner, clickContext, meterTrackingEnabled, computeRevenueReport, validatePayoutRows, upsertPayouts, listPayouts, isValidMonth } from './meters.js';

// D-002: partner slugs whose links were removed. /out/<slug> and /go/<slug> redirect to /away-mode and log nothing.
import { resolvePartnerTarget } from './partnerTargets.js';
const RETIRED_PARTNER_SLUGS =new Set(['safetywing']);
import { sendWeeklyStandup } from './weeklyStandup.js';
import { buildPlan, buildIcs, encodeHolidaySet, DEFAULT_HOLIDAY_CODE } from './ptoCalendar.js';
import { PTO_ORIGINS, PTO_LAST_DAY, DEFAULT_BUDGET, isPtoOrigin, parseBudget, holidayKeysFromParams, renderTimeOffIndex, renderTimeOffOrigin, ptoCardText, ptoSitemapUrls, renderTimeOffEmbed } from './ptoPages.js';
import { renderHolidayReport, HOLIDAY_REPORT_CSV, HOLIDAY_DEPARTURES_CSV } from './holidayReport.js';
import { classifyUserAgent } from './botClass.js';
import { recordLanding, storeSignupAttribution, normalizeAttribution, normalizeUtmMedium } from './attribution.js';
import { originCity } from './emailTemplates/helpers.js';
import { skipUnchangedEnabled, classifyDeals, shouldSkipUser, loadPreviousSnapshot, recordSnapshot, lastSentBefore } from './digestChange.js';
import { archiveEditions, archiveWeeklyEditions, weekEndingSunday, handleDigestRequest, renderDigestSitemap, archiveEnabled, archiveWriteEnabled } from './digestArchive.js';
// T4.2: the deal board also lives at /deals (ENABLE_DEALS_PAGE, default off). Until the homepage flip (ENABLE_PLANNER_HOME, T4.5, not built yet)
// the board is still the front page, so /deals is served noindex with its canonical pointing at "/" and stays out of the sitemap. After the
// flip it becomes the indexable home of the board (canonical /deals, in the sitemap).
export function dealsPageIndexable(env) { return dealsPageEnabled(env) && env?.ENABLE_PLANNER_HOME === 'true'; }
export function renderDealsPage(html, indexable) {
  const url = indexable ? 'https://sparkfare.com/deals' : 'https://sparkfare.com/';
  return html
    .replace('<link rel="canonical" href="https://sparkfare.com/">', `<link rel="canonical" href="${url}">`)
    .replace('<meta property="og:url" content="https://sparkfare.com/">', `<meta property="og:url" content="${url}">`);
}

// T4.1: ENABLE_PLANNER_START turns on only the /start page, its /planner/ files and the planner's own event logging and click tags
// (the two-week shadow). Everything else in the planner (saved plans, emails, fare watches, reminders) still needs ENABLE_PLANNER_V11.
import { plannerStartEnabled, dealsPageEnabled } from './plannerFlags.js';
import { homePageEnabled, renderHomePage } from './homePage.js';
export { plannerStartEnabled, dealsPageEnabled };
import { planEventMeta, planClickMeta, CLIENT_PLAN_EVENTS, PLANNER_CLIENT_EVENTS, GATE_EVENTS, PLANNER_SOURCE, PLAN_SOURCE } from './planEvents.js';
import { homeCardEnabled, handleCardCreate, handleCardRemove, handleCardUpdate, handleCardView, purgeHomeCards, homeCardSummary } from './homeCard.js';
import { handleTripPlanSave, handleTripPlanConfirm, handleTripPlanStop, handleTripPlanDone, handleTripPlanView, handleTripPlanIcs, purgeTripPlans, verifiedAddress, tripPlansEnabled } from './tripPlans.js';
import { handleFareWatchCreate, handleFareWatchConfirm, handleFareWatchCancel, runTripFareWatches, tripFareWatchEnabled } from './tripFareWatch.js';
import { runTripReminders, tripPlanCoversTrip, tripRemindersEnabled } from './tripReminders.js';
import { DESTINATION_COUNTRY_MAP as TRIP_COUNTRY_MAP } from './data/leaveByRules.js';
import { planRemindersEnabled, handlePlanOptin, handlePlanConfirm, handlePlanStop, handlePlanDone, runPlanReminders, runYoureSetEmails, planCoversTrip } from './planReminders.js';
import { computeSignupSource, confirmPendingReferral, computeGrowth, growthAdminPageHtml } from './growth.js';
import { ensureClickSchema, recordDelivered, handleClick, markClickedByEmail, purgeDeliveryTimes, PAUSE_RULE } from './clickSignal.js';
import { checkOgHtml } from './checkOg.js';
import { ruleWatcherEnabled, getRuleOverrides, runRuleWatcher, listRulesForAdmin, confirmRule, keepRuleHeld, rulesAdminPageHtml } from './ruleWatcher.js';
import {
  generateState, verifyState, buildAuthorizeUrl, needsRefresh, buildPinPayload,
  exchangeCodeForToken, refreshAccessToken, listBoards, createPin,
  encryptToken, decryptToken, PINTEREST_TOKEN_ROW_ID, PINTEREST_SCOPES, createBoard, pinterestApiBase, pinterestEnvName } from './pinterest.js';

import { initWasm, Resvg } from '@resvg/resvg-wasm';
// `satori/standalone` is the build meant for runtimes that cannot compile WASM from bytes at runtime
// (Cloudflare Workers): it does not bundle Yoga's WASM, so it is supplied as a precompiled module in
// the /og/ handler below. Pinned to satori 0.32.0 in package.json on purpose -- see the comment there.
import satori, { init as initYoga } from 'satori/standalone';
import { html as satoriHtml } from 'satori-html';

let wasmInitialized = false;
let yogaInitialized = false;


// TLV (Tel Aviv) is a deliberate 13th origin, added for a small group of design-partner
// testers -- not a real US-market decision. See CLAUDE.md's "Decisions locked" section.
// Q3: the only email frequencies a person can save. (The stored value `instant` is retired; migration 0038 converts it.)
const SAVABLE_FREQUENCIES = new Set(['daily', 'weekly']);

const VALID_ORIGINS = new Set([
  'JFK','LAX','ORD','ATL','DFW','SFO','MIA','IAD','EWR','SEA','IAH','BOS','DEN','PHX','LAS','PHL','MSP','CLT','DTW','FLL','BWI','AUS','TLV'
]);

// How many watchlists a person may have watching at once, and how many they have. A missing referrals table or any
// read error counts as zero confirmed referrals (the lower limit), so a failure never raises the limit.
async function watchlistAllowance(env, userId) {
  let confirmed = 0;
  let active = 0;
  try {
    const r = await env.DB.prepare("SELECT COUNT(*) AS c FROM referrals WHERE referrer_id = ? AND status = 'confirmed'").bind(userId).first();
    confirmed = r?.c || 0;
  } catch { /* no referrals table yet: zero */ }
  try {
    const a = await env.DB.prepare('SELECT COUNT(*) AS c FROM watchlists WHERE user_id = ? AND notified_at IS NULL').bind(userId).first();
    active = a?.c || 0;
  } catch { /* no watchlists table yet: zero */ }
  return { limit: watchlistLimitFor(confirmed), active, confirmed };
}

// Workplan Step 117 (GTM Plan Update, Phase 19). Monday 09:00 UTC -- must match wrangler.jsonc's
// crons array exactly, same drift risk as the hourly-fetch cron timing. Cloudflare numbers
// days of the week 1 = Sunday (not standard cron), so Monday is 2; '0 9 * * 1' ran on Sundays until 2026-10-13.
const WEEKLY_LINK_HEALTH_CRON = '0 9 * * 2';

// Starts the daily data pipeline on time. GitHub's own scheduler has started daily-fetch.yml 5 to 8 hours
// late every day, but a workflow_dispatch starts within seconds, so this Cloudflare trigger asks GitHub to
// run it. Must match wrangler.jsonc's crons array exactly. daily-fetch.yml keeps its own schedule as a
// fallback; a second run is harmless (same-day prices keep the minimum) and the compile's gate skips a
// duplicate.
const DAILY_FETCH_TRIGGER_CRON = '30 3 * * *';
const GITHUB_REPO = 'centeen/sparkfare';
const DAILY_FETCH_WORKFLOW = 'daily-fetch.yml';

export async function dispatchDailyFetch(env, fetchImpl = fetch) {
  if (!env?.GITHUB_DISPATCH_TOKEN) {
    console.error('Daily fetch dispatch skipped: GITHUB_DISPATCH_TOKEN is not set');
    return { ok: false, skipped: true };
  }
  const res = await fetchImpl(
    `https://api.github.com/repos/${GITHUB_REPO}/actions/workflows/${DAILY_FETCH_WORKFLOW}/dispatches`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.GITHUB_DISPATCH_TOKEN}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'sparkfare-worker',
      },
      body: JSON.stringify({ ref: 'main' }),
    }
  );
  if (res.status !== 204) {
    const detail = await res.text().catch(() => '');
    console.error('Daily fetch dispatch failed:', res.status, detail);
    // GitHub's reply body is an error message ("Bad credentials", "Resource not accessible by personal access
    // token"), never the token, so it is safe to hand back to the admin who asked.
    return { ok: false, status: res.status, detail: detail.slice(0, 300) };
  }
  return { ok: true };
}

// Workplan Step 101 (booking reconciliation). The Travelpayouts statistics campaign ID for the
// Aviasales program -- a *different* numeric ID from the `314524` affiliate marker used in booking
// links. Travelpayouts support stated on 2026-10-13 that Aviasales (including White Label flight
// bookings) is campaign_id 100 and that 569853 is NOT the Aviasales campaign id. 569853 had come
// from the program page URL (app.travelpayouts.com/programs/<id>/about), which is a program id,
// not the statistics campaign id, so the filter below matched no bookings before this change.
// This is a vendor statement; it has not been confirmed against a real paid conversion.
const AVIASALES_CAMPAIGN_ID = 100;

// The statistics API's sub_id for a link tagged `marker=314524.<trip_id>` may come back with a
// leading period (".<trip_id>") per Travelpayouts support, and in principle with the marker
// prefix. Reduce it to the bare trip id before comparing against trips.trip_id.
export function normalizeSubId(raw) {
  if (typeof raw !== 'string') return null;
  let value = raw.trim();
  if (value.startsWith('314524.')) value = value.slice('314524.'.length);
  value = value.replace(/^\.+/, '');
  return value || null;
}

const UNREGISTERED_SEEN = new Set();
export async function logEvent(env, data) {
  if (!env?.DB) return;
  try {
    // F1: T0's `events` table had no CREATE TABLE IF NOT EXISTS guard anywhere in this codebase
    // (every other D1 table added since -- watchlists, early_bird_snapshots, trips, etc. -- gets
    // one inline right before first use). Without it, every INSERT here throws "no such table:
    // events" in production if the table was never created there by hand, silently swallowed by
    // this function's own catch below with nothing but a console.error -- matching exactly the
    // "no analytics as of Sep 23" report. Self-heals on first call, same pattern as every other
    // table in this file.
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
        ts TEXT DEFAULT (datetime('now')),
        ua_class TEXT,
        schema_version INTEGER DEFAULT 1
      )
    `).run();
    // N12: only names in the tracking plan (src/events/registry.js) are written. An unknown name is recorded once per isolate as
    // `unregistered_event` with the name in meta, so a typo or a new event without a registry entry shows up in the data, never silently.
    if (!isRegistered(data.event_type)) {
      const name = String(data.event_type);
      console.error(`logEvent: "${name}" is not in the event registry (src/events/registry.js)`);
      if (UNREGISTERED_SEEN.has(name)) return;
      UNREGISTERED_SEEN.add(name);
      data = { event_type: 'unregistered_event', source: 'registry', meta: { name: name.slice(0, 80) } };
    }
    const missing = missingRequired(data);
    const meta = missing.length ? { ...(data.meta && typeof data.meta === 'object' ? data.meta : {}), _missing: missing } : data.meta;
    const insert = () => env.DB.prepare(`
      INSERT INTO events (id, event_type, user_id, anon_id, origin, route, partner, sub_id, source, meta, ua_class, schema_version)
      VALUES (lower(hex(randomblob(16))), ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      data.event_type,
      data.user_id || null,
      data.anon_id || null,
      data.origin || null,
      data.route || null,
      data.partner || null,
      data.sub_id || null,
      data.source || null,
      meta ? JSON.stringify(meta) : null,
      uaClassOf(data),
      EVENT_REGISTRY[data.event_type].v
    ).run();
    try { await insert(); } catch (error) { await retryWithEventColumns(env, error, insert); }
  } catch (err) {
    console.error("Failed to log event:", err);
  }
}

// Small confirm / result pages for the unsubscribe and reactivate links. A GET never changes state:
// mail scanners and link prefetchers follow GET links, so every state change sits behind a POST button.
function actionPage({ title, message, action = null, button = null, status = 200 }) {
  const esc = (v) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const form = action ? `<form method="POST" action="${esc(action)}"><input type="hidden" name="List-Unsubscribe" value="One-Click"><button type="submit" style="font-size:16px;padding:12px 20px;border:0;border-radius:6px;background:#2B2620;color:#FBF8F0;cursor:pointer;">${esc(button)}</button></form>` : '';
  return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>${esc(title)}</title></head><body style="font-family:Inter,Arial,sans-serif;background:#EDE6D6;color:#2B2620;padding:32px 16px;"><div style="max-width:480px;margin:0 auto;"><h1 style="font-size:22px;font-weight:500;">${esc(title)}</h1><p style="font-size:16px;line-height:1.5;">${esc(message)}</p>${form}</div></body></html>`, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
}

// A browser form POST wants a page back; Gmail's one-click POST wants a short machine answer.
function wantsHtml(request) {
  return (request.headers.get('accept') || '').includes('text/html');
}

function jsonResponse(status, payload) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

// ROADMAP step 35: Pinterest OAuth + Pin creation (admin-only). Reuses the exact same
// shared-secret pattern /admin/metrics already established in this codebase -- there is no
// Clerk-based admin-role concept anywhere in this project's D1 schema, so a real auth system
// would be new scope well beyond this task.
// Pinterest admin sign-in. The secret is never accepted in a URL (it would land in logs and browser history). A script sends
// `Authorization: Bearer <ADMIN_SECRET>`; a person signs in once at /admin/pinterest/login, which sets a one-hour HttpOnly,
// SameSite=Strict cookie (https only) scoped to /admin/pinterest. The cookie holds an expiry and an HMAC of it, never the secret itself.
const ADMIN_COOKIE = 'pinterest_admin';
const ADMIN_COOKIE_SECONDS = 3600;
function constantTimeEqual(a, b) {
  const x = String(a); const y = String(b);
  if (x.length !== y.length) return false;
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return diff === 0;
}
async function adminCookieMac(env, exp) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(env.ADMIN_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode('pinterest-admin:' + exp));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
async function makeAdminCookie(env) {
  const exp = Math.floor(Date.now() / 1000) + ADMIN_COOKIE_SECONDS;
  return `${ADMIN_COOKIE}=${exp}.${await adminCookieMac(env, exp)}; Max-Age=${ADMIN_COOKIE_SECONDS}; Path=/admin/pinterest; HttpOnly; Secure; SameSite=Strict`;
}
async function adminCookieOk(request, env) {
  if (!env?.ADMIN_SECRET) return false;
  const value = parseCookies(request)[ADMIN_COOKIE] || '';
  const [exp, mac] = value.split('.');
  if (!exp || !mac || !(Number(exp) > Date.now() / 1000)) return false;
  return constantTimeEqual(mac, await adminCookieMac(env, exp));
}
async function isAdminAuthorized(request, env) {
  return adminBearerOk(request, env) || await adminCookieOk(request, env);
}
// A page request without a session goes to the sign-in form; anything else gets the JSON 401.
function adminDenied(request) {
  if (request.method === 'GET' && (request.headers.get('Accept') || '').includes('text/html')) {
    return new Response(null, { status: 302, headers: { Location: '/admin/pinterest/login' } });
  }
  return jsonResponse(401, { ok: false, error: 'Unauthorized' });
}

// Manual trigger routes (the /api/send-*, reconcile, health-check and X-post routes). Each one runs a
// real batch job or sends real email, and used to be callable by anyone: POST /api/send-daily-alert
// would mail the daily template to any address a stranger supplied, spending sender reputation and
// risking the bounce/complaint circuit breaker that blocks all guarded email. Nothing calls them over
// HTTP in production (the crons call the functions directly), so they now require ADMIN_SECRET as a
// Bearer token. Header only, not ?secret=: a secret in a URL ends up in access logs and history. Fails
// closed when ADMIN_SECRET is not configured. Constant-time compare.
function adminBearerOk(request, env) {
  const expected = env?.ADMIN_SECRET;
  if (!expected) return false;
  const header = request.headers.get('Authorization') || '';
  if (!header.startsWith('Bearer ')) return false;
  const given = header.slice('Bearer '.length);
  if (given.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= given.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}

function requireAdmin(request, env) {
  return adminBearerOk(request, env) ? null : jsonResponse(401, { ok: false, error: 'Unauthorized' });
}

function parseCookies(request) {
  const header = request.headers.get('Cookie') || '';
  const out = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
  }
  return out;
}

async function getStoredPinterestTokens(env) {
  if (!env?.DB) return null;
  const row = await env.DB.prepare('SELECT * FROM pinterest_tokens WHERE id = ?').bind(PINTEREST_TOKEN_ROW_ID).first();
  if (!row) return null;
  const accessToken = await decryptToken({ ciphertext: row.access_token_ciphertext, iv: row.access_token_iv }, env.PINTEREST_TOKEN_ENCRYPTION_KEY);
  const refreshToken = await decryptToken({ ciphertext: row.refresh_token_ciphertext, iv: row.refresh_token_iv }, env.PINTEREST_TOKEN_ENCRYPTION_KEY);
  return { accessToken, refreshToken, expiresAt: row.expires_at, scopes: row.scopes, connectedAt: row.connected_at };
}

async function storePinterestTokens(env, { accessToken, refreshToken, expiresAt, scopes }) {
  const accessEnc = await encryptToken(accessToken, env.PINTEREST_TOKEN_ENCRYPTION_KEY);
  const refreshEnc = await encryptToken(refreshToken, env.PINTEREST_TOKEN_ENCRYPTION_KEY);
  await env.DB.prepare(`
    INSERT INTO pinterest_tokens (id, access_token_ciphertext, access_token_iv, refresh_token_ciphertext, refresh_token_iv, expires_at, scopes, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'))
    ON CONFLICT(id) DO UPDATE SET
      access_token_ciphertext = excluded.access_token_ciphertext,
      access_token_iv = excluded.access_token_iv,
      refresh_token_ciphertext = excluded.refresh_token_ciphertext,
      refresh_token_iv = excluded.refresh_token_iv,
      expires_at = excluded.expires_at,
      scopes = excluded.scopes,
      updated_at = datetime('now')
  `).bind(PINTEREST_TOKEN_ROW_ID, accessEnc.ciphertext, accessEnc.iv, refreshEnc.ciphertext, refreshEnc.iv, expiresAt, scopes).run();
}

// Refreshes first if the stored token is within 5 minutes of expiry, persisting the refreshed
// token immediately so the next call doesn't redo the same refresh. Throws if nothing is
// connected yet -- every caller below treats that as "connect first," not a silent default.
async function getValidPinterestAccessToken(env) {
  const stored = await getStoredPinterestTokens(env);
  if (!stored) throw new Error('No Pinterest account connected. Visit /admin/pinterest/connect first.');
  if (!needsRefresh(stored.expiresAt)) return stored.accessToken;
  const refreshed = await refreshAccessToken({
    appId: env.PINTEREST_APP_ID,
    appSecret: env.PINTEREST_APP_SECRET,
    refreshToken: stored.refreshToken,
    apiBase: pinterestApiBase(env),
  });
  const expiresAt = new Date(Date.now() + refreshed.expires_in * 1000).toISOString();
  await storePinterestTokens(env, {
    accessToken: refreshed.access_token,
    // Pinterest's refresh response may or may not include a new refresh_token; keep the old one
    // if it doesn't, since the "continuous" refresh token is meant to be reused indefinitely.
    refreshToken: refreshed.refresh_token || stored.refreshToken,
    expiresAt,
    scopes: refreshed.scope || stored.scopes,
  });
  return refreshed.access_token;
}

// Workplan Step 106b -- Passenger Count (roadmap "Group Travel Multiplier"). Clamped to a sane
// 1-9 range rather than trusted as-is: it flows straight into affiliate-copy math ("insure all N
// passengers"), so a garbage or absurd value would corrupt real email content, not just a stored
// number. Defaults to 1 (a solo traveler) whenever omitted -- matches the DB column's own
// DEFAULT 1, so a signup source that never sends this field (the anonymous pSEO landing pages,
// deliberately -- see CLAUDE.md) still gets a sane value with no extra code needed.
function normalizePassengerCount(value) {
  if (value === undefined || value === null || value === '') return 1;
  const n = Math.round(Number(value));
  if (!Number.isFinite(n) || n < 1) return 1;
  return Math.min(n, 9);
}

const TRIP_LENGTH_TOKENS = new Set(['weekend', '4-6', '7-10', '11-14', '2+ weeks', '30_plus']);

function withTripMarker(bookingLink, tripId) {
  const url = new URL(bookingLink);
  if (url.hostname !== 'www.aviasales.com') throw new Error('Invalid booking link');
  url.searchParams.set('marker', `314524.${tripId}`);
  return url.toString();
}

// N10 (Addendum N): the three ranked-deals files also exist as shadow copies ranked from the curated store, in the
// private bucket under serving-shadow/. ENABLE_CURATED_SERVING (default "false"; do not flip before Nov 9 and five clean shadow
// diffs) makes the Worker read those instead of the files in git. Off: this function is exactly what it was. A missing or
// unreadable shadow object falls back to the file in git, never to an empty result.
export const SHADOW_SERVED_FILES = new Set(['sparkfare_ranked_deals.json', 'sparkfare_hourly_ranked_deals.json', 'sparkfare_ranked_deals_other_origins.json']);
export async function loadJsonAsset(env, filename) {
  if (env?.ENABLE_CURATED_SERVING === 'true' && env?.RAW && SHADOW_SERVED_FILES.has(filename)) {
    try {
      const object = await env.RAW.get(`serving-shadow/${filename}`);
      if (object) return await object.json();
    } catch (e) {
      console.error(`curated serving: could not read ${filename} from the shadow store, using the file in git:`, e?.message || e);
    }
  }
  // N14: with R2 serving on, the Worker's own readers see the same copy visitors are served.
  if (R2_SERVED_FILES.includes(filename)) {
    const bytes = await readLatestFromR2(env, filename);
    if (bytes) { try { return JSON.parse(new TextDecoder().decode(bytes)); } catch (e) { console.error(`R2 serving: ${filename} is not valid JSON, using the asset`); } }
  }
  if (!env?.ASSETS) return {};
  const response = await env.ASSETS.fetch(new Request(`https://sparkfare.local/${filename}`));
  if (!response.ok) return {};
  return response.json();
}

async function loadHtmlAsset(env, filename) {
  if (!env?.ASSETS) throw new Error('ASSETS binding not configured');
  const response = await env.ASSETS.fetch(new Request(`https://sparkfare.local/${filename}`));
  if (!response.ok) throw new Error(`Asset not found: ${filename}`);
  return response.text();
}

// Workplan Step 67 (free/paid serving-layer split). A "soft" gate, deliberately -- there's no
// billing yet, so nobody actually has subscription_tier = 'paid' in production today, and the
// underlying JSON files themselves stay public static assets exactly as they already are (same
// non-technical-secrecy precedent already used for the TLV origin: nothing to protect until
// someone has actually paid for it). This just builds the real serving distinction the "Decisions
// locked" tier split describes, so it exists and is tested before there's a paying customer to
// build it against blind.

// The daily email evaluates freshness differently from the live site: the free-tier feeds are
// deliberately 24h+ delayed and the pipeline commits around 11:00 UTC, so at the 08:00 UTC send
// every record is ~21-45h old and its ~1h expires_at window has long passed. Applying the
// site's default rules there rejected 100% of deals (verified against 2026-09-24 data), so every
// subscriber was skipped. Email instead ignores expires_at, allows up to EMAIL_STALENESS_CUTOFF_HOURS
// since found_at (still excludes week-old stale-fallback carry-forwards), and labels prices "as of".
async function applyDealQualityFilter(env, ctx, filtered, dqOptions = {}) {
  const now = new Date();
  const apply = async (arr) => {
    const valid = [];
    for (const deal of (arr || [])) {
      const obs = deal.observations || (deal.price_history ? deal.price_history.map(p => ({price: p, date: new Date().toISOString()})) : []);
      const dq = dealQuality(obs, deal, now, dqOptions);
      if (dq.eligible) {
        deal.basis_text = dq.basis_text || deal.basis_text;
        deal.pct_below_avg = dq.pct_below_avg || deal.pct_below_avg;
        valid.push(deal);
      } else {
        const promise = logEvent(env, {
          event_type: 'deal_suppressed',
          origin: deal.origin,
          route: deal.display_name,
          meta: { price: deal.price, reasons: dq.reasons }
        });
        if (ctx && ctx.waitUntil) ctx.waitUntil(promise);
        else await promise;
      }
    }
    return valid;
  };
  
  filtered.deals = await apply(filtered.deals);
  filtered.featured = await apply(filtered.featured);
  return filtered;
}

function filterDealsByOrigin(combined, origin) {
  const pick = (list) => (list || []).filter((record) => record.origin === origin);
  return {
    deals: pick(combined.deals),
    featured: pick(combined.featured),
    priced_no_deal: pick(combined.priced_no_deal),
    insufficient_history: pick(combined.insufficient_history),
    no_data: pick(combined.no_data),
  };
}

// The ranked-deals file for an origin: JFK's own daily file, or the combined other-origins file.
// Shared by /api/deals, the watchlist checker, the digest and the route retrospective so they can
// never disagree about which data a given route is judged against.
//
// Step 22d (2026-10-09, plus_tier_design_2026-10-07.md section 9): this takes NO tier on purpose.
// It used to return the hourly file for subscription_tier === 'paid', which would have sold speed
// the moment a billing webhook set 'paid'; the design says Plus must not sell speed or earlier
// access. Nothing about a user's tier may select a different data file. If a faster feed is ever
// offered it must be a separate, deliberate decision (ROADMAP step 58), not a side effect of billing.
function rankedDealsFilename(origin) {
  return origin === 'JFK' ? 'sparkfare_ranked_deals.json' : 'sparkfare_ranked_deals_other_origins.json';
}

// The deals a digest for one origin contains: same free-tier file, origin filter and email
// freshness rules for the emailed digest and the public archive, so the two can never disagree.
// `cache` (a Map) lets one run share file loads and per-origin results across many users.
async function loadDigestDeals(env, origin, cache = new Map()) {
  const key = `deals:${origin}`;
  if (cache.has(key)) return cache.get(key);
  const filename = rankedDealsFilename(origin);
  if (!cache.has(filename)) cache.set(filename, await loadJsonAsset(env, filename));
  let filtered = filterDealsByOrigin(cache.get(filename), origin);
  filtered = await applyDealQualityFilter(env, null, filtered, EMAIL_DEAL_QUALITY_OPTIONS);
  // Render-time guard (J1 A2/A3): the compile step drops fares that leave within 48 hours, but a missed pipeline day would let one through.
  const nowMs = Date.now();
  const deals = [...(filtered.deals || []), ...(filtered.featured || [])].filter((deal) => fareStillShowable(deal, nowMs));
  cache.set(key, deals);
  return deals;
}

// Searches every priced category (deals/featured/priced_no_deal) for a specific route -- not
// insufficient_history or no_data, since neither carries a real, current price a target-price
// comparison could trust.
function findRouteRecord(combined, origin, destination) {
  const searchable = [
    ...(combined.deals || []),
    ...(combined.featured || []),
    ...(combined.priced_no_deal || []),
  ];
  return searchable.find((record) => record.origin === origin && record.display_name === destination) || null;
}

// Workplan Step 116 (GTM Plan Update, Phase 19 -- "The Sparkfare Index"). The inverse of a deal:
// routes where today's price sits ABOVE its own 30-day median, not below it -- "how
// overpriced is this route right now," the mirror image of a deal's basis_text figure (which is
// undefined/irrelevant for a route that isn't a deal at all). Reads both the JFK daily file and
// the 24h-delayed combined file for the other 11 US origins -- the same two-file split already
// documented for the pSEO generator (Step 106) -- and deliberately excludes TLV, consistent with
// its existing de-prioritized/not-marketed status (TLV is excluded from every public-facing
// surface, this dashboard included). Only records with a real median_baseline (deals/
// priced_no_deal) are considered -- insufficient_history/no_data records have nothing to compare.
export async function computePriceGougingWatchlist(env) {
  const [jfk, others] = await Promise.all([
    loadJsonAsset(env, 'sparkfare_ranked_deals.json'),
    loadJsonAsset(env, 'sparkfare_ranked_deals_other_origins.json'),
  ]);

  const allRecords = [
    ...(jfk.deals || []), ...(jfk.featured || []), ...(jfk.priced_no_deal || []),
    ...(others.deals || []), ...(others.featured || []), ...(others.priced_no_deal || []),
  ];

  const withGougeRatio = allRecords
    .filter((record) => typeof record.price === 'number' && typeof record.median_baseline === 'number' && record.median_baseline > 0)
    .map((record) => ({
      origin: record.origin,
      destination: record.display_name,
      price: record.price,
      median: record.median_baseline,
      pctAboveMedian: (record.price - record.median_baseline) / record.median_baseline,
      bookingLink: record.booking_link || null,
    }))
    .filter((record) => record.pctAboveMedian > 0)
    .sort((a, b) => b.pctAboveMedian - a.pctAboveMedian);

  return {
    generated_at: new Date().toISOString(),
    watchlist: withGougeRatio.slice(0, 5),
  };
}

// Step 107/116 (GTM Plan Update) -- the X (Twitter) posting broadcaster. Capped to at most one
// post per day per Coby's explicit decision (2026-09-23), after real research showed X's old
// free written-application process no longer exists: every new developer is on pay-per-use
// billing by default, and every post here includes a link (the /deal/ permalink below), which is
// billed at the more expensive per-post-with-a-link rate. One post/day keeps this in the range
// discussed in x_api_developer_application_draft.md rather than scaling uncapped with however
// many deals the board happens to flag on a given day.
function percentEncodeRFC3986(str) {
  return encodeURIComponent(str).replace(/[!*'()]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());
}

async function hmacSha1Base64(key, message) {
  const enc = new TextEncoder();
  const cryptoKey = await crypto.subtle.importKey(
    'raw', enc.encode(key), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']
  );
  const signature = await crypto.subtle.sign('HMAC', cryptoKey, enc.encode(message));
  return btoa(String.fromCharCode(...new Uint8Array(signature)));
}

// OAuth 1.0a User Context signing for X API v2. Only the URL and OAuth parameters go into the
// signature base string -- the JSON request body is deliberately excluded, since the "include
// body params in the signature" rule only applies to application/x-www-form-urlencoded bodies
// (X API v2's POST /2/tweets uses application/json), per X's own OAuth 1.0a documentation.
async function buildOAuth1Header(method, url, keys) {
  const oauthParams = {
    oauth_consumer_key: keys.apiKey,
    oauth_nonce: crypto.randomUUID().replace(/-/g, ''),
    oauth_signature_method: 'HMAC-SHA1',
    oauth_timestamp: Math.floor(Date.now() / 1000).toString(),
    oauth_token: keys.accessToken,
    oauth_version: '1.0',
  };

  const paramString = Object.keys(oauthParams).sort()
    .map((k) => `${percentEncodeRFC3986(k)}=${percentEncodeRFC3986(oauthParams[k])}`)
    .join('&');
  const baseString = `${method.toUpperCase()}&${percentEncodeRFC3986(url)}&${percentEncodeRFC3986(paramString)}`;
  const signingKey = `${percentEncodeRFC3986(keys.apiSecret)}&${percentEncodeRFC3986(keys.accessTokenSecret)}`;
  const signature = await hmacSha1Base64(signingKey, baseString);

  const headerParams = { ...oauthParams, oauth_signature: signature };
  const header = 'OAuth ' + Object.keys(headerParams).sort()
    .map((k) => `${percentEncodeRFC3986(k)}="${percentEncodeRFC3986(headerParams[k])}"`)
    .join(', ');
  return header;
}

// Only ever picks a genuine, dealQuality-eligible deal -- per this project's own honesty rule
// (never display a price claim not backed by the guardrails), a day with no real deal anywhere
// gets no post at all rather than forcing a "featured"/"priced_no_deal" route into deal-shaped
// copy it hasn't earned.
async function pickBestDailyDeal(env) {
  const [jfk, others] = await Promise.all([
    loadJsonAsset(env, 'sparkfare_ranked_deals.json'),
    loadJsonAsset(env, 'sparkfare_ranked_deals_other_origins.json'),
  ]);
  const candidates = [...(jfk.deals || []), ...(others.deals || [])];
  const now = new Date();
  let best = null;
  for (const deal of candidates) {
    const obs = deal.observations || (deal.price_history ? deal.price_history.map(p => ({ price: p, date: now.toISOString() })) : []);
    const dq = dealQuality(obs, deal, now);
    if (!dq.eligible) continue;
    // The percentage is measured against the 30-day MEDIAN, the same baseline dealQuality judges
    // the deal on and basis_text states everywhere else (never the mean-based pct_below_avg).
    const pctBelowMedian = dq.baseline > 0 ? (dq.baseline - Number(deal.price)) / dq.baseline : 0;
    if (!best || pctBelowMedian > best.pct_below_median) best = { ...deal, pct_below_median: pctBelowMedian };
  }
  return best;
}

function buildXPostText(deal) {
  const pct = Math.round((deal.pct_below_median || 0) * 100);
  const price = Math.round(deal.price);
  const date = new Date().toISOString().slice(0, 10);
  const link = `https://sparkfare.com/deal/${deal.origin}/${encodeURIComponent(deal.display_name)}/${date}`;
  return `${deal.origin} to ${deal.display_name}: $${price} round trip -- ${pct}% below its 30-day median. Seen in search data; price can differ on the booking site.\n\n${link}`;
}

export async function sendDailyXPost(env) {
  if (env?.ENABLE_X_BROADCASTER !== 'true') {
    return { ok: true, sent: false, reason: 'disabled' };
  }
  const keys = {
    apiKey: env?.X_API_KEY,
    apiSecret: env?.X_API_SECRET,
    accessToken: env?.X_ACCESS_TOKEN,
    accessTokenSecret: env?.X_ACCESS_TOKEN_SECRET,
  };
  if (!keys.apiKey || !keys.apiSecret || !keys.accessToken || !keys.accessTokenSecret) {
    return { ok: true, sent: false, reason: 'not_configured' };
  }

  if (env?.DB) {
    // F1: see logEvent()'s own comment -- events had no creation guard anywhere, so this SELECT
    // would throw "no such table" before ever reaching the actual post, silently failing the
    // daily X broadcaster's dedupe check (and, since this SELECT has no try/catch of its own, the
    // whole function) every run.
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
    const today = new Date().toISOString().slice(0, 10);
    const already = await env.DB.prepare(
      `SELECT id FROM events WHERE event_type = 'x_post_sent' AND date(ts) = ? LIMIT 1`
    ).bind(today).first();
    if (already) {
      return { ok: true, sent: false, reason: 'already_posted_today' };
    }
  }

  const deal = await pickBestDailyDeal(env);
  if (!deal) {
    await logEvent(env, { event_type: 'x_post_skipped_no_deal' });
    return { ok: true, sent: false, reason: 'no_eligible_deal' };
  }

  const url = 'https://api.x.com/2/tweets';
  const text = buildXPostText(deal);
  const authHeader = await buildOAuth1Header('POST', url, keys);
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: authHeader },
    body: JSON.stringify({ text }),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    console.error('X post failed:', response.status, JSON.stringify(body));
    return { ok: false, sent: false, status: response.status, body };
  }

  await logEvent(env, {
    event_type: 'x_post_sent',
    origin: deal.origin,
    route: deal.display_name,
    meta: { price: deal.price, pct_below_median: deal.pct_below_median, tweet_id: body?.data?.id },
  });
  return { ok: true, sent: true, tweet_id: body?.data?.id };
}

function priceGougingIndexHtml(data) {
  const rows = data.watchlist.map((route) => `
    <tr>
      <td>${route.origin} → ${route.destination}</td>
      <td style="font-family:'IBM Plex Mono','Courier New',monospace;">$${Number(route.price).toLocaleString('en-US')}</td>
      <td style="font-family:'IBM Plex Mono','Courier New',monospace;">$${Number(route.median).toFixed(0)}</td>
      <td>+${Math.round(route.pctAboveMedian * 100)}%</td>
    </tr>
  `).join('');

  return `<!doctype html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>The Sparkfare Index | Sparkfare</title>
<link rel="stylesheet" href="/brand/tokens.css">
<link rel="stylesheet" href="/brand/fonts.css">
<style>
  body{margin:0;background:var(--paper);color:var(--ink);font:16px 'Segoe UI',sans-serif;}
  .wrap{max-width:760px;margin:0 auto;padding:48px 20px 80px;}
  h1{font-size:2rem;letter-spacing:-0.03em;margin:0 0 8px;}
  .sub{color:var(--ink-2);margin:0 0 24px;max-width:56ch;}
  table{width:100%;border-collapse:collapse;background:var(--card);border:1px solid var(--line);border-radius:6px;overflow:hidden;}
  th,td{text-align:left;padding:12px 14px;border-bottom:1px solid var(--line);font-size:0.92rem;}
  th{color:var(--ink-2);font-weight:600;font-size:0.8rem;text-transform:uppercase;letter-spacing:0.04em;}
  tr:last-child td{border-bottom:none;}
  a{color:var(--sage);}
  .site-nav { display: flex; gap: 18px; font-size: 0.85rem; margin-bottom: 20px; flex-wrap: wrap; }
  .site-nav a { color: var(--ink-2); text-decoration: none; }
  /* nav tap targets */ @media (max-width: 768px) { .site-nav { gap: 0 18px; } .site-nav a { display: inline-block; padding: 11px 0; } }
  .site-nav a:hover { text-decoration: underline; }
  .site-nav a.brand-link { display: inline-flex; align-items: center; gap: 6px; }
  .brand-mark { width: 16px; height: 16px; flex-shrink: 0; }
</style></head>
<body><div class="wrap">
    ${SITE_NAV_HTML}
  <h1>The Sparkfare Index</h1>
  <p class="sub">The 5 routes currently priced furthest above their own 30-day median, across our tracked origins. Updated whenever this page is requested. <a href="/">See today's real deals →</a></p>
  <table>
    <thead><tr><th>Route</th><th>Today</th><th>30-day median</th><th>Above median</th></tr></thead>
    <tbody>${rows || '<tr><td colspan="4">No priced routes are currently above their 30-day median.</td></tr>'}</tbody>
  </table>
</div>
<script src="/nav-auth.js"></script><script>syncNavAuthStateLazy();</script>
</body></html>`;
}

// Workplan Step 122 (GTM Launch Plan, Phase 20 -- Zero-CAC KPI dashboard), scoped with the user
// directly 2026-09-13: the source doc's 3 categories (Acquisition Velocity via organic search
// impressions/co-registration/social clicks, Viral Coefficient, Away Mode revenue ARPU) can't all
// be built from real data today -- there's no analytics/Search Console API integration anywhere
// in this project, and Steps 107/108 (the social broadcaster and co-registration) are themselves
// still blocked on external API credentials that don't exist. Away Mode ARPU specifically can't
// be computed either: SafetyWing/Bounce/US Global Mail are Coby's personal referral links with no
// sub-ID tracking, the exact gap step92_revenue_share_tradeoffs.md already documents in detail.
// Built from real D1 data only, per the user's explicit choice -- every number here is real,
// gaps are labeled as not-yet-tracked rather than guessed at:
//   - Viral Coefficient -> the real referral mechanics (Step 93): how many users have
//     successfully referred at least one friend, and what fraction of all signups arrived via a
//     referral.
//   - Acquisition Velocity -> pSEO signup volume (Step 106's partner_id: 'pseo' tag) stands in for
//     the undoable "organic search impressions" metric -- it's the one acquisition number this
//     project can actually attribute today.
//   - Revenue -> real flight-booking revenue per user (trips.price_eur from reconcileBookings,
//     Step 101) stands in for the undoable "Away Mode ARPU".
// Away Move 3: a signed-in user's saved Leave-ready answers (users.leave_answers, migration 0017).
// Both helpers are no-ops unless ENABLE_LEAVE_READY is "true" and never throw: a missing column or database
// just means "not saved" / null, so the rest of /api/preferences and /api/account keep working.
export async function saveLeaveAnswers(env, userId, raw) {
  if (env.ENABLE_LEAVE_READY !== 'true' || !env?.DB || !userId) return { saved: false, reason: 'off' };
  let answers = raw;
  if (typeof raw === 'string') { try { answers = JSON.parse(raw); } catch { return { saved: false, reason: 'invalid' }; } }
  if (!answers || typeof answers !== 'object' || Array.isArray(answers)) return { saved: false, reason: 'invalid' };
  const normalized = normalizeAnswers(answers);
  try {
    const result = await env.DB.prepare('UPDATE users SET leave_answers = ? WHERE id = ?').bind(JSON.stringify(normalized), userId).run();
    return { saved: !!result?.meta?.changes, reason: result?.meta?.changes ? undefined : 'no user row', answers: normalized };
  } catch (error) {
    console.error('leave_answers save failed:', error.message);
    return { saved: false, reason: 'unavailable' };
  }
}

export async function readLeaveAnswers(env, userId) {
  try {
    const row = await env.DB.prepare('SELECT leave_answers FROM users WHERE id = ?').bind(userId).first();
    return row?.leave_answers ? normalizeAnswers(JSON.parse(row.leave_answers)) : null;
  } catch {
    return null;
  }
}

export async function computeKPIs(env) {
  if (!env?.DB) return null;

  const scalar = async (sql, fallback = 0) => {
    try {
      const row = await env.DB.prepare(sql).first();
      const value = row ? Object.values(row)[0] : null;
      return typeof value === 'number' ? value : fallback;
    } catch (error) {
      console.error(`KPI query failed (${sql}):`, error.message);
      return fallback;
    }
  };

  const totalUsers = await scalar('SELECT COUNT(*) FROM users');
  const verifiedUsers = await scalar('SELECT COUNT(*) FROM users WHERE verified_email = 1');
  const activeSubscribers = await scalar('SELECT COUNT(*) FROM users WHERE is_subscribed = 1');
  // The early send was retired 2026-10-20, so the old early_access column no longer grows. Referral progress is read from the
  // referrals table instead: confirmed referrals, and how many people have enough of them for the watchlist tier (hub tier 3).
  const confirmedReferrals = await scalar("SELECT COUNT(*) FROM referrals WHERE status = 'confirmed'");
  const watchlistTierUsers = await scalar(`SELECT COUNT(*) FROM (SELECT referrer_id FROM referrals WHERE status = 'confirmed' GROUP BY referrer_id HAVING COUNT(*) >= ${REFERRALS_FOR_MORE_WATCHLISTS})`);
  const uniqueReferrers = await scalar('SELECT COUNT(DISTINCT referred_by) FROM users WHERE referred_by IS NOT NULL');
  const referredSignups = await scalar('SELECT COUNT(*) FROM users WHERE referred_by IS NOT NULL');
  const pseoSignups = await scalar("SELECT COUNT(*) FROM users WHERE partner_id = 'pseo'");

  const totalTrips = await scalar('SELECT COUNT(*) FROM trips');
  const bookedTrips = await scalar("SELECT COUNT(*) FROM trips WHERE status = 'booked'");
  const totalRevenueEur = await scalar("SELECT COALESCE(SUM(price_eur), 0) FROM trips WHERE status = 'booked' AND price_eur IS NOT NULL");

  // Away Move 2: self-reported trip answers (columns from migration 0016; each count falls back to 0 if they are missing).
  const selfBooked = await scalar("SELECT COUNT(*) FROM trips WHERE booking_self_report = 'booked'");
  const selfNotYet = await scalar("SELECT COUNT(*) FROM trips WHERE booking_self_report = 'not_yet'");
  const selfNotGoing = await scalar("SELECT COUNT(*) FROM trips WHERE booking_self_report = 'not_going'");
  const selfBookedAlsoConfirmed = await scalar("SELECT COUNT(*) FROM trips WHERE booking_self_report = 'booked' AND status = 'booked'");

  const totalWatchlists = await scalar('SELECT COUNT(*) FROM watchlists');
  const notifiedWatchlists = await scalar('SELECT COUNT(*) FROM watchlists WHERE notified_at IS NOT NULL');

  const allRows = async (sql, fallback = []) => {
    try {
      const res = await env.DB.prepare(sql).all();
      return res.results || fallback;
    } catch (error) {
      console.error(`KPI query failed (${sql}):`, error.message);
      return fallback;
    }
  };

  const weeklyEvents = await allRows(`
    SELECT
      strftime('%Y-%W', ts) as week,
      SUM(CASE WHEN event_type = 'signup' THEN 1 ELSE 0 END) as signups,
      SUM(CASE WHEN event_type = 'referral_signup' THEN 1 ELSE 0 END) as referral_signups,
      SUM(CASE WHEN event_type = 'alert_email_sent' THEN 1 ELSE 0 END) as emails_sent,
      SUM(CASE WHEN event_type = 'email_open' THEN 1 ELSE 0 END) as email_opens,
      SUM(CASE WHEN event_type = 'email_click' THEN 1 ELSE 0 END) as email_clicks,
      SUM(CASE WHEN event_type = 'check_run' THEN 1 ELSE 0 END) as check_runs,
      SUM(CASE WHEN event_type = 'check_share' THEN 1 ELSE 0 END) as check_shares,
      SUM(CASE WHEN event_type = 'check_signup' THEN 1 ELSE 0 END) as check_signups
    FROM events
    GROUP BY week
    ORDER BY week DESC
    LIMIT 12
  `);

  const outboundClicks = await allRows(`
    SELECT
      strftime('%Y-%W', ts) as week,
      partner,
      COUNT(*) as clicks
    FROM events
    WHERE event_type = 'outbound_click' AND partner IS NOT NULL
      AND (COALESCE(ua_class, json_extract(meta, '$.ua_class')) IS NULL OR COALESCE(ua_class, json_extract(meta, '$.ua_class')) != 'bot')
    GROUP BY week, partner
    ORDER BY week DESC, clicks DESC
    LIMIT 50
  `);

  // Clicks whose User-Agent identified a crawler, link-preview fetcher or HTTP library. Kept out of
  // outbound_clicks above so launch numbers are not inflated by them; shown here so the volume is visible.
  const botOutboundClicks = await allRows(`
    SELECT strftime('%Y-%W', ts) as week, COUNT(*) as clicks
    FROM events
    WHERE event_type = 'outbound_click' AND COALESCE(ua_class, json_extract(meta, '$.ua_class')) = 'bot'
    GROUP BY week
    ORDER BY week DESC
    LIMIT 12
  `);

  // F0: payouts now live in partner_payouts (entered through /admin/payouts). The old partner_conversions table is
  // still read as a fallback so a month entered there before F0 keeps showing.
  let partnerConversions = await allRows(`
    SELECT
      partner_id as partner,
      month,
      conversions as reported_conversions,
      amount_usd as reported_revenue
    FROM partner_payouts
    ORDER BY month DESC, amount_usd DESC
  `);
  if (!partnerConversions.length) {
    partnerConversions = await allRows(`
      SELECT
        slug as partner,
        month,
        reported_conversions,
        reported_revenue
      FROM partner_conversions
      ORDER BY month DESC, reported_revenue DESC
    `);
  }

  const cohorts = await allRows(`
    SELECT
      strftime('%Y-%W', s.ts) as signup_week,
      COUNT(DISTINCT s.user_id) as cohort_size,
      COUNT(DISTINCT CASE WHEN e.ts <= datetime(s.ts, '+14 days') THEN e.user_id END) as engaged_users
    FROM events s
    LEFT JOIN events e ON s.user_id = e.user_id AND e.event_type IN ('email_open', 'email_click')
    WHERE s.event_type = 'signup'
    GROUP BY signup_week
    ORDER BY signup_week DESC
    LIMIT 12
  `);

  return {
    generated_at: new Date().toISOString(),
    viral: {
      unique_referrers: uniqueReferrers,
      referred_signups: referredSignups,
      total_users: totalUsers,
      referrer_rate: totalUsers > 0 ? uniqueReferrers / totalUsers : 0,
      viral_coefficient: totalUsers > 0 ? referredSignups / totalUsers : 0,
      confirmed_referrals: confirmedReferrals,
      watchlist_tier_users: watchlistTierUsers,
    },
    acquisition: {
      pseo_signups: pseoSignups,
      total_users: totalUsers,
      verified_users: verifiedUsers,
      active_subscribers: activeSubscribers,
    },
    revenue: {
      total_trips: totalTrips,
      booked_trips: bookedTrips,
      booking_conversion_rate: totalTrips > 0 ? bookedTrips / totalTrips : 0,
      total_revenue_eur: totalRevenueEur,
      revenue_per_active_subscriber_eur: activeSubscribers > 0 ? totalRevenueEur / activeSubscribers : 0,
    },
    trip_self_reports: {
      booked: selfBooked,
      not_yet: selfNotYet,
      not_going: selfNotGoing,
      // Compare with revenue.booked_trips (Travelpayouts-confirmed). A self-report is a signal, not proof of a paid booking.
      self_booked_and_travelpayouts_booked: selfBookedAlsoConfirmed,
      self_booked_not_yet_confirmed: Math.max(0, selfBooked - selfBookedAlsoConfirmed),
      travelpayouts_booked: bookedTrips,
    },
    watchlists: {
      total: totalWatchlists,
      notified: notifiedWatchlists,
    },
    away_mode_sequence: {
      stages: await allRows(`
        SELECT stage, COUNT(*) as deliveries, SUM(CASE WHEN status = 'sent' THEN 1 ELSE 0 END) as sent
        FROM pre_departure_sequence_deliveries
        GROUP BY stage
        ORDER BY stage DESC
      `),
      total_sent: await scalar("SELECT COUNT(*) FROM pre_departure_sequence_deliveries WHERE status = 'sent'"),
      departing_soon_single_touch_sent: await scalar("SELECT COUNT(*) FROM departing_soon_deliveries WHERE status = 'sent'"),
    },
    weekly_events: weeklyEvents,
    outbound_clicks: outboundClicks.map((row) => ({ ...row, meter: meterForPartner(row.partner) || 'unknown' })),
    bot_outbound_clicks: botOutboundClicks,
    partner_conversions: partnerConversions,
    cohorts: cohorts
  };
}

// ROADMAP step 35: minimal admin-only Pinterest status page. Deliberately shows no human-readable
// account name -- that needs GET /v5/user_account, which needs the user_accounts:read scope this
// task's own scope list doesn't include; see src/pinterest.js's top comment. noindex/nofollow
// matches /kpi's own precedent for an admin page that happens to be reachable without being in
// run_worker_first.
const escapeAdminHtml = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

function pinterestStatusHtml({ connected, scopes, expiresAt, environment = 'production' }) {
  // The sign-in cookie covers these links; with no session they go to the sign-in form.
  const links = `<p><a href="/admin/pinterest/connect">${connected ? 'Reconnect' : 'Connect'} Pinterest</a></p>
${connected ? '<p><a href="/admin/pinterest/boards">Choose a board &amp; create a Pin</a></p>' : ''}`;
  return `<!doctype html><html lang="en"><head><meta charset="UTF-8">
<title>Pinterest connection | Sparkfare admin</title>
<meta name="robots" content="noindex, nofollow">
<link rel="stylesheet" href="/brand/tokens.css">
<link rel="stylesheet" href="/brand/fonts.css">
<style>body{font-family: var(--font-body);max-width:600px;margin:48px auto;padding:0 20px;color:var(--ink)}
a{color:var(--sage)}.pill{display:inline-block;padding:2px 10px;border-radius:99px;font-size:0.85rem;font-weight:600}
.pill.yes{background:#dff0d8;color:#2d5a2d}.pill.no{background:#f0d8d8;color:#5a2d2d}</style></head>
<body>
<h1>Pinterest connection</h1>
<p>Status: <span class="pill ${connected ? 'yes' : 'no'}">${connected ? 'Connected' : 'Not connected'}</span> &middot; Environment: <strong>${escapeAdminHtml(environment)}</strong></p>
${environment === 'sandbox' ? '<p>Sandbox mode: Pins and boards created here are separate from your real Pinterest account and visible only to you. If you just switched environments, reconnect.</p>' : ''}
${connected ? `<p>Scopes granted: <code>${escapeAdminHtml(scopes)}</code></p><p>Access token expires: ${escapeAdminHtml(expiresAt)}</p>` : ''}
${links}
</body></html>`;
}

function pinterestBoardsHtml(boards, environment = 'production') {
  const options = boards.map((b) => `<option value="${escapeAdminHtml(b.id)}">${escapeAdminHtml(b.name)} (${escapeAdminHtml(b.privacy)})</option>`).join('');
  return `<!doctype html><html lang="en"><head><meta charset="UTF-8">
<title>Create a Pin | Sparkfare admin</title>
<meta name="robots" content="noindex, nofollow">
<link rel="stylesheet" href="/brand/tokens.css">
<link rel="stylesheet" href="/brand/fonts.css">
<style>body{font-family: var(--font-body);max-width:600px;margin:48px auto;padding:0 20px;color:var(--ink)}
label{display:block;margin-top:14px;font-weight:600}input,select{width:100%;padding:8px;margin-top:4px;box-sizing:border-box}
button{margin-top:18px;padding:10px 18px;background:var(--sage);color:var(--on-sage);border:none;border-radius:4px;cursor:pointer}
pre{background:var(--card);border:1px solid var(--line);padding:12px;white-space:pre-wrap;word-break:break-word}</style></head>
<body>
<h1>Create a Pin from a real deal</h1>
<p>Environment: <strong>${escapeAdminHtml(environment)}</strong>${environment === 'sandbox' ? ' (sandbox boards are separate from your real boards; create one below if the list is empty)' : ''}</p>
<form id="board-form" style="margin-bottom:24px">
  <label for="board_name">New board name</label>
  <input id="board_name" placeholder="Sparkfare flight deals">
  <button type="submit">Create board</button>
</form>
<p>Only a deal that currently passes <code>dealQuality</code> can be pinned; ineligible routes are rejected with the real reason.</p>
<form id="pin-form">
  <label for="board_id">Board</label>
  <select id="board_id" required>${options}</select>
  <label for="origin">Origin (IATA, e.g. JFK)</label>
  <input id="origin" required>
  <label for="destination">Destination (exact name, e.g. "Larnaca, Cyprus")</label>
  <input id="destination" required>
  <button type="submit">Create Pin</button>
</form>
<pre id="result" hidden></pre>
<script>
document.getElementById('board-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const result = document.getElementById('result');
  result.hidden = false;
  result.textContent = 'Creating board...';
  try {
    const res = await fetch('/admin/pinterest/board', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: document.getElementById('board_name').value }),
    });
    const data = await res.json();
    result.textContent = JSON.stringify(data, null, 2);
    if (data.ok) setTimeout(() => location.reload(), 1200);
  } catch (err) {
    result.textContent = 'Request failed: ' + err.message;
  }
});
document.getElementById('pin-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const result = document.getElementById('result');
  result.hidden = false;
  result.textContent = 'Creating Pin...';
  try {
    const res = await fetch('/admin/pinterest/pin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        board_id: document.getElementById('board_id').value,
        origin: document.getElementById('origin').value,
        destination: document.getElementById('destination').value,
      }),
    });
    result.textContent = JSON.stringify(await res.json(), null, 2);
  } catch (err) {
    result.textContent = 'Request failed: ' + err.message;
  }
});
</script>
</body></html>`;
}

function kpiDashboardHtml(kpi) {
  const pct = (n) => `${(n * 100).toFixed(1)}%`;
  const eur = (n) => `€${Number(n).toLocaleString('en-US', { maximumFractionDigits: 2 })}`;

  const card = (label, value, note) => `
    <div class="kpi-card">
      <p class="kpi-label">${label}</p>
      <p class="kpi-value">${value}</p>
      ${note ? `<p class="kpi-note">${note}</p>` : ''}
    </div>
  `;

  return `<!doctype html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Zero-CAC KPIs | Sparkfare</title>
<meta name="robots" content="noindex, nofollow">
<link rel="stylesheet" href="/brand/tokens.css">
<link rel="stylesheet" href="/brand/fonts.css">
<style>
  body{margin:0;background:var(--paper);color:var(--ink);font:16px 'Segoe UI',sans-serif;}
  .wrap{max-width:900px;margin:0 auto;padding:48px 20px 80px;}
  h1{font-size:1.8rem;letter-spacing:-0.03em;margin:0 0 4px;}
  h2{font-size:1.1rem;margin:32px 0 12px;}
  .sub{color:var(--ink-2);margin:0 0 8px;font-size:0.85rem;}
  .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:14px;}
  .kpi-card{background:var(--card);border:1px solid var(--line);border-radius:6px;padding:16px 18px;}
  .kpi-label{color:var(--ink-2);font-size:0.75rem;text-transform:uppercase;letter-spacing:0.04em;margin:0 0 6px;}
  .kpi-value{font-family: var(--font-mono);font-size:1.5rem;margin:0;}
  .kpi-note{color:var(--ink-2);font-size:0.78rem;margin:6px 0 0;}
  .gap-note{background:var(--card);border:1px dashed var(--line);border-radius:6px;padding:14px 18px;font-size:0.85rem;color:var(--ink-2);margin-top:32px;}
  .table-wrap{overflow-x:auto;margin:16px 0;background:var(--card);border:1px solid var(--line);border-radius:6px;}
  table{width:100%;border-collapse:collapse;font-size:0.9rem;}
  th,td{padding:12px 16px;text-align:left;border-bottom:1px solid var(--paper);}
  th{color:var(--ink-2);font-weight:600;background:#FDFBFA;white-space:nowrap;}
  tr:last-child td{border-bottom:none;}
  td{font-family: var(--font-mono);}
  td:first-child{font-family:inherit;}
</style></head>
<body><div class="wrap">
  <h1>Zero-CAC KPIs</h1>
  <p class="sub">Generated ${kpi.generated_at}. Every number below is computed directly from real D1 data -- nothing here is estimated or fabricated.</p>

  <h2>Viral Coefficient (referral loop)</h2>
  <div class="grid">
    ${card('Users who referred someone', kpi.viral.unique_referrers, `${pct(kpi.viral.referrer_rate)} of all users`)}
    ${card('Signups via referral', kpi.viral.referred_signups, `${pct(kpi.viral.viral_coefficient)} of all users`)}
    ${card('Confirmed referrals', kpi.viral.confirmed_referrals, 'a friend signed up and opened their first email')}
    ${card('People at the watchlist tier', kpi.viral.watchlist_tier_users, `${REFERRALS_FOR_MORE_WATCHLISTS}+ confirmed referrals (hub tier 3)`)}
  </div>

  <h2>Acquisition Velocity</h2>
  <div class="grid">
    ${card('pSEO signups', kpi.acquisition.pseo_signups, "partner_id = 'pseo' (Step 106)")}
    ${card('Total users', kpi.acquisition.total_users)}
    ${card('Verified users', kpi.acquisition.verified_users)}
    ${card('Active subscribers', kpi.acquisition.active_subscribers, 'is_subscribed = 1 (not sunset-pruned)')}
  </div>

  <h2>Revenue</h2>
  <div class="grid">
    ${card('Booked trips', kpi.revenue.booked_trips, `${pct(kpi.revenue.booking_conversion_rate)} of ${kpi.revenue.total_trips} tracked clicks`)}
    ${card('Total flight revenue', eur(kpi.revenue.total_revenue_eur), 'from reconciled Travelpayouts bookings')}
    ${card('Revenue per active subscriber', eur(kpi.revenue.revenue_per_active_subscriber_eur))}
  </div>

  <h2>Watchlists (Step 115)</h2>
  <div class="grid">
    ${card('Total watchlists', kpi.watchlists.total)}
    ${card('Target reached', kpi.watchlists.notified)}
  </div>

  <h2>Weekly Rollups</h2>
  <div class="table-wrap">
    <table>
      <thead>
        <tr>
          <th>Week</th>
          <th>Signups</th>
          <th>Ref. Signups</th>
          <th>Ref. Share</th>
          <th>Emails Sent</th>
          <th>Opens</th>
          <th>Clicks</th>
          <th>Open Rate</th>
          <th>Click Rate</th>
        </tr>
      </thead>
      <tbody>
        ${(kpi.weekly_events || []).map(row => {
          const openRate = row.emails_sent > 0 ? (row.email_opens / row.emails_sent) : 0;
          const clickRate = row.emails_sent > 0 ? (row.email_clicks / row.emails_sent) : 0;
          const refShare = row.signups > 0 ? ((row.referral_signups || 0) / row.signups) : 0;
          return `
            <tr>
              <td>${row.week}</td>
              <td>${row.signups}</td>
              <td>${row.referral_signups || 0}</td>
              <td>${pct(refShare)}</td>
              <td>${row.emails_sent}</td>
              <td>${row.email_opens}</td>
              <td>${row.email_clicks}</td>
              <td>${pct(openRate)}</td>
              <td>${pct(clickRate)}</td>
            </tr>
          `;
        }).join('')}
      </tbody>
    </table>
  </div>

  <h2>First-14-Day Cohort Engagement</h2>
  <div class="table-wrap">
    <table>
      <thead>
        <tr>
          <th>Signup Week</th>
          <th>Cohort Size</th>
          <th>Engaged Users</th>
          <th>Engagement Rate</th>
        </tr>
      </thead>
      <tbody>
        ${(kpi.cohorts || []).map(row => {
          const rate = row.cohort_size > 0 ? (row.engaged_users / row.cohort_size) : 0;
          return `
            <tr>
              <td>${row.signup_week}</td>
              <td>${row.cohort_size}</td>
              <td>${row.engaged_users}</td>
              <td>${pct(rate)}</td>
            </tr>
          `;
        }).join('')}
      </tbody>
    </table>
  </div>

  <h2>Outbound Clicks by Partner (Weekly)</h2>
  <div class="table-wrap">
    <table>
      <thead>
        <tr>
          <th>Week</th>
          <th>Partner</th>
          <th>Clicks</th>
        </tr>
      </thead>
      <tbody>
        ${(kpi.outbound_clicks || []).map(row => `
          <tr>
            <td>${row.week}</td>
            <td>${row.partner}</td>
            <td>${row.clicks}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>
  </div>

  <h2>Reported Conversions (Monthly)</h2>
  <div class="table-wrap">
    <table>
      <thead>
        <tr>
          <th>Month</th>
          <th>Partner</th>
          <th>Conversions</th>
          <th>Revenue</th>
        </tr>
      </thead>
      <tbody>
        ${(kpi.partner_conversions || []).map(row => `
          <tr>
            <td>${row.month}</td>
            <td>${row.partner}</td>
            <td>${row.reported_conversions}</td>
            <td>$${row.reported_revenue.toFixed(2)}</td>
          </tr>
        `).join('')}
        ${!(kpi.partner_conversions && kpi.partner_conversions.length) ? '<tr><td colspan="4">No manual conversions reported yet.</td></tr>' : ''}
      </tbody>
    </table>
  </div>

  <p class="gap-note">Not tracked here, by design: organic search impressions and social referral clicks
  (no analytics/Search Console API integration exists yet), co-registration lead volume (Step 108,
  blocked on a SparkLoop/Beehiiv account), and full Away Mode affiliate ARPU (SafetyWing/Bounce/US
  Global Mail are personal referral links with no sub-ID tracking -- see
  step92_revenue_share_tradeoffs.md). Revenue above covers flight bookings only.</p>
</div>
</body></html>`;
}

// Workplan Steps 123-126 (Business Plan V2.0, Module A -- the 45-day sunset policy). Protects the
// domain's sender score by pausing users who haven't opened an email in 45 days, before Gmail/
// Apple Mail start flagging the daily send as spam on their behalf. Only considers accounts old
// enough to have had a real 45-day chance to open something -- a brand-new signup with no
// last_opened_at yet (NULL, since nothing has arrived for them to open) must not be pruned just
// because the column is empty. Idempotent by construction: once is_subscribed flips to 0, the
// WHERE clause below no longer matches that user on a later run, so the goodbye email only ever
// fires once per person, without needing a separate delivery-log table.
// Q6 (D-049): the pause rule is clicks first. Pause only when there is NO click in 90 days AND NO open in 45 days, and the account is older than 90 days.
// An open can delay a pause; it can never cause one. (Was: no open in 45 days, account older than 45 days.) See src/clickSignal.js.

export async function pruneInactiveSubscribers(env) {
  if (!env?.DB) return { pruned: 0 };

  await ensureClickSchema(env);
  const candidates = await env.DB.prepare(`
    SELECT email FROM users
    WHERE is_subscribed = 1
      AND created_at <= datetime('now', '-' || ? || ' days')
      AND (last_clicked_at IS NULL OR last_clicked_at <= datetime('now', '-' || ? || ' days'))
      AND (last_opened_at IS NULL OR last_opened_at <= datetime('now', '-' || ? || ' days'))
  `).bind(PAUSE_RULE.minAccountDays, PAUSE_RULE.noClickDays, PAUSE_RULE.noOpenDays).all();

  let pruned = 0;
  for (const candidate of candidates.results || []) {
    const result = await env.DB.prepare(
      'UPDATE users SET is_subscribed = 0 WHERE email = ? AND is_subscribed = 1'
    ).bind(candidate.email).run();
    if (!result?.success || !result.meta?.changes) continue;
    pruned += 1;
    try {
      await sendSunsetEmail({ email: candidate.email }, env);
    } catch (error) {
      console.error(`Sunset email failed for ${candidate.email}:`, error);
    }
  }
  return { pruned };
}

// Workplan Step 115 (Business Plan V2.0, Module B -- target-price watchlists, moved to
// launch-blocker priority given the CTR gap between the general digest (~5%) and personalized
// alerts like this one (35%+ target)). Fires the "Target Reached" email exactly once per
// watchlist -- notified_at IS NULL is both the query filter and the flag flipped right after a
// successful send, the same idempotency shape already used for the sunset pruning above, so no
// separate delivery-log table is needed. Deliberately checks each watchlist against the SAME
// file a user sees on the board for that origin (rankedDealsFilename), the same for every tier
// (step 22d), rather than reading the hourly file.
// Q1: the watchlists whose fare is at or below the target and fresh enough to state. Nothing is marked or sent here, so the daily digest can carry the hit as
// its top block (one email carrying fares a day) and checkWatchlists() below sends only the hits the digest did not carry.
export async function collectWatchHits(env) {
  if (!env?.DB) return { checked: 0, hits: [] };

  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS watchlists (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id),
      origin_iata TEXT NOT NULL,
      destination TEXT NOT NULL,
      target_price INTEGER NOT NULL,
      notified_at TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    )
  `).run();

  const watchlists = await env.DB.prepare(`
    SELECT w.id AS id, w.origin_iata AS origin_iata, w.destination AS destination,
           w.target_price AS target_price, u.email AS email, u.subscription_tier AS subscription_tier
    FROM watchlists w
    JOIN users u ON u.id = w.user_id
    WHERE w.notified_at IS NULL
  `).all();

  const rows = watchlists.results || [];
  if (rows.length === 0) return { checked: 0, hits: [] };

  const fileCache = new Map();
  const hits = [];

  for (const row of rows) {
    const filename = rankedDealsFilename(row.origin_iata);
    if (!fileCache.has(filename)) {
      fileCache.set(filename, await loadJsonAsset(env, filename));
    }
    const combined = fileCache.get(filename);
    const record = findRouteRecord(combined, row.origin_iata, row.destination);
    if (!record || typeof record.price !== 'number' || record.price > row.target_price) continue;

    // The email says the price "is $X" with an as-of time, so only a fare actually seen recently counts. A
    // carried-forward fallback or an old fare is left un-notified (notified_at stays NULL) and re-checked on
    // the next run, when fresher data may exist.
    const freshness = targetFareFreshness(record);
    if (!freshness.fresh) continue;

    hits.push({
      id: row.id, email: row.email, origin: row.origin_iata, destination: row.destination,
      price: record.price, targetPrice: row.target_price, bookingLink: record.booking_link, foundAt: freshness.foundAt,
    });
  }
  return { checked: rows.length, hits };
}

/** Mark a watchlist as notified, once its hit was actually delivered (alone or inside the digest). */
export async function markWatchHitSent(env, hit) {
  const result = await env.DB.prepare("UPDATE watchlists SET notified_at = datetime('now') WHERE id = ? AND notified_at IS NULL").bind(hit.id).run();
  if (result?.success && result.meta?.changes) {
    await logEvent(env, { event_type: 'alert_email_sent', origin: hit.origin, route: hit.destination });
    return true;
  }
  return false;
}

export async function checkWatchlists(env) {
  if (!env?.DB) return { checked: 0, notified: 0 };
  const { checked, hits } = await collectWatchHits(env);
  let notified = 0;
  let deferred = 0;

  for (const hit of hits) {
    try {
      const result = await sendTargetReachedEmail({
        email: hit.email,
        origin: hit.origin,
        destination: hit.destination,
        price: hit.price,
        targetPrice: hit.targetPrice,
        bookingLink: hit.bookingLink,
        foundAt: hit.foundAt,
      }, env);
      // Q1: the reader already has an email with fares today. The watchlist stays un-notified, so the next run finds the hit again.
      if (result?.deferred) { deferred += 1; continue; }
      if (await markWatchHitSent(env, hit)) notified += 1;
    } catch (error) {
      console.error('Target-reached email failed for ' + hit.email + ':', error);
    }
  }

  return { checked, notified, deferred };
}

/**
 * Q1: every alert due today, by lowercase email, ready to be the top block of that reader's digest. Fails open: any error means no alerts are merged and
 * checkWatchlists() / checkPtoWindowWatches() send them alone afterwards. Only for the v2 digest (the v1 email has no place to put them).
 */
export async function collectDigestAlerts(env) {
  const byEmail = new Map();
  if (env?.ENABLE_EMAIL_V2 !== 'true' || !env?.DB) return byEmail;
  const entry = (email) => {
    const key = String(email).toLowerCase();
    if (!byEmail.has(key)) byEmail.set(key, { blocks: [], watchHits: [], ptoItems: [], tripDue: [] });
    return byEmail.get(key);
  };
  try {
    const { hits } = await collectWatchHits(env);
    for (const hit of hits) {
      const e = entry(hit.email);
      e.blocks.push(watchHitAlertBlock(hit, env));
      e.watchHits.push(hit);
    }
  } catch (error) { console.error('Digest alert merge: watch hits failed; they will be sent alone:', error); }
  try {
    const { collectPtoHits, signPtoWatchToken } = await import('./ptoWatch.js');
    const { userAlerts } = await collectPtoHits(env);
    const secret = env.UNSUBSCRIBE_SECRET || env.JWT_SECRET || 'sparkfare-pto-secret';
    for (const [email, items] of userAlerts.entries()) {
      const e = entry(email);
      for (const it of items) {
        const cancelToken = await signPtoWatchToken(it.watch.id, secret);
        e.blocks.push(ptoAlertBlock({
          origin: it.watch.origin_iata, windowStart: it.watch.window_start, windowEnd: it.watch.window_end,
          destination: it.bestFare.destination, price: Number(it.bestFare.price), foundAt: it.bestFare.found_at,
          bookingLink: it.bestFare.booking_link, cancelToken,
        }, env));
        e.ptoItems.push(it);
      }
    }
  } catch (error) { console.error('Digest alert merge: long-weekend hits failed; they will be sent alone:', error); }
  try {
    // C1.3: a trip-stream stage due today goes at the very top of that reader's digest, in place of a separate email.
    for (const due of await collectTripStreamDue(env)) {
      const e = entry(due.email);
      e.blocks.unshift(tripStreamAlertBlock(due, env));
      e.tripDue.push(due);
    }
  } catch (error) { console.error('Digest alert merge: trip stream failed; it will be sent alone:', error); }
  return byEmail;
}

/** After the digest carrying them went out: mark each merged alert as delivered. Never throws. */
export async function commitMergedAlerts(env, merged) {
  try { for (const hit of merged.watchHits) await markWatchHitSent(env, hit); }
  catch (error) { console.error('Marking merged watch hits failed:', error); }
  try {
    if (merged.ptoItems.length) {
      const { commitPtoHits } = await import('./ptoWatch.js');
      await commitPtoHits(env, merged.ptoItems);
    }
  } catch (error) { console.error('Marking merged long-weekend hits failed:', error); }
  try { for (const due of merged.tripDue || []) await markTripStreamSent(env, due, 'digest'); }
  catch (error) { console.error('Marking merged trip stream stages failed:', error); }
  try { await logEvent(env, { event_type: 'alert_merged_into_digest', meta: JSON.stringify({ watch: merged.watchHits.length, pto: merged.ptoItems.length }) }); }
  catch { /* counts only; never blocks */ }
}

export async function sendDailyAlerts(env) {
  // Kill switch for the daily digest (the 08:00 run), including the
  // sunset pruning and goodbye emails that run at the top of it. Only the exact string "false" turns it
  // off, so a missing variable keeps today's behavior. Flip it in wrangler.jsonc and merge (auto-deploys
  // in about 1 to 2 minutes). It does not touch the other lifecycle emails or the weekly newsletter.
  if (env?.ENABLE_DAILY_DIGEST === 'false') return { sent: 0, skipped: 0, reason: 'daily digest disabled (ENABLE_DAILY_DIGEST=false)' };
  if (!env?.DB) return { sent: 0, skipped: 0, reason: 'DB not configured' };

  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS daily_alert_deliveries (
      delivery_key TEXT PRIMARY KEY,
      email TEXT NOT NULL,
      delivered_on TEXT NOT NULL,
      status TEXT NOT NULL,
      error TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    )
  `).run();

  const { pruned } = await pruneInactiveSubscribers(env);

  // Q2 (D-049b): weekly readers get the Sunday weekly edition (sendWeeklyEditions) and nothing else, so they are not in this list on any day.
  // Q3 (D-049): `instant` is retired and migration 0038 turns it into `daily`. It stays matched here so that this code deploying before (or without) that
  // migration can never silently drop a reader; a later cleanup can make this `daily` only.
  const freqCheck = `(frequency = 'daily' OR frequency = 'instant')`;
  const pauseCheck = `(paused_until IS NULL OR datetime(paused_until) < datetime('now'))`;
  
  const users = await env.DB.prepare(
    `SELECT id, email, origin_iata FROM users WHERE verified_email = 1 AND unsubscribed_at IS NULL AND is_subscribed = 1 AND ${pauseCheck} AND ${freqCheck}`
  ).all();
  let sent = 0;
  let skipped = 0;
  let unchanged = 0;
  const deliveredOn = new Date().toISOString().slice(0, 10);
  // E3 (ROADMAP step 21): per-origin comparison with the last-sent digest, computed once per origin per run.
  const skipUnchanged = skipUnchangedEnabled(env);
  const changeCache = new Map();
  const snapshotted = new Set();

  // Real bug found and fixed 2026-09-13: this used to load one shared `deals` array (always JFK's own file) and send THE SAME
  // content to every subscriber whatever their origin_iata. Each origin now gets its own file through rankedDealsFilename(origin),
  // free tier being the correct default for a path with no session; a per-run cache means users sharing an origin do not each
  // trigger a redundant env.ASSETS.fetch().
  const fileCache = new Map();

  // N4 (Addendum N, ROADMAP step 152): the work is done a chunk at a time, not a recipient at a time. The per-recipient version
  // made about eleven D1 queries per subscriber, and Workers Paid allows 1,000 queries per invocation, so it stopped working at
  // roughly 90 subscribers (measured 2026-10-24: 1,096 queries for 100). Now: one query for who was already sent today, one bulk
  // insert of the pending rows, then per chunk of 100 recipients one Resend batch call and a few bulk statements, whatever the
  // number of subscribers. The rules are unchanged: a delivery row per recipient per day (idempotency), failures isolated per
  // recipient, 'unchanged' recipients skipped, an event and a status per result.
  const candidates = users.results || [];
  const sentRows = await env.DB.prepare("SELECT delivery_key FROM daily_alert_deliveries WHERE delivered_on = ? AND status = 'sent'").bind(deliveredOn).all();
  const sentToday = new Set((sentRows.results || []).map((r) => r.delivery_key));
  const todo = [];
  for (const user of candidates) {
    const deliveryKey = `${user.email}:${deliveredOn}`;
    if (sentToday.has(deliveryKey)) { skipped += 1; continue; }
    todo.push({ user, deliveryKey });
  }

  const BULK = 500;
  const chunksOf = (list, n) => { const out = []; for (let i = 0; i < list.length; i += n) out.push(list.slice(i, i + n)); return out; };
  const markStatus = async (rows, status) => {
    // rows: [{ deliveryKey, error? }]
    for (const part of chunksOf(rows, BULK)) {
      await env.DB.prepare(
        `UPDATE daily_alert_deliveries SET status = ?, error = (SELECT json_extract(j.value, '$.e') FROM json_each(?) j WHERE json_extract(j.value, '$.k') = delivery_key)
          WHERE delivery_key IN (SELECT json_extract(value, '$.k') FROM json_each(?))`
      ).bind(status, JSON.stringify(part.map((r) => ({ k: r.deliveryKey, e: r.error ?? null }))), JSON.stringify(part.map((r) => ({ k: r.deliveryKey })))).run();
    }
  };
  const bulkEvents = async (eventType, rows) => {
    if (!rows.length) return;
    try {
      await ensureGuardTables(env);
      for (const part of chunksOf(rows, BULK)) {
        await env.DB.prepare(
          "INSERT INTO events (id, event_type, user_id, origin) SELECT lower(hex(randomblob(16))), ?, json_extract(value, '$.u'), json_extract(value, '$.o') FROM json_each(?)"
        ).bind(eventType, JSON.stringify(part.map((u) => ({ u: u.id, o: u.origin_iata })))).run();
      }
    } catch (error) { console.error(`Failed to log ${eventType} events:`, error); }
  };

  // The pending row for every recipient not yet sent today (INSERT OR REPLACE, as before: a failed row from an earlier run is retried).
  for (const part of chunksOf(todo, BULK)) {
    await env.DB.prepare(
      `INSERT OR REPLACE INTO daily_alert_deliveries (delivery_key, email, delivered_on, status, error)
       SELECT json_extract(value, '$.k'), json_extract(value, '$.e'), ?, 'pending', NULL FROM json_each(?)`
    ).bind(deliveredOn, JSON.stringify(part.map((x) => ({ k: x.deliveryKey, e: x.user.email })))).run();
  }

  // When each recipient was last sent a digest, for skip-if-unchanged: one query for everyone.
  let lastSentByEmail = new Map();
  if (skipUnchanged && todo.length) {
    try {
      const rows = await env.DB.prepare(
        "SELECT email, MAX(delivered_on) AS d FROM daily_alert_deliveries WHERE status = 'sent' AND delivered_on < ? GROUP BY email"
      ).bind(deliveredOn).all();
      lastSentByEmail = new Map((rows.results || []).map((r) => [r.email, r.d]));
    } catch (error) { console.error('Last-sent lookup failed; sending as usual:', error); }
  }

  // Q1: watch hits and long-weekend fares due today ride in the digest as its top block (one email carrying fares a day). Fails open to an empty map.
  const alertsByEmail = await collectDigestAlerts(env);

  const queue = [];
  const unchangedRows = [];
  const failedRows = [];
  const deferredRows = [];
  for (const entry of todo) {
    const { user, deliveryKey } = entry;
    try {
      const deals = await loadDigestDeals(env, user.origin_iata, fileCache);
      if (deals.length === 0) {
        console.warn(`Daily alert: no eligible deals for origin ${user.origin_iata}; skipping ${user.email}`);
        skipped += 1;
        continue;
      }

      // Skip-if-unchanged. Fails open: any error in this block leaves `emailDeals` as the original deals and sends the digest as before.
      let emailDeals = deals;
      if (skipUnchanged) {
        try {
          if (!changeCache.has(user.origin_iata)) {
            const previous = await loadPreviousSnapshot(env, user.origin_iata, deliveredOn);
            changeCache.set(user.origin_iata, classifyDeals(deals, previous));
          }
          const change = changeCache.get(user.origin_iata);
          emailDeals = change.deals;
          if (!change.changed) {
            const lastSentOn = lastSentByEmail.get(user.email) || null;
            if (shouldSkipUser({ changed: false, lastSentOn, today: deliveredOn })) {
              unchangedRows.push({ deliveryKey, user });
              unchanged += 1;
              skipped += 1;
              continue;
            }
          }
        } catch (error) {
          console.error(`Skip-if-unchanged check failed for ${user.origin_iata}; sending as usual:`, error);
          emailDeals = deals;
        }
      }
      queue.push({ deliveryKey, user, deals, emailDeals, merged: alertsByEmail.get(String(user.email).toLowerCase()) || null });
    } catch (error) {
      console.error(`Daily alert failed for ${user.email}:`, error);
      failedRows.push({ deliveryKey, error: error.message });
    }
  }

  if (unchangedRows.length) {
    await markStatus(unchangedRows, 'unchanged');
    await bulkEvents('digest_skipped_unchanged', unchangedRows.map((r) => r.user));
  }

  for (const chunk of chunksOf(queue, DIGEST_BATCH_SIZE)) {
    let results;
    try {
      results = await sendDailyDealEmailBatch(chunk.map((q) => ({ email: q.user.email, origin: q.user.origin_iata, deals: q.emailDeals, userId: q.user.id, alerts: q.merged ? q.merged.blocks : null })), env);
    } catch (error) {
      console.error('Daily alert batch failed:', error);
      results = chunk.map(() => ({ ok: false, error: error.message }));
    }
    const okRows = [];
    const toSnapshot = [];
    chunk.forEach((q, i) => {
      const r = results[i] || { ok: false, error: 'no result' };
      if (r.deferred) {
        // Q1: the send budget held it back (the reader already has an email with fares today, or is at the daily ceiling). Not a failure.
        deferredRows.push({ deliveryKey: q.deliveryKey });
        skipped += 1;
        return;
      }
      if (!r.ok) {
        console.error(`Daily alert failed for ${q.user.email}: ${r.error}`);
        failedRows.push({ deliveryKey: q.deliveryKey, error: r.error });
        return;
      }
      okRows.push(q);
      // Remember what this origin's subscribers were sent today (always, flag or not, so a baseline already exists the day the
      // flag is turned on). Never allowed to affect the send.
      if (!snapshotted.has(q.user.origin_iata)) {
        snapshotted.add(q.user.origin_iata);
        toSnapshot.push(q);
      }
    });
    for (const q of toSnapshot) {
      try { await recordSnapshot(env, q.user.origin_iata, deliveredOn, q.deals); }
      catch (error) { console.error('Digest snapshot write failed:', error); }
    }
    if (deferredRows.length) { await markStatus(deferredRows.splice(0), 'deferred'); }
    // Q1: an alert carried by a digest that actually went out is now delivered; the stand-alone alert jobs will not send it again.
    for (const q of okRows) { if (q.merged && !(results[chunk.indexOf(q)]?.suppressed) ) await commitMergedAlerts(env, q.merged); }
    if (okRows.length) {
      await bulkEvents('alert_email_sent', okRows.map((q) => q.user));
      await markStatus(okRows.map((q) => ({ deliveryKey: q.deliveryKey })), 'sent');
      sent += okRows.length;
    }
    if (failedRows.length) { await markStatus(failedRows.splice(0), 'failed'); }
  }
  if (failedRows.length) await markStatus(failedRows, 'failed');

  return { sent, skipped, unchanged, pruned };
}

// Q2 (D-049b, G113): the Sunday weekly edition, emailed to readers whose frequency is 'weekly'. It is the edition archiveWeeklyEditions()
// stored for the week ending today, personalised at send time (own unsubscribe link, preferences, postal footer). It runs after the archive
// step in the 08:00 run. One delivery row per address per day, in the same table as the daily digest, so a reader never gets both.
// An origin with no stored edition (fewer than 3 dailies behind it) gets nothing that Sunday and the gap is logged.
export async function sendWeeklyEditions(env, { now = new Date() } = {}) {
  if (env?.ENABLE_DAILY_DIGEST === 'false') return { sent: 0, skipped: 0, reason: 'daily digest disabled (ENABLE_DAILY_DIGEST=false)' };
  if (!env?.DB) return { sent: 0, skipped: 0, reason: 'DB not configured' };
  if (now.getUTCDay() !== 0) return { sent: 0, skipped: 0, reason: 'not Sunday' };
  const weekEnding = weekEndingSunday(now);
  const deliveredOn = now.toISOString().slice(0, 10);
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS daily_alert_deliveries (delivery_key TEXT PRIMARY KEY, email TEXT NOT NULL, delivered_on TEXT NOT NULL, status TEXT NOT NULL, error TEXT, created_at TEXT DEFAULT (datetime('now')))`).run();
  const pauseCheck = `(paused_until IS NULL OR datetime(paused_until) < datetime('now'))`;
  const users = (await env.DB.prepare(
    `SELECT id, email, origin_iata FROM users WHERE verified_email = 1 AND unsubscribed_at IS NULL AND is_subscribed = 1 AND frequency = 'weekly' AND ${pauseCheck}`
  ).all()).results || [];
  let sent = 0, skipped = 0, missing = 0;
  if (!users.length) return { sent, skipped, missing, weekEnding };

  const sentRows = (await env.DB.prepare("SELECT delivery_key FROM daily_alert_deliveries WHERE delivered_on = ? AND status = 'sent'").bind(deliveredOn).all()).results || [];
  const sentToday = new Set(sentRows.map((r) => r.delivery_key));
  const editions = new Map();
  for (const origin of new Set(users.map((u) => u.origin_iata))) {
    const row = await env.DB.prepare("SELECT edition_number, deals_json FROM digest_editions WHERE origin = ? AND edition_date = ? AND kind = 'weekly'").bind(origin, weekEnding).first();
    let deals = [];
    try { deals = row ? JSON.parse(row.deals_json) : []; } catch { deals = []; }
    editions.set(origin, row && deals.length ? { number: row.edition_number, deals } : null);
  }

  const queue = [];
  for (const user of users) {
    const key = `${user.email}:${deliveredOn}`;
    if (sentToday.has(key)) { skipped += 1; continue; }
    const edition = editions.get(user.origin_iata);
    if (!edition) { missing += 1; skipped += 1; continue; }
    queue.push({ key, user, edition });
  }
  if (missing) {
    try {
      await ensureGuardTables(env);
      for (const origin of [...editions.keys()].filter((o) => !editions.get(o))) {
        await env.DB.prepare("INSERT INTO events (id, event_type, origin, meta) VALUES (lower(hex(randomblob(16))), 'weekly_edition_missing', ?, ?)").bind(origin, JSON.stringify({ week_ending: weekEnding })).run();
      }
    } catch (error) { console.error('Failed to log weekly_edition_missing:', error); }
  }

  for (let i = 0; i < queue.length; i += DIGEST_BATCH_SIZE) {
    const chunk = queue.slice(i, i + DIGEST_BATCH_SIZE);
    for (const q of chunk) {
      await env.DB.prepare("INSERT OR REPLACE INTO daily_alert_deliveries (delivery_key, email, delivered_on, status, error) VALUES (?, ?, ?, 'pending', NULL)").bind(q.key, q.user.email, deliveredOn).run();
    }
    let results;
    try {
      results = await sendDailyDealEmailBatch(chunk.map((q) => ({ email: q.user.email, origin: q.user.origin_iata, deals: q.edition.deals, userId: q.user.id, weekly: { weekEnding, edition: q.edition.number } })), env);
    } catch (error) {
      console.error('Weekly edition batch failed:', error);
      results = chunk.map(() => ({ ok: false, error: error.message }));
    }
    for (let k = 0; k < chunk.length; k++) {
      const r = results[k] || { ok: false, error: 'no result' };
      const q = chunk[k];
      // Q1: held back by the send budget (another email with fares today): not a failure, and not sent.
      if (r.deferred) { await env.DB.prepare('UPDATE daily_alert_deliveries SET status = ?, error = NULL WHERE delivery_key = ?').bind('deferred', q.key).run(); skipped += 1; continue; }
      await env.DB.prepare('UPDATE daily_alert_deliveries SET status = ?, error = ? WHERE delivery_key = ?').bind(r.ok ? 'sent' : 'failed', r.ok ? null : r.error, q.key).run();
      if (r.ok && !r.suppressed) {
        sent += 1;
        try { await env.DB.prepare("INSERT INTO events (id, event_type, user_id, origin) VALUES (lower(hex(randomblob(16))), 'alert_email_sent', ?, ?)").bind(q.user.id, q.user.origin_iata).run(); } catch (e) { console.error(e); }
      } else if (!r.ok) console.error(`Weekly edition failed for ${q.user.email}: ${r.error}`);
    }
  }
  return { sent, skipped, missing, weekEnding };
}

// Workplan Step 68. Distinct from sendDailyAlerts (deal-alert digest, all verified users) and
// sendAwayModeFollowUpEmail (fires once, immediately on trip click) -- this fires once per trip,
// close to the actual departure date, as a last-chance nudge. DEPARTING_SOON_WINDOW_DAYS=3 is a
// judgment call, not a spec handed down anywhere -- long enough to still act on travel
// insurance/mail-forwarding, close enough to feel like a genuine "coming up soon" reminder.
//
// Deliberately does the day-count math in JS rather than a SQL date-range query: departure_at is
// stored in ISO-8601-with-offset format (e.g. "2026-10-04T15:32:00-04:00", as constructed by the
// flight fetch script), NOT SQLite's own datetime()-generated space-separated format -- comparing
// those two text formats directly in SQL (e.g. `BETWEEN datetime('now') AND datetime('now','+3
// days')`) would be a fragile string comparison across mismatched formats, not a real date
// comparison. The trips table is small enough that fetching all of a user's active trips and
// filtering with real Date parsing in JS is both simpler and actually correct.
const DEPARTING_SOON_WINDOW_DAYS = 3;

// C1.2: the trip stream v2. Sends any stage due today that the digest did not already carry. Flag-gated; never throws per trip.
export async function runTripStream(env, today) {
  if (!tripStreamV2Enabled(env)) return { sent: 0, skipped: 0, reason: 'ENABLE_TRIP_STREAM_V2 off' };
  if (!env?.DB) return { sent: 0, skipped: 0, reason: 'DB not configured' };
  let sent = 0; let skipped = 0;
  for (const due of await collectTripStreamDue(env, today)) {
    try {
      const result = await sendTripStreamEmail(due, env);
      if (result.ok && !result.deferred && !result.mocked) {
        await markTripStreamSent(env, due, 'email');
        await logEvent(env, { event_type: 'alert_email_sent', route: due.destination });
        sent += 1;
      } else skipped += 1;
    } catch (error) {
      console.error('Trip stream email failed for trip ' + due.trip_id + ':', error);
      skipped += 1;
    }
  }
  return { sent, skipped };
}

export async function sendDepartingSoonAlerts(env) {
  if (tripStreamV2Enabled(env)) return { sent: 0, skipped: 0, reason: 'replaced by the trip stream (ENABLE_TRIP_STREAM_V2)' };
  if (!env?.DB) return { sent: 0, skipped: 0, reason: 'DB not configured' };

  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS departing_soon_deliveries (
      trip_id TEXT PRIMARY KEY,
      email TEXT NOT NULL,
      status TEXT NOT NULL,
      error TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    )
  `).run();

  const trips = await allTripsExceptNotGoing(env, `
    SELECT trips.trip_id AS trip_id, trips.destination AS destination, trips.departure_at AS departure_at,
           users.email AS email, users.partner_id AS partner_id, users.trip_length AS trip_length,
           users.passenger_count AS passenger_count
    FROM trips
    JOIN users ON users.id = trips.user_id
    WHERE users.unsubscribed_at IS NULL AND (users.paused_until IS NULL OR datetime(users.paused_until) < datetime('now'))
  `);

  const now = Date.now();
  let sent = 0;
  let skipped = 0;

  for (const trip of trips.results || []) {
    const departureTime = new Date(trip.departure_at).getTime();
    if (Number.isNaN(departureTime)) {
      skipped += 1;
      continue; // malformed date -- skip rather than guess
    }

    const daysUntil = calendarDaysUntil(trip.departure_at, now);
    if (daysUntil === null) {
      skipped += 1;
      continue;
    }
    if (daysUntil < 0 || daysUntil > DEPARTING_SOON_WINDOW_DAYS) {
      skipped += 1;
      continue;
    }

    const alreadySent = await env.DB.prepare(
      'SELECT status FROM departing_soon_deliveries WHERE trip_id = ? AND status = ?'
    ).bind(trip.trip_id, 'sent').first();
    if (alreadySent) {
      skipped += 1;
      continue;
    }

    await env.DB.prepare(`
      INSERT OR REPLACE INTO departing_soon_deliveries (trip_id, email, status, error)
      VALUES (?, ?, 'pending', NULL)
    `).bind(trip.trip_id, trip.email).run();

    try {
      const result = await sendDepartingSoonEmail({
        email: trip.email,
        destination: trip.destination,
        departure_at: trip.departure_at,
        daysUntil,
        partner_id: trip.partner_id,
        trip_id: trip.trip_id,
        trip_length: trip.trip_length,
        passenger_count: trip.passenger_count,
      }, env);
      if (result.ok) {
        await logEvent(env, { event_type: 'alert_email_sent', route: trip.destination });
        await env.DB.prepare(
          'UPDATE departing_soon_deliveries SET status = ?, error = NULL WHERE trip_id = ?'
        ).bind('sent', trip.trip_id).run();
        sent += 1;
      }
    } catch (error) {
      console.error(`Departing-soon alert failed for trip ${trip.trip_id}:`, error);
      await env.DB.prepare(
        'UPDATE departing_soon_deliveries SET status = ?, error = ? WHERE trip_id = ?'
      ).bind('failed', error.message, trip.trip_id).run();
    }
  }

  return { sent, skipped };
}

// Workplan Step 110 (GTM Plan Update, Phase 18 -- "The Stress Valve"), resolved 2026-09-13: an
// ADDITIONAL touchpoint alongside sendAwayModeFollowUpEmail's existing immediate send, not a
// replacement -- see sendStressValveEmail's own comment in src/email.js. Targets 2 days after a
// trip's clicked_at, not its departure_at (this fires early in the trip lifecycle, regardless of
// how far out the actual flight is). A small window (not an exact "=== 2") is used deliberately,
// same reasoning as DEPARTING_SOON_WINDOW_DAYS's own JS-side date math: a real conversion date
// comparison against clicked_at, tolerant of the cron not landing on the exact calendar boundary
// every single day, backed by an idempotent per-trip delivery log so the window can never cause a
// duplicate send.
const STRESS_VALVE_MIN_DAYS = 2;
const STRESS_VALVE_MAX_DAYS = 4;

export async function sendStressValveAlerts(env) {
  if (tripStreamV2Enabled(env)) return { sent: 0, skipped: 0, reason: 'replaced by the trip stream (ENABLE_TRIP_STREAM_V2)' };
  if (!env?.DB) return { sent: 0, skipped: 0, reason: 'DB not configured' };

  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS stress_valve_deliveries (
      trip_id TEXT PRIMARY KEY,
      email TEXT NOT NULL,
      status TEXT NOT NULL,
      error TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    )
  `).run();

  const trips = await env.DB.prepare(`
    SELECT trips.trip_id AS trip_id, trips.destination AS destination, trips.departure_at AS departure_at,
           trips.clicked_at AS clicked_at, users.email AS email, users.partner_id AS partner_id,
           users.trip_length AS trip_length, users.passenger_count AS passenger_count
    FROM trips
    JOIN users ON users.id = trips.user_id
    WHERE users.unsubscribed_at IS NULL AND (users.paused_until IS NULL OR datetime(users.paused_until) < datetime('now'))
  `).all();

  const now = Date.now();
  let sent = 0;
  let skipped = 0;

  for (const trip of trips.results || []) {
    const clickedTime = new Date(trip.clicked_at).getTime();
    if (Number.isNaN(clickedTime)) {
      skipped += 1;
      continue;
    }

    const daysSinceClick = Math.floor((now - clickedTime) / (24 * 60 * 60 * 1000));
    if (daysSinceClick < STRESS_VALVE_MIN_DAYS || daysSinceClick > STRESS_VALVE_MAX_DAYS) {
      skipped += 1;
      continue;
    }

    const alreadySent = await env.DB.prepare(
      'SELECT status FROM stress_valve_deliveries WHERE trip_id = ? AND status = ?'
    ).bind(trip.trip_id, 'sent').first();
    if (alreadySent) {
      skipped += 1;
      continue;
    }

    await env.DB.prepare(`
      INSERT OR REPLACE INTO stress_valve_deliveries (trip_id, email, status, error)
      VALUES (?, ?, 'pending', NULL)
    `).bind(trip.trip_id, trip.email).run();

    try {
      const result = await sendStressValveEmail({
        email: trip.email,
        destination: trip.destination,
        departure_at: trip.departure_at,
        partner_id: trip.partner_id,
        trip_id: trip.trip_id,
        trip_length: trip.trip_length,
        passenger_count: trip.passenger_count,
      }, env);
      if (result.ok) {
        await env.DB.prepare(
          'UPDATE stress_valve_deliveries SET status = ?, error = NULL WHERE trip_id = ?'
        ).bind('sent', trip.trip_id).run();
        sent += 1;
      }
    } catch (error) {
      console.error(`Stress-valve alert failed for trip ${trip.trip_id}:`, error);
      await env.DB.prepare(
        'UPDATE stress_valve_deliveries SET status = ?, error = ? WHERE trip_id = ?'
      ).bind('failed', error.message, trip.trip_id).run();
    }
  }

  return { sent, skipped };
}

// Workplan Step 111 (GTM Plan Update, Phase 18 -- "The Departure Briefing"), refined 2026-09-13
// by sparkfare_launch_plan.md to be an ADDITION alongside the existing Day-3
// sendDepartingSoonEmail (Step 68, DEPARTING_SOON_WINDOW_DAYS = 3, untouched), not a change to
// it. Targets 7 days before departure -- a separate delivery-log table keyed by trip_id keeps
// this fully independent of the Day-3 alert's own idempotency, so a trip can legitimately receive
// both emails at their respective points in its lifecycle.
const DEPARTURE_BRIEFING_MIN_DAYS = 6;
const DEPARTURE_BRIEFING_MAX_DAYS = 8;

export async function sendDepartureBriefingAlerts(env) {
  if (tripStreamV2Enabled(env)) return { sent: 0, skipped: 0, reason: 'replaced by the trip stream (ENABLE_TRIP_STREAM_V2)' };
  if (!env?.DB) return { sent: 0, skipped: 0, reason: 'DB not configured' };

  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS departure_briefing_deliveries (
      trip_id TEXT PRIMARY KEY,
      email TEXT NOT NULL,
      status TEXT NOT NULL,
      error TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    )
  `).run();

  const trips = await allTripsExceptNotGoing(env, `
    SELECT trips.trip_id AS trip_id, trips.destination AS destination, trips.departure_at AS departure_at,
           users.email AS email, users.partner_id AS partner_id, users.trip_length AS trip_length,
           users.passenger_count AS passenger_count
    FROM trips
    JOIN users ON users.id = trips.user_id
    WHERE users.unsubscribed_at IS NULL AND (users.paused_until IS NULL OR datetime(users.paused_until) < datetime('now'))
  `);

  const now = Date.now();
  let sent = 0;
  let skipped = 0;

  for (const trip of trips.results || []) {
    const departureTime = new Date(trip.departure_at).getTime();
    if (Number.isNaN(departureTime)) {
      skipped += 1;
      continue;
    }

    const daysUntil = calendarDaysUntil(trip.departure_at, now);
    if (daysUntil === null) {
      skipped += 1;
      continue;
    }
    if (daysUntil < DEPARTURE_BRIEFING_MIN_DAYS || daysUntil > DEPARTURE_BRIEFING_MAX_DAYS) {
      skipped += 1;
      continue;
    }

    const alreadySent = await env.DB.prepare(
      'SELECT status FROM departure_briefing_deliveries WHERE trip_id = ? AND status = ?'
    ).bind(trip.trip_id, 'sent').first();
    if (alreadySent) {
      skipped += 1;
      continue;
    }

    await env.DB.prepare(`
      INSERT OR REPLACE INTO departure_briefing_deliveries (trip_id, email, status, error)
      VALUES (?, ?, 'pending', NULL)
    `).bind(trip.trip_id, trip.email).run();

    try {
      const result = await sendDepartureBriefingEmail({
        email: trip.email,
        destination: trip.destination,
        departure_at: trip.departure_at,
        partner_id: trip.partner_id,
        trip_id: trip.trip_id,
        trip_length: trip.trip_length,
        passenger_count: trip.passenger_count,
      }, env);
      if (result.ok) {
        await env.DB.prepare(
          'UPDATE departure_briefing_deliveries SET status = ?, error = NULL WHERE trip_id = ?'
        ).bind('sent', trip.trip_id).run();
        sent += 1;
      }
    } catch (error) {
      console.error(`Departure-briefing alert failed for trip ${trip.trip_id}:`, error);
      await env.DB.prepare(
        'UPDATE departure_briefing_deliveries SET status = ?, error = ? WHERE trip_id = ?'
      ).bind('failed', error.message, trip.trip_id).run();
    }
  }

  return { sent, skipped };
}

// Workplan Step 114 (GTM Plan Update, Phase 19 -- "Route Retrospective"). Targets ~2 days after a
// trip's return_at -- re-uses the same rankedDealsFilename() helper as checkWatchlists
// so "today's average" means the same thing everywhere it's computed. A route with no current
// data (insufficient_history/no_data, or simply not in today's feed) has nothing to compare
// against, so it's skipped rather than guessed -- it'll simply never get a retrospective, which is
// preferable to a fabricated comparison.
const ROUTE_RETROSPECTIVE_MIN_DAYS = 1;
const ROUTE_RETROSPECTIVE_MAX_DAYS = 4;

// The price a route retrospective compares against today's median. The email prints it with a "$" and the
// median is in USD, so it must be the USD price recorded at click time. `trips.price_eur` is
// Travelpayouts' paid price in EUR (written by reconcileBookings) and must never be shown as dollars.
export function retrospectiveLockedPrice(trip) {
  const p = Number(trip?.price_at_click);
  return Number.isFinite(p) && p > 0 ? p : null;
}

export async function sendRouteRetrospectives(env) {
  if (!env?.DB) return { sent: 0, skipped: 0, reason: 'DB not configured' };

  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS route_retrospective_deliveries (
      trip_id TEXT PRIMARY KEY,
      email TEXT NOT NULL,
      status TEXT NOT NULL,
      error TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    )
  `).run();

  // Only trips known to be booked (a confirmed purchase, or the traveler said they booked), never a plain click.
  const trips = await allBookedTrips(env, `
    SELECT trips.trip_id AS trip_id, trips.destination AS destination, trips.origin_iata AS origin_iata,
           trips.return_at AS return_at, trips.price_at_click AS price_at_click, trips.price_eur AS price_eur,
           users.email AS email, users.subscription_tier AS subscription_tier
    FROM trips
    JOIN users ON users.id = trips.user_id
    WHERE users.unsubscribed_at IS NULL AND (users.paused_until IS NULL OR datetime(users.paused_until) < datetime('now')) AND trips.return_at IS NOT NULL
  `);

  const now = Date.now();
  let sent = 0;
  let skipped = 0;
  const fileCache = new Map();

  for (const trip of trips.results || []) {
    const returnTime = new Date(trip.return_at).getTime();
    if (Number.isNaN(returnTime)) {
      skipped += 1;
      continue;
    }

    const daysSinceReturn = Math.floor((now - returnTime) / (24 * 60 * 60 * 1000));
    if (daysSinceReturn < ROUTE_RETROSPECTIVE_MIN_DAYS || daysSinceReturn > ROUTE_RETROSPECTIVE_MAX_DAYS) {
      skipped += 1;
      continue;
    }

    const alreadySent = await env.DB.prepare(
      'SELECT status FROM route_retrospective_deliveries WHERE trip_id = ? AND status = ?'
    ).bind(trip.trip_id, 'sent').first();
    if (alreadySent) {
      skipped += 1;
      continue;
    }

    const filename = rankedDealsFilename(trip.origin_iata);
    if (!fileCache.has(filename)) {
      fileCache.set(filename, await loadJsonAsset(env, filename));
    }
    const combined = fileCache.get(filename);
    const record = findRouteRecord(combined, trip.origin_iata, trip.destination);
    if (!record || typeof record.median_baseline !== 'number' || record.median_baseline <= 0) {
      skipped += 1;
      continue; // nothing current to compare against -- skip rather than fabricate a comparison
    }

    const lockedPrice = retrospectiveLockedPrice(trip);
    if (lockedPrice === null) {
      skipped += 1;
      continue; // no click-time USD price to compare with
    }
    const currentMedian = record.median_baseline;
    const pctDiff = (currentMedian - lockedPrice) / currentMedian;

    await env.DB.prepare(`
      INSERT OR REPLACE INTO route_retrospective_deliveries (trip_id, email, status, error)
      VALUES (?, ?, 'pending', NULL)
    `).bind(trip.trip_id, trip.email).run();

    try {
      const result = await sendRouteRetrospectiveEmail({
        email: trip.email,
        origin: trip.origin_iata,
        destination: trip.destination,
        lockedPrice,
        currentMedian,
        pctDiff,
      }, env);
      if (result.ok) {
        await env.DB.prepare(
          'UPDATE route_retrospective_deliveries SET status = ?, error = NULL WHERE trip_id = ?'
        ).bind('sent', trip.trip_id).run();
        sent += 1;
      }
    } catch (error) {
      console.error(`Route retrospective failed for trip ${trip.trip_id}:`, error);
      await env.DB.prepare(
        'UPDATE route_retrospective_deliveries SET status = ?, error = ? WHERE trip_id = ?'
      ).bind('failed', error.message, trip.trip_id).run();
    }
  }

  return { sent, skipped };
}

// Workplan Step 117 (GTM Plan Update, Phase 19 -- affiliate link health-check). A weekly HEAD
// request against every real partner link in AWAY_MODE_PARTNERS -- a lightweight safeguard
// against exactly the kind of silent link-rot this project has already had to fix reactively
// elsewhere (the disclosure.html/away-mode.html partner-list staleness bugs, 2026-09-13). A
// redirect (3xx) is treated as healthy on its own -- affiliate links routinely redirect through a
// tracking domain to the merchant's real page, that's expected, not a failure. Only an explicit
// 404/410 (link is genuinely gone) or 5xx (server error) counts as broken. `fetch`'s own
// redirect-loop failure (a real "too many redirects" throw) is caught and treated as broken too.

export async function checkAffiliateLinkHealth(env) {
  // Same partner source as the live Away Mode surfaces (D1 `partners` where status = 'live',
  // falling back to the in-memory list), so the check covers exactly what visitors can click.
  const { getAwayModePartners, sendLinkHealthAlertEmail } = await import('./email.js');
  const partners = await getAwayModePartners(env);

  const broken = [];
  let checked = 0;
  for (const partner of partners) {
    // Some templates carry an {IATA} placeholder (Parking Access) that /out/:slug fills in per
    // visitor. Probe with a real airport code, not the literal braces, which always 404s.
    const url = partner.link ? partner.link.replace(/\{IATA\}/g, 'JFK') : partner.link;
    if (!url) continue;
    checked += 1;
    try {
      const resp = await fetch(url, { method: 'HEAD' });
      // Only a genuinely gone link (404/410) or a server error counts. 403/405 are common for
      // HEAD requests against tracking domains and don't mean the link is dead, so alerting on
      // them would just train the operator to ignore this email.
      if (resp.status === 404 || resp.status === 410 || resp.status >= 500) {
        console.warn(`Affiliate link check failed: ${partner.slug || url} returned ${resp.status}`);
        broken.push({ slug: partner.slug, name: partner.name, url, reason: `HTTP ${resp.status}` });
      }
    } catch (e) {
      console.warn(`Affiliate link check error: ${partner.slug || url} - ${e.message}`);
      broken.push({ slug: partner.slug, name: partner.name, url, reason: e.message });
    }
  }

  let alert = null;
  if (broken.length > 0) {
    // A failed alert send must not take down the check itself -- the broken list is still
    // returned (and shown by the manual endpoint) either way.
    try {
      alert = await sendLinkHealthAlertEmail(env, broken);
    } catch (e) {
      console.error('Affiliate link health alert email failed:', e);
      alert = { ok: false, error: e.message };
    }
  }

  return { ok: true, checked, broken, alerted: !!(alert && alert.ok && !alert.mocked) };
}

export async function reconcileBookings(env) {
  if (!env?.TRAVELPAYOUTS_TOKEN) {
    return { ok: true, mocked: true, message: 'TRAVELPAYOUTS_TOKEN not set; reconciliation mocked' };
  }
  if (!env?.DB) {
    return { ok: true, checked: 0, matched: 0, updated: 0 };
  }

  const clicked = await env.DB.prepare(`
    SELECT trip_id FROM trips WHERE status = 'clicked' AND clicked_at >= datetime('now', '-30 days')
  `).all();
  const clickedTripIds = new Set((clicked.results || []).map((row) => row.trip_id));

  if (clickedTripIds.size === 0) {
    return { ok: true, checked: 0, matched: 0, updated: 0 };
  }

  const lookbackDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const response = await fetch('https://api.travelpayouts.com/statistics/v1/execute_query', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Access-Token': env.TRAVELPAYOUTS_TOKEN,
    },
    body: JSON.stringify({
      fields: ['sub_id', 'state', 'date', 'price_eur'],
      filters: [
        { field: 'date', op: 'ge', value: lookbackDate },
        { field: 'campaign_id', op: 'eq', value: AVIASALES_CAMPAIGN_ID },
        { field: 'type', op: 'eq', value: 'action' },
      ],
      sort: [{ field: 'date', order: 'desc' }],
      offset: 0,
      limit: 1000,
    }),
  });

  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new Error(`Travelpayouts statistics API returned ${response.status}: ${text}`);
  }

  const data = await response.json();
  let matched = 0;
  let updated = 0;

  for (const row of data.results || []) {
    const subId = normalizeSubId(row.sub_id);
    if (row.state !== 'paid' || !subId || !clickedTripIds.has(subId)) continue;
    matched += 1;
    // price_eur is Travelpayouts' own figure for this specific paid action -- persisted here so a
    // real per-trip/per-partner revenue-share amount can eventually be computed by joining trips
    // to users.partner_id, instead of being fetched and discarded (see Workplan Step 101).
    const priceEur = typeof row.price_eur === 'number' ? row.price_eur : null;
    const result = await env.DB.prepare(
      "UPDATE trips SET status = 'booked', price_eur = ? WHERE trip_id = ? AND status = 'clicked'"
    ).bind(priceEur, subId).run();
    if (result?.success && result.meta?.changes > 0) {
      updated += 1;
      try {
        const tripInfo = await env.DB.prepare(`
          SELECT trips.destination AS destination, users.email AS email, users.partner_id AS partner_id,
                 users.trip_length AS trip_length, users.passenger_count AS passenger_count
          FROM trips JOIN users ON users.id = trips.user_id
          WHERE trips.trip_id = ?
        `).bind(subId).first();
        if (tripInfo?.email) {
          const sentResult = await sendBookingConfirmedEmail({
            email: tripInfo.email,
            destination: tripInfo.destination,
            partner_id: tripInfo.partner_id,
            trip_id: subId,
            trip_length: tripInfo.trip_length,
            passenger_count: tripInfo.passenger_count,
          }, env);
          // Q1: held back by the send budget. The trip is already marked booked, so keep the email to retry on a later day.
          if (sentResult?.deferred) await queuePurchaseEmail(env, { trip_id: subId, ...tripInfo });
        }
      } catch (error) {
        console.error('Booking-confirmed email failed:', error);
      }
    }
  }

  return { ok: true, checked: clickedTripIds.size, matched, updated };
}

// Q1: a "purchase reported" email the send budget held back. The trip is already marked booked, so it cannot be found again by reconciliation; it waits here and
// is retried on later days until it is no longer timely (PURCHASE_EMAIL_MAX_AGE_DAYS), then dropped.
const PURCHASE_EMAIL_MAX_AGE_DAYS = 7;
async function ensurePurchaseQueue(env) {
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS purchase_email_queue (trip_id TEXT PRIMARY KEY, email TEXT NOT NULL, destination TEXT, partner_id TEXT, trip_length TEXT, passenger_count INTEGER, created_at TEXT DEFAULT (datetime('now')))").run();
}
export async function queuePurchaseEmail(env, row) {
  if (!env?.DB) return;
  try {
    await ensurePurchaseQueue(env);
    await env.DB.prepare('INSERT OR IGNORE INTO purchase_email_queue (trip_id, email, destination, partner_id, trip_length, passenger_count) VALUES (?, ?, ?, ?, ?, ?)')
      .bind(row.trip_id, row.email, row.destination ?? null, row.partner_id ?? null, row.trip_length ?? null, row.passenger_count ?? null).run();
  } catch (error) { console.error('Queueing the purchase email failed:', error); }
}
export async function sendQueuedPurchaseEmails(env) {
  if (!env?.DB) return { sent: 0, deferred: 0, dropped: 0 };
  await ensurePurchaseQueue(env);
  const rows = (await env.DB.prepare('SELECT trip_id, email, destination, partner_id, trip_length, passenger_count, created_at FROM purchase_email_queue').all()).results || [];
  const out = { sent: 0, deferred: 0, dropped: 0 };
  for (const row of rows) {
    const ageDays = (Date.now() - new Date(String(row.created_at).replace(' ', 'T') + 'Z').getTime()) / 86400000;
    if (Number.isFinite(ageDays) && ageDays > PURCHASE_EMAIL_MAX_AGE_DAYS) {
      await env.DB.prepare('DELETE FROM purchase_email_queue WHERE trip_id = ?').bind(row.trip_id).run();
      out.dropped += 1;
      continue;
    }
    try {
      const result = await sendBookingConfirmedEmail({ email: row.email, destination: row.destination, partner_id: row.partner_id, trip_id: row.trip_id, trip_length: row.trip_length, passenger_count: row.passenger_count }, env);
      if (result?.deferred) { out.deferred += 1; continue; }
      await env.DB.prepare('DELETE FROM purchase_email_queue WHERE trip_id = ?').bind(row.trip_id).run();
      out.sent += 1;
    } catch (error) { console.error('Queued purchase email failed:', error); }
  }
  return out;
}

// N2 (2026-09-25): revenue health monitor. reconcileBookings() above is the one real, automated
// revenue-tracking job in this project (Travelpayouts flight-booking reconciliation) -- like
// every other job in the scheduled() cron handler, an error thrown inside it is only ever
// console.error'd, invisible unless someone happens to be running `wrangler tail` at that exact
// moment. Given this project's own repeated history of silent revenue/data-pipeline failures (the
// missing ASSETS binding, the missing CLERK_JWT_KEY, an empty deals array shipping for months --
// all catalogued elsewhere in CLAUDE.md), the actual revenue pipeline deserves real alerting, not
// a log line nobody is watching. Takes reconcileBookings()'s own result/thrown-error (the caller
// in scheduled() passes whichever it got) rather than re-running reconciliation a second time.
// Data-pipeline freshness limits for the daily health check, in hours. Chosen against observed
// behavior, not the schedules: GitHub runs these workflows late and sometimes skips slots (2026-10: the
// daily fetch started 5 to 7.5 hours after its slot for 12 days; the hourly one has gaps up to about 7.5
// hours). The check runs at 08:00 UTC, when yesterday's daily file is about 20 hours old, so 36 hours
// means "a whole day was missed", and 12 hours for the hourly feed means "stalled for half a day".
export const DATA_FRESHNESS_LIMITS = [
  { file: 'sparkfare_ranked_deals.json', label: 'JFK daily deals', maxAgeHours: 36 },
  { file: 'sparkfare_ranked_deals_other_origins.json', label: 'other-origins daily deals', maxAgeHours: 36 },
  { file: 'sparkfare_hourly_ranked_deals.json', label: 'hourly multi-origin deals', maxAgeHours: 12 },
];

// N2 (Addendum N): the validation gate records its verdict for each fare pipeline in the private raw bucket
// (state/<pipeline>/latest.json, written by scripts/data/publish-result.mjs). The Worker only reads it, through the
// RAW binding. Limits are the hard limits (hours since the result was published): the daily JFK run lands 4 to 6 hours
// late, and the hourly feed has gaps of about 6 hours, so these are set well past that.
export const RUN_RESULT_LIMITS = [
  { pipeline: 'daily_jfk', label: 'JFK daily fetch', maxAgeHours: 36 },
  { pipeline: 'multi_origin', label: 'hourly multi-origin fetch', maxAgeHours: 14 },
];

// Reports a blocked run (the gate refused to publish) or a pipeline that has stopped recording results. Without the
// RAW binding, or before the first result exists, it reports nothing. Never throws.
export async function checkRunResults(env, now = new Date()) {
  if (!env?.RAW) return { problems: [], details: [], skipped: 'RAW binding not configured' };
  const problems = [];
  const details = [];
  for (const { pipeline, label, maxAgeHours } of RUN_RESULT_LIMITS) {
    let latest = null;
    try {
      const obj = await env.RAW.get(`state/${pipeline}/latest.json`);
      latest = obj ? JSON.parse(await obj.text()) : null;
    } catch (error) {
      problems.push(`${label}: the last validation result could not be read from the raw bucket (${String(error?.message ?? error).slice(0, 120)}).`);
      details.push({ pipeline, ok: false, reason: 'unreadable' });
      continue;
    }
    if (!latest) { details.push({ pipeline, ok: true, reason: 'no result recorded yet' }); continue; }
    const published = new Date(latest.published_at);
    const ageHours = Number.isNaN(published.getTime()) ? null : (now - published) / 36e5;
    const rounded = ageHours === null ? null : Math.round(ageHours * 10) / 10;
    details.push({
      pipeline, status: latest.status, ageHours: rounded, maxAgeHours, failedChecks: latest.failed_checks ?? [],
      // the weekly standup prints this line as is (its file lines have a different shape)
      line: `${label} validation: ${latest.status}, last result ${rounded === null ? 'undated' : `${rounded}h old`} (limit ${maxAgeHours}h)`,
    });
    if (latest.status === 'blocked') {
      problems.push(`${label}: the validation gate BLOCKED the run ${latest.run_id} (${(latest.failed_checks ?? []).join(', ') || 'no check named'}). The site is serving the previous good data.`);
    }
    if (ageHours === null || ageHours > maxAgeHours) {
      problems.push(`${label}: the last validation result is ${ageHours === null ? 'undated' : `${Math.round(ageHours)} hours old`}; the limit is ${maxAgeHours}. The pipeline has stopped finishing runs.`);
    }
  }
  return { problems, details };
}

// Reads each ranked-deals file the site and emails serve and reports what is wrong with it: not
// readable, older than its limit, no priced routes at all, or corrupted route keys (the
// "JFK:JFK:Bali" double-prefix bug). Also folds in the validation gate's own verdicts (checkRunResults).
// Returns { problems, details, skipped }. Without the ASSETS binding it reports nothing rather than guessing
// (tests and local runs have none).
export async function checkDataFreshness(env, now = new Date()) {
  if (!env?.ASSETS) return { problems: [], details: [], skipped: 'ASSETS binding not configured' };
  const problems = [];
  const details = [];
  for (const { file, label, maxAgeHours } of DATA_FRESHNESS_LIMITS) {
    let data = {};
    try {
      data = await loadJsonAsset(env, file);
    } catch (error) {
      data = {};
    }
    const generated = data?.generated_at ? new Date(data.generated_at) : null;
    if (!data || Object.keys(data).length === 0 || !generated || Number.isNaN(generated.getTime())) {
      problems.push(`${label} (${file}) could not be read or has no generated_at, so the board and emails may be serving nothing or stale data.`);
      details.push({ file, ok: false, reason: 'unreadable' });
      continue;
    }
    const ageHours = (now - generated) / (1000 * 60 * 60);
    const records = ['deals', 'featured', 'priced_no_deal', 'insufficient_history', 'no_data']
      .flatMap((bucket) => (Array.isArray(data[bucket]) ? data[bucket] : []));
    const priced = ['deals', 'featured', 'priced_no_deal'].reduce((n, b) => n + (Array.isArray(data[b]) ? data[b].length : 0), 0);
    const doublePrefixed = records.filter((r) => typeof r?.route_key === 'string' && r.route_key.split(':').length > 2).length;
    const detail = { file, ageHours: Math.round(ageHours * 10) / 10, maxAgeHours, priced, doublePrefixed, generated_at: data.generated_at };
    details.push(detail);
    if (ageHours > maxAgeHours) {
      problems.push(`${label} is ${Math.round(ageHours)} hours old (generated ${data.generated_at}); the limit is ${maxAgeHours}. The pipeline that produces ${file} has stalled or been skipped.`);
    }
    if (priced === 0) {
      problems.push(`${label} (${file}) has no priced routes at all: every route is missing data or history.`);
    }
    if (doublePrefixed > 0) {
      problems.push(`${label} (${file}) has ${doublePrefixed} route key(s) with a doubled origin prefix, the corruption that broke non-JFK deals before.`);
    }
  }
  const runs = await checkRunResults(env, now);
  problems.push(...runs.problems);
  details.push(...runs.details);
  const backups = await checkBackupState(env, now); // N3: nightly D1 backup and monthly restore drill
  problems.push(...backups.problems);
  details.push(...backups.details);
  return { problems, details };
}

// Pipeline picture for the weekly standup: file ages and problems, plus the email guard. Never throws.
async function standupPipeline(env) {
  const out = { problems: [], details: [], guard: null };
  try {
    const f = await checkDataFreshness(env);
    out.problems = f.problems;
    out.details = f.details;
  } catch (error) { console.error('standup: freshness failed', error); }
  try {
    const sd = await readShadowDiff(env);
    out.problems.push(...sd.problems);
    out.details.push(...sd.details);
  } catch (error) { console.error('standup: shadow diff failed', error); }
  try {
    if (env?.DB) out.guard = await readSendingGuardStatus(env);
  } catch (error) { console.error('standup: guard status failed', error); }
  return out;
}

async function runCountryGuideFreshness(env, options = {}) {
  const { runGuideFreshness } = await import('./guideFreshness.js');
  const { COUNTRY_GUIDES } = await import('./data/countryGuides.js');
  const { sendGuideFreshnessEmail } = await import('./email.js');
  return runGuideFreshness(env, { guides: COUNTRY_GUIDES, send: sendGuideFreshnessEmail, ...options });
}

async function runWeeklyStandup(env, options = {}) {
  const { sendWeeklyStandupEmail } = await import('./email.js');
  return sendWeeklyStandup(env, { ...options, pipeline: await standupPipeline(env), send: sendWeeklyStandupEmail });
}

export async function checkRevenueHealth(env, reconcileResult) {
  const problems = [];

  if (!env?.TRAVELPAYOUTS_TOKEN) {
    problems.push('TRAVELPAYOUTS_TOKEN is not set -- flight-booking reconciliation is running in mocked mode. No real Travelpayouts conversions are being checked or recorded.');
  } else if (reconcileResult?.error) {
    problems.push(`reconcileBookings() failed: ${reconcileResult.error}`);
  }

  // Manual Away Mode partner revenue (SafetyWing/Bounce/etc. -- personal referral links with no
  // automated sub-ID reporting, see CLAUDE.md's Step 91/92 notes) relies entirely on someone
  // hand-entering rows into partner_conversions (see migrations/0002_partners.sql). This table has
  // no automated writer by design, so "empty" isn't itself a bug -- but flag it as a nudge once
  // the current month is more than a week old and still has nothing recorded, rather than let it
  // silently go unreconciled for an entire month.
  if (env?.DB) {
    try {
      const now = new Date();
      if (now.getUTCDate() > 7) {
        const monthKey = now.toISOString().slice(0, 7); // "2026-09"
        const row = await env.DB.prepare('SELECT COUNT(*) as n FROM partner_conversions WHERE month = ?').bind(monthKey).first();
        // F0: payouts are entered through /admin/payouts into partner_payouts now; either table having a row counts.
        let payoutRows = 0;
        try {
          const p = await env.DB.prepare('SELECT COUNT(*) as n FROM partner_payouts WHERE month = ?').bind(monthKey).first();
          payoutRows = Number(p?.n) || 0;
        } catch { /* table not created yet */ }
        if ((!row || row.n === 0) && payoutRows === 0) {
          problems.push(`No partner_conversions rows recorded yet for ${monthKey} -- Away Mode partner revenue for this month may not have been manually reconciled.`);
        }
      }
    } catch (error) {
      console.error('Revenue health: partner_conversions check failed', error);
    }
  }

  // Data-pipeline freshness: the board, the emails and /check all read these files, so a stalled
  // workflow shows up here instead of as a day-old board nobody notices.
  let freshness = { problems: [], details: [] };
  try {
    freshness = await checkDataFreshness(env);
    // N8: when the dedicated 09:30 data alert is on, data, backup and pipeline problems are reported there (once a day, with limits and
    // runbook links); this 08:00 email then covers revenue only, so the owner is not emailed twice about the same thing.
    if (!dataAlertsEnabled(env)) problems.push(...freshness.problems);
  } catch (error) {
    console.error('Data freshness check failed:', error);
  }

  // The email circuit breaker silently blocks every guarded email when bounces or complaints spike.
  // Nothing else reports that, so say so here.
  let emailGuard = null;
  if (env?.DB) {
    try {
      emailGuard = await readSendingGuardStatus(env);
      if (emailGuard?.tripped && !dataAlertsEnabled(env)) {
        problems.push(`The email sending guard is tripped (${emailGuard.reason}), so guarded email (digest, verification, lifecycle emails) is being skipped until the 7-day window improves.`);
      }
    } catch (error) {
      console.error('Revenue health: sending guard status check failed', error);
    }
  }

  let alert = null;
  if (problems.length > 0) {
    try {
      alert = await sendRevenueHealthAlertEmail(env, problems);
    } catch (error) {
      console.error('Revenue health alert send failed:', error);
    }
  }

  return { ok: true, healthy: problems.length === 0, problems, alert, freshness: freshness.details, emailGuard };
}

async function getClerkSession(request, env) {
  if (!env?.CLERK_SECRET_KEY) {
    return { configured: false, authenticated: false, user: null };
  }

  try {
    const authHeader = request.headers.get('Authorization') || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;

    if (!token) {
      return { configured: true, authenticated: false, user: null };
    }

    const { verifyToken } = await import('@clerk/backend');
    const payload = await verifyToken(token, {
      jwtKey: env.CLERK_JWT_KEY,
      secretKey: env.CLERK_SECRET_KEY,
    });

    return {
      configured: true,
      authenticated: true,
      user: {
        id: payload.sub,
        email: payload.email || null,
      },
    };
  } catch (error) {
    console.error('Clerk verifyToken failed:', error.message);
    return {
      configured: true,
      authenticated: false,
      user: null,
      error: error.message,
    };
  }
}

// Clerk's session token carries no email claim by default, so look the primary address up from
// Clerk's Backend API when we need to create a users row for a signed-in visitor.
async function fetchClerkEmail(env, userId) {
  const { createClerkClient } = await import('@clerk/backend');
  const user = await createClerkClient({ secretKey: env.CLERK_SECRET_KEY }).users.getUser(userId);
  const primary = user.emailAddresses?.find((e) => e.id === user.primaryEmailAddressId) || user.emailAddresses?.[0];
  return primary?.emailAddress || null;
}

// D-081 (C3): has Clerk verified the primary address? The alert path writes verified_email = 1 and a consent row, so it asks Clerk instead of assuming.
async function fetchClerkEmailVerified(env, userId) {
  const { createClerkClient } = await import('@clerk/backend');
  const user = await createClerkClient({ secretKey: env.CLERK_SECRET_KEY }).users.getUser(userId);
  const primary = user.emailAddresses?.find((e) => e.id === user.primaryEmailAddressId) || user.emailAddresses?.[0];
  return primary?.verification?.status === 'verified';
}

// trips.user_id (and watchlists.user_id) REFERENCE users(id) and D1 enforces foreign keys, but a
// users row used to exist only if the visitor had also submitted the alert-signup form. Anyone who
// signed in with Clerk and clicked "Book this fare" first -- including every account created on the
// production Clerk instance, whose ids differ from the old development-instance ids -- hit a
// FOREIGN KEY failure on the trips insert, which the frontend reports as "Something went wrong
// tracking this trip". Make sure the row exists first; if the same email is already stored under
// an older id (e.g. a dev-instance account), re-key that row and its child rows to the new id.
export async function ensureUserRow(env, session, lookupEmail = fetchClerkEmail) {
  if (!env?.DB) return false;
  const id = session.user.id;
  const existing = await env.DB.prepare('SELECT id FROM users WHERE id = ?').bind(id).first();
  if (existing) return false;

  const email = (session.user.email || (await lookupEmail(env, id)) || '').trim().toLowerCase();
  if (!email) throw new Error('Could not determine the signed-in user email address');

  const byEmail = await env.DB.prepare('SELECT id FROM users WHERE lower(email) = ?').bind(email).first();
  if (!byEmail) {
    await env.DB.prepare('INSERT INTO users (id, email, verified_email) VALUES (?, ?, 1)').bind(id, email).run();
    return true;
  }

  await rekeyUser(env, byEmail.id, id);
  return false;
}

// D-081 (homepage "Create alert" via Clerk sign-up). Default off; only the exact string "true" turns it on.
export function alertViaSignupEnabled(env) {
  return env?.ENABLE_ALERT_VIA_SIGNUP === 'true';
}

// The version of the beside-button line the visitor saw. It maps to the exact string in docs/consent_wording_alert_via_signup.md and to NOTE_PREFIX / NOTE_SUFFIX
// in /alert-via-signup.js; tests/d081_alert_via_signup.test.js fails if the string changes without a new version here. The browser sends the version it showed
// and the Worker refuses to subscribe (and writes no consent row) when it is not this one, so a cached old script can never record the wrong wording.
export const ALERT_VIA_SIGNUP_WORDING_VERSION = 'v2_account_signup';

// Subscribes a signed-in (Clerk-verified) person to the daily digest for one home airport. Creates or re-keys their users row (as /api/trips
// does), then, in one transaction, sets the airport, verified_email = 1 (Clerk verified the address), re-subscribes them, and writes the
// consent_log row. Any failure returns ok:false and leaves the person unsubscribed from this action; nothing is half done: the airport and
// the consent row are written together or not at all. Default trip length is the same '7-10' the email form uses, set only if none is saved.
export async function subscribeFromAccount(env, session, origin, { lookupEmail = fetchClerkEmail, lookupVerified = fetchClerkEmailVerified, ipHash = null, wordingVersion = ALERT_VIA_SIGNUP_WORDING_VERSION } = {}) {
  if (!env?.DB) return { ok: false, status: 503, error: 'Alerts are unavailable right now' };
  if (!session?.authenticated || !session.user?.id) return { ok: false, status: 401, error: 'Not authenticated' };
  const code = String(origin || '').trim().toUpperCase();
  if (!VALID_ORIGINS.has(code)) return { ok: false, status: 400, error: 'Invalid origin_iata value' };
  if (wordingVersion !== ALERT_VIA_SIGNUP_WORDING_VERSION) return { ok: false, status: 409, error: 'This page is out of date. Reload it and try again.' };
  try {
    // C3: only a Clerk-verified address is subscribed and given a consent row. Checked before anything is written.
    if ((await lookupVerified(env, session.user.id)) !== true) return { ok: false, status: 403, error: 'Your email address is not verified yet' };
    await env.DB.prepare(`
      CREATE TABLE IF NOT EXISTS consent_log (
        id TEXT PRIMARY KEY, user_id TEXT, email TEXT, source TEXT, wording_version TEXT, ip_hash TEXT, ts TEXT DEFAULT (datetime('now'))
      )
    `).run();
    const created = await ensureUserRow(env, session, lookupEmail);
    const row = await env.DB.prepare('SELECT email FROM users WHERE id = ?').bind(session.user.id).first();
    if (!row?.email) return { ok: false, status: 500, error: 'Unable to save your alert right now' };
    await env.DB.batch([
      env.DB.prepare(`UPDATE users SET origin_iata = ?, trip_length = COALESCE(trip_length, '7-10'), verified_email = 1,
                      is_subscribed = 1, unsubscribed_at = NULL WHERE id = ?`).bind(code, session.user.id),
      env.DB.prepare('INSERT INTO consent_log (id, user_id, email, source, wording_version, ip_hash) VALUES (?, ?, ?, ?, ?, ?)')
        .bind(crypto.randomUUID(), session.user.id, row.email, 'alert_via_signup', ALERT_VIA_SIGNUP_WORDING_VERSION, ipHash),
    ]);
    return { ok: true, status: 200, email: row.email, origin_iata: code, created };
  } catch (error) {
    console.error('alert-subscribe failed:', error?.message || error);
    return { ok: false, status: 500, error: 'Unable to save your alert right now' };
  }
}

// Re-key a users row to a new id (an email-only subscriber's placeholder local_* id becoming their real sign-in id) and every row
// that points at the old one, in one transaction. The referral tables are part of this: the credit a person earned, the link they
// already shared (referral_codes.user_id), the friends they referred (users.referred_by) and, for someone who was themselves
// referred, referrals.referred_id. Without them a person's earned reward is silently lost the first time they sign in.
export async function rekeyUser(env, oldId, newId) {
  if (!env?.DB || !oldId || !newId || oldId === newId) return;
  const { results } = await env.DB.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all();
  const tables = new Set((results || []).map((r) => r.name));
  const statements = [env.DB.prepare('PRAGMA defer_foreign_keys = on')];
  for (const table of ['trips', 'watchlists', 'push_subscriptions', 'events', 'pto_window_watches', 'referral_codes']) {
    if (tables.has(table)) statements.push(env.DB.prepare(`UPDATE ${table} SET user_id = ? WHERE user_id = ?`).bind(newId, oldId));
  }
  if (tables.has('referrals')) {
    statements.push(env.DB.prepare('UPDATE referrals SET referrer_id = ? WHERE referrer_id = ?').bind(newId, oldId));
    statements.push(env.DB.prepare('UPDATE referrals SET referred_id = ? WHERE referred_id = ?').bind(newId, oldId));
  }
  const { results: userCols } = await env.DB.prepare('PRAGMA table_info(users)').all();
  if ((userCols || []).some((c) => c.name === 'referred_by')) statements.push(env.DB.prepare('UPDATE users SET referred_by = ? WHERE referred_by = ?').bind(newId, oldId));
  statements.push(env.DB.prepare('UPDATE users SET id = ?, verified_email = 1 WHERE id = ?').bind(newId, oldId));
  await env.DB.batch(statements);
}

export async function handleRequest(request, env, ctx = { waitUntil: () => {} }) {
  const url = new URL(request.url);

  // C1.1 (G114), dark: the signed preference page and the signup form options. Both 404 / report off while their flags are off.
  if (url.pathname === '/prefs' && (request.method === 'GET' || request.method === 'POST')) {
    if (!signedPrefsEnabled(env)) return new Response('Not found', { status: 404 });
    return request.method === 'GET' ? handlePrefsGet(request, env) : handlePrefsPost(request, env, { logEvent });
  }
  if (url.pathname === '/api/signup-options' && request.method === 'GET') {
    return new Response(JSON.stringify({ ok: true, frequency: signupFrequencyEnabled(env) }), { status: 200, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
  }

  // N14: the three ranked-deals files. Dark behind ENABLE_R2_SERVING; with it off this is the asset, exactly as before.
  if (R2_SERVED_PATHS.includes(url.pathname) && env?.ASSETS) return serveRankedFile(request, env);

  if (url.pathname.startsWith('/share/') && request.method === 'GET') {
    let trip = null;

    if (url.pathname === '/share/deal') {
      const dest = url.searchParams.get('dest');
      const origin = url.searchParams.get('origin');
      const price = url.searchParams.get('price');
      if (!dest || !origin || !price) return new Response('Missing deal parameters', { status: 400 });
      trip = {
        destination: dest,
        origin_iata: origin,
        price_at_click: price,
        hotel_name: null,
        tour_name: null,
        event_name: null
      };
    } else {
      const tripId = url.pathname.split('/')[2];
      if (!tripId || !env?.DB) return jsonResponse(404, { ok: false, error: 'Not found' });

      trip = await env.DB.prepare(`
        SELECT trip_id, destination, origin_iata, departure_at, price_at_click, hotel_name, tour_name, event_name, is_open
        FROM trips
        WHERE trip_id = ?
      `).bind(tripId).first();
    }

    if (!trip) return new Response('Trip not found', { status: 404 });

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Join my Sparkfare trip to ${trip.destination}!</title>
  
  <meta property="og:title" content="Join my Sparkfare trip to ${trip.destination}!">
  <meta property="og:description" content="I'm watching a flight from ${trip.origin_iata} at $${trip.price_at_click}. Open the page to see the fare and join the trip.">
  <meta property="og:image" content="https://images.unsplash.com/photo-1436491865332-7a61a109cc05?q=80&w=1200&auto=format&fit=crop">
  <meta property="og:type" content="website">
  <meta name="twitter:card" content="summary_large_image">
  
  <link rel="icon" type="image/svg+xml" href="/sparkfare_mark.svg">
  <link rel="stylesheet" href="/brand/tokens.css">
<link rel="stylesheet" href="/brand/fonts.css">
<style>
    body { background: var(--paper); color: var(--ink); font-family: var(--font-body); text-align: center; padding: 50px; }
    .card { background: var(--card); padding: 40px; border-radius: 12px; max-width: 500px; margin: 0 auto; border: 1px solid var(--line); }
    .btn { display: inline-block; background: var(--sage); color: var(--on-sage); padding: 15px 30px; border-radius: 6px; text-decoration: none; font-weight: bold; margin-top: 20px; }
  </style>
</head>
<body>
  <div class="card">
    <svg class="brand-mark" viewBox="0 0 44 44" aria-hidden="true" style="width: 44px; height: 44px; margin: 0 auto 20px;">
      <path d="M8,8 L8,36 L30,36 L27,29 L30,22 L27,15 L30,8 Z" fill="none" stroke="#2B2620" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>
      <circle cx="18" cy="22" r="3.5" fill="#E8B930"/>
    </svg>
    <h1 style="margin-top:0;">✈️ ${trip.destination}</h1>
    <p><strong>From:</strong> ${trip.origin_iata} • <strong>Flight:</strong> $${trip.price_at_click}</p>
    ${trip.hotel_name ? `<p><strong>Hotel:</strong> ${trip.hotel_name}</p>` : ''}
    ${trip.tour_name ? `<p><strong>Tour:</strong> ${trip.tour_name}</p>` : ''}
    ${trip.event_name ? `<p><strong>Event:</strong> ${trip.event_name}</p>` : ''}
    ${trip.event_name ? `<p><strong>Event:</strong> ${trip.event_name}</p>` : ''}
    <br/>
    ${trip.is_open ? `<a href="/?join=${trip.trip_id}" class="btn">Join this trip</a>` : `<a href="/" class="btn">Build your own Sparkfare trip</a>`}
  </div>
<script src="/site-footer.js" defer></script>
</body>
</html>`;
    return new Response(html, { headers: { 'Content-Type': 'text/html' } });
  }

  if (url.pathname.match(/^\/api\/trips\/[^/]+\/open$/) && request.method === 'PATCH') {
    const session = await getClerkSession(request, env);
    if (!session.authenticated) return jsonResponse(401, { ok: false, error: 'Not authenticated' });

    const tripId = url.pathname.split('/')[3];
    let body;
    try {
      body = await request.json();
    } catch {
      return jsonResponse(400, { ok: false, error: 'Request body must be valid JSON' });
    }

    if (env?.DB) {
      await env.DB.prepare(`
        UPDATE trips SET is_open = ? WHERE trip_id = ? AND user_id = ?
      `).bind(body.is_open ? 1 : 0, tripId, session.user.id).run();
    }
    return jsonResponse(200, { ok: true });
  }

  if (url.pathname.match(/^\/api\/trips\/[^/]+\/public$/) && request.method === 'GET') {
    const tripId = url.pathname.split('/')[3];
    if (!env?.DB) return jsonResponse(404, { ok: false, error: 'Not found' });

    const trip = await env.DB.prepare(`
      SELECT trip_id, destination, hotel_name, tour_name, event_name
      FROM trips
      WHERE trip_id = ? AND is_open = 1
    `).bind(tripId).first();

    if (!trip) return jsonResponse(404, { ok: false, error: 'Trip not found or not open' });
    return jsonResponse(200, { ok: true, trip });
  }

  if (url.pathname === '/api/trips' && request.method === 'GET') {
    const session = await getClerkSession(request, env);
    if (!session.authenticated) return jsonResponse(401, { ok: false, error: 'Not authenticated' });

    if (!env?.DB) return jsonResponse(200, { ok: true, trips: [] });

    const result = await env.DB.prepare(`
      SELECT trip_id, destination, origin_iata, departure_at, return_at, price_at_click, clicked_at, status, hotel_name, tour_name, event_name, is_open
      FROM trips
      WHERE user_id = ?
      ORDER BY clicked_at DESC
    `).bind(session.user.id).all();

    return jsonResponse(200, { ok: true, trips: result.results || [] });
  }

  if (url.pathname === '/api/trips' && request.method === 'POST') {
    const session = await getClerkSession(request, env);
    if (!session.authenticated) return jsonResponse(401, { ok: false, error: 'Not authenticated' });

    let body;
    try {
      body = await request.json();
    } catch {
      return jsonResponse(400, { ok: false, error: 'Request body must be valid JSON' });
    }

    const { destination, origin_iata, departure_at, return_at, price_at_click, booking_link } = body;
    if (!destination || !origin_iata || !departure_at || price_at_click == null || !booking_link) {
      return jsonResponse(400, { ok: false, error: 'Missing trip fields' });
    }
    if (!VALID_ORIGINS.has(String(origin_iata).toUpperCase())) {
      return jsonResponse(400, { ok: false, error: 'Invalid origin_iata value' });
    }

    const tripId = crypto.randomUUID();
    try {
      await ensureUserRow(env, session);
      const trackedBookingLink = withTripMarker(booking_link, tripId);
      if (env?.DB) {
        await env.DB.prepare(`
          CREATE TABLE IF NOT EXISTS trips (
            trip_id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            destination TEXT NOT NULL,
            origin_iata TEXT NOT NULL,
            departure_at TEXT NOT NULL,
            return_at TEXT,
            price_at_click INTEGER NOT NULL,
            clicked_at TEXT DEFAULT (datetime('now')),
            status TEXT DEFAULT 'clicked',
            price_eur REAL,
            hotel_name TEXT,
            tour_name TEXT,
            event_name TEXT,
            is_open INTEGER DEFAULT 0
          )
        `).run();
        try { await env.DB.prepare("ALTER TABLE trips ADD COLUMN hotel_name TEXT").run(); } catch(e) {}
        try { await env.DB.prepare("ALTER TABLE trips ADD COLUMN tour_name TEXT").run(); } catch(e) {}
        try { await env.DB.prepare("ALTER TABLE trips ADD COLUMN event_name TEXT").run(); } catch(e) {}
        try { await env.DB.prepare("ALTER TABLE trips ADD COLUMN is_open INTEGER DEFAULT 0").run(); } catch(e) {}
        const result = await env.DB.prepare(`
          INSERT INTO trips
            (trip_id, user_id, destination, origin_iata, departure_at, return_at, price_at_click)
          VALUES (?, ?, ?, ?, ?, ?, ?)
        `).bind(
          tripId,
          session.user.id,
          destination,
          String(origin_iata).toUpperCase(),
          departure_at,
          return_at || null,
          Number(price_at_click)
        ).run();
        if (!result || result.success === false) throw new Error('Trip insert failed');
      }

      let followUpEmail = session.user.email;
      let followUpPartnerId = null;
      let followUpTripLength = null;
      let followUpPassengerCount = null;
      if (env?.DB) {
        const userRecord = await env.DB.prepare('SELECT email, partner_id, trip_length, passenger_count FROM users WHERE id = ?').bind(session.user.id).first();
        if (userRecord?.email) followUpEmail = userRecord.email;
        if (userRecord) {
          followUpPartnerId = userRecord.partner_id;
          followUpTripLength = userRecord.trip_length;
          followUpPassengerCount = userRecord.passenger_count;
        }
      }
      if (followUpEmail) {
        const sendPromise = sendAwayModeFollowUpEmail({
          email: followUpEmail,
          destination,
          departure_at,
          return_at: return_at || null,
          origin_iata: String(origin_iata).toUpperCase(),
          price_at_click: Number(price_at_click),
          booking_link: trackedBookingLink,
          partner_id: followUpPartnerId,
          trip_id: tripId,
          trip_length: followUpTripLength,
          passenger_count: followUpPassengerCount,
        }, env).catch((error) => {
          console.error('Away Mode follow-up email failed:', error);
        });
        if (ctx?.waitUntil) {
          ctx.waitUntil(sendPromise);
        } else {
          await sendPromise;
        }
      }

      return jsonResponse(200, {
        ok: true,
        trip_id: tripId,
        redirect_url: `/departing/${tripId}?url=${encodeURIComponent(trackedBookingLink)}`,
      });
    } catch (error) {
      console.error('Trip tracking failed:', error);
      return jsonResponse(400, { ok: false, error: error.message || 'Unable to track trip' });
    }
  }

  if (url.pathname === '/api/signup' && request.method === 'POST') {
    let body;
    try {
      body = await request.json();
    } catch {
      return jsonResponse(400, { ok: false, error: 'Request body must be valid JSON' });
    }

    try {
      const { id, email, origin_iata, passenger_count, subscription_tier, partner_id, ref } = body;
      // G1: the 30_plus token is only stored while ENABLE_LONG_LEAVE is on; otherwise it is stored as 2+ weeks.
      const trip_length = normalizeTripLength(body.trip_length, env);
      const signupSource = String(body.source || '').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 40) || null;
      // Launch-source tag from utm.js (ROADMAP step 52): optional, sanitized again here, kept only in the signup event's meta.
      const signupUtm = String(body.utm || '').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 40) || null;
      // S1: utm_medium from attribution.js, kept only in the signup event meta. Only the conventions in docs/metrics/SOURCE_TAGS.md are kept; anything else is 'other'.
      const signupMedium = normalizeUtmMedium(body.medium);
      const session = await getClerkSession(request, env);
      const userId = session.authenticated ? session.user.id : id;
      const userEmail = session.authenticated ? session.user.email || email : email;

      if (!userId || !userEmail || !origin_iata || !trip_length) {
        return jsonResponse(400, { ok: false, error: 'Missing required fields' });
      }

      if (!VALID_ORIGINS.has(origin_iata.toUpperCase())) {
        return jsonResponse(400, { ok: false, error: 'Invalid origin_iata value' });
      }

      // The tier is never taken from the request: this endpoint is public, so a client-supplied
      // `subscription_tier: "paid"` would hand out a paid tier to anyone (a new row, or any existing
      // email's row on resubmit). A new row is always 'free'; an existing row keeps whatever tier it has.
      // Only a verified payment event may ever set 'paid' (see plus_tier_design_2026-10-07.md).
      const safeTier = 'free';
      const safePassengerCount = normalizePassengerCount(passenger_count);
      const verifiedEmail = session.authenticated ? 1 : 0;
      const newPartnerId = partner_id || null;
      let storedId = userId;
      let storedPartnerId = newPartnerId;
      let storedEarlyAccess = 0;
      let refCode = null;

      if (env?.DB) {
        // F2: consent_log had no CREATE TABLE IF NOT EXISTS guard anywhere. The referral
        // IP-abuse check below (a direct, non-waitUntil'd SELECT against it) sits inside this
        // whole handler's outer try/catch -- a missing table there would throw and fail the
        // ENTIRE signup for anyone arriving via a ?ref= link, not just skip the abuse check.
        await env.DB.prepare(`
          CREATE TABLE IF NOT EXISTS consent_log (
            id TEXT PRIMARY KEY,
            user_id TEXT,
            email TEXT,
            source TEXT,
            wording_version TEXT,
            ip_hash TEXT,
            ts TEXT DEFAULT (datetime('now'))
          )
        `).run();
        const existing = await env.DB.prepare('SELECT id, verified_email, partner_id, early_access FROM users WHERE email = ?').bind(userEmail).first();
        // Only trust a Clerk-verified session to move the primary key / promote verified_email.
        // An unauthenticated resubmit of the public form must never downgrade an already-linked,
        // verified row back to a placeholder local_* id.
        const resolvedId = session.authenticated ? userId : (existing ? existing.id : userId);
        const resolvedVerified = session.authenticated ? 1 : (existing ? existing.verified_email : 0);

        // partner_id is first-touch attribution: an existing row's value is never overwritten by
        // a later resubmit (e.g. updating trip_length directly on the site shouldn't silently
        // erase which publisher originally referred this user).
        storedPartnerId = existing ? existing.partner_id : newPartnerId;

        // Workplan Step 93: the "Early Bird" referral loop. Only ever evaluated for a genuinely
        // NEW signup (never on a resubmit/update) -- ref is a referring user's own id, read off
        // the URL (?ref=<id>) they shared. A self-referral (ref === the new signup's own id) is
        // rejected outright; an unrecognized ref is silently ignored rather than erroring the
        // signup.
        //
        // Workplan Step 130 (Roadmap Q3 2027, "Verified-Only" Early Bird fraud protection):
        // early_access is deliberately NOT granted here anymore. Granting it instantly on signup
        // meant anyone could unlock the referrer's 07:00 UTC VIP digest just by submitting any
        // throwaway address with ?ref=<id> attached -- no proof a real person was behind that
        // inbox. The grant now happens when (and only if) the referred user verifies their email address
        // (/api/verify; an email open no longer confirms a referral, Q6) -- see that handler for
        // the rest of the story. This request still records `referred_by` so that later event can
        // find its way back to both users; it's a one-time flag either way, not a counter, so
        // referring multiple friends doesn't need to do anything further once it's already set.
        let referredBy = null;
        if (!existing && ref) {
          // Look up user_id from referral_codes
          const referrerRow = await env.DB.prepare('SELECT user_id FROM referral_codes WHERE code = ?').bind(ref).first();
          
          if (referrerRow) {
            const referrerId = referrerRow.user_id;
            
            // Check self-referral and IP abuse
            const ip = request.headers.get('CF-Connecting-IP') || '0.0.0.0';
            const ipHashBuffer = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ip));
            const ipHash = Array.from(new Uint8Array(ipHashBuffer)).map(b => b.toString(16).padStart(2, '0')).join('');

            const ipCount = await env.DB.prepare(`
              SELECT count(*) as c FROM consent_log 
              WHERE ip_hash = ? AND source = 'referral_signup'
            `).bind(ipHash).first();
            
            if (referrerId !== userId && (!ipCount || ipCount.c < 3)) {
              referredBy = referrerId;
            }
          }
        } else if (existing) {
          storedEarlyAccess = existing.early_access ?? 0;
        }

        let verificationToken = null;
        if (!session.authenticated && resolvedVerified === 0) {
           verificationToken = crypto.randomUUID();
        }

        // A signed-in resubmit moves an email-only subscriber's placeholder id to their real one. Move everything that points at the
        // old id with it (referral credit, their shared link, their friends' referred_by, trips, watchlists) in one transaction.
        if (existing && session.authenticated && resolvedId !== existing.id) {
          try { await rekeyUser(env, existing.id, resolvedId); } catch (rekeyError) { console.error('signup: re-keying child rows failed:', rekeyError); }
        }

        const result = existing
          ? await env.DB.prepare(`
              UPDATE users
              SET id = ?, verified_email = ?, origin_iata = ?, passenger_count = ?, trip_length = ?, subscription_tier = COALESCE(?, subscription_tier), unsubscribed_at = NULL, verification_token = ?
              WHERE email = ?
            `).bind(
              resolvedId,
              resolvedVerified,
              origin_iata.toUpperCase(),
              safePassengerCount,
              trip_length,
              null, // COALESCE(NULL, subscription_tier) keeps the existing tier
              verificationToken,
              userEmail
            ).run()
          : await env.DB.prepare(`
              INSERT INTO users (
                id, email, verified_email, origin_iata, passenger_count, trip_length, subscription_tier, partner_id, early_access, referred_by, verification_token, signup_source
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `).bind(
              userId,
              userEmail,
              verifiedEmail,
              origin_iata.toUpperCase(),
              safePassengerCount,
              trip_length,
              safeTier,
              newPartnerId,
              storedEarlyAccess,
              referredBy,
              verificationToken,
              computeSignupSource({ source: signupSource, partnerId: newPartnerId, referredBy })
            ).run();

        if (!existing && referredBy && result.success !== false) {
           await env.DB.prepare(`
             INSERT INTO referrals (id, referrer_id, referred_id, status)
             VALUES (?, ?, ?, 'pending')
           `).bind(crypto.randomUUID(), referredBy, resolvedId).run();
        }

        // C1.1: the reader's choice at signup, for a NEW address only (a resubmit by an existing address never changes its setting; the public form is not proof of ownership).
        if (!existing && result.success !== false && signupFrequencyEnabled(env) && (body.frequency === 'daily' || body.frequency === 'weekly')) {
          try { await env.DB.prepare('UPDATE users SET frequency = ? WHERE id = ?').bind(body.frequency, resolvedId).run(); } catch (e) { console.error('signup frequency not saved:', e?.message || e); }
        }

        // N5: first-touch channel, set once on a new row (behind ENABLE_LANDING_COUNTER; a missing column never fails the signup).
        if (!existing && result.success !== false) ctx.waitUntil(storeSignupAttribution(env, resolvedId, normalizeAttribution(body)));

        storedId = resolvedId;
        ctx.waitUntil(logEvent(env, { event_type: 'signup', user_id: storedId, origin: origin_iata.toUpperCase(), partner: newPartnerId, source: signupSource || computeSignupSource({ partnerId: newPartnerId, referredBy }), ...((signupUtm || signupMedium) ? { meta: { ...(signupUtm ? { utm: signupUtm } : {}), ...(signupMedium ? { utm_medium: signupMedium } : {}) } } : {}) }));
        if (signupSource === 'leave') {
          ctx.waitUntil(logEvent(env, { event_type: 'leave_signup', user_id: storedId, origin: origin_iata.toUpperCase(), source: 'leave' }));
        }
        if (signupSource === 'check') {
          ctx.waitUntil(logEvent(env, { event_type: 'check_signup', user_id: storedId, origin: origin_iata.toUpperCase(), source: 'check' }));
        }
        if (signupSource === 'pto') {
          ctx.waitUntil(logEvent(env, { event_type: 'pto_signup', user_id: storedId, origin: origin_iata.toUpperCase(), source: 'pto' }));
        }
        if (referredBy) {
          ctx.waitUntil(logEvent(env, { event_type: 'referral_signup', user_id: storedId, origin: origin_iata.toUpperCase(), meta: { referred_by: referredBy } }));
        }

        // T3: generate/fetch referral code so the frontend and welcome email can use a /r/<code> share link
        // immediately after signup, without requiring a Clerk session.
        if (env.ENABLE_T3_REFERRALS === 'true' && env.DB && storedId) {
          try {
            let codeRow = await env.DB.prepare('SELECT code FROM referral_codes WHERE user_id = ?').bind(storedId).first();
            if (!codeRow) {
              refCode = 'ref_' + Math.random().toString(36).substring(2, 8);
              await env.DB.prepare('INSERT OR IGNORE INTO referral_codes (id, user_id, code) VALUES (?, ?, ?)').bind(crypto.randomUUID(), storedId, refCode).run();
            } else {
              refCode = codeRow.code;
            }
          } catch (e) { console.error('ref_code generation failed:', e); }
        }

        if (verificationToken) {
          const ip = request.headers.get('CF-Connecting-IP') || '0.0.0.0';
          const ipHashBuffer = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ip));
          const ipHash = Array.from(new Uint8Array(ipHashBuffer)).map(b => b.toString(16).padStart(2, '0')).join('');
          
          ctx.waitUntil(env.DB.prepare(`INSERT INTO consent_log (id, user_id, email, source, wording_version, ip_hash) VALUES (?, ?, ?, ?, ?, ?)`).bind(
            crypto.randomUUID(), storedId, userEmail, referredBy ? 'referral_signup' : 'alert_signup', 'v1_double_optin', ipHash
          ).run());

          const verificationUrl = `${env.APP_URL || 'https://sparkfare.com'}/api/verify?token=${verificationToken}`;
          ctx.waitUntil(sendVerificationEmail({ email: userEmail, verificationUrl, origin: origin_iata.toUpperCase() }, env));
        }

        if (!result || result.success === false) {
          return jsonResponse(500, { ok: false, error: 'Unable to save your alert right now' });
        }
      }

      return jsonResponse(200, {
        ok: true,
        user: {
          id: storedId,
          email: userEmail,
          origin_iata: origin_iata.toUpperCase(),
          passenger_count: safePassengerCount,
          trip_length,
          subscription_tier: safeTier,
          partner_id: storedPartnerId,
          early_access: storedEarlyAccess,
          ref_code: refCode,
        },
      });
    } catch (error) {
      console.error('Signup storage failed:', error);
      return jsonResponse(500, { ok: false, error: 'Unable to save your alert right now' });
    }
  }

  if (url.pathname === '/api/session' && request.method === 'GET') {
    const session = await getClerkSession(request, env);
    if (!session.configured) {
      return jsonResponse(200, {
        ok: true,
        configured: false,
        authenticated: false,
        message: 'Clerk secret key not configured yet.',
      });
    }

    return jsonResponse(session.authenticated ? 200 : 401, {
      ok: session.authenticated,
      configured: true,
      authenticated: session.authenticated,
      user: session.user,
    });
  }

  if (url.pathname === '/api/account' && request.method === 'GET') {
    const session = await getClerkSession(request, env);
    if (!session.authenticated) {
      return jsonResponse(401, { ok: false, error: 'Not authenticated' });
    }

    let accountData = {};
    if (env?.DB) {
      try {
        const user = await env.DB.prepare('SELECT origin_iata, passenger_count, trip_length, has_pet, away_needs, frequency, paused_until, notify_email, notify_push FROM users WHERE id = ?').bind(session.user.id).first();
        if (user) {
          accountData = user;
        }
      } catch (error) {
        // B12: frequency/paused_until (and, before 2026-09-23, has_pet/away_needs/notify_email/
        // notify_push) were referenced here before they were ever migrated into the live D1
        // schema -- an uncaught D1 "no such column" error here previously surfaced as a raw
        // Worker exception on account page load, not a clean error. Degrade to empty preferences
        // instead of throwing; the POST /api/preferences guards below self-heal the schema on
        // the next save.
        console.error('/api/account GET error:', error);
      }
    }

    // Away Move 3: read separately so a missing leave_answers column can never break the existing preferences read above.
    if (env?.DB && env.ENABLE_LEAVE_READY === 'true') {
      accountData = { ...accountData, leave_answers: await readLeaveAnswers(env, session.user.id) };
    }

    return jsonResponse(200, {
      ok: true,
      user: session.user,
      preferences: accountData,
      account_status: 'active',
      subscription_tier: 'free',
    });
  }

  if (url.pathname === '/api/preferences' && request.method === 'POST') {
    const session = await getClerkSession(request, env);
    if (!session.authenticated) {
      return jsonResponse(401, { ok: false, error: 'Not authenticated' });
    }

    try {
      const body = await request.json();
      const { origin_iata, passenger_count, has_pet, away_needs, frequency, paused_until, notify_email, notify_push, leave_answers } = body;
      const trip_length = normalizeTripLength(body.trip_length, env);

      if (origin_iata && !VALID_ORIGINS.has(origin_iata.toUpperCase())) {
        return jsonResponse(400, { ok: false, error: 'Invalid origin_iata value' });
      }

      // Q3 (D-049): two honest choices only. A missing frequency leaves the saved one alone; anything else (including the retired "instant") is refused.
      if (frequency !== undefined && frequency !== null && frequency !== '' && !SAVABLE_FREQUENCIES.has(frequency)) {
        return jsonResponse(400, { ok: false, error: 'Choose daily or weekly' });
      }
      const safeFrequency = (frequency === undefined || frequency === null || frequency === '') ? null : frequency; // an empty value must not overwrite the saved one

      // null (not a normalized default) whenever the field is genuinely absent from the payload,
      // so a partial update via COALESCE below preserves whatever the row already had instead of
      // silently resetting it to 1 -- normalizePassengerCount()'s own "default to 1" behavior is
      // only correct for a brand-new row (see /api/signup), not a partial preferences edit.
      const safePassengerCount = (passenger_count === undefined || passenger_count === null || passenger_count === '')
        ? null
        : normalizePassengerCount(passenger_count);
      const updatedOrigin = origin_iata ? origin_iata.toUpperCase() : null;

      let safeAwayNeeds = undefined;
      if (away_needs !== undefined && away_needs !== null) {
        let parsed = [];
        try { parsed = JSON.parse(away_needs); } catch(e) {}
        if (Array.isArray(parsed)) {
          const VALID_KEYS = new Set(['pet', 'insurance', 'bags', 'mail', 'flight_delay', 'data_arrival', 'public_wifi', 'language', 'currency', 'gear', 'parking']);
          safeAwayNeeds = JSON.stringify(parsed.filter(k => VALID_KEYS.has(k)));
        }
      }

      // This previously only echoed the payload back without ever writing to D1 -- a real,
      // pre-existing gap found while wiring passenger_count through to Away Mode email
      // personalization (a preference that's never actually saved can't inform anything
      // downstream). Fixed here rather than left in place, since it directly undermines the
      // point of collecting this data at all.
      if (env?.DB) {
        try { await env.DB.prepare('ALTER TABLE users ADD COLUMN has_pet BOOLEAN DEFAULT 0').run(); } catch(e) {}
        try { await env.DB.prepare('ALTER TABLE users ADD COLUMN away_needs TEXT').run(); } catch(e) {}
        try { await env.DB.prepare('ALTER TABLE users ADD COLUMN notify_email INTEGER DEFAULT 1').run(); } catch(e) {}
        try { await env.DB.prepare('ALTER TABLE users ADD COLUMN notify_push INTEGER DEFAULT 0').run(); } catch(e) {}
        // B12: frequency/paused_until were added to this handler's SELECT/UPDATE without ever
        // being migrated into the live D1 schema -- the 2026-09-23 fix (commit 84c5095) guarded
        // has_pet/away_needs/notify_email/notify_push but missed these two, so every save still
        // threw "no such column: frequency" (masked by the catch block below, or surfaced as its
        // real D1 error message after that fix). Same guard pattern, closing the gap.
        try { await env.DB.prepare("ALTER TABLE users ADD COLUMN frequency TEXT DEFAULT 'daily'").run(); } catch(e) {}
        try { await env.DB.prepare('ALTER TABLE users ADD COLUMN paused_until TEXT').run(); } catch(e) {}

        let updateQuery = `
          UPDATE users SET
            origin_iata = COALESCE(?, origin_iata),
            passenger_count = COALESCE(?, passenger_count),
            trip_length = COALESCE(?, trip_length),
            has_pet = COALESCE(?, has_pet),
            away_needs = COALESCE(?, away_needs),
            frequency = COALESCE(?, frequency),
            notify_email = COALESCE(?, notify_email),
            notify_push = COALESCE(?, notify_push)
        `;
        const binds = [updatedOrigin, safePassengerCount, trip_length ?? null, has_pet ?? null, safeAwayNeeds ?? null, safeFrequency, notify_email ?? null, notify_push ?? null];
        
        if (paused_until !== undefined) {
          updateQuery += `, paused_until = ?`;
          binds.push(paused_until === 'null' || paused_until === null ? null : paused_until);
        }
        
        updateQuery += ` WHERE id = ?`;
        binds.push(session.user.id);

        await env.DB.prepare(updateQuery).bind(...binds).run();
      }

      // Away Move 3: the Leave-ready answers go in their own column (migration 0017), never in away_needs or has_pet.
      // Ignored unless ENABLE_LEAVE_READY is on; a missing column (migration not applied) never fails the other saves.
      const leaveSave = leave_answers === undefined ? null : await saveLeaveAnswers(env, session.user.id, leave_answers);

      return jsonResponse(200, {
        ok: true,
        user_id: session.user.id,
        leave_answers_saved: leaveSave ? leaveSave.saved : undefined,
        updated: {
          origin_iata: updatedOrigin,
          passenger_count: safePassengerCount,
          trip_length: trip_length ?? null,
          has_pet: has_pet ?? null,
          away_needs: safeAwayNeeds ?? null,
          frequency: safeFrequency,
          paused_until: paused_until ?? undefined,
          notify_email: notify_email ?? null,
          notify_push: notify_push ?? null,
        },
      });
    } catch (error) {
      console.error('/api/preferences POST error:', error);
      return jsonResponse(400, { ok: false, error: error.message || 'Failed to save preferences' });
    }
  }

  if (url.pathname === '/api/push/subscribe' && request.method === 'POST') {
    if (env.ENABLE_T7B_PUSH !== 'true') return new Response('Not found', { status: 404 });
    const session = await getClerkSession(request, env);
    if (!session.authenticated) return jsonResponse(401, { ok: false, error: 'Not authenticated' });
    
    try {
      const sub = await request.json();
      if (!sub.endpoint || !sub.keys || !sub.keys.p256dh || !sub.keys.auth) {
        return jsonResponse(400, { ok: false, error: 'Invalid push subscription object' });
      }
      
      await env.DB.prepare(`
        INSERT INTO push_subscriptions (endpoint, user_id, p256dh, auth)
        VALUES (?, ?, ?, ?)
        ON CONFLICT (endpoint) DO UPDATE SET user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth
      `).bind(sub.endpoint, session.user.id, sub.keys.p256dh, sub.keys.auth).run();
      
      return jsonResponse(200, { ok: true });
    } catch (e) {
      return jsonResponse(400, { ok: false, error: 'Bad request' });
    }
  }

  if (url.pathname === '/api/push/unsubscribe' && request.method === 'POST') {
    if (env.ENABLE_T7B_PUSH !== 'true') return new Response('Not found', { status: 404 });
    const session = await getClerkSession(request, env);
    if (!session.authenticated) return jsonResponse(401, { ok: false, error: 'Not authenticated' });
    
    try {
      const { endpoint } = await request.json();
      if (endpoint) {
        await env.DB.prepare('DELETE FROM push_subscriptions WHERE endpoint = ? AND user_id = ?')
          .bind(endpoint, session.user.id).run();
      } else {
        await env.DB.prepare('DELETE FROM push_subscriptions WHERE user_id = ?')
          .bind(session.user.id).run();
      }
      return jsonResponse(200, { ok: true });
    } catch (e) {
      return jsonResponse(400, { ok: false, error: 'Bad request' });
    }
  }

  if (url.pathname === '/api/push/vapid-public-key' && request.method === 'GET') {
    if (env.ENABLE_T7B_PUSH !== 'true') return new Response('Not found', { status: 404 });
    if (!env.VAPID_PUBLIC_KEY) return new Response('VAPID not configured', { status: 500 });
    return jsonResponse(200, { publicKey: env.VAPID_PUBLIC_KEY });
  }

  if (url.pathname === '/api/verify' && request.method === 'GET') {
    const token = url.searchParams.get('token');
    if (!token) {
      return new Response('Invalid or missing verification link', { status: 400 });
    }

    let verifiedUserId = null;
    let verifiedUser = null;
    if (env?.DB) {
      const user = await env.DB.prepare('SELECT id, email, origin_iata FROM users WHERE verification_token = ?').bind(token).first();
      if (!user) {
        return new Response('This verification link has expired or is invalid.', { status: 404 });
      }

      const result = await env.DB.prepare('UPDATE users SET verified_email = 1, verification_token = NULL WHERE verification_token = ?').bind(token).run();
      if (!result || result.success === false) {
        return new Response('Failed to verify user', { status: 500 });
      }
      verifiedUserId = user.id || null;
      verifiedUser = user;
      // M1: confirmation is the moment the address is verified. Log it (with the signup's source) and confirm a pending referral (Guard condition 7).
      try {
        const src = await env.DB.prepare('SELECT signup_source FROM users WHERE id = ?').bind(verifiedUserId).first();
        ctx?.waitUntil?.(logEvent(env, { event_type: 'email_verified', user_id: verifiedUserId, source: src?.signup_source || null }));
        await confirmPendingReferral(env, verifiedUserId);
      } catch (error) {
        console.error('verify follow-up failed:', error);
      }
    }

    // Q5: W1, once per address, right after a successful confirmation (ENABLE_WELCOME_EMAIL, default "false"). Never blocks the redirect.
    if (verifiedUser && welcomeEmailEnabled(env)) {
      ctx?.waitUntil?.((async () => {
        try {
          const deals = await loadDigestDeals(env, verifiedUser.origin_iata);
          // Read apart from the verification query so a schema gap here can never break confirmation; unknown means daily.
          let frequency = 'daily';
          try { frequency = (await env.DB.prepare('SELECT frequency FROM users WHERE id = ?').bind(verifiedUser.id).first())?.frequency === 'weekly' ? 'weekly' : 'daily'; } catch { /* keep daily */ }
          await sendWelcomeEmail({ userId: verifiedUser.id, email: verifiedUser.email, origin: verifiedUser.origin_iata, deals, frequency }, env);
        } catch (error) {
          console.error('welcome email failed:', error?.message || error);
        }
      })());
    }

    // K-B2: a verified address lands on the confirmation page, where trip length and travelers are asked (see src/welcome.js).
    // Without the signing secret there is no safe link, so the old redirect home is kept.
    if (verifiedUserId && env.UNSUBSCRIBE_SECRET) {
      const t = await signWelcomeToken(env.UNSUBSCRIBE_SECRET, verifiedUserId);
      return Response.redirect(welcomeUrl('https://sparkfare.com', t), 302);
    }
    return Response.redirect('https://sparkfare.com/', 302);
  }

  // Addendum M, M2: confirmation page referral prompt. Gated behind ENABLE_REFERRAL_PROMPT.
  if (url.pathname === '/api/welcome' && request.method === 'GET') {
    const token = url.searchParams.get('t');
    const userId = await verifyWelcomeToken(env?.UNSUBSCRIBE_SECRET, token);
    const enabled = env?.ENABLE_REFERRAL_PROMPT === 'true';
    if (!enabled || !userId || !env?.DB) {
      return jsonResponse(200, { ok: true, prompt: false });
    }
    let codeRow = await env.DB.prepare('SELECT code FROM referral_codes WHERE user_id = ?').bind(userId).first();
    let code;
    if (!codeRow) {
      code = 'ref_' + Math.random().toString(36).substring(2, 8);
      await env.DB.prepare('INSERT OR IGNORE INTO referral_codes (id, user_id, code) VALUES (?, ?, ?)').bind(crypto.randomUUID(), userId, code).run();
    } else {
      code = codeRow.code;
    }
    const appUrl = env?.APP_URL || 'https://sparkfare.com';
    return jsonResponse(200, {
      ok: true,
      prompt: true,
      code,
      link: `${appUrl}/r/${code}`
    });
  }

  // K-B2: the confirmation page saves trip length and travelers for the user the signed link names, and only for them.
  if (url.pathname === '/api/welcome' && request.method === 'POST') {
    let body;
    try { body = await request.json(); } catch { return jsonResponse(400, { ok: false, error: 'Request body must be valid JSON' }); }
    const userId = await verifyWelcomeToken(env.UNSUBSCRIBE_SECRET, body && body.token);
    if (!userId) return jsonResponse(400, { ok: false, error: 'This link is not valid. Open the link in your confirmation email again.' });
    const tripLength = normalizeTripLength(body.trip_length, env);
    if (!TRIP_LENGTH_TOKENS.has(tripLength)) return jsonResponse(400, { ok: false, error: 'Choose one of the trip lengths in the list.' });
    const passengers = normalizePassengerCount(body.passenger_count);
    if (!env?.DB) return jsonResponse(200, { ok: true, mocked: true });
    try {
      let result;
      try {
        result = await env.DB.prepare('UPDATE users SET trip_length = ?, passenger_count = ?, trip_length_chosen = 1 WHERE id = ?').bind(tripLength, passengers, userId).run();
      } catch (columnError) {
        // trip_length_chosen is migration 0027; if a database lacks it, still save the answers
        console.error('welcome: saving without trip_length_chosen:', columnError);
        result = await env.DB.prepare('UPDATE users SET trip_length = ?, passenger_count = ? WHERE id = ?').bind(tripLength, passengers, userId).run();
      }
      if (!result || result.success === false) return jsonResponse(500, { ok: false, error: 'Unable to save that right now' });
      ctx?.waitUntil?.(logEvent(env, { event_type: 'welcome_prefs', user_id: userId, source: 'welcome', meta: { trip_length: tripLength, travelers: passengers } }));
    } catch (error) {
      console.error('welcome save failed:', error);
      return jsonResponse(500, { ok: false, error: 'Unable to save that right now' });
    }
    return jsonResponse(200, { ok: true });
  }

  // N13: run the retention schedule by hand. With the flag off it runs nothing; counts only unless both ENABLE_RETENTION_JOBS and RETENTION_DRY_RUN="false" say otherwise.
  if (url.pathname === '/api/run-retention' && request.method === 'POST') {
    const denied = requireAdmin(request, env);
    if (denied) return denied;
    if (!retentionEnabled(env)) return jsonResponse(200, { ok: true, skipped: 'ENABLE_RETENTION_JOBS is not "true"; nothing was run' });
    const result = await runRetentionAndRecord(env);
    return jsonResponse(200, { ok: true, ...result });
  }

  // Q8: the owner resumes a stream the guardrails paused.
  if (url.pathname === '/api/resume-email-stream' && request.method === 'POST') {
    const denied = requireAdmin(request, env);
    if (denied) return denied;
    let body;
    try { body = await request.json(); } catch { return jsonResponse(400, { ok: false, error: 'Request body must be valid JSON' }); }
    if (!['alert', 'trip', 'digest', 'care'].includes(body?.stream)) return jsonResponse(400, { ok: false, error: 'stream must be alert, trip, digest or care' });
    const { resumeStream } = await import('./emailStreams.js');
    await resumeStream(env, body.stream);
    return jsonResponse(200, { ok: true, resumed: body.stream });
  }

  if (url.pathname === '/api/send-daily-alert' && request.method === 'POST') {
    const denied = requireAdmin(request, env);
    if (denied) return denied;
    let body;
    try {
      body = await request.json();
    } catch {
      return jsonResponse(400, { ok: false, error: 'Request body must be valid JSON' });
    }

    const { email, origin, deals } = body;
    if (!email || !origin) {
      return jsonResponse(400, { ok: false, error: 'Email and origin are required' });
    }

    try {
      const result = await sendDailyDealEmail({ email, origin, deals: deals || [] }, env);
      return jsonResponse(200, {
        ok: true,
        sent: true,
        mocked: result.mocked || false,
      });
    } catch (error) {
      console.error('Daily alert test send failed:', error);
      return jsonResponse(502, { ok: false, error: error.message || 'Email send failed' });
    }
  }

  // Signed-token unsubscribe (post-click email v2). A GET never changes state, because link
  // scanners and prefetchers follow GET links: it shows a confirm page whose button POSTs back.
  // The one-click POST (List-Unsubscribe-Post) is handled by the POST route below.
  if (url.pathname === '/api/unsubscribe' && request.method === 'GET' && url.searchParams.get('token')) {
    const { verifyUnsubscribeToken, escapeHtml } = await import('./postClickEmail.js');
    const tokenEmail = await verifyUnsubscribeToken(url.searchParams.get('token'), env.UNSUBSCRIBE_SECRET);
    if (!tokenEmail) return new Response('This unsubscribe link is not valid.', { status: 400, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Unsubscribe</title></head><body style="font-family:Inter,Arial,sans-serif;background:#EDE6D6;color:#2B2620;padding:32px 16px;"><div style="max-width:480px;margin:0 auto;"><h1 style="font-size:22px;font-weight:500;">Unsubscribe from Sparkfare emails?</h1><p style="font-size:16px;line-height:1.5;">This will stop emails to ${escapeHtml(tokenEmail)}.</p><form method="POST" action="/api/unsubscribe?token=${encodeURIComponent(url.searchParams.get('token'))}"><input type="hidden" name="List-Unsubscribe" value="One-Click"><button type="submit" style="font-size:16px;padding:12px 20px;border:0;border-radius:6px;background:#2B2620;color:#FBF8F0;cursor:pointer;">Yes, unsubscribe me</button></form></div></body></html>`, { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  }

  // Legacy bare-email link, kept only for emails already sitting in inboxes from before signed links.
  // It proves nothing about who is asking, and scanners follow GET links, so a GET never unsubscribes:
  // it shows a confirm page whose button POSTs back (the one-click branch below). New emails never
  // contain this form of link while UNSUBSCRIBE_SECRET is set.
  if (url.pathname === '/api/unsubscribe' && request.method === 'GET') {
    const email = url.searchParams.get('email');
    if (!email) return new Response('Email is required', { status: 400 });
    return actionPage({
      title: 'Unsubscribe from Sparkfare emails?',
      message: `This will stop emails to ${email}.`,
      action: `/api/unsubscribe?email=${encodeURIComponent(email)}`,
      button: 'Yes, unsubscribe me',
    });
  }

  // Away Move 2 (ROADMAP step 70): one-tap trip self-report. Flag-gated (ENABLE_TRIP_SELF_REPORT, default off: 404).
  // A GET never changes state, because link scanners and prefetchers follow GET links: it shows a small noindex page with
  // the three choices, and a choice POSTs back. The answer is written to its own two columns, never to trips.status.
  if (url.pathname === '/api/trip-status' && (request.method === 'GET' || request.method === 'POST')) {
    if (!tripSelfReportEnabled(env)) return new Response('Not found', { status: 404 });
    const token = url.searchParams.get('token');
    const invalid = () => actionPage({ title: 'This link is not valid', message: 'It may have expired. You can still manage your trips under Trips on sparkfare.com.', status: 400 });
    const tap = await verifyTripTapToken(token, env.UNSUBSCRIBE_SECRET);
    if (!tap) return invalid();

    if (request.method === 'GET') {
      let destination = null;
      try {
        const row = await env.DB?.prepare('SELECT destination FROM trips WHERE trip_id = ?').bind(tap.tripId).first();
        destination = row?.destination || null;
      } catch { /* the page works without it */ }
      const esc = (v) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
      const forms = [];
      for (const answer of TRIP_TAP_ANSWERS) {
        const t = answer === tap.answer ? token : await signTripTapToken(tap.tripId, answer, env.UNSUBSCRIBE_SECRET);
        const primary = answer === tap.answer;
        forms.push(`<form method="POST" action="/api/trip-status?token=${encodeURIComponent(t)}" style="margin:0 0 10px;"><button type="submit" style="font-size:16px;padding:12px 20px;min-height:44px;border-radius:6px;cursor:pointer;width:100%;${primary ? 'border:0;background:#2B2620;color:#FBF8F0;' : 'border:1px solid #2B2620;background:transparent;color:#2B2620;'}">${esc(answerLabels(env, ANSWER_LABELS)[answer])}</button></form>`);
      }
      return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Did this trip happen?</title></head><body style="font-family:Inter,Arial,sans-serif;background:#EDE6D6;color:#2B2620;padding:32px 16px;"><div style="max-width:480px;margin:0 auto;"><h1 style="font-size:22px;font-weight:500;">Did ${destination ? `your trip to ${esc(destination)}` : 'this trip'} happen?</h1><p style="font-size:16px;line-height:1.5;">One tap, so we only send what is useful. You can change your answer later from the same email.</p>${forms.join('')}</div></body></html>`, { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
    }

    // POST: ignore anything classed as a bot, write the two columns (last answer wins, so it is idempotent), log the event.
    const { classifyUserAgent } = await import('./botClass.js');
    if (classifyUserAgent(request.headers.get('user-agent')) === 'bot') {
      return wantsHtml(request) ? actionPage({ title: 'Thanks', message: 'Nothing was changed.' }) : jsonResponse(200, { ok: true, ignored: true });
    }
    if (!env?.DB) return jsonResponse(503, { ok: false, error: 'Unavailable' });
    try {
      const result = await env.DB.prepare("UPDATE trips SET booking_self_report = ?, self_reported_at = datetime('now') WHERE trip_id = ?")
        .bind(tap.answer, tap.tripId).run();
      if (!result?.meta?.changes) return invalid();
    } catch (error) {
      console.error('trip self-report write failed:', error.message);
      return jsonResponse(503, { ok: false, error: 'Unavailable' });
    }
    await logEvent(env, { event_type: 'trip_self_report', sub_id: tap.tripId, meta: { answer: tap.answer } });
    if (wantsHtml(request)) return actionPage({ title: 'Thanks, noted', message: `We have you down as: ${answerLabels(env, ANSWER_LABELS)[tap.answer]}.` });
    return jsonResponse(200, { ok: true, answer: tap.answer });
  }

  // Workplan Step 126 (Business Plan V2.0, Module A). One-click, no login required, same
  // discipline as /api/unsubscribe above -- reverses a Step 123-125 sunset pruning by resetting
  // is_subscribed and last_opened_at, so the user gets a fresh 45-day window starting now.
  if (url.pathname === '/api/reactivate' && (request.method === 'GET' || request.method === 'POST')) {
    const token = url.searchParams.get('token');
    if (!token) return actionPage({ title: 'This link is no longer valid', message: 'Open the newest Sparkfare email, or sign in and change your alerts under Preferences.', status: 400 });
    const tokenEmail = await verifyReactivateToken(token, env.UNSUBSCRIBE_SECRET);
    if (!tokenEmail) return actionPage({ title: 'This link is not valid', message: 'Open the newest Sparkfare email, or sign in and change your alerts under Preferences.', status: 400 });

    if (request.method === 'GET') {
      return actionPage({
        title: 'Turn your Sparkfare alerts back on?',
        message: `Daily alerts will resume for ${tokenEmail}.`,
        action: `/api/reactivate?token=${encodeURIComponent(token)}`,
        button: 'Yes, turn them back on',
      });
    }
    if (env?.DB) {
      const result = await env.DB.prepare(
        "UPDATE users SET is_subscribed = 1, last_opened_at = datetime('now') WHERE email = ?"
      ).bind(tokenEmail).run();
      if (!result || result.success === false) {
        return new Response('Unable to reactivate right now', { status: 500 });
      }
      await markClickedByEmail(env, tokenEmail); // a person pressed the button: that counts as a click for the pause rule (Q6)
    }
    return actionPage({ title: 'Your alerts are back on', message: 'Your Sparkfare daily alerts are back on.' });
  }

  if (url.pathname === '/api/unsubscribe' && request.method === 'POST' && url.searchParams.get('token')) {
    const { verifyUnsubscribeToken } = await import('./postClickEmail.js');
    const tokenEmail = await verifyUnsubscribeToken(url.searchParams.get('token'), env.UNSUBSCRIBE_SECRET);
    if (!tokenEmail) return jsonResponse(400, { ok: false, error: 'Invalid unsubscribe token' });
    if (env?.DB) {
      await env.DB.prepare("UPDATE users SET unsubscribed_at = datetime('now') WHERE email = ?").bind(tokenEmail).run();
      await env.DB.prepare(`
        CREATE TABLE IF NOT EXISTS email_suppressions (
          email TEXT PRIMARY KEY,
          reason TEXT,
          created_at TEXT DEFAULT (datetime('now'))
        )
      `).run();
      await env.DB.prepare('INSERT OR IGNORE INTO email_suppressions (email, reason) VALUES (?, ?)').bind(tokenEmail, 'unsubscribed').run();
      // Q8: the one-click header link carries the stream of the email it came from (attribution only; the token is what authorises the change).
      const unsubStream = url.searchParams.get('stream');
      if (['alert', 'trip', 'digest', 'care'].includes(unsubStream)) ctx?.waitUntil?.(logEvent(env, { event_type: 'email_unsubscribe', meta: { stream: unsubStream } }));
    }
    if (wantsHtml(request)) return actionPage({ title: 'You are unsubscribed', message: `Sparkfare emails to ${tokenEmail} have stopped.` });
    return jsonResponse(200, { ok: true, unsubscribed: true });
  }

  if (url.pathname === '/api/unsubscribe' && request.method === 'POST') {
    try {
      let email;
      const contentType = request.headers.get('content-type') || '';
      if (contentType.includes('application/x-www-form-urlencoded')) {
        const formData = await request.formData();
        if (formData.get('List-Unsubscribe') === 'One-Click') {
          email = url.searchParams.get('email');
        }
      } else {
        const body = await request.json();
        email = body.email;
      }

      if (!email) {
        return jsonResponse(400, { ok: false, error: 'Email is required' });
      }

      if (env?.DB) {
        const user = await env.DB.prepare('SELECT * FROM users WHERE email = ?').bind(email).first();
        if (!user) {
          return jsonResponse(404, { ok: false, error: 'User not found' });
        }

        const result = await env.DB.prepare("UPDATE users SET unsubscribed_at = datetime('now') WHERE email = ?").bind(email).run();
        if (!result || result.success === false) {
          return jsonResponse(500, { ok: false, error: 'Failed to unsubscribe user' });
        }
        // F2: email_suppressions had no CREATE TABLE IF NOT EXISTS guard anywhere.
        await env.DB.prepare(`
          CREATE TABLE IF NOT EXISTS email_suppressions (
            email TEXT PRIMARY KEY,
            reason TEXT,
            created_at TEXT DEFAULT (datetime('now'))
          )
        `).run();
        ctx.waitUntil(env.DB.prepare('INSERT OR IGNORE INTO email_suppressions (email, reason) VALUES (?, ?)').bind(email, 'unsubscribed').run());
      }

      if (wantsHtml(request)) return actionPage({ title: 'You are unsubscribed', message: `Sparkfare emails to ${email} have stopped.` });
      return jsonResponse(200, { ok: true, unsubscribed: true, email });
    } catch (error) {
      return jsonResponse(400, { ok: false, error: 'Invalid request body' });
    }
  }

  if (url.pathname === '/api/reconcile-bookings' && request.method === 'POST') {
    const denied = requireAdmin(request, env);
    if (denied) return denied;
    try {
      const result = await reconcileBookings(env);
      return jsonResponse(200, result);
    } catch (error) {
      console.error('Booking reconciliation failed:', error);
      return jsonResponse(502, { ok: false, error: error.message || 'Reconciliation failed' });
    }
  }

  // N2: manual trigger for the revenue health monitor, mirroring /api/reconcile-bookings and
  // /api/check-affiliate-link-health's own manual-test-endpoint pattern. Runs reconciliation
  // itself first so a manual check reflects the real current state, same as the scheduled() cron
  // does, rather than requiring two separate calls.
  // Manual weekly standup (admin only). ?dry=1 returns the metrics and the text without sending anything;
  // otherwise it sends now, even if this week's brief already went out.
  // Manual country-guide freshness check (admin only). ?dry=1 returns the findings without emailing or recording anything.
  if (url.pathname === '/api/check-country-guides' && request.method === 'POST') {
    const denied = requireAdmin(request, env);
    if (denied) return denied;
    try {
      return jsonResponse(200, await runCountryGuideFreshness(env, { dryRun: url.searchParams.get('dry') === '1', force: true }));
    } catch (error) {
      console.error('Country guide freshness failed:', error);
      return jsonResponse(502, { ok: false, error: error.message || 'Country guide freshness failed' });
    }
  }

  if (url.pathname === '/api/send-weekly-standup' && request.method === 'POST') {
    const denied = requireAdmin(request, env);
    if (denied) return denied;
    try {
      const result = await runWeeklyStandup(env, { dryRun: url.searchParams.get('dry') === '1', force: true });
      return jsonResponse(200, result);
    } catch (error) {
      console.error('Weekly standup failed:', error);
      return jsonResponse(502, { ok: false, error: error.message || 'Weekly standup failed' });
    }
  }

  // Starts the daily fetch the same way the 03:30 UTC cron does and reports GitHub's answer, so a bad or
  // under-scoped GITHUB_DISPATCH_TOKEN shows up now instead of after a night of no data. A success starts a real
  // run of daily-fetch.yml (harmless: same-day prices keep the minimum).
  if (url.pathname === '/api/dispatch-daily-fetch' && request.method === 'POST') {
    const denied = requireAdmin(request, env);
    if (denied) return denied;
    try {
      const result = await dispatchDailyFetch(env);
      return jsonResponse(result.ok ? 200 : 502, result);
    } catch (error) {
      return jsonResponse(502, { ok: false, error: error.message || 'Dispatch failed' });
    }
  }

  // N8: evaluate the data alerts on demand (admin secret). ?dry=1 lists the breaches and sends and records nothing; without it, the same
  // once-a-day rule applies as for the 09:30 cron. Works even with ENABLE_DATA_ALERTS off, in dry mode only.
  if (url.pathname === '/api/check-data-alerts' && request.method === 'POST') {
    const denied = requireAdmin(request, env);
    if (denied) return denied;
    try {
      const { sendDataAlertEmail } = await import('./email.js');
      const dry = url.searchParams.get('dry') === '1';
      const result = await runDataAlerts(dry ? { ...env, ENABLE_DATA_ALERTS: 'true' } : env, { send: sendDataAlertEmail, dryRun: dry });
      return jsonResponse(200, { ok: true, ...result });
    } catch (error) {
      console.error('Data alert check failed:', error);
      return jsonResponse(502, { ok: false, error: error.message || 'Data alert check failed' });
    }
  }

  // N11: compute (and store) the metrics_daily rows on demand (admin secret). ?dry=1 computes and returns counts and a sample, writes nothing;
  // ?days=N (1 to 45) backfills N complete days. Without ?dry it stores, exactly as the 09:30 cron does.
  if (url.pathname === '/api/run-metrics-daily' && request.method === 'POST') {
    const denied = requireAdmin(request, env);
    if (denied) return denied;
    try {
      const days = Math.min(45, Math.max(1, Number.parseInt(url.searchParams.get('days') || '7', 10) || 7));
      const result = await writeMetricsDaily(env, { days, dryRun: url.searchParams.get('dry') === '1' });
      return jsonResponse(200, { ok: true, ...result });
    } catch (error) {
      console.error('metrics_daily run failed:', error);
      return jsonResponse(502, { ok: false, error: error.message || 'metrics_daily run failed' });
    }
  }

  if (url.pathname === '/api/check-revenue-health' && request.method === 'POST') {
    const denied = requireAdmin(request, env);
    if (denied) return denied;
    try {
      let reconcileResult = null;
      try {
        reconcileResult = await reconcileBookings(env);
      } catch (error) {
        reconcileResult = { error: error.message };
      }
      const result = await checkRevenueHealth(env, reconcileResult);
      return jsonResponse(200, { ...result, reconcileResult });
    } catch (error) {
      console.error('Revenue health check failed:', error);
      return jsonResponse(502, { ok: false, error: error.message || 'Revenue health check failed' });
    }
  }

  if (url.pathname === '/api/send-departing-soon-alerts' && request.method === 'POST') {
    const denied = requireAdmin(request, env);
    if (denied) return denied;
    try {
      const departingSoon = await sendDepartingSoonAlerts(env);
      const preDepartureSequence = await sendPreDepartureSequenceAlerts(env);
      return jsonResponse(200, { ok: true, departingSoon, preDepartureSequence });
    } catch (error) {
      console.error('Departing-soon alert batch failed:', error);
      return jsonResponse(502, { ok: false, error: error.message || 'Departing-soon alerts failed' });
    }
  }

  if (url.pathname === '/api/send-pre-departure-sequence-alerts' && request.method === 'POST') {
    const denied = requireAdmin(request, env);
    if (denied) return denied;
    try {
      const result = await sendPreDepartureSequenceAlerts(env);
      return jsonResponse(200, result);
    } catch (error) {
      console.error('Pre-departure sequence alert batch failed:', error);
      return jsonResponse(502, { ok: false, error: error.message || 'Pre-departure sequence alerts failed' });
    }
  }

  // F0: partner payouts and the revenue report. Flag ENABLE_METER_TRACKING (default "false": all three 404) and the
  // admin Bearer secret. A secret in the URL is refused.
  if ((url.pathname === '/admin/payouts' || url.pathname === '/admin/revenue') && (request.method === 'GET' || request.method === 'POST')) {
    if (!meterTrackingEnabled(env)) return new Response('Not found', { status: 404 });
    const denied = requireAdmin(request, env);
    if (denied) return denied;
    if (!env?.DB) return jsonResponse(503, { ok: false, error: 'Database not configured' });
    try {
      if (url.pathname === '/admin/payouts' && request.method === 'POST') {
        let body;
        try { body = await request.json(); } catch { return jsonResponse(400, { ok: false, error: 'Request body must be valid JSON' }); }
        const { rows, errors } = validatePayoutRows(body);
        if (errors.length) return jsonResponse(400, { ok: false, errors });
        const written = await upsertPayouts(env, rows);
        return jsonResponse(200, { ok: true, written });
      }
      if (url.pathname === '/admin/payouts' && request.method === 'GET') {
        const month = url.searchParams.get('month');
        if (!isValidMonth(month)) return jsonResponse(400, { ok: false, error: 'month must be YYYY-MM' });
        return jsonResponse(200, { ok: true, month, payouts: await listPayouts(env, month) });
      }
      if (url.pathname === '/admin/revenue' && request.method === 'GET') {
        const month = url.searchParams.get('month');
        if (!isValidMonth(month)) return jsonResponse(400, { ok: false, error: 'month must be YYYY-MM' });
        return jsonResponse(200, await computeRevenueReport(env, { month }));
      }
    } catch (error) {
      console.error('Admin payouts/revenue failed:', error);
      return jsonResponse(500, { ok: false, error: 'Request failed' });
    }
    return jsonResponse(405, { ok: false, error: 'Method not allowed' });
  }

  if (url.pathname === '/admin/metrics' && request.method === 'GET') {
    // Header only (a secret in a URL ends up in logs and history), and closed when ADMIN_SECRET is unset.
    if (!adminBearerOk(request, env)) return jsonResponse(401, { ok: false, error: 'Unauthorized' });
    const metrics = await computeKPIs(env);
    return jsonResponse(200, metrics);
  }

  // ROADMAP step 35: Pinterest OAuth + Pin creation, built only for the Standard-access review
  // demo -- not scheduled/auto-posting. Every route below is both flag- and admin-gated except
  // the OAuth callback itself, which Pinterest redirects the browser to directly (it can't carry
  // our admin secret through that redirect) -- its real protection is the `state` cookie match,
  // the same mechanism every OAuth callback relies on instead of a separate secret.
  if (url.pathname.startsWith('/admin/pinterest/') || url.pathname === '/pinterest/callback') {
    if (env.ENABLE_PINTEREST !== 'true') {
      return new Response('Not found', { status: 404 });
    }

    if (url.pathname === '/admin/pinterest/login') {
      const page = (note = '', status = 200) => new Response(`<!doctype html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, nofollow"><title>Admin sign-in | Sparkfare</title><link rel="stylesheet" href="/brand/tokens.css"><link rel="stylesheet" href="/brand/fonts.css"></head><body style="font-family:var(--font-body);max-width:420px;margin:48px auto;padding:0 20px;color:var(--ink)"><main id="main"><h1>Admin sign-in</h1>${note ? `<p>${note}</p>` : ''}<form method="POST" action="/admin/pinterest/login"><p><label for="secret">Admin secret</label><br><input id="secret" name="secret" type="password" autocomplete="current-password" required style="width:100%;min-height:44px"></p><button type="submit" style="min-height:44px;padding:0 20px">Sign in</button></form></main></body></html>`, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } });
      if (request.method === 'GET') return page();
      if (request.method === 'POST') {
        let given = '';
        try { given = String((await request.formData()).get('secret') || ''); } catch { /* falls through to the failure page */ }
        if (!env.ADMIN_SECRET || !given || !constantTimeEqual(given, env.ADMIN_SECRET)) return page('That secret did not match.', 401);
        return new Response(null, { status: 303, headers: { Location: '/admin/pinterest/status', 'Set-Cookie': await makeAdminCookie(env), 'Cache-Control': 'no-store' } });
      }
    }

    if (url.pathname === '/admin/pinterest/connect' && request.method === 'GET') {
      if (!(await isAdminAuthorized(request, env))) return adminDenied(request);
      const state = generateState();
      const redirectUri = `${env.APP_URL || 'https://sparkfare.com'}/pinterest/callback`;
      const authorizeUrl = buildAuthorizeUrl({ appId: env.PINTEREST_APP_ID, redirectUri, state });
      return new Response(null, {
        status: 302,
        headers: {
          Location: authorizeUrl,
          // 10-minute window to complete the OAuth round trip; HttpOnly so no page script can
          // read or tamper with it, Secure+Lax since Pinterest's own redirect back is a top-level
          // cross-site GET (Strict would drop the cookie before the callback ever sees it).
          'Set-Cookie': `pinterest_oauth_state=${state}; Max-Age=600; Path=/; HttpOnly; Secure; SameSite=Lax`,
        },
      });
    }

    if (url.pathname === '/pinterest/callback' && request.method === 'GET') {
      const code = url.searchParams.get('code');
      const state = url.searchParams.get('state');
      const cookieState = parseCookies(request).pinterest_oauth_state;
      if (!code || !verifyState(state, cookieState)) {
        return new Response('Invalid or expired OAuth state. Start again at /admin/pinterest/connect.', { status: 400 });
      }
      try {
        const redirectUri = `${env.APP_URL || 'https://sparkfare.com'}/pinterest/callback`;
        const tokenData = await exchangeCodeForToken({
          appId: env.PINTEREST_APP_ID,
          appSecret: env.PINTEREST_APP_SECRET,
          code,
          redirectUri,
          apiBase: pinterestApiBase(env),
        });
        const expiresAt = new Date(Date.now() + tokenData.expires_in * 1000).toISOString();
        await storePinterestTokens(env, {
          accessToken: tokenData.access_token,
          refreshToken: tokenData.refresh_token,
          expiresAt,
          scopes: tokenData.scope || PINTEREST_SCOPES,
        });
        return new Response(pinterestStatusHtml({ connected: true, scopes: tokenData.scope || PINTEREST_SCOPES, expiresAt, environment: pinterestEnvName(env) }), {
          headers: {
            'Content-Type': 'text/html; charset=utf-8',
            // Clear the one-time state cookie now that it's been consumed.
            'Set-Cookie': 'pinterest_oauth_state=; Max-Age=0; Path=/',
          },
        });
      } catch (error) {
        console.error('Pinterest OAuth callback failed:', error.message);
        return new Response(`Pinterest connection failed: ${error.message}`, { status: 502 });
      }
    }

    if (url.pathname === '/admin/pinterest/status' && request.method === 'GET') {
      if (!(await isAdminAuthorized(request, env))) return adminDenied(request);
      const stored = await getStoredPinterestTokens(env);
      return new Response(
        pinterestStatusHtml(stored ? { connected: true, scopes: stored.scopes, expiresAt: stored.expiresAt, environment: pinterestEnvName(env) } : { connected: false, environment: pinterestEnvName(env) }),
        { headers: { 'Content-Type': 'text/html; charset=utf-8' } }
      );
    }

    if (url.pathname === '/admin/pinterest/boards' && request.method === 'GET') {
      if (!(await isAdminAuthorized(request, env))) return adminDenied(request);
      try {
        const accessToken = await getValidPinterestAccessToken(env);
        const boards = await listBoards({ accessToken, apiBase: pinterestApiBase(env) });
        return new Response(pinterestBoardsHtml(boards.items || [], pinterestEnvName(env)), {
          headers: { 'Content-Type': 'text/html; charset=utf-8' },
        });
      } catch (error) {
        return new Response(`Could not list boards: ${error.message}`, { status: 502 });
      }
    }

    if (url.pathname === '/admin/pinterest/board' && request.method === 'POST') {
      if (!(await isAdminAuthorized(request, env))) return adminDenied(request);
      let body;
      try {
        body = await request.json();
      } catch {
        return jsonResponse(400, { ok: false, error: 'Invalid JSON body' });
      }
      if (!body?.name || !String(body.name).trim()) return jsonResponse(400, { ok: false, error: 'name is required' });
      try {
        const accessToken = await getValidPinterestAccessToken(env);
        const result = await createBoard({ accessToken, name: body.name, description: body.description || '', apiBase: pinterestApiBase(env) });
        return jsonResponse(result.ok ? 200 : result.status, { ok: result.ok, pinterest_response: result.data });
      } catch (error) {
        return jsonResponse(502, { ok: false, error: error.message });
      }
    }

    if (url.pathname === '/admin/pinterest/pin' && request.method === 'POST') {
      if (!(await isAdminAuthorized(request, env))) return adminDenied(request);
      let body;
      try {
        body = await request.json();
      } catch {
        return jsonResponse(400, { ok: false, error: 'Invalid JSON body' });
      }
      const { board_id: boardId, origin, destination } = body;
      if (!boardId || !origin || !destination) {
        return jsonResponse(400, { ok: false, error: 'board_id, origin, and destination are all required' });
      }
      const originUpper = origin.toUpperCase();
      const filename = originUpper === 'JFK' ? 'sparkfare_ranked_deals.json' : 'sparkfare_ranked_deals_other_origins.json';
      const combined = await loadJsonAsset(env, filename);
      const deal = findRouteRecord(combined, originUpper, destination);
      const built = buildPinPayload(deal, {
        origin: originUpper,
        destination,
        appUrl: env.APP_URL || 'https://sparkfare.com',
        boardId,
        dealQualityFn: dealQuality,
      });
      if (!built.ok) {
        return jsonResponse(422, { ok: false, error: built.error });
      }
      try {
        const accessToken = await getValidPinterestAccessToken(env);
        const result = await createPin({ accessToken, payload: built.payload, apiBase: pinterestApiBase(env) });
        // Never swallowed -- Pinterest's own error body (including any Trial-access restriction
        // message) is returned to the admin as-is, per the task's own instruction.
        return jsonResponse(result.ok ? 200 : result.status, { ok: result.ok, pinterest_response: result.data, pin_payload: built.payload });
      } catch (error) {
        return jsonResponse(502, { ok: false, error: error.message });
      }
    }

    // Spec Track D Item 3: manual admin route to create 2027 PTO pins for the 15 US origins
    if (url.pathname === '/admin/pinterest/pto-pins' && request.method === 'POST') {
      if (!(await isAdminAuthorized(request, env))) return adminDenied(request);
      const stored = await getStoredPinterestTokens(env);
      if (!stored) {
        return jsonResponse(400, { ok: false, error: 'No Pinterest account connected. Visit /admin/pinterest/connect first.' });
      }
      const isDryRun = url.searchParams.get('dry') === '1';
      const appUrl = env.APP_URL || 'https://sparkfare.com';
      const origins = PTO_ORIGINS;

      if (isDryRun) {
        const previewPins = origins.map((origin) => {
          const city = originCity(origin);
          return {
            origin,
            title: `2027 Long Weekend Travel Calendar — ${city} (${origin})`.slice(0, 100),
            description: `Maximize your time off in 2027 from ${city}. Plan long weekends around federal holidays and see flight options with Sparkfare.`.slice(0, 500),
            link: `${appUrl}/time-off/${origin.toLowerCase()}?src=pinterest`,
            media_source: {
              source_type: 'image_url',
              url: `${appUrl}/og/time-off/${origin.toLowerCase()}.png`,
            },
          };
        });
        return jsonResponse(200, {
          ok: true,
          dry_run: true,
          board_name: 'Long weekends 2027',
          count: previewPins.length,
          pins: previewPins,
        });
      }

      try {
        const accessToken = await getValidPinterestAccessToken(env);
        const boards = await listBoards({ accessToken, apiBase: pinterestApiBase(env) });
        let board = (boards.items || []).find((b) => b.name === 'Long weekends 2027');
        if (!board) {
          const createRes = await createBoard({
            accessToken,
            name: 'Long weekends 2027',
            description: '2027 long-weekend flight options and time-off calendars by city.',
            apiBase: pinterestApiBase(env),
          });
          if (!createRes.ok) {
            return jsonResponse(createRes.status || 502, { ok: false, error: 'Could not create Pinterest board', details: createRes.data });
          }
          board = createRes.data;
        }

        const results = [];
        for (const origin of origins) {
          const city = originCity(origin);
          const payload = {
            board_id: board.id,
            title: `2027 Long Weekend Travel Calendar — ${city} (${origin})`.slice(0, 100),
            description: `Maximize your time off in 2027 from ${city}. Plan long weekends around federal holidays and see flight options with Sparkfare.`.slice(0, 500),
            link: `${appUrl}/time-off/${origin.toLowerCase()}?src=pinterest`,
            media_source: {
              source_type: 'image_url',
              url: `${appUrl}/og/time-off/${origin.toLowerCase()}.png`,
            },
          };
          const res = await createPin({ accessToken, payload, apiBase: pinterestApiBase(env) });
          results.push({ origin, ok: res.ok, status: res.status, data: res.data });
        }

        return jsonResponse(200, {
          ok: true,
          dry_run: false,
          board_id: board.id,
          board_name: 'Long weekends 2027',
          created: results.filter((r) => r.ok).length,
          results,
        });
      } catch (error) {
        return jsonResponse(502, { ok: false, error: error.message });
      }
    }

    return new Response('Not found', { status: 404 });
  }

  if (url.pathname === '/api/referrals/status' && request.method === 'GET') {
    if (env.ENABLE_T3_REFERRALS !== 'true') {
      return jsonResponse(404, { ok: false, error: 'Referrals feature not enabled' });
    }
    const session = await getClerkSession(request, env);
    if (!session.authenticated) return jsonResponse(401, { ok: false, error: 'Not authenticated' });

    let code = 'ref_default';
    let entitlements = { confirmedReferrals: 0, maxOrigins: 1, earlyAccessFeatures: false, foundingMemberBadge: false };
    
    if (env?.DB) {
      let codeRow = await env.DB.prepare('SELECT code FROM referral_codes WHERE user_id = ?').bind(session.user.id).first();
      if (!codeRow) {
        code = 'ref_' + Math.random().toString(36).substring(2, 8);
        await env.DB.prepare('INSERT INTO referral_codes (id, user_id, code) VALUES (?, ?, ?)').bind(crypto.randomUUID(), session.user.id, code).run();
      } else {
        code = codeRow.code;
      }
      entitlements = await getEntitlements(env, session.user.id);
    }
    
    return jsonResponse(200, { ok: true, code, link: `${env?.APP_URL || 'https://sparkfare.com'}/r/${code}`, entitlements });
  }

  if (url.pathname === '/api/health') {
    return jsonResponse(200, { ok: true, status: 'healthy' });
  }


  // Workplan Step 124 (Business Plan V2.0, Module A). Resend signs its webhooks using the
  // Standard Webhooks spec (svix-compatible) -- verified here with the same 'standardwebhooks'
  // package Resend's own SDK depends on internally, not a hand-rolled signature check. Refuses
  // to process anything if RESEND_WEBHOOK_SECRET isn't set, rather than silently skipping
  // verification -- accepting unverified webhook data would let anyone forge last_opened_at
  // updates. The secret itself has to come from Resend's own dashboard when the webhook endpoint
  // is registered there; nothing here can generate or guess it.
  if (url.pathname === '/api/webhooks/resend' && request.method === 'POST') {
    if (!env?.RESEND_WEBHOOK_SECRET) {
      return jsonResponse(503, { ok: false, error: 'Webhook not configured' });
    }

    const payload = await request.text();
    // Resend delivers webhooks through Svix, which sends `svix-id` / `svix-timestamp` /
    // `svix-signature`. The Standard Webhooks spec (and the `standardwebhooks` library used to
    // verify) names the same three headers `webhook-*`. The signature scheme is identical, so
    // accept either family. Reading only `webhook-*` meant every real Resend delivery arrived
    // with null headers and was rejected with 401 -- confirmed against live traffic 2026-09-26.
    const headerValue = (name) => request.headers.get(`webhook-${name}`) || request.headers.get(`svix-${name}`);
    const headers = {
      'webhook-id': headerValue('id'),
      'webhook-timestamp': headerValue('timestamp'),
      'webhook-signature': headerValue('signature'),
    };

    let event;
    try {
      const wh = new Webhook(env.RESEND_WEBHOOK_SECRET);
      event = wh.verify(payload, headers);
    } catch (error) {
      return jsonResponse(401, { ok: false, error: 'Invalid signature' });
    }

    // F2: email_suppressions had no CREATE TABLE IF NOT EXISTS guard anywhere -- a missing table
    // here wouldn't break this webhook's 200 response (the inserts below are all ctx.waitUntil'd),
    // but would silently mean a real bounce or spam complaint never actually got suppressed.
    // Awaited directly, not ctx.waitUntil'd, so it is certain to finish before the bounce/
    // complaint branches below fire their own (separately ctx.waitUntil'd) inserts -- two
    // independent waitUntil promises have no ordering guarantee relative to each other.
    if (env?.DB) {
      await env.DB.prepare(`
        CREATE TABLE IF NOT EXISTS email_suppressions (
          email TEXT PRIMARY KEY,
          reason TEXT,
          created_at TEXT DEFAULT (datetime('now'))
        )
      `).run();
    }

    // Q8: Resend returns the stream and kind tags on every event; they go into events.meta so each stream can be counted.
    const tagMeta = streamOfTags(event?.data?.tags);
    if (event?.type === 'email.delivered' && env?.DB) {
      ctx.waitUntil(logEvent(env, { event_type: 'email_delivered', meta: { email_id: event.data?.email_id, ...tagMeta } }));
    }

    // Q6: when each email reached the inbox, so a click seconds later can be recognised as a link scanner.
    if (event?.type === 'email.delivered' && env?.DB) {
      ctx.waitUntil(recordDelivered(env, event).catch((error) => console.error('recordDelivered failed:', error?.message || error)));
    }

    // Q6: a click is the sign of a human reader (last_clicked_at); a scanner-speed click is logged and counted separately, never recorded on the user.
    if (event?.type === 'email.clicked' && env?.DB) {
      await handleClick(env, event, tagMeta);
    }

    if (event?.type === 'email.bounced' && env?.DB) {
      const recipients = event.data?.to || [];
      for (const email of recipients) {
        ctx.waitUntil(env.DB.prepare('INSERT OR IGNORE INTO email_suppressions (email, reason) VALUES (?, ?)').bind(email, 'bounce').run());
      }
      ctx.waitUntil(logEvent(env, { event_type: 'email_bounce', meta: { email_id: event.data?.email_id, bounce_type: event.data?.bounce?.type || null, ...tagMeta } }));
    }

    if (event?.type === 'email.complained' && env?.DB) {
      const recipients = event.data?.to || [];
      for (const email of recipients) {
        ctx.waitUntil(env.DB.prepare('INSERT OR IGNORE INTO email_suppressions (email, reason) VALUES (?, ?)').bind(email, 'complaint').run());
      }
      ctx.waitUntil(logEvent(env, { event_type: 'email_complaint', meta: { email_id: event.data?.email_id, ...tagMeta } }));
    }

    if (event?.type === 'email.opened' && env?.DB) {
      ctx.waitUntil(logEvent(env, { event_type: 'email_open', meta: { email_id: event.data?.email_id, ...tagMeta } }));
      const recipients = event.data?.to || [];
      for (const recipientEmail of recipients) {
        await env.DB.prepare(
          "UPDATE users SET last_opened_at = datetime('now') WHERE email = ?"
        ).bind(recipientEmail).run();

        // Q6: an open no longer confirms a referral. An open is a tracking-pixel fetch that a mail scanner or a privacy proxy fires for anyone, so it proves nothing
        // about a person; verifying the address (/api/verify) is the only confirmation path.
      }
    }

    return jsonResponse(200, { ok: true });
  }

  // GET /api/watchlist -- returns all watchlists for the authenticated user, newest first.
  // Companion to POST /api/watchlist below; added when the watchlist UI was built so the page
  // can render a user's existing watchlists on load without a separate data-fetch endpoint.
  if (url.pathname === '/api/watchlist' && request.method === 'GET') {
    const session = await getClerkSession(request, env);
    if (!session.authenticated) return jsonResponse(401, { ok: false, error: 'Not authenticated' });
    if (!env?.DB) return jsonResponse(200, { ok: true, watchlists: [] });

    const rows = await env.DB.prepare(`
      SELECT id, origin_iata, destination, target_price, notified_at, created_at
      FROM watchlists
      WHERE user_id = ?
      ORDER BY created_at DESC
    `).bind(session.user.id).all();

    const secret = env.UNSUBSCRIBE_SECRET || env.JWT_SECRET || 'sparkfare-pto-secret';
    let ptoWatches = [];
    if (env.ENABLE_PTO_WATCH === 'true') {
      try {
        const { signPtoWatchToken } = await import('./ptoWatch.js');
        const ptoRows = await env.DB.prepare(`
          SELECT id, origin_iata, window_start, window_end, destination, last_alert_price, last_alerted_at, created_at
          FROM pto_window_watches
          WHERE user_id = ?
          ORDER BY window_start ASC
        `).bind(session.user.id).all();
        ptoWatches = await Promise.all((ptoRows.results || []).map(async (row) => ({
          id: row.id,
          origin_iata: row.origin_iata,
          window_start: row.window_start,
          window_end: row.window_end,
          destination: row.destination,
          last_alert_price: row.last_alert_price,
          last_alerted_at: row.last_alerted_at,
          created_at: row.created_at,
          cancel_token: await signPtoWatchToken(row.id, secret),
        })));
      } catch (e) {
        console.error('Failed to query pto_window_watches for user:', e);
      }
    }

    const allowance = await watchlistAllowance(env, session.user.id);
    return jsonResponse(200, {
      ok: true,
      limit: allowance.limit,
      active: allowance.active,
      limit_with_referrals: WATCHLIST_LIMIT_REFERRED,
      referrals_needed: REFERRALS_FOR_MORE_WATCHLISTS,
      watchlists: (rows.results || []).map((row) => ({
        id: row.id,
        origin_iata: row.origin_iata,
        destination: row.destination,
        target_price: row.target_price,
        status: row.notified_at ? 'notified' : 'watching',
        notified_at: row.notified_at || null,
        created_at: row.created_at,
      })),
      pto_watches: ptoWatches,
    });
  }

  // Workplan Step 115 (Business Plan V2.0, Module B). Validates destination against the same
  // sparkfare_destinations.json the frontend board already fetches, so a watchlist can't be
  // created for a route Sparkfare doesn't actually curate or track prices for.
  if (url.pathname === '/api/watchlist' && request.method === 'POST') {
    const session = await getClerkSession(request, env);
    if (!session.authenticated) return jsonResponse(401, { ok: false, error: 'Not authenticated' });

    let body;
    try {
      body = await request.json();
    } catch {
      return jsonResponse(400, { ok: false, error: 'Request body must be valid JSON' });
    }

    const { origin_iata, destination, target_price } = body;
    if (!origin_iata || !destination || target_price == null) {
      return jsonResponse(400, { ok: false, error: 'Missing watchlist fields' });
    }
    const originIata = String(origin_iata).toUpperCase();
    if (!VALID_ORIGINS.has(originIata)) {
      return jsonResponse(400, { ok: false, error: 'Invalid origin_iata value' });
    }
    const targetPrice = Number(target_price);
    if (!Number.isFinite(targetPrice) || targetPrice <= 0) {
      return jsonResponse(400, { ok: false, error: 'Invalid target_price value' });
    }

    const destinations = await loadJsonAsset(env, 'sparkfare_destinations.json');
    if (!Object.prototype.hasOwnProperty.call(destinations, destination)) {
      return jsonResponse(400, { ok: false, error: 'Unknown destination' });
    }

    if (!env?.DB) return jsonResponse(200, { ok: true, mocked: true });

    await env.DB.prepare(`
      CREATE TABLE IF NOT EXISTS watchlists (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id),
        origin_iata TEXT NOT NULL,
        destination TEXT NOT NULL,
        target_price INTEGER NOT NULL,
        notified_at TEXT,
        created_at TEXT DEFAULT (datetime('now'))
      )
    `).run();

    // Limit on routes watched at once (3, or 10 with three confirmed referrals). Existing watchlists are never removed;
    // the limit only stops a new one. A watchlist that already reached its target does not count.
    const watchLimit = await watchlistAllowance(env, session.user.id);
    if (watchLimit.active >= watchLimit.limit) {
      return jsonResponse(403, {
        ok: false,
        code: 'watchlist_limit',
        error: watchLimit.limit >= WATCHLIST_LIMIT_REFERRED
          ? `You are watching ${watchLimit.active} routes, the most we allow. Remove one to add another.`
          : `You are watching ${watchLimit.active} routes, the limit for now. Invite ${REFERRALS_FOR_MORE_WATCHLISTS} friends who confirm their email to watch up to ${WATCHLIST_LIMIT_REFERRED}, or remove one to add another.`,
        limit: watchLimit.limit,
        active: watchLimit.active,
      });
    }

    ctx.waitUntil(logEvent(env, { event_type: 'alert_subscribed', user_id: session.user.id, origin: originIata, route: destination }));
    const watchlistId = crypto.randomUUID();
    const result = await env.DB.prepare(`
      INSERT INTO watchlists (id, user_id, origin_iata, destination, target_price)
      VALUES (?, ?, ?, ?, ?)
    `).bind(watchlistId, session.user.id, originIata, destination, targetPrice).run();
    if (!result || result.success === false) {
      return jsonResponse(502, { ok: false, error: 'Unable to create watchlist' });
    }

    return jsonResponse(200, { ok: true, watchlist_id: watchlistId });
  }

  // ROADMAP step 74 (Track C of claude_code_pto_fare_calendar_2026-10-09.md).
  // Long-weekend window watches behind ENABLE_PTO_WATCH (default "false").
  // ROADMAP step 50 (lite): "Don't see your airport?" requests. Flag ENABLE_ORIGIN_REQUESTS, default "false".
  // GET always answers 200 with {enabled} so the homepage can decide whether to show the link without a console error.
  // POST records an `origin_request` event only: no email, no account, and nothing is promised to the visitor.
  // F0: tells the homepage whether to send fare links through /out (fare-routing.js). Flag ENABLE_FARE_ROUTING, default "false".
  if (url.pathname === '/api/route-links' && request.method === 'GET') {
    return jsonResponse(200, { enabled: env?.ENABLE_FARE_ROUTING === 'true' });
  }

  // G1: the long-leave flag, and the three lead items the pages render when a signed-in visitor's trip length is 30_plus.
  if (url.pathname === '/api/long-leave' && request.method === 'GET') {
    if (!longLeaveEnabled(env)) return jsonResponse(200, { enabled: false });
    const { getAwayModePartners } = await import('./email.js');
    return jsonResponse(200, { enabled: true, lead: buildLongLeaveLead(await getAwayModePartners(env)) });
  }

  // O2 (D-046, G107): the homepage's end-of-row alert card. /row-alert-card.js asks this once per tab (ten minutes) and shows nothing unless it
  // answers true. Default off; the flip is its own one-line PR after the Hub's Guard read of the rendered card.
  if (url.pathname === '/api/row-alert-card' && request.method === 'GET') {
    return jsonResponse(200, { enabled: env?.ENABLE_ROW_ALERT_CARD === 'true' });
  }

  // D-081: the homepage asks this on every load (never cached, so a flip or a revert reaches the next page view) and swaps its alert form for
  // the Clerk sign-up button only on an exact true. Any failure, or anything else, leaves today's email form. Default off.
  if (url.pathname === '/api/alert-via-signup' && request.method === 'GET') {
    return new Response(JSON.stringify({ enabled: alertViaSignupEnabled(env) }), {
      status: 200,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });
  }

  // D-081: subscribe a signed-in visitor to the daily digest (airport only; the address comes from their account). 404 while the flag is off.
  if (url.pathname === '/api/alert-subscribe') {
    if (!alertViaSignupEnabled(env)) return jsonResponse(404, { ok: false, error: 'Not found' });
    if (request.method !== 'POST') return jsonResponse(405, { ok: false, error: 'Method not allowed' });
    let body;
    try { body = await request.json(); } catch { return jsonResponse(400, { ok: false, error: 'Request body must be valid JSON' }); }
    const session = await getClerkSession(request, env);
    if (!session.authenticated) return jsonResponse(401, { ok: false, error: 'Not authenticated' });
    const ip = request.headers.get('CF-Connecting-IP') || '0.0.0.0';
    const ipHashBuffer = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ip));
    const ipHash = Array.from(new Uint8Array(ipHashBuffer)).map((b) => b.toString(16).padStart(2, '0')).join('');
    const result = await subscribeFromAccount(env, session, body?.origin_iata, { ipHash, wordingVersion: String(body?.wording_version ?? '') });
    if (!result.ok) return jsonResponse(result.status, { ok: false, error: result.error });
    // M1: the same first-touch channel and launch tag the email form carries, with the same sanitising, and only for a brand-new row (never an old subscriber's).
    if (result.created) ctx?.waitUntil?.(storeSignupAttribution(env, session.user.id, normalizeAttribution(body)));
    const accountUtm = String(body?.utm || '').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 40) || null;
    const accountMedium = normalizeUtmMedium(body?.medium);
    ctx?.waitUntil?.(logEvent(env, { event_type: 'signup', user_id: session.user.id, origin: result.origin_iata, source: 'home_account', ...((accountUtm || accountMedium) ? { meta: { ...(accountUtm ? { utm: accountUtm } : {}), ...(accountMedium ? { utm_medium: accountMedium } : {}) } } : {}) }));
    return jsonResponse(200, { ok: true, user: { email: result.email, origin_iata: result.origin_iata } });
  }

  if (url.pathname === '/api/origin-request') {
    const enabled = env?.ENABLE_ORIGIN_REQUESTS === 'true';
    if (request.method === 'GET') return jsonResponse(200, { ok: true, enabled });
    if (request.method !== 'POST') return jsonResponse(405, { ok: false, error: 'Method not allowed' });
    if (!enabled) return jsonResponse(404, { ok: false, error: 'Not found' });
    const { classifyUserAgent } = await import('./botClass.js');
    if (classifyUserAgent(request.headers.get('User-Agent')) === 'bot') return jsonResponse(200, { ok: true });
    let body;
    try { body = await request.json(); } catch { return jsonResponse(400, { ok: false, error: 'Request body must be valid JSON' }); }
    const parsed = normalizeAirportRequest(body?.airport);
    if (!parsed.ok) return jsonResponse(400, { ok: false, error: parsed.error });
    if (parsed.code && VALID_ORIGINS.has(parsed.code)) {
      return jsonResponse(200, { ok: true, already_supported: true, message: `We already track ${parsed.code}. Pick it from the list above.` });
    }
    if (!env?.DB) return jsonResponse(200, { ok: true, mocked: true });
    const ipHash = await hashIp(request.headers.get('CF-Connecting-IP'));
    try {
      const recent = await env.DB.prepare(
        "SELECT route FROM events WHERE event_type = 'origin_request' AND anon_id = ? AND ts > datetime('now', '-1 day')"
      ).bind(ipHash).all();
      const labels = (recent.results || []).map((r) => r.route);
      if (labels.includes(parsed.label)) return jsonResponse(200, { ok: true, message: 'Thanks, we already have that one from you today.' });
      if (labels.length >= MAX_REQUESTS_PER_IP_PER_DAY) return jsonResponse(429, { ok: false, error: 'That is the limit for today. Thanks for the suggestions.' });
    } catch (err) {
      // A missing events table on first use is fine: logEvent creates it. Anything else must not block the visitor.
      console.error('origin-request rate check failed:', err?.message || err);
    }
    ctx.waitUntil(logEvent(env, {
      event_type: 'origin_request', anon_id: ipHash, origin: parsed.code, route: parsed.label,
      source: sanitizeRequestSource(body?.source) || 'home',
    }));
    return jsonResponse(200, { ok: true, message: 'Thanks. We count requests to decide which airports to add next. Nothing is promised.' });
  }

  // Owner view of the request counts (admin Bearer secret): which airports visitors are asking for.
  if (url.pathname === '/api/admin/origin-requests' && request.method === 'GET') {
    const denied = requireAdmin(request, env);
    if (denied) return denied;
    if (!env?.DB) return jsonResponse(200, { ok: true, days: 0, total: 0, requesters: 0, top: [] });
    const days = Math.min(Math.max(parseInt(url.searchParams.get('days') || '30', 10) || 30, 1), 365);
    const since = `-${days} days`;
    try {
      const top = await env.DB.prepare(
        "SELECT route AS label, max(origin) AS code, count(*) AS requests, count(DISTINCT anon_id) AS requesters FROM events WHERE event_type = 'origin_request' AND ts > datetime('now', ?) GROUP BY route"
      ).bind(since).all();
      const totals = await env.DB.prepare(
        "SELECT count(*) AS total, count(DISTINCT anon_id) AS requesters FROM events WHERE event_type = 'origin_request' AND ts > datetime('now', ?)"
      ).bind(since).first();
      return jsonResponse(200, { ok: true, days, total: totals?.total || 0, requesters: totals?.requesters || 0, top: rankRequests(top.results || []).slice(0, 25) });
    } catch (err) {
      return jsonResponse(200, { ok: true, days, total: 0, requesters: 0, top: [], note: 'events table not available yet' });
    }
  }

  // ROADMAP step 22e: Sparkfare Plus waitlist (double opt-in). Flag ENABLE_PLUS_WAITLIST, default "false": every path 404s.
  // The signup answers identically whether or not the address is already known, so it cannot be used to probe the list.
  if (url.pathname === '/api/plus-waitlist' && request.method === 'POST') {
    if (env?.ENABLE_PLUS_WAITLIST !== 'true') return jsonResponse(404, { ok: false, error: 'Not found' });
    const { classifyUserAgent } = await import('./botClass.js');
    if (classifyUserAgent(request.headers.get('User-Agent')) === 'bot') return jsonResponse(200, { ok: true });
    let body;
    try { body = await request.json(); } catch { return jsonResponse(400, { ok: false, error: 'Request body must be valid JSON' }); }
    const { cleanWaitlistEmail, signWaitlistToken, ensureWaitlistTable, RESEND_COOLDOWN_MINUTES } = await import('./plusWaitlist.js');
    const email = cleanWaitlistEmail(body.email);
    if (!email) return jsonResponse(400, { ok: false, error: 'Please enter a valid email address.' });
    const source = String(body.source || 'pricing').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 40) || 'pricing';
    if (!env?.DB) return jsonResponse(200, { ok: true, mocked: true });
    const secret = env.UNSUBSCRIBE_SECRET;
    if (!secret) return jsonResponse(503, { ok: false, error: 'The waitlist is not available right now.' });

    try {
      await ensureWaitlistTable(env);
      const existing = await env.DB.prepare('SELECT verified_at, last_sent_at FROM plus_waitlist WHERE email = ?').bind(email).first();
      if (!existing) {
        await env.DB.prepare('INSERT INTO plus_waitlist (email, source) VALUES (?, ?)').bind(email, source).run();
        ctx.waitUntil(logEvent(env, { event_type: 'plus_waitlist_join', source }));
      }
      const alreadyVerified = !!existing?.verified_at;
      const recentlySent = existing?.last_sent_at
        ? (Date.now() - Date.parse(existing.last_sent_at.replace(' ', 'T') + 'Z')) < RESEND_COOLDOWN_MINUTES * 60000
        : false;
      if (!alreadyVerified && !recentlySent) {
        const token = await signWaitlistToken(email, secret);
        const appUrl = env.APP_URL || 'https://sparkfare.com';
        const verifyUrl = `${appUrl}/api/plus-waitlist/verify?token=${encodeURIComponent(token)}`;
        await env.DB.prepare("UPDATE plus_waitlist SET last_sent_at = datetime('now') WHERE email = ?").bind(email).run();
        ctx.waitUntil(
          sendPlusWaitlistVerifyEmail({ email, verifyUrl }, env).catch((err) => console.error('Plus waitlist email failed:', err?.message || err))
        );
      }
    } catch (err) {
      console.error('plus-waitlist signup failed:', err?.message || err);
      return jsonResponse(500, { ok: false, error: 'That did not work. Please try again.' });
    }
    return jsonResponse(200, { ok: true });
  }

  // GET shows a confirm page and never changes state (mail scanners open links); the button POSTs.
  if (url.pathname === '/api/plus-waitlist/verify' && (request.method === 'GET' || request.method === 'POST')) {
    if (env?.ENABLE_PLUS_WAITLIST !== 'true') return new Response('Not found', { status: 404 });
    const { verifyWaitlistToken, renderVerifyConfirmPage, renderVerifiedPage, renderInvalidLinkPage, ensureWaitlistTable } = await import('./plusWaitlist.js');
    const appUrl = env.APP_URL || 'https://sparkfare.com';
    const htmlHeaders = { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' };
    const token = url.searchParams.get('token');
    const email = await verifyWaitlistToken(token, env.UNSUBSCRIBE_SECRET);
    if (!email) return new Response(renderInvalidLinkPage({ appUrl }), { status: 400, headers: htmlHeaders });
    if (request.method === 'GET') return new Response(renderVerifyConfirmPage({ token, appUrl }), { headers: htmlHeaders });
    if (env?.DB) {
      try {
        await ensureWaitlistTable(env);
        const before = await env.DB.prepare('SELECT verified_at FROM plus_waitlist WHERE email = ?').bind(email).first();
        await env.DB.prepare("UPDATE plus_waitlist SET verified_at = datetime('now') WHERE email = ? AND verified_at IS NULL").bind(email).run();
        if (before && !before.verified_at) ctx.waitUntil(logEvent(env, { event_type: 'plus_waitlist_verified', source: 'pricing' }));
      } catch (err) {
        console.error('plus-waitlist verify failed:', err?.message || err);
        return new Response(renderInvalidLinkPage({ appUrl }), { status: 500, headers: htmlHeaders });
      }
    }
    return new Response(renderVerifiedPage({ appUrl }), { headers: htmlHeaders });
  }

  if (url.pathname === '/api/pto-watch' && request.method === 'POST') {
    if (env?.ENABLE_PTO_WATCH !== 'true') {
      return jsonResponse(404, { ok: false, error: 'PTO watches disabled' });
    }

    const { classifyUserAgent } = await import('./botClass.js');
    if (classifyUserAgent(request.headers.get('User-Agent')) === 'bot') {
      return jsonResponse(200, { ok: true, mocked: true });
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return jsonResponse(400, { ok: false, error: 'Request body must be valid JSON' });
    }

    const { email, origin_iata, window_start, window_end, destination } = body;
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanEmail || !/^\S+@\S+\.\S+$/.test(cleanEmail)) {
      return jsonResponse(400, { ok: false, error: 'Valid email is required' });
    }

    const { isValidPtoOrigin, isValidPtoWindow, isValidPtoDestination } = await import('./ptoWatch.js');
    const originIata = String(origin_iata || '').toUpperCase();
    if (!isValidPtoOrigin(originIata)) {
      return jsonResponse(400, { ok: false, error: 'Invalid origin_iata' });
    }
    if (!isValidPtoWindow(window_start, window_end)) {
      return jsonResponse(400, { ok: false, error: 'Invalid window dates' });
    }
    const cleanDest = destination ? String(destination).trim() : null;
    if (cleanDest && !isValidPtoDestination(cleanDest)) {
      return jsonResponse(400, { ok: false, error: 'Invalid destination' });
    }

    if (!env?.DB) return jsonResponse(200, { ok: true, mocked: true });

    // Creates or reuses user through the same path /api/signup uses
    const session = await getClerkSession(request, env);
    let userId = session.authenticated ? session.user.id : null;

    const existingUser = await env.DB.prepare('SELECT id, verified_email FROM users WHERE email = ?').bind(cleanEmail).first();
    if (existingUser) {
      userId = existingUser.id;
    } else {
      userId = userId || ('local_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8));
      await env.DB.prepare(`
        INSERT INTO users (id, email, verified_email, origin_iata, passenger_count, trip_length, subscription_tier)
        VALUES (?, ?, 0, ?, 1, 'weekend', 'free')
      `).bind(userId, cleanEmail, originIata).run();
    }

    // Check limit of 10 active watches per user
    const todayIso = new Date().toISOString().slice(0, 10);
    const countRes = await env.DB.prepare(`
      SELECT COUNT(*) as count FROM pto_window_watches
      WHERE user_id = ? AND window_end >= ?
    `).bind(userId, todayIso).first();

    if ((countRes?.count || 0) >= 10) {
      return jsonResponse(400, { ok: false, error: 'Limit of 10 active window watches reached' });
    }

    // Idempotent insert on unique index
    const watchId = crypto.randomUUID();
    await env.DB.prepare(`
      INSERT INTO pto_window_watches (id, user_id, origin_iata, window_start, window_end, destination)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id, origin_iata, window_start, window_end, destination) DO NOTHING
    `).bind(watchId, userId, originIata, window_start, window_end, cleanDest).run();

    ctx.waitUntil(logEvent(env, {
      event_type: 'pto_watch_create',
      origin: originIata,
      route: cleanDest || 'any',
      user_id: userId,
      source: 'pto',
    }));

    return jsonResponse(200, { ok: true, watch_id: watchId });
  }

  // Cancel links for PTO window watch
  if (url.pathname === '/api/pto-watch/cancel') {
    if (env?.ENABLE_PTO_WATCH !== 'true') {
      return new Response('Not found', { status: 404 });
    }

    const token = url.searchParams.get('token');
    const secret = env.UNSUBSCRIBE_SECRET || env.JWT_SECRET || 'sparkfare-pto-secret';
    const { verifyPtoWatchToken } = await import('./ptoWatch.js');
    const watchId = await verifyPtoWatchToken(token, secret);

    if (!watchId) {
      return new Response('Invalid or expired cancellation link', { status: 400, headers: { 'Content-Type': 'text/plain' } });
    }

    if (request.method === 'GET') {
      // GET shows a confirmation page; a GET never changes state
      const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Cancel long-weekend watch | Sparkfare</title>
  <link rel="stylesheet" href="/brand/tokens.css">
<link rel="stylesheet" href="/brand/fonts.css">
<style>
    body { font-family: var(--font-body); background: #FAF7F2; color: var(--ink); margin: 0; padding: 40px 20px; }
    .card { max-width: 480px; margin: 0 auto; background: #fff; padding: 24px; border-radius: 8px; border: 1px solid var(--line); }
    h1 { font-size: 1.3rem; margin: 0 0 12px; }
    p { font-size: 0.95rem; line-height: 1.5; color: var(--ink-2); margin: 0 0 20px; }
    button { background: #556B2F; color: white; border: none; padding: 10px 20px; border-radius: 6px; font-weight: 600; cursor: pointer; font-size: 0.95rem; }
    button:hover { background: #3B4D1F; }
  </style>
</head>
<body>
  <div class="card">
    <h1>Stop watching this long weekend?</h1>
    <p>You will no longer receive price alerts for this travel window.</p>
    <form method="POST" action="/api/pto-watch/cancel?token=${encodeURIComponent(token)}">
      <button type="submit">Confirm cancellation</button>
    </form>
  </div>
</body>
</html>`;
      return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    }

    if (request.method === 'POST') {
      if (env?.DB) {
        const watchRow = await env.DB.prepare('SELECT origin_iata, destination, user_id FROM pto_window_watches WHERE id = ?').bind(watchId).first();
        await env.DB.prepare('DELETE FROM pto_window_watches WHERE id = ?').bind(watchId).run();
        if (watchRow) {
          ctx.waitUntil(logEvent(env, {
            event_type: 'pto_watch_cancelled',
            origin: watchRow.origin_iata,
            route: watchRow.destination || 'any',
            user_id: watchRow.user_id,
          }));
        }
      }

      const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Watch cancelled | Sparkfare</title>
  <link rel="stylesheet" href="/brand/tokens.css">
<link rel="stylesheet" href="/brand/fonts.css">
<style>
    body { font-family: var(--font-body); background: #FAF7F2; color: var(--ink); margin: 0; padding: 40px 20px; }
    .card { max-width: 480px; margin: 0 auto; background: #fff; padding: 24px; border-radius: 8px; border: 1px solid var(--line); }
    h1 { font-size: 1.3rem; margin: 0 0 12px; }
    p { font-size: 0.95rem; line-height: 1.5; color: var(--ink-2); margin: 0 0 20px; }
    a { color: #556B2F; font-weight: 600; text-decoration: none; }
  </style>
</head>
<body>
  <div class="card">
    <h1>Watch cancelled</h1>
    <p>We won't send you any more emails for this weekend.</p>
    <p><a href="/time-off">Return to time-off planner →</a></p>
  </div>
</body>
</html>`;
      return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    }
  }

  // ROADMAP step 49: "Is this a good price?" checker. Flag-gated (ENABLE_PRICE_CHECK, default
  // off). Compares a visitor's price with the median of the route's daily lowest cached fares and
  // states the basis; no prediction and no verdict beyond the percentage. Uses the free-tier file
  // for the origin (JFK daily, others 24h-delayed), same as the public board, so a free visitor
  // sees nothing the board wouldn't show them.
  // Away Move 3: builds the Leave-ready plan from six answers. Flag-gated like /leave. Nothing is stored about the
  // visitor: each answered question is logged as an anonymous leave_answer (key and answer, never free text) and the
  // plan as leave_result_view. Partner links come only from the live registry, free route first (see src/leaveReady.js).
  if (url.pathname === '/api/leave/plan' && request.method === 'POST') {
    if (env.ENABLE_LEAVE_READY !== 'true') return jsonResponse(404, { ok: false, error: 'Not found' });
    let body;
    try { body = await request.json(); } catch { return jsonResponse(400, { ok: false, error: 'Request body must be valid JSON' }); }
    // A body without an `answers` object is a client mistake, not "nothing left to sort": say so instead of returning an all-clear.
    if (!body || typeof body.answers !== 'object' || body.answers === null || Array.isArray(body.answers)) {
      return jsonResponse(400, { ok: false, error: 'Request body must be {"answers": {...}}' });
    }
    const { getAwayModePartners } = await import('./email.js');
    const partners = await getAwayModePartners(env);
    const longOn = longLeaveEnabled(env);
    const plan = buildLeaveReadyPlan(body.answers, partners, { longLeave: longOn });
    for (const key of QUESTION_KEYS) {
      if (plan.answers[key] !== 'skip') ctx.waitUntil(logEvent(env, { event_type: 'leave_answer', source: 'leave', meta: { key, answer: plan.answers[key] } }));
    }
    ctx.waitUntil(logEvent(env, { event_type: 'leave_result_view', source: 'leave', meta: { open: plan.open.length, done: plan.done.length } }));
    if (longOn) {
      // G1 events. Bot-classified like outbound clicks (ua_class), and only while the flag is on.
      const ua = classifyUserAgent(request.headers.get('User-Agent'));
      const lengthAnswer = plan.answers.length;
      const tripToken = tripLengthFromLeaveLength(lengthAnswer);
      ctx.waitUntil(logEvent(env, { event_type: 'leave_trip_length', source: 'leave', meta: { bucket: lengthAnswer, trip_length_bucket: tripToken, asked: body.asked !== false, ua_class: ua } }));
      if (plan.lead) ctx.waitUntil(logEvent(env, { event_type: 'leave_long_branch_shown', source: 'leave', meta: { surface: 'leave', ua_class: ua } }));
      ctx.waitUntil(logEvent(env, { event_type: 'leave_completed', source: 'leave', meta: { bucket: lengthAnswer, trip_length_bucket: tripToken, ua_class: ua } }));
    }
    return jsonResponse(200, { ok: true, plan: { ...(plan.lead ? { lead: plan.lead } : {}), done: plan.done, open: plan.open, summary: plan.summary } });
  }

  // Leave-by plan (G23 / Addendum E): Flag-gated (ENABLE_LEAVE_BY_PLAN, default false).
  // Off: returns 404. Nothing stored; dates never leave the client or event logs.
  // Leave-by plan reminders (Addendum G, G7). Flag off: 404. Opt-in is double: nothing is sent but one confirmation email until the
  // link in it is confirmed by a POST (a scanner that only opens the link changes nothing). Stopping ends ALL plan emails to the address.
  // G9: the Home card. Flag-gated inside each handler (ENABLE_HOME_CARD, default off: 404).
  if (url.pathname === '/api/home-card' && request.method === 'POST') return handleCardCreate(request, env, { logEvent });
  if (url.pathname === '/api/home-card/update' && request.method === 'POST') return handleCardUpdate(request, env);
  if (url.pathname === '/api/home-card/remove' && (request.method === 'GET' || request.method === 'POST')) return handleCardRemove(request, env);
  // Planner v11 saved plans (T2.1). Flag ENABLE_PLANNER_V11 off: 404.
  if (url.pathname === '/api/plan' && request.method === 'POST') return handleTripPlanSave(request, env, { ownAddress: () => verifiedAddress(request, env, { getSession: getClerkSession }) });
  if (url.pathname === '/api/plan/confirm' && (request.method === 'GET' || request.method === 'POST')) return handleTripPlanConfirm(request, env);
  if (url.pathname === '/api/plan/stop' && (request.method === 'GET' || request.method === 'POST')) return handleTripPlanStop(request, env);
  if (url.pathname === '/api/plan/ics' && request.method === 'GET') return handleTripPlanIcs(request, env);
  if (url.pathname === '/api/plan/done' && (request.method === 'GET' || request.method === 'POST')) return handleTripPlanDone(request, env);
  if (url.pathname === '/api/trip-fare-watch' && request.method === 'POST') return handleFareWatchCreate(request, env);
  if (url.pathname === '/api/trip-fare-watch/confirm' && (request.method === 'GET' || request.method === 'POST')) return handleFareWatchConfirm(request, env);
  if (url.pathname === '/api/trip-fare-watch/cancel' && (request.method === 'GET' || request.method === 'POST')) return handleFareWatchCancel(request, env);
  if (url.pathname === '/api/plan-reminders/optin' && request.method === 'POST') return handlePlanOptin(request, env);
  if (url.pathname === '/api/plan-reminders/confirm' && (request.method === 'GET' || request.method === 'POST')) return handlePlanConfirm(request, env, { logEvent });
  if (url.pathname === '/api/plan-reminders/stop' && (request.method === 'GET' || request.method === 'POST')) return handlePlanStop(request, env);
  if (url.pathname === '/api/plan-reminders/done' && (request.method === 'GET' || request.method === 'POST')) return handlePlanDone(request, env);

  // The plan page asks this once: is the plan on, and which rules are on hold or newly confirmed. It carries no reasons and no
  // user data. Flag off: 404, so a page that asks learns nothing.
  if (url.pathname === '/api/leave-by-plan/status' && request.method === 'GET') {
    if (env.ENABLE_LEAVE_BY_PLAN !== 'true') return jsonResponse(404, { ok: false, error: 'Not found' });
    const all = ruleWatcherEnabled(env) ? await getRuleOverrides(env) : {};
    const overrides = {};
    for (const [id, ov] of Object.entries(all)) overrides[id] = { status: ov.status, asOf: ov.asOf || null };
    return new Response(JSON.stringify({ ok: true, enabled: true, passportCheck: env.ENABLE_PASSPORT_CHECK === 'true', planReminders: planRemindersEnabled(env), homeCard: homeCardEnabled(env), overrides }), {
      status: 200,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=60' }
    });
  }

  // Addendum T (T1.9, ROADMAP step 208): what the planner page may offer. Flag off: 404, so a page that asks learns nothing.
  // Carries only which features are switched on; no user data, no dates, nothing per visitor, so it can be cached for a minute.
  // fareWatch follows ENABLE_TRIP_FARE_WATCH (T2.5), which also needs the planner flag.
  if (url.pathname === '/api/planner/status' && request.method === 'GET') {
    // T4.4: the /start-only flag also answers here (the header's "My plan" and the entry blocks ask this), but then only `enabled` is true:
    // reminders, the Home card and fare watch need the full planner flag.
    if (!plannerStartEnabled(env)) return jsonResponse(404, { ok: false, error: 'Not found' });
    const full = env.ENABLE_PLANNER_V11 === 'true';
    return new Response(JSON.stringify({
      ok: true,
      enabled: true,
      passportCheck: env.ENABLE_PASSPORT_CHECK === 'true',
      reminders: full && tripRemindersEnabled(env), // saved-plan reminders (T2.4); the older per-item reminders need ENABLE_LEAVE_BY_PLAN and are not offered here
      homeCard: full && homeCardEnabled(env),
      fareWatch: full && tripFareWatchEnabled(env),
      saving: full,
      signinGate: full && env.ENABLE_PLAN_SIGNIN_GATE === 'true', // D-201: the "Keep your plan" sheet replaces the hosted sign-in redirect on /start
    }), {
      status: 200,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=60' },
    });
  }

  // The standalone passport page asks this once: which passport rules are on hold or newly confirmed. Flag off: 404.
  if (url.pathname === '/api/passport-check/status' && request.method === 'GET') {
    if (env.ENABLE_PASSPORT_CHECK !== 'true') return jsonResponse(404, { ok: false, error: 'Not found' });
    const all = ruleWatcherEnabled(env) ? await getRuleOverrides(env) : {};
    const overrides = {};
    for (const [id, ov] of Object.entries(all)) {
      if (id.startsWith('passport-') || id.startsWith('police-')) overrides[id] = { status: ov.status, asOf: ov.asOf || null };
    }
    return new Response(JSON.stringify({ ok: true, enabled: true, overrides }), {
      status: 200,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=60' }
    });
  }

  if (url.pathname === '/api/leave-by-plan' && request.method === 'POST') {
    if (env.ENABLE_LEAVE_BY_PLAN !== 'true') return jsonResponse(404, { ok: false, error: 'Not found' });
    let body;
    try { body = await request.json(); } catch { return jsonResponse(400, { ok: false, error: 'Request body must be valid JSON' }); }
    if (!body || typeof body !== 'object') {
      return jsonResponse(400, { ok: false, error: 'Request body must be an object' });
    }
    const { buildLeaveByPlan } = await import('./data/leaveByRules.js');
    const plan = buildLeaveByPlan({
      destination: body.destination,
      today: typeof body.today === 'string' ? body.today : null,
      departureDate: body.departureDate,
      returnDate: body.returnDate,
      tripLengthBucket: body.tripLengthBucket,
      answers: body.answers,
      overrides: ruleWatcherEnabled(env) ? await getRuleOverrides(env) : null
    });
    // A plan built on the server is a completed plan: log the same fixed-shape plan_complete the page sends (no dates, only the
    // country, the trip-length bucket and how many items it listed).
    const completeMeta = planEventMeta('plan_complete', { country: plan.country, trip_length_bucket: plan.bucket, items_shown: plan.items.length });
    if (completeMeta) {
      ctx.waitUntil(logEvent(env, {
        event_type: 'plan_complete',
        source: PLAN_SOURCE,
        meta: { ...completeMeta, ua_class: classifyUserAgent(request.headers.get('User-Agent')) }
      }));
    }
    return jsonResponse(200, { ok: true, plan });
  }

  if (url.pathname === '/api/leave-by-plan/ics' && (request.method === 'POST' || request.method === 'GET')) {
    if (env.ENABLE_LEAVE_BY_PLAN !== 'true') return jsonResponse(404, { ok: false, error: 'Not found' });
    let body = {};
    if (request.method === 'POST') {
      try { body = await request.json(); } catch { return jsonResponse(400, { ok: false, error: 'Invalid JSON' }); }
    }
    const { buildLeaveByPlan, buildLeaveByIcs } = await import('./data/leaveByRules.js');
    // overrides come from the server only; a client-supplied "overrides" field is replaced
    const plan = buildLeaveByPlan({ ...body, overrides: ruleWatcherEnabled(env) ? await getRuleOverrides(env) : null });
    const ics = buildLeaveByIcs(plan.items);
    return new Response(ics, {
      headers: {
        'Content-Type': 'text/calendar; charset=utf-8',
        'Content-Disposition': 'attachment; filename="leave-by-plan.ics"'
      }
    });
  }

  // Rule watcher admin (Addendum G, G2). Flag off: 404. The page is a static shell with no data; the data and the actions need
  // the admin Bearer secret, the same protection as /admin/payouts. Nothing is ever read from a query string.
  // N5 (Addendum N): one anonymous +1 per browser session, by channel and kind of page. Always 204: the page never learns
  // whether it was counted. Counts nothing while ENABLE_LANDING_COUNTER is off. See src/attribution.js for what is not stored.
  if (url.pathname === '/api/landing' && request.method === 'POST') {
    let body = null;
    try {
      const text = await request.text();
      if (text.length <= 1024) body = JSON.parse(text);
    } catch { /* an unreadable body is simply not counted */ }
    ctx?.waitUntil?.(recordLanding(env, request, body));
    return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
  }
  // Addendum M, M1: owner-only growth numbers (counts only). Static shell, secret typed into the page, data route with Bearer.
  if (url.pathname === '/admin/growth' && request.method === 'GET') {
    return new Response(growthAdminPageHtml(), {
      status: 200,
      headers: { 'Content-Type': 'text/html; charset=utf-8', 'X-Robots-Tag': 'noindex, nofollow', 'Cache-Control': 'no-store' }
    });
  }
  if (url.pathname === '/admin/growth/data' && request.method === 'GET') {
    const denied = requireAdmin(request, env);
    if (denied) return denied;
    if (!env?.DB) return jsonResponse(503, { ok: false, error: 'Database not configured' });
    return jsonResponse(200, { ok: true, growth: await computeGrowth(env) });
  }
  if (url.pathname === '/admin/rules' && request.method === 'GET') {
    if (!ruleWatcherEnabled(env)) return new Response('Not found', { status: 404 });
    return new Response(rulesAdminPageHtml(), {
      status: 200,
      headers: { 'Content-Type': 'text/html; charset=utf-8', 'X-Robots-Tag': 'noindex, nofollow', 'Cache-Control': 'no-store' }
    });
  }
  if (url.pathname === '/admin/rules/data' && request.method === 'GET') {
    if (!ruleWatcherEnabled(env)) return jsonResponse(404, { ok: false, error: 'Not found' });
    const denied = requireAdmin(request, env);
    if (denied) return denied;
    if (!env?.DB) return jsonResponse(503, { ok: false, error: 'Database not configured' });
    try {
      return jsonResponse(200, { ok: true, rules: await listRulesForAdmin(env) });
    } catch (error) {
      console.error('Rule list failed:', error);
      return jsonResponse(500, { ok: false, error: 'Could not load rules' });
    }
  }
  if (url.pathname === '/admin/rules/action' && request.method === 'POST') {
    if (!ruleWatcherEnabled(env)) return jsonResponse(404, { ok: false, error: 'Not found' });
    const denied = requireAdmin(request, env);
    if (denied) return denied;
    if (!env?.DB) return jsonResponse(503, { ok: false, error: 'Database not configured' });
    let body;
    try { body = await request.json(); } catch { return jsonResponse(400, { ok: false, error: 'Request body must be valid JSON' }); }
    try {
      if (body?.action === 'run') {
        return jsonResponse(200, { ok: true, summary: await runRuleWatcher(env) });
      }
      const { WATCHED_RULES: ALL_WATCHED_RULES } = await import('./ruleWatcher.js');
      if (!ALL_WATCHED_RULES.some((r) => r.id === body?.ruleId)) return jsonResponse(400, { ok: false, error: 'Unknown rule' });
      if (body.action === 'confirm') {
        await confirmRule(env, body.ruleId, new Date().toISOString().slice(0, 10));
        return jsonResponse(200, { ok: true });
      }
      if (body.action === 'keep') {
        await keepRuleHeld(env, body.ruleId, typeof body.note === 'string' ? body.note.slice(0, 300) : null);
        return jsonResponse(200, { ok: true });
      }
      return jsonResponse(400, { ok: false, error: 'Unknown action' });
    } catch (error) {
      console.error('Rule action failed:', error);
      return jsonResponse(500, { ok: false, error: 'Action failed' });
    }
  }

  if (url.pathname === '/api/check' && request.method === 'GET') {
    if (env.ENABLE_PRICE_CHECK !== 'true') return jsonResponse(404, { ok: false, error: 'Not found' });
    const rawOrigin = String(url.searchParams.get('origin') || '').trim().toUpperCase();
    const destination = String(url.searchParams.get('dest') || '').trim();
    if (!rawOrigin || !destination || destination.length > 80) {
      return jsonResponse(400, { ok: false, error: 'origin and dest are required' });
    }
    let price = parseCheckPrice(url.searchParams.get('price'));
    const isCachedMode = url.searchParams.get('cached') === '1' || url.searchParams.get('price') === 'cached';
    if (price === null && !isCachedMode) {
      return jsonResponse(400, { ok: false, error: 'price must be a positive number' });
    }
    const src = String(url.searchParams.get('src') || '').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 40) || null;
    const respond = (payload) => {
      ctx.waitUntil(logEvent(env, {
        event_type: 'check_run',
        origin: rawOrigin,
        route: destination,
        source: src,
        meta: { status: payload.status, pct: payload.pct_diff ?? null, direction: payload.direction ?? null },
      }));
      return jsonResponse(200, { ok: true, ...payload });
    };

    // TLV is the unmarketed design-partner origin: not offered here either.
    if (!VALID_ORIGINS.has(rawOrigin) || rawOrigin === 'TLV') {
      return respond({ status: 'unsupported_origin', origin: rawOrigin, destination, price });
    }

    const combined = await loadJsonAsset(env, rankedDealsFilename(rawOrigin));
    if (!combined || Object.keys(combined).length === 0) {
      return jsonResponse(502, { ok: false, error: 'Deal data not available' });
    }
    const buckets = ['deals', 'featured', 'priced_no_deal', 'insufficient_history', 'no_data'];
    let record = null;
    for (const bucket of buckets) {
      record = (combined[bucket] || []).find((r) => r.origin === rawOrigin && r.display_name === destination) || null;
      if (record) break;
    }
    if (!record) {
      const known = await loadJsonAsset(env, 'sparkfare_destinations.json');
      return respond({
        status: Object.prototype.hasOwnProperty.call(known || {}, destination) ? 'no_data' : 'unsupported_destination',
        origin: rawOrigin, destination, price,
      });
    }
    if (isCachedMode) {
      if (record.price == null) {
        return respond({ status: 'no_data', origin: rawOrigin, destination, price: null });
      }
      price = record.price;
    }
    const result = computePriceCheck(record, price, new Date());
    return respond({ ...result, price_omitted: isCachedMode, generated_at: combined.generated_at || null });
  }

  // K-B4 (scan C-2): which of the curated destinations have no usable history for this origin, so the selector can say so.
  // Names only; nothing about the visitor is read or logged.
  if (url.pathname === '/api/check/options' && request.method === 'GET') {
    if (env.ENABLE_PRICE_CHECK !== 'true') return jsonResponse(404, { ok: false, error: 'Not found' });
    const rawOrigin = String(url.searchParams.get('origin') || '').trim().toUpperCase();
    if (!VALID_ORIGINS.has(rawOrigin) || rawOrigin === 'TLV') return jsonResponse(400, { ok: false, error: 'unknown origin' });
    const combined = await loadJsonAsset(env, rankedDealsFilename(rawOrigin));
    const known = await loadJsonAsset(env, 'sparkfare_destinations.json');
    if (!combined || !known || Object.keys(known).length === 0) return jsonResponse(502, { ok: false, error: 'Deal data not available' });
    const byName = new Map();
    for (const bucket of ['deals', 'featured', 'priced_no_deal', 'insufficient_history', 'no_data']) {
      for (const r of combined[bucket] || []) if (r.origin === rawOrigin && !byName.has(r.display_name)) byName.set(r.display_name, r);
    }
    const now = new Date();
    const noHistory = Object.keys(known).filter((name) => !routeHasHistory(byName.get(name), now)).sort((a, b) => a.localeCompare(b));
    return jsonResponse(200, { ok: true, origin: rawOrigin, no_history: noHistory });
  }

  if (url.pathname === '/api/check/share' && request.method === 'POST') {
    if (env.ENABLE_PRICE_CHECK !== 'true') return jsonResponse(404, { ok: false, error: 'Not found' });
    let body = {};
    try { body = await request.json(); } catch { /* an empty body still counts as a share */ }
    const origin = String(body.origin || '').toUpperCase().slice(0, 3) || null;
    const route = String(body.dest || '').slice(0, 80) || null;
    ctx.waitUntil(logEvent(env, { event_type: 'check_share', origin, route }));
    return jsonResponse(200, { ok: true });
  }

  if (url.pathname === '/api/deals' && request.method === 'GET') {
    const origin = String(url.searchParams.get('origin') || '').toUpperCase();
    if (!VALID_ORIGINS.has(origin)) {
      return jsonResponse(400, { ok: false, error: 'Unknown or missing origin' });
    }

    // Step 22d: everyone, signed in or not, paid or not, gets the same file for an origin: JFK's own
    // daily file, or the combined other-origins file. The old paid branch served the hourly file.
    const filename = rankedDealsFilename(origin);

    const combined = await loadJsonAsset(env, filename);
    if (!combined || Object.keys(combined).length === 0) {
      return jsonResponse(502, { ok: false, error: 'Deal data not available' });
    }

    const filtered = filterDealsByOrigin(combined, origin);
    const checked = await applyDealQualityFilter(env, ctx, filtered);

    return jsonResponse(200, {
      ok: true,
      tier: 'free', // kept so existing clients that read it keep working; the data no longer depends on tier
      origin,
      generated_at: combined.generated_at || null,
      ...checked,
    });
  }

  if (url.pathname === '/api/partners' && request.method === 'GET') {
    if (env?.DB) {
      try {
        const { results } = await env.DB.prepare(`SELECT slug, name, category, url_template as link, commission_note as blurb FROM partners WHERE status = 'live'`).all();
        return jsonResponse(200, { ok: true, partners: results });
      } catch (err) {
        return jsonResponse(500, { ok: false, error: err.message });
      }
    }
    return jsonResponse(500, { ok: false, error: 'No DB' });
  }

  // Workplan Step 113 (GTM Plan Update, Phase 19). Privacy-first: no Clerk session required to
  // click a partner link, so this deliberately reads trip_id/partner_id from the URL's own query
  // string (set when the link was built) rather than requiring authentication just to redirect somewhere.
  
  // Referral link handler
  if (url.pathname.startsWith('/r/')) {
    const code = url.pathname.split('/')[2];
    if (code) {
      // Set a cookie valid for 30 days
      const headers = new Headers();
      headers.set('Set-Cookie', `ref=${code}; Path=/; Max-Age=2592000; SameSite=Lax`);
      headers.set('Location', '/');
      return new Response('', { status: 302, headers });
    }
  }

  // The flight itself: the interstitial's primary button. Logged like every other outbound click,
  // then sent to the tracked Aviasales link carried in ?url=. Only https://www.aviasales.com URLs
  // are accepted, so this cannot be used as an open redirect.
  if (url.pathname === '/out/aviasales') {
    const { sanitizeBookingTarget } = await import('./interstitial.js');
    const target = sanitizeBookingTarget(url.searchParams.get('url'));
    if (!target) return new Response('Bad request', { status: 400 });
    if (ctx?.waitUntil) {
      const fareTripId = url.searchParams.get('trip_id') || 'anon';
      ctx.waitUntil((async () => {
        const extra = await clickContext(env, { slug: 'aviasales', tripId: url.searchParams.get('trip_id'), src: url.searchParams.get('src'), slot: url.searchParams.get('slot') });
        await logEvent(env, { event_type: 'outbound_click', sub_id: fareTripId, partner: 'aviasales', route: url.pathname, source: url.searchParams.get('src') || null, meta: outboundClickMeta(request, url.searchParams.get('slot'), extra) });
      })());
    }
    return Response.redirect(target, 302);
  }

  if (url.pathname.startsWith('/out/') || url.pathname.startsWith('/go/')) {
    const prefix = url.pathname.startsWith('/out/') ? '/out/' : '/go/';
    const affiliateSlug = url.pathname.slice(prefix.length).split('/')[0];

    // D-002 (2026-10-13): a retired partner's link is gone everywhere, but links in emails already sent still point here.
    // Send them to /away-mode, log nothing, and never reach the partner (no DB lookup, no outbound click).
    if (RETIRED_PARTNER_SLUGS.has(affiliateSlug)) return Response.redirect(new URL('/away-mode', url.origin).toString(), 302);

    let partner = null;
    if (env?.DB) {
      try {
        partner = await env.DB.prepare(`SELECT * FROM partners WHERE slug = ?`).bind(affiliateSlug).first();
      } catch (err) { console.error('DB fetch partner failed:', err); }
    }
    
    if (!partner) {
      const { getAwayModePartners } = await import('./email.js');
      const partners = await getAwayModePartners(env);
      const memPartner = partners.find(p => p.slug === affiliateSlug);
      if (memPartner) {
        partner = { slug: memPartner.slug, status: 'live', url_template: memPartner.link };
      }
    }
    
    if (!partner) return new Response('Not found', { status: 404 });
    if (partner.status !== 'live') return new Response('Forbidden', { status: 403 });

    // Deep-link target (src/partnerTargets.js): only for a live partner, only a stored name; anything else keeps the default link.
    const deepTarget = resolvePartnerTarget(affiliateSlug, url.searchParams.get('target'));

    if (env?.DB) {
      // The click is logged off the redirect's critical path (the lookup in clickContext is one indexed query and runs
      // here too). Without a ctx (some tests) it is awaited so the event still exists when the response returns.
      const logClick = async () => {
        try {
          // F1: same missing-table gap as logEvent() -- this raw INSERT bypasses that helper entirely, so it
          // needs its own guard rather than inheriting logEvent()'s.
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
              ts TEXT DEFAULT (datetime('now')),
              ua_class TEXT,
              schema_version INTEGER DEFAULT 1
            )
          `).run();
          const subId = url.searchParams.get('trip_id') || url.searchParams.get('partner_id') || 'anon';
          // G6: a click from the leave-by plan also records which rule it came from and the trip-length bucket (tokens only).
          const extra = {
            ...(await clickContext(env, { slug: affiliateSlug, tripId: url.searchParams.get('trip_id'), src: url.searchParams.get('src'), slot: url.searchParams.get('slot') })),
            ...((env.ENABLE_LEAVE_BY_PLAN === 'true' || plannerStartEnabled(env)) ? planClickMeta(url.searchParams) : {}),
            ...(deepTarget ? { target: deepTarget.name } : {})
          };
          const clickMeta = outboundClickMeta(request, url.searchParams.get('slot'), extra);
          const insertClick = () => env.DB.prepare(`
            INSERT INTO events (id, event_type, sub_id, partner, route, source, meta, ua_class, schema_version)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
          `).bind(
            crypto.randomUUID(),
            'outbound_click',
            subId,
            affiliateSlug,
            url.pathname,
            url.searchParams.get('src') || null,
            JSON.stringify(clickMeta),
            uaClassOf({ meta: clickMeta }),
            EVENT_REGISTRY.outbound_click.v
          ).run();
          try { await insertClick(); } catch (error) { await retryWithEventColumns(env, error, insertClick); }
        } catch (error) {
          console.error('Away Mode click logging failed:', error);
        }
      };
      if (ctx?.waitUntil) ctx.waitUntil(logClick());
      else await logClick();
    }

    let targetUrl = deepTarget ? deepTarget.url : partner.url_template;
    if (affiliateSlug === 'parking-access') {
      // No travel dates are ever read from the URL here (F0): only an airport code selects the page.
      const iata = String(url.searchParams.get('iata') || '').replace(/[^A-Za-z]/g, '').slice(0, 3);
      if (iata.length === 3) {
        targetUrl = `https://parkingaccess.com/go/${iata.toUpperCase()}?rfid=UoznfWZeo8`;
      } else {
        targetUrl = `https://parkingaccess.com/airports?rfid=UoznfWZeo8`;
      }
    }

    return Response.redirect(targetUrl, 302);

  }

  if (url.pathname === '/api/send-stress-valve-alerts' && request.method === 'POST') {
    const denied = requireAdmin(request, env);
    if (denied) return denied;
    try {
      const result = await sendStressValveAlerts(env);
      return jsonResponse(200, result);
    } catch (error) {
      console.error('Stress-valve alert batch failed:', error);
      return jsonResponse(502, { ok: false, error: error.message || 'Stress-valve alerts failed' });
    }
  }

  if (url.pathname === '/api/send-departure-briefing-alerts' && request.method === 'POST') {
    const denied = requireAdmin(request, env);
    if (denied) return denied;
    try {
      const result = await sendDepartureBriefingAlerts(env);
      return jsonResponse(200, result);
    } catch (error) {
      console.error('Departure-briefing alert batch failed:', error);
      return jsonResponse(502, { ok: false, error: error.message || 'Departure-briefing alerts failed' });
    }
  }

  if (url.pathname === '/api/send-route-retrospectives' && request.method === 'POST') {
    const denied = requireAdmin(request, env);
    if (denied) return denied;
    try {
      const result = await sendRouteRetrospectives(env);
      return jsonResponse(200, result);
    } catch (error) {
      console.error('Route retrospective batch failed:', error);
      return jsonResponse(502, { ok: false, error: error.message || 'Route retrospectives failed' });
    }
  }

  if (url.pathname === '/api/send-daily-x-post' && request.method === 'POST') {
    const denied = requireAdmin(request, env);
    if (denied) return denied;
    try {
      const result = await sendDailyXPost(env);
      return jsonResponse(200, result);
    } catch (error) {
      console.error('Daily X post failed:', error);
      return jsonResponse(502, { ok: false, error: error.message || 'Daily X post failed' });
    }
  }



  if (url.pathname === '/api/events' && request.method === 'POST') {
    try {
      const data = await request.json();
      if (!data || !data.event_type) {
        return jsonResponse(400, { ok: false, error: 'Missing event_type' });
      }
      
      // G6: the leave-by plan's client-sent events, only while ENABLE_LEAVE_BY_PLAN is on. Each has a fixed shape (src/planEvents.js);
      // a field that is not in the shape is dropped and an event that does not fit is not logged. Never a date, never free text.
      if (env.ENABLE_LEAVE_BY_PLAN === 'true' && CLIENT_PLAN_EVENTS.includes(data.event_type)) {
        const pm = planEventMeta(data.event_type, data.meta);
        if (pm) {
          ctx.waitUntil(logEvent(env, {
            event_type: data.event_type,
            source: PLAN_SOURCE,
            meta: { ...pm, ua_class: classifyUserAgent(request.headers.get('User-Agent')) }
          }));
        }
        return jsonResponse(200, { ok: true });
      }

      // D-201: the sign-in sheet's events, only while ENABLE_PLAN_SIGNIN_GATE is on and saving is on. Same fixed-shape rule.
      if (GATE_EVENTS.includes(data.event_type)) {
        if (env.ENABLE_PLAN_SIGNIN_GATE === 'true' && tripPlansEnabled(env)) {
          const gm = planEventMeta(data.event_type, data.meta);
          if (gm) {
            ctx.waitUntil(logEvent(env, {
              event_type: data.event_type,
              source: PLANNER_SOURCE,
              meta: { ...gm, ua_class: classifyUserAgent(request.headers.get('User-Agent')) }
            }));
          }
        }
        return jsonResponse(200, { ok: true });
      }

      // T1.10: the planner's client-sent events, only while ENABLE_PLANNER_V11 is on (otherwise they are not logged and the caller learns
      // nothing). Each has a fixed shape (src/planEvents.js); a field outside it is dropped and an event that does not fit is not logged.
      if (plannerStartEnabled(env) && PLANNER_CLIENT_EVENTS.includes(data.event_type)) {
        const pm = planEventMeta(data.event_type, data.meta);
        if (pm) {
          ctx.waitUntil(logEvent(env, {
            event_type: data.event_type,
            source: PLANNER_SOURCE,
            meta: { ...pm, ua_class: classifyUserAgent(request.headers.get('User-Agent')) }
          }));
        }
        return jsonResponse(200, { ok: true });
      }

      // G1: two client-sent events, only while ENABLE_LONG_LEAVE is on, with a fixed meta shape (never free text).
      if (longLeaveEnabled(env) && (data.event_type === 'leave_started' || data.event_type === 'leave_long_branch_shown')) {
        const m = data.meta && typeof data.meta === 'object' ? data.meta : {};
        const meta = { ua_class: classifyUserAgent(request.headers.get('User-Agent')) };
        if (data.event_type === 'leave_started') {
          meta.trip_length_bucket = TRIP_LENGTH_TOKENS.has(m.trip_length_bucket) ? m.trip_length_bucket : null;
          meta.user_known = m.user_known === true;
        } else {
          meta.surface = m.surface === 'away_mode' ? 'away_mode' : 'leave';
        }
        ctx.waitUntil(logEvent(env, { event_type: data.event_type, source: 'leave', meta }));
        return jsonResponse(200, { ok: true });
      }

      // O2 (G107): the card was shown. Counts only, once per page view from the browser, and only while the card itself is on.
      // The shape is fixed: the airport (one of ours, never TLV) and how many empty tracks it filled (1 to 4). Never an email, an
      // id or free text; the visitor class goes in so bots can be left out of the denominator.
      if (data.event_type === 'row_card_view' && env?.ENABLE_ROW_ALERT_CARD === 'true') {
        const m = data.meta && typeof data.meta === 'object' ? data.meta : {};
        const originCode = String(data.origin || '').toUpperCase();
        const span = Number.isInteger(m.span) && m.span >= 1 && m.span <= 4 ? m.span : null;
        if (VALID_ORIGINS.has(originCode) && originCode !== 'TLV' && span !== null) {
          ctx.waitUntil(logEvent(env, {
            event_type: 'row_card_view',
            origin: originCode,
            source: 'home_row',
            meta: { span, ua_class: classifyUserAgent(request.headers.get('User-Agent')) },
          }));
        }
        return jsonResponse(200, { ok: true });
      }

      const allowedEvents = new Set(['share_click', 'widget_impression', 'referral_signup', 'interstitial_close', 'pto_share']);
      if (allowedEvents.has(data.event_type)) {
        ctx.waitUntil(logEvent(env, {
          event_type: data.event_type,
          user_id: data.user_id || null,
          origin: data.origin || null,
          route: data.route || null,
          partner: data.partner || null,
          sub_id: data.sub_id || null,
          source: data.source || null,
          meta: data.meta || null
        }));
      }
      return jsonResponse(200, { ok: true });
    } catch (e) {
      return jsonResponse(400, { ok: false, error: 'Invalid payload' });
    }
  }

  if (url.pathname === '/api/check-affiliate-link-health' && request.method === 'POST') {
    const denied = requireAdmin(request, env);
    if (denied) return denied;
    try {
      const result = await checkAffiliateLinkHealth(env);
      return jsonResponse(200, result);
    } catch (error) {
      console.error('Affiliate link health check failed:', error);
      return jsonResponse(502, { ok: false, error: error.message || 'Link health check failed' });
    }
  }

  // B8: custom 404. Deliberately NOT done via wrangler.jsonc's `not_found_handling` -- that
  // option serves 404.html (or intercepts) at the *assets* layer, before the Worker ever runs,
  // for any path with no run_worker_first match and no static asset. That's exactly the fallback
  // path /flight/*, /og/*, /r/*, /deal/*, /sitemap.xml, /admin/metrics and /share/* all currently
  // rely on to reach this file at all (none of them are in run_worker_first, proven live by the
  // /embed Worker-exception bug fixed in commit 8980665 -- if unmatched paths didn't fall through
  // to the Worker, that bug could never have been observed). Setting not_found_handling would
  // have silently turned every one of those into a 404 response, never reaching their real
  // handlers above. Rendering the custom page here instead, as this function's own last resort,
  // changes nothing about routing -- it only replaces what was already a bare 404 in the exact
  // same fallback case.
  try {
    const html = await loadHtmlAsset(env, '404.html');
    return new Response(html, { status: 404, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  } catch (error) {
    return new Response('Not found', { status: 404 });
  }
}

export async function sendPreDepartureSequenceAlerts(env, { days = null } = {}) {
  if (env.ENABLE_T2B_SEQUENCE !== 'true') {
    return { sent: 0, skipped: 0, reason: 'T2b sequence flag disabled' };
  }
  if (tripStreamV2Enabled(env)) return { sent: 0, skipped: 0, reason: 'replaced by the trip stream (ENABLE_TRIP_STREAM_V2)' };
  if (!env?.DB) return { sent: 0, skipped: 0, reason: 'DB not configured' };

  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS pre_departure_sequence_deliveries (
      trip_id TEXT,
      stage INTEGER,
      email TEXT NOT NULL,
      status TEXT NOT NULL,
      error TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      PRIMARY KEY (trip_id, stage)
    )
  `).run();

  const suppressions = new Set();
  try {
    const supRows = await env.DB.prepare('SELECT email FROM email_suppressions').all();
    for (const r of supRows.results || []) {
      if (r.email) suppressions.add(r.email.toLowerCase());
    }
  } catch (e) {
    // email_suppressions table may not exist in minimal test environments
  }

  const trips = await allTripsExceptNotGoing(env, `
    SELECT trips.trip_id AS trip_id, trips.destination AS destination, trips.departure_at AS departure_at,
           users.email AS email, users.partner_id AS partner_id, users.trip_length AS trip_length,
           users.passenger_count AS passenger_count
    FROM trips
    JOIN users ON users.id = trips.user_id
    WHERE users.unsubscribed_at IS NULL AND (users.paused_until IS NULL OR datetime(users.paused_until) < datetime('now'))
  `);

  const now = Date.now();
  let sent = 0;
  let skipped = 0;

  for (const trip of trips.results || []) {
    if (!trip.email || suppressions.has(trip.email.toLowerCase())) {
      skipped += 1;
      continue;
    }

    const departureTime = new Date(trip.departure_at).getTime();
    if (Number.isNaN(departureTime)) {
      skipped += 1;
      continue;
    }

    const depDateStr = (trip.departure_at || '').slice(0, 10);
    const todayDateStr = new Date(now).toISOString().slice(0, 10);
    const daysUntil = Math.round((new Date(depDateStr + 'T00:00:00Z').getTime() - new Date(todayDateStr + 'T00:00:00Z').getTime()) / (24 * 60 * 60 * 1000));
    let stage = null;
    if (daysUntil === 14) stage = 14;
    else if (daysUntil === 7) stage = 7;
    else if (daysUntil === 1) stage = 1;
    else {
      skipped += 1;
      continue;
    }
    // Q1: the cron runs the 1-day stage before the briefing and the 7- and 14-day stages after it, so the send budget keeps the order of importance.
    if (Array.isArray(days) && !days.includes(stage)) { skipped += 1; continue; }

    // G7: a traveler with confirmed plan reminders for this same trip (address, country, leaving day) gets those instead.
    if ((await planCoversTrip(env, trip.email, trip.destination, depDateStr)) || (await tripPlanCoversTrip(env, trip.email, TRIP_COUNTRY_MAP[trip.destination], depDateStr))) {
      skipped += 1;
      continue;
    }

    const alreadySent = await env.DB.prepare(
      'SELECT status FROM pre_departure_sequence_deliveries WHERE trip_id = ? AND stage = ? AND status = ?'
    ).bind(trip.trip_id, stage, 'sent').first();
    if (alreadySent) {
      skipped += 1;
      continue;
    }

    await env.DB.prepare(`
      INSERT OR REPLACE INTO pre_departure_sequence_deliveries (trip_id, stage, email, status, error)
      VALUES (?, ?, ?, 'pending', NULL)
    `).bind(trip.trip_id, stage, trip.email).run();

    try {
      const sentLogs = await env.DB.prepare(
        'SELECT partner_id FROM away_mode_email_log WHERE email = ? AND partner_id IS NOT NULL'
      ).bind(trip.email).all();
      const excludedPartnerIds = sentLogs.results ? sentLogs.results.map(r => r.partner_id) : [];

      const result = await sendPreDepartureSequenceEmail({
        email: trip.email,
        destination: trip.destination,
        departure_at: trip.departure_at,
        daysUntil: stage,
        excludedPartnerIds,
        trip_id: trip.trip_id,
        trip_length: trip.trip_length,
        passenger_count: trip.passenger_count,
      }, env);
      
      if (result.ok) {
        await logEvent(env, { event_type: 'away_mode_sequence_sent', route: trip.destination, meta: JSON.stringify({ stage, partner: result.partner_slug }) });
        await env.DB.prepare(
          'UPDATE pre_departure_sequence_deliveries SET status = ?, error = NULL WHERE trip_id = ? AND stage = ?'
        ).bind('sent', trip.trip_id, stage).run();
        sent += 1;
      } else if (result.deferred) {
        // Q1: the send budget held it back (another email today). A prep email is for an exact day, so it is not retried once that day has passed.
        await env.DB.prepare('UPDATE pre_departure_sequence_deliveries SET status = ?, error = ? WHERE trip_id = ? AND stage = ?').bind('deferred', result.reason || null, trip.trip_id, stage).run();
        skipped += 1;
      } else {
        await env.DB.prepare(
          'UPDATE pre_departure_sequence_deliveries SET status = ?, error = ? WHERE trip_id = ? AND stage = ?'
        ).bind('failed', result.error?.message || result.message || 'Send failed', trip.trip_id, stage).run();
        skipped += 1;
      }
    } catch (error) {
      console.error(`Pre-departure sequence alert failed for trip ${trip.trip_id} stage ${stage}:`, error);
      await env.DB.prepare(
        'UPDATE pre_departure_sequence_deliveries SET status = ?, error = ? WHERE trip_id = ? AND stage = ?'
      ).bind('failed', error.message, trip.trip_id, stage).run();
    }
  }

  return { sent, skipped };
}


async function checkAndLogRoutePromotions(env) {
  const { dealQuality } = await import('./dealQuality.js');

  // F1: same missing-table gap as logEvent() -- this SELECT runs before any INSERT in this
  // function and has no try/catch of its own, so a missing events table threw uncaught here,
  // silently killing route-promotion logging every scheduled run (contained only by the outer
  // try/catch in scheduled(), which just logs it and moves on).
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

  // Get already promoted routes
  const existing = await env.DB.prepare("SELECT route FROM events WHERE event_type = 'route_promoted'").all();
  const promotedSet = new Set(existing.results.map(r => r.route));
  
  // F3: same TLV leak as the sitemap generator above -- excluded from every other public
  // acquisition surface in this codebase.
  const origins = Array.from(VALID_ORIGINS).filter((o) => o !== 'TLV');
  const now = new Date();
  let newCount = 0;

  for (const origin of origins) {
    const raw = await loadJsonAsset(env, `sparkfare_ranked_deals${origin === 'JFK' ? '' : '_other_origins'}.json`);
    // F3: same field-name bug as the sitemap/route-page handler -- deal.destination is always
    // undefined on real records (the field is display_name), so every route in an origin
    // collapsed onto the same "{origin}-undefined" key, meaning only the very first eligible
    // route per origin could ever be logged as promoted. priced_no_deal was also missing, same
    // as the sitemap fix, so this metric was undercounting real indexable routes on two fronts.
    const allDeals = [...(raw.deals || []), ...(raw.featured || []), ...(raw.priced_no_deal || [])].filter(d => d.origin === origin);

    for (const deal of allDeals) {
      const obs = deal.observations || (deal.price_history ? deal.price_history.map(p => ({price: p, date: now.toISOString()})) : []);
      const dq = dealQuality(obs, deal, now);

      if (dq.spanDays >= 14 && dq.baselineN >= 10) {
        const routeKey = `${origin}-${deal.display_name}`;
        if (!promotedSet.has(routeKey)) {
          // Log new promotion
          await env.DB.prepare(`
            INSERT INTO events (id, event_type, route, origin)
            VALUES (?, 'route_promoted', ?, ?)
          `).bind(crypto.randomUUID(), routeKey, origin).run();
          
          promotedSet.add(routeKey);
          console.log(`Promoted route to indexable: ${routeKey}`);
          newCount++;
        }
      }
    }
  }
  return newCount;
}

// Builds the /og/ share card. Kept as a pure, exported function (no WASM, no I/O) so the layout and
// honesty rules can be unit-tested in plain Node; the WASM-dependent rendering stays in the handler.
//
// The claim on a deal card is the record's own `basis_text` (built by dealQuality / the ranking
// script, e.g. "27% below 30-day median, 23 observations") rather than a percentage recomputed
// here: this card used to show a mean-based figure labelled "median", which disagreed with the rest
// of the site. No basis_text means no claim: the generic card is used instead.
// Renders a satori card (1200x630) to a PNG response. Shared by the deal share card and the PTO planner card.
async function renderCardPng(contentHtml) {
  try {
    if (!wasmInitialized) {
      const wasmModule = await import('@resvg/resvg-wasm/index_bg.wasm');
      await initWasm(wasmModule.default);
      wasmInitialized = true;
    }
    if (!yogaInitialized) {
      const yogaModule = await import('satori/yoga.wasm');
      await initYoga(yogaModule.default);
      yogaInitialized = true;
    }
    const interFontModule = await import('./assets/Inter-Medium.ttf');
    const interFont = interFontModule.default;
    
    const svg = await satori(contentHtml, {
      width: 1200,
      height: 630,
      fonts: [
        {
          name: 'Inter',
          data: interFont,
          weight: 500,
          style: 'normal',
        },
      ],
    });
    const resvg = new Resvg(svg);
    const pngData = resvg.render();
    const pngBuffer = pngData.asPng();
    return new Response(pngBuffer, {
      headers: {
        'Content-Type': 'image/png',
        'Cache-Control': 'public, max-age=3600',
      },
    });
  } catch (e) {
      console.error('Image gen error', e);
      return new Response('Error generating image', { status: 500 });
  }
}

export function ogCardHtml({ record, origin, dest, date, generatedAtIso }) {
  if (record && record.status === 'deal' && record.basis_text && record.departure_at && record.departure_at.startsWith(date) && fareStillShowable(record, Date.now())) {
    const price = record.price;
    const generatedAt = new Date(generatedAtIso).toLocaleString('en-US', { timeZone: 'America/New_York', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' ET';
    // Inter has no emoji glyphs (the old airplane rendered as two "NO GLYPH" boxes), and a long
    // destination wraps: size the route line to its length so the basis and timestamp at the
    // bottom, which the honesty rule requires, can never be pushed off the canvas.
    const routeLabel = `${origin} → ${dest}`;
    const routeSize = routeLabel.length > 30 ? 52 : routeLabel.length > 22 ? 60 : 72;

    return satoriHtml`<div style="display: flex; flex-direction: column; width: 1200px; height: 630px; background-color: #FAF6EE; padding: 56px 72px; justify-content: space-between; font-family: 'Inter';">
        <div style="display: flex; flex-direction: column;">
          <div style="font-size: 34px; color: #6B5A45; text-transform: uppercase; letter-spacing: 4px;">SPARKFARE</div>
          <div style="font-size: ${routeSize}px; color: #2B2620; margin-top: 14px; line-height: 1.15;">${routeLabel}</div>
        </div>
        <div style="display: flex; align-items: baseline;">
          <div style="font-size: 128px; color: #4F7A52;">$${price}</div>
          <div style="font-size: 34px; color: #6B5A45; margin-left: 20px;">round trip</div>
        </div>
        <div style="display: flex; flex-direction: column;">
          <div style="display: flex;">
            <div style="background-color: #E8DCC5; color: #4F7A52; padding: 10px 24px; border-radius: 50px; font-size: 30px;">
              Rare Find: ${record.basis_text}
            </div>
          </div>
          <div style="font-size: 20px; color: #6B5A45; margin-top: 22px;">
            Search data retrieved ${generatedAt}. Seen in search data; price can differ on the booking site.
          </div>
        </div>
      </div>`;
  }
  return satoriHtml`<div style="display: flex; flex-direction: column; width: 1200px; height: 630px; background-color: #FAF6EE; padding: 80px; justify-content: center; align-items: center; font-family: 'Inter';">
      <div style="font-size: 64px; color: #6B5A45; text-transform: uppercase; letter-spacing: 4px; margin-bottom: 40px;">SPARKFARE</div>
      <div style="font-size: 96px; color: #2B2620; text-align: center;">Never overpay for flights.</div>
    </div>`;
}

// ---- PTO calendar (ROADMAP step 72) -------------------------------------------------------------------------
// Flag ENABLE_PTO_CALENDAR (default "false"): every /time-off* path and the share card are 404 while it is off.
const ptoEnabled = (env) => env?.ENABLE_PTO_CALENDAR === 'true';

// Page views from crawlers and fetchers are not counted (src/botClass.js, a heuristic).
function ptoLog(env, ctx, request, data) {
  if (classifyUserAgent(request.headers.get('User-Agent')) === 'bot') return;
  const task = logEvent(env, data);
  if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(task);
}

const budgetBucket = (n) => (n <= 5 ? '0-5' : n <= 10 ? '6-10' : n <= 15 ? '11-15' : '16+');

export function ptoOgHtml({ city, ptoUsed, daysOff }) {
  const heading = city ? `Long weekends from ${city}` : 'Long weekends and PTO planner';
  return satoriHtml`<div style="display: flex; flex-direction: column; width: 1200px; height: 630px; background-color: #F5EFE3; padding: 56px 72px; justify-content: space-between; font-family: 'Inter'; border: 12px solid #DCCFB8;">
      <div style="display: flex; flex-direction: column;">
        <div style="font-size: 34px; color: #5A4C3C; text-transform: uppercase; letter-spacing: 4px;">SPARKFARE</div>
        <div style="font-size: 56px; color: #231C14; margin-top: 14px; line-height: 1.15;">${heading}</div>
      </div>
      <div style="display: flex; flex-direction: column;">
        <div style="font-size: 120px; color: #231C14; line-height: 1.05;">${ptoUsed} PTO days</div>
        <div style="font-size: 120px; color: #2F6B47; line-height: 1.05;">${daysOff} days off</div>
      </div>
      <div style="font-size: 26px; color: #5A4C3C;">2026-2027 plan at sparkfare.com/time-off</div>
    </div>`;
}

async function handleTimeOffOg(url, env) {
  if (!ptoEnabled(env)) return new Response('Not found', { status: 404 });
  if (url.pathname === '/og/time-off.png') return renderCardPng(ptoOgHtml(ptoCardText({ origin: null, budget: DEFAULT_BUDGET, keys: undefined, now: new Date() })));
  const m = /^\/og\/time-off\/([a-z]{3})\.png$/.exec(url.pathname);
  if (!m || !isPtoOrigin(m[1])) return new Response('Not found', { status: 404 });
  const origin = m[1].toUpperCase();
  const card = ptoCardText({ origin, budget: DEFAULT_BUDGET, keys: undefined, now: new Date() });
  return renderCardPng(ptoOgHtml(card));
}

const shareImageEnabled = (env) => env?.ENABLE_SHARE_IMAGE === 'true';

async function handleCheckOg(url, env) {
  if (!shareImageEnabled(env)) return new Response('Not found', { status: 404 });
  const m = /^\/og\/check\/([a-zA-Z]{3})\/([^/]+?)(?:\.png)?$/.exec(url.pathname);
  if (!m) return new Response('Not found', { status: 404 });
  const origin = m[1].toUpperCase();
  if (!VALID_ORIGINS.has(origin) || origin === 'TLV') return new Response('Not found', { status: 404 });
  const destination = decodeURIComponent(m[2]);

  const combined = await loadJsonAsset(env, rankedDealsFilename(origin));
  if (!combined || Object.keys(combined).length === 0) {
    return new Response('Deal data not available', { status: 502 });
  }

  const buckets = ['deals', 'featured', 'priced_no_deal', 'insufficient_history', 'no_data'];
  let record = null;
  for (const bucket of buckets) {
    record = (combined[bucket] || []).find((r) => r.origin === origin && r.display_name === destination) || null;
    if (record) break;
  }
  if (!record) {
    return new Response('Not found', { status: 404 });
  }

  const priceParam = parseCheckPrice(url.searchParams.get('p') || url.searchParams.get('price'));
  const checkPrice = priceParam !== null ? priceParam : (record.price ?? null);
  if (checkPrice === null) {
    return new Response('Price not available', { status: 404 });
  }

  const checkResult = computePriceCheck(record, checkPrice, new Date());
  const asOf = combined.generated_at
    ? new Date(combined.generated_at).toLocaleDateString('en-US', { timeZone: 'America/New_York', month: 'short', day: 'numeric', year: 'numeric' })
    : '';

  const vdom = checkOgHtml({
    origin,
    destination,
    verdict: checkResult.verdict || 'typical',
    pctDiff: checkResult.pct_diff || 0,
    direction: checkResult.direction || 'about_equal',
    median: checkResult.median || null,
    n: checkResult.n || null,
    price: priceParam !== null ? priceParam : null,
    asOf,
  });

  return renderCardPng(vdom);
}

async function handleTimeOff(request, url, env, ctx) {
  if (!ptoEnabled(env)) return new Response('Not found', { status: 404 });
  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('Method not allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
  const appUrl = env.APP_URL || 'https://sparkfare.com';
  const now = new Date();
  const htmlHeaders = { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=300' };

  const path = url.pathname.replace(/\/+$/, '');
  if (path === '/time-off.ics') {
    // The national calendar file: the same public holiday windows as the page for the budget and holiday set, no airport.
    const keys = holidayKeysFromParams(url.searchParams);
    const budget = parseBudget(url.searchParams.get('budget'));
    const from = now.toISOString().slice(0, 10);
    const { plan } = buildPlan({ from, to: PTO_LAST_DAY, keys, budget });
    const body = buildIcs({ origin: null, plan, pageUrl: `${appUrl}/time-off`, now });
    ptoLog(env, ctx, request, { event_type: 'pto_ics_download', source: 'index' });
    return new Response(request.method === 'HEAD' ? null : body, {
      headers: {
        'Content-Type': 'text/calendar; charset=utf-8',
        'Content-Disposition': 'attachment; filename="sparkfare-long-weekends.ics"',
        'Cache-Control': 'public, max-age=300',
      },
    });
  }
  if (path === '/time-off') {
    // Plan first, airport second (D-048): the plan needs no airport. `from=XXX` adds destinations for that airport;
    // an airport code is never a date, and every variant is noindex with the canonical on /time-off.
    const budget = parseBudget(url.searchParams.get('budget'));
    const keys = holidayKeysFromParams(url.searchParams);
    const code = encodeHolidaySet(keys);
    const fromParam = String(url.searchParams.get('from') || '').toUpperCase();
    const origin = isPtoOrigin(fromParam) ? fromParam : null;
    // The planner form submits one `hk` per checked box; turn that into the compact canonical URL.
    if (url.searchParams.has('hk') || url.searchParams.has('hs')) {
      const target = new URL('/time-off', appUrl);
      if (budget !== DEFAULT_BUDGET || code !== DEFAULT_HOLIDAY_CODE) {
        target.searchParams.set('budget', String(budget));
        target.searchParams.set('h', code);
      }
      if (origin) target.searchParams.set('from', origin);
      return new Response(null, { status: 303, headers: { Location: target.pathname + target.search } });
    }
    const planChanged = url.searchParams.has('budget') || url.searchParams.has('h');
    const hasVariant = planChanged || url.searchParams.has('from');
    ptoLog(env, ctx, request, { event_type: 'pto_view', source: 'index', ...(origin ? { origin } : {}) });
    // A plan start on the national page is the first budget or holiday change, tagged with the surface it happened on.
    if (planChanged) ptoLog(env, ctx, request, { event_type: 'pto_plan_change', ...(origin ? { origin } : {}), meta: { budget_bucket: budgetBucket(budget), h: code, surface: 'index' } });
    const faresStore = origin && env.ENABLE_PTO_FARES === 'true' ? (await loadJsonAsset(env, 'sparkfare_pto_window_prices.json')) || {} : null;
    const images = origin ? (await loadJsonAsset(env, 'sparkfare_images.json')) || null : null;
    const html = renderTimeOffIndex({
      appUrl, now, budget, keys, origin, hasVariant,
      leaveReady: env.ENABLE_LEAVE_READY === 'true',
      faresStore, watchEnabled: env.ENABLE_PTO_WATCH === 'true', images,
    });
    return new Response(request.method === 'HEAD' ? null : html, { headers: htmlHeaders });
  }
  if (path === '/time-off/embed') {
    return new Response(renderTimeOffEmbed({ appUrl, now }), {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'public, max-age=3600',
      },
    });
  }

  const m = /^\/time-off\/([a-z]{3})(\.ics)?$/i.exec(path);
  if (!m || !isPtoOrigin(m[1])) return new Response('Not found', { status: 404 });
  // One URL per page: an uppercase code redirects to the lowercase one.
  if (m[1] !== m[1].toLowerCase()) {
    return new Response(null, { status: 301, headers: { Location: `/time-off/${m[1].toLowerCase()}${m[2] || ''}${url.search}` } });
  }
  const origin = m[1].toUpperCase();
  const wantsIcs = !!m[2];
  const budget = parseBudget(url.searchParams.get('budget'));
  const keys = holidayKeysFromParams(url.searchParams);
  const code = encodeHolidaySet(keys);

  // The holiday form submits one `hk` per checked box; turn that into the compact canonical URL.
  if (!wantsIcs && (url.searchParams.has('hk') || url.searchParams.has('hs'))) {
    const target = new URL(`/time-off/${origin.toLowerCase()}`, appUrl);
    if (budget !== DEFAULT_BUDGET || code !== DEFAULT_HOLIDAY_CODE) {
      target.searchParams.set('budget', String(budget));
      target.searchParams.set('h', code);
    }
    return new Response(null, { status: 303, headers: { Location: target.pathname + target.search } });
  }

  if (wantsIcs) {
    const to = PTO_LAST_DAY;
    const from = now.toISOString().slice(0, 10);
    const { plan } = buildPlan({ from, to, keys, budget });
    const pageUrl = `${appUrl}/time-off/${origin.toLowerCase()}`;
    const body = buildIcs({ origin, originCity: originCity(origin), plan, pageUrl, now });
    ptoLog(env, ctx, request, { event_type: 'pto_ics_download', origin });
    return new Response(request.method === 'HEAD' ? null : body, {
      headers: {
        'Content-Type': 'text/calendar; charset=utf-8',
        'Content-Disposition': `attachment; filename="sparkfare-long-weekends-${origin.toLowerCase()}.ics"`,
        'Cache-Control': 'public, max-age=300',
      },
    });
  }

  const hasVariant = url.searchParams.has('budget') || url.searchParams.has('h');
  const rawSrc = url.searchParams.get('src');
  const src = rawSrc ? String(rawSrc).toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 40) : null;
  ptoLog(env, ctx, request, { event_type: 'pto_view', origin, source: src });
  if (hasVariant) ptoLog(env, ctx, request, { event_type: 'pto_plan_change', origin, meta: { budget_bucket: budgetBucket(budget), h: code } });
  // Track B (ENABLE_PTO_FARES, default off): per-window fares from the daily fetch. Off, or no file yet: no fares are shown.
  const faresStore = env.ENABLE_PTO_FARES === 'true' ? (await loadJsonAsset(env, 'sparkfare_pto_window_prices.json')) || {} : null;
  const images = (await loadJsonAsset(env, 'sparkfare_images.json')) || null;
  const html = renderTimeOffOrigin({
    origin,
    budget,
    keys,
    now,
    appUrl,
    hasVariant,
    leaveReady: env.ENABLE_LEAVE_READY === 'true',
    faresStore,
    watchEnabled: env.ENABLE_PTO_WATCH === 'true',
    images,
  });
  return new Response(request.method === 'HEAD' ? null : html, { headers: htmlHeaders });
}

// The daily run's jobs. phase 'all' is the legacy single run (08:00 UTC); with ENABLE_LOCAL_MORNING_SEND on the hourly trigger calls 'daily' (once a day, at or after
// 08:00 UTC) and 'recipients' (each hour in which some origin is in its local morning). 'daily' jobs run before 'recipients' jobs on a run that does both.
async function runGeneralJobs(env, phase = 'all') {
  const daily = phase !== 'recipients';
  const recipients = phase !== 'daily';
    // The archive step is idempotent (first run of the day wins) and runs before the sends so the
    // email's "View in browser" link points at an edition that already exists.
    if (daily && archiveWriteEnabled(env)) {
      try {
        const appUrl = env.APP_URL || 'https://sparkfare.com';
        const archiveCache = new Map();
        await archiveEditions(env, {
          loadDeals: (origin) => loadDigestDeals(env, origin, archiveCache),
          buildConfig: () => buildArchiveConfig(env, { appUrl }),
        });
        // The Sunday flagship edition (E3), built from the week's stored dailies; a no-op until a week
        // with enough dailies behind it has ended, and idempotent after that.
        await archiveWeeklyEditions(env, { buildConfig: () => buildArchiveConfig(env, { appUrl }) });
      } catch (error) {
        console.error('Scheduled digest archive failed:', error);
      }
    }
    if (recipients) try {
      await sendDailyAlerts(env);
    } catch (error) {
      console.error('Scheduled daily alerts failed:', error);
    }
    if (recipients) try {
      await sendWeeklyEditions(env);
    } catch (error) {
      console.error('Scheduled weekly editions failed:', error);
    }
    // Q1 (the send budget): one email carrying fares and one lifecycle email per reader per local day, two in all. A reader's day goes to the first job that asks,
    // so the jobs run in order of importance: the alerts the reader set, then the lifecycle emails from highest to lowest. Anything held back retries on a later
    // run and is dropped when no longer timely. A watch hit or long-weekend fare due today was already carried by the digest above where the reader got one.
    if (recipients) try {
      await checkWatchlists(env);
    } catch (error) {
      console.error('Scheduled watchlist check failed:', error);
    }
    if (recipients) try {
      const { checkPtoWindowWatches } = await import('./ptoWatch.js');
      await checkPtoWindowWatches(env);
    } catch (error) {
      console.error('Scheduled PTO window watches check failed:', error);
    }
    if (recipients) try {
      // Leave-by plan reminders (G7): flag-gated inside; also deletes plan data 30 days after the back date (7 days if never confirmed).
      await runPlanReminders(env);
    } catch (error) {
      console.error('Scheduled plan reminders failed:', error);
    }
    if (recipients) try {
      // T2.4: planner v11 reminder cadence (1 to 3 emails by trip length) from saved plans; dark unless both planner and reminder flags are on.
      await runTripReminders(env);
    } catch (error) {
      console.error('Scheduled trip plan reminders failed:', error);
    }
    if (recipients) try {
      // T2.5: planner v11 per-trip fare watches; a fare email, so it runs after the digest and the alerts the reader set. Dark unless its flag is on.
      await runTripFareWatches(env);
    } catch (error) {
      console.error('Scheduled trip fare watches failed:', error);
    }
    try {
      // G9: delete Home cards the day after they expire, and any the traveler removed.
      if (daily) await purgeHomeCards(env).catch((e) => console.error('Home card purge failed:', e));
      if (daily) await purgeTripPlans(env).catch((e) => console.error('Trip plan purge failed:', e));
      // "You're set" (G8): sent at most once per plan, so a second chance on this run does no harm.
      if (phase === 'all' && !localMorningEnabled(env)) await runYoureSetEmails(env, { homeCardSummary });
    } catch (error) {
      console.error("Scheduled You're set emails failed:", error);
    }
    if (recipients) try {
      await runTripStream(env);
      await sendDepartingSoonAlerts(env);
      await sendPreDepartureSequenceAlerts(env, { days: [1] });
    } catch (error) {
      console.error('Scheduled departing-soon alerts failed:', error);
    }
    if (recipients) try {
      await sendDepartureBriefingAlerts(env);
    } catch (error) {
      console.error('Scheduled departure-briefing alerts failed:', error);
    }
    if (recipients) try {
      await sendPreDepartureSequenceAlerts(env, { days: [7, 14] });
    } catch (error) {
      console.error('Scheduled pre-departure sequence failed:', error);
    }
    if (recipients) try {
      await sendStressValveAlerts(env);
    } catch (error) {
      console.error('Scheduled stress-valve alerts failed:', error);
    }
    if (recipients) try {
      await sendCareEmails(env, { sendCareEmail });
    } catch (error) {
      console.error('Scheduled care emails failed:', error);
    }
    if (recipients) try {
      await sendRouteRetrospectives(env);
    } catch (error) {
      console.error('Scheduled route retrospectives failed:', error);
    }
    let reconcileResult = null;
    if (daily) try {
      reconcileResult = await reconcileBookings(env);
    } catch (error) {
      console.error('Scheduled booking reconciliation failed:', error);
      reconcileResult = { error: error.message };
    }
    if (recipients) try {
      await sendQueuedPurchaseEmails(env);
    } catch (error) {
      console.error('Scheduled queued purchase emails failed:', error);
    }
    if (daily && retentionEnabled(env) && new Date().getUTCDate() === 1) try {
      // N13: the monthly retention schedule (counts only unless RETENTION_DRY_RUN is "false"); once, on the first run of the 1st.
      if (await claimDailyRun(env, 'retention_monthly')) await runRetentionAndRecord(env);
    } catch (error) {
      console.error('Scheduled retention job failed:', error);
    }
    if (daily) try {
      // Q8: pause an email stream whose complaints or hard bounces are over the limit (7 days, 1,000 delivered or more), and tell the owner.
      const { sendStreamPausedEmail } = await import('./email.js');
      await checkStreamGuardrails(env, { notify: (breaches) => sendStreamPausedEmail(env, breaches) });
    } catch (error) {
      console.error('Scheduled stream guardrails failed:', error);
    }
    if (daily) try {
      await checkRevenueHealth(env, reconcileResult);
    } catch (error) {
      console.error('Scheduled revenue health check failed:', error);
    }
    if (daily) try {
      // D-042: send-budget ledger rows are kept 90 days.
      const { purgeSendLedger } = await import('./sendBudget.js');
      await purgeSendLedger(env);
      await purgeDeliveryTimes(env); // Q6: delivery times only matter for the scanner check; a week is plenty
    } catch (error) {
      console.error('Scheduled send-ledger purge failed:', error);
    }
    if (daily) try {
      await sendDailyXPost(env);
    } catch (error) {
      console.error('Scheduled daily X post failed:', error);
    }
    if (daily) try {
      await checkAndLogRoutePromotions(env);
    } catch (error) {
      console.error('Scheduled route promotion check failed:', error);
    }
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (url.pathname.startsWith('/og/time-off/') || url.pathname === '/og/time-off.png') return handleTimeOffOg(url, env);
    if (url.pathname.startsWith('/og/check/')) return handleCheckOg(url, env);
    if (url.pathname === '/time-off' || url.pathname === '/time-off.ics' || url.pathname.startsWith('/time-off/')) return handleTimeOff(request, url, env, ctx);

    if (url.pathname.startsWith('/og/')) {
      const parts = url.pathname.split('/');
      if (parts.length >= 5) {
        const origin = parts[2];
        const dest = decodeURIComponent(parts[3]);
        const date = parts[4];
        
        const filename = rankedDealsFilename(origin);
        const combined = await loadJsonAsset(env, filename);
        const record = findRouteRecord(combined, origin, dest);
        
        const contentHtml = ogCardHtml({ record, origin, dest, date, generatedAtIso: combined.generated_at });
        
        return renderCardPng(contentHtml);
      }
    }

    if (url.pathname.startsWith('/deal/')) {
      const parts = url.pathname.split('/');
      if (parts.length >= 5) {
        const origin = parts[2];
        const dest = decodeURIComponent(parts[3]);
        const date = parts[4];
        
        await logEvent(env, { event_type: 'share_click', origin: origin, route: dest, source: url.searchParams.get('ref') });
        
        const ogUrl = `https://${url.host}/og/${origin}/${encodeURIComponent(dest)}/${date}`;
        
        const htmlText = `<!doctype html>
        <html>
        <head>
          <title>${origin} to ${dest} | Sparkfare Deals</title>
          <meta property="og:title" content="${origin} to ${dest} Deal" />
          <meta property="og:description" content="Sparkfare found a rare deal from ${origin} to ${dest}." />
          <meta property="og:image" content="${ogUrl}" />
          <meta property="og:url" content="${url.href}" />
          <meta name="twitter:card" content="summary_large_image" />
          <meta name="twitter:image" content="${ogUrl}" />
          <meta http-equiv="refresh" content="0; url=/?origin=${origin}" />
        </head>
        <body>
          <p>Redirecting you to the deal...</p>
        </body>
        </html>`;
        
        return new Response(htmlText, { headers: { 'Content-Type': 'text/html' } });
      }
    }

    if (url.pathname === '/api/stats/deals') {
       const [jfk, others] = await Promise.all([
          loadJsonAsset(env, 'sparkfare_ranked_deals.json'),
          loadJsonAsset(env, 'sparkfare_ranked_deals_other_origins.json'),
       ]);
       const allRecords = [
          ...(jfk.deals || []),
          ...(others.deals || []),
       ];
       const dealCount = allRecords.length;
       return jsonResponse(200, { dealCount, message: `Deals spotted below their 30-day median: ${dealCount}` });
    }

    if (url.pathname.startsWith('/departing/')) {
      const tripId = url.pathname.split('/')[2];
      const trip = { tripId, destination: 'your destination', target: url.searchParams.get('url') };

      if (env?.DB && tripId) {
        try {
          const row = await env.DB.prepare('SELECT destination, origin_iata, departure_at, return_at, price_at_click, clicked_at FROM trips WHERE trip_id = ?').bind(tripId).first();
          if (row) {
            trip.destination = row.destination;
            trip.origin_iata = row.origin_iata;
            trip.departure_at = row.departure_at;
            trip.return_at = row.return_at;
            trip.price = row.price_at_click;
            trip.clickedAt = row.clicked_at;
          }
        } catch (err) {
          console.error("Failed to load trip for interstitial:", err);
        }
        if (ctx?.waitUntil) ctx.waitUntil(logEvent(env, { event_type: 'interstitial_view', sub_id: tripId, route: url.pathname }));
      }

      const { interstitialHtml } = await import('./interstitial.js');
      return new Response(interstitialHtml(trip), { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    }
    // Workplan Step 116 ("The Sparkfare Index"). Rendered from the Worker, like /departing/
    // above, rather than as a static asset -- avoids any risk of the same kind of static-asset
    // path-collision/redirect surprise already hit once with /blog/*.html (Cloudflare treating
    // "/index" specially the way it treats a directory's own index.html is a real, untested risk;
    // rendering it dynamically sidesteps the question entirely).
    if (url.pathname === '/index') {
      const data = await computePriceGougingWatchlist(env);
      return new Response(priceGougingIndexHtml(data), { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    }
    // Workplan Step 122 (Zero-CAC KPI dashboard). Unlike /index above, this reveals real business
    // metrics (revenue, referral/acquisition volume) -- not meant for public consumption, so it's
    // gated behind a shared secret query param rather than served openly. There's no admin-role
    // concept anywhere in this project's D1 schema yet, so a full Clerk-based admin auth system
    // would be new scope well beyond "build the dashboard" -- a secret-gated route matches the
    // existing precedent already used for POST /api/webhooks/resend.
    if (url.pathname === '/kpi') {
      const providedKey = url.searchParams.get('key');
      if (!env?.KPI_DASHBOARD_SECRET || providedKey !== env.KPI_DASHBOARD_SECRET) {
        return new Response('Not found', { status: 404 });
      }
      const kpi = await computeKPIs(env);
      if (!kpi) return new Response('KPI data not available', { status: 502 });
      
      if (url.searchParams.get('json') === '1') {
        return jsonResponse(200, kpi);
      }
      return new Response(kpiDashboardHtml(kpi), { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    }

    if (url.pathname === '/api/admin/trigger-newsletter' && request.method === 'POST') {
      // Q2 (D-049b): the Sunday newsletter is retired. The code stays for one release behind this flag.
      if (env?.ENABLE_SUNDAY_NEWSLETTER !== 'true') return new Response('Not found', { status: 404 });
      const providedKey = url.searchParams.get('key');
      if (!env?.KPI_DASHBOARD_SECRET || providedKey !== env.KPI_DASHBOARD_SECRET) {
        return new Response('Not found', { status: 404 });
      }
      
      let payload;
      try {
        payload = await request.json();
      } catch {
        return jsonResponse(400, { ok: false, error: 'Invalid JSON payload' });
      }

      if (env?.DB) {
        const { sendSundayNewsletter } = await import('./email.js');
        for (const [origin, data] of Object.entries(payload)) {
          const users = await env.DB.prepare(`SELECT id, email, notify_email, notify_push FROM users WHERE origin_iata = ? AND verified_email = 1 AND COALESCE(is_subscribed, 1) = 1 AND unsubscribed_at IS NULL AND (paused_until IS NULL OR datetime(paused_until) < datetime('now'))`).bind(origin).all();
          if (users.results && users.results.length > 0) {
            ctx.waitUntil(sendSundayNewsletter(env, users.results, { ...data, origin }));
          }
        }
      }
      return jsonResponse(200, { ok: true });
    }


    // T5: Programmatic route pages
    if (url.pathname.startsWith('/flight/')) {
      const parts = url.pathname.split('/');
      if (parts.length === 4) {
        const origin = parts[2].toUpperCase();
        // F3: real ranked-deals records have no `destination` field at all -- the field is
        // `display_name` (e.g. "Larnaca, Cyprus"), matched case-sensitively, and findRouteRecord()
        // (already used correctly elsewhere in this file, e.g. for watchlists/route
        // retrospectives) is the existing, proven lookup for it -- covers deals/featured/
        // priced_no_deal, not just the first two. Decode rather than uppercase: display_name is
        // mixed-case and the sitemap below encodes it verbatim via encodeURIComponent.
        const destination = decodeURIComponent(parts[3]);

        if (VALID_ORIGINS.has(origin)) {
          const raw = await loadJsonAsset(env, `sparkfare_ranked_deals${origin === 'JFK' ? '' : '_other_origins'}.json`);
          const targetDeal = findRouteRecord(raw, origin, destination);

          if (targetDeal) {
            const now = new Date();
            const obs = targetDeal.observations || (targetDeal.price_history ? targetDeal.price_history.map(p => ({price: p, date: now.toISOString()})) : []);
            const dq = dealQuality(obs, targetDeal, now);
            
            // J1 display (A2/A3): a fare that has left or leaves within 48 hours is not shown; one last seen more
            // than 3 days ago is shown as "Last seen" and never carries a deal claim. Thin pages are noindex.
            const fare = { state: freshnessState(targetDeal, now.getTime()), note: fareNote(targetDeal, now.getTime(), 'UTC', true) };
            // Thin-page policy: must have >= 14 days history and >= 10 observations
            const notEnoughHistory = dq.spanDays < 14 || dq.baselineN < 10;
            const isThin = notEnoughHistory || fare.state === 'gone' || fare.state === 'lapsed';
            
            // Re-run guardrail to make sure we don't show stale/invalid basis
            if (dq.eligible && fare.state !== 'lapsed' && fare.state !== 'gone') {
              targetDeal.basis_text = dq.basis_text;
            } else {
              targetDeal.basis_text = '';
            }

            const { getAwayModePartners } = await import('./email.js');
            const activePartners = await getAwayModePartners(env, { surface: 'route_page' });

            const partnersHtml = activePartners.map(p => `
              <li>
                <span class="partner-name">${p.name}</span>
                <span class="partner-blurb">${p.category} — ${p.blurb || 'Recommended partner'}</span>
                <a class="partner-link" href="/out/${p.slug}?src=route_page" rel="sponsored nofollow noopener">${viewOnPartnerLabel(p.name)}</a>
              </li>
            `).join('');

            return new Response(renderRoutePage(targetDeal, origin, destination, partnersHtml, isThin, env, fare, notEnoughHistory), {
              headers: { 'Content-Type': 'text/html; charset=utf-8' }
            });
          }
        }
      }
      return new Response('Route not found', { status: 404 });
    }

    if (url.pathname === '/digest' || url.pathname.startsWith('/digest/')) {
      const appUrl = env.APP_URL || 'https://sparkfare.com';
      return handleDigestRequest(url, env, { appUrl, buildConfig: () => buildArchiveConfig(env, { appUrl }) });
    }

    if (url.pathname === '/sitemap-digest.xml') {
      return renderDigestSitemap(env, { appUrl: env.APP_URL || 'https://sparkfare.com' });
    }

    // ROADMAP step 49: the /check page. Flag-gated like /hub. A URL carrying a result (?o=&d=&p=)
    // is noindex: the page recomputes it live on load, so it is a view, not content to index.
    // ROADMAP step 22e: the Plus waitlist page. Flag-gated (ENABLE_PLUS_WAITLIST, default off: 404). The view is
    // logged as pricing_view, skipped for crawlers.
    if (url.pathname === '/pricing') {
      if (env.ENABLE_PLUS_WAITLIST !== 'true') {
        return new Response('Not found', { status: 404 });
      }
      if (request.method === 'GET') {
        const { classifyUserAgent } = await import('./botClass.js');
        if (classifyUserAgent(request.headers.get('User-Agent')) !== 'bot') {
          const viewSource = String(url.searchParams.get('src') || '').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 40) || null;
          ctx.waitUntil(logEvent(env, { event_type: 'pricing_view', source: viewSource }));
        }
      }
      const { renderPricingPage } = await import('./plusWaitlist.js');
      return new Response(renderPricingPage({ appUrl: env.APP_URL || 'https://sparkfare.com' }), {
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      });
    }

    if (url.pathname === '/check') {
      if (env.ENABLE_PRICE_CHECK !== 'true') {
        return new Response('Not found', { status: 404 });
      }
      const shareImageEnabled = env.ENABLE_SHARE_IMAGE === 'true';
      let html = await loadHtmlAsset(env, 'check.html');
      html = html.replace('<!--ROBOTS-->', url.search ? '<meta name="robots" content="noindex">' : '');
      let ogTags = '';
      if (shareImageEnabled && url.searchParams.get('o') && url.searchParams.get('d')) {
        const o = url.searchParams.get('o').toUpperCase();
        const d = url.searchParams.get('d');
        const p = url.searchParams.get('p');
        const pQuery = p ? `?p=${encodeURIComponent(p)}` : '';
        const appUrl = env.APP_URL || 'https://sparkfare.com';
        const imgUrl = `${appUrl}/og/check/${o}/${encodeURIComponent(d)}.png${pQuery}`;
        ogTags = [
          `<meta property="og:image" content="${imgUrl}" />`,
          '<meta property="og:image:width" content="1200" />',
          '<meta property="og:image:height" content="630" />',
          '<meta name="twitter:card" content="summary_large_image" />',
          `<meta name="twitter:image" content="${imgUrl}" />`,
        ].join('\n  ');
      }
      html = html.replace('<!--OG_TAGS-->', ogTags);
      const flagScript = `<script>window.ENABLE_SHARE_IMAGE = ${shareImageEnabled ? 'true' : 'false'};</script>`;
      html = html.replace('<!--FLAG_CONFIG-->', flagScript);
      return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    }

    // Away Move 3 (ROADMAP step 55): the Leave-ready page. Flag-gated (ENABLE_LEAVE_READY, default off: 404),
    // mirroring /check. The page view is logged as leave_view; /api/leave/plan builds the plan.
    if (url.pathname === '/leave') {
      if (env.ENABLE_LEAVE_READY !== 'true') {
        return new Response('Not found', { status: 404 });
      }
      if (request.method === 'GET') ctx.waitUntil(logEvent(env, { event_type: 'leave_view', source: url.searchParams.get('src') ? String(url.searchParams.get('src')).toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 40) : null }));
      const html = await loadHtmlAsset(env, 'leave.html');
      return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    }

    // Addendum G task G3: the leave-by plan page. Flag-gated (ENABLE_LEAVE_BY_PLAN, default off: 404), like /leave. The page
    // computes the plan in the browser, so no travel date is ever sent to the Worker, put in a URL or stored.
    if (url.pathname === '/plan') {
      if (env.ENABLE_LEAVE_BY_PLAN !== 'true') {
        return new Response('Not found', { status: 404 });
      }
      const html = await loadHtmlAsset(env, 'plan.html');
      return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    }

    // Addendum T (T4.3, ROADMAP step 222): the planner homepage at "/" when ENABLE_PLANNER_HOME (and the start and deals flags) are on.
    // Otherwise "/" is the deal board, served from assets exactly as before.
    if (url.pathname === '/' && (request.method === 'GET' || request.method === 'HEAD')) {
      if (homePageEnabled(env)) {
        // Shared-trip links (/?join=<id>) are handled by the deal board only, which now lives at /deals.
        if (url.searchParams.has('join')) return Response.redirect(url.origin + '/deals' + url.search, 302);
        const html = renderHomePage(await loadHtmlAsset(env, 'start.html'));
        return new Response(request.method === 'HEAD' ? null : html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
      }
      if (env?.ASSETS) return env.ASSETS.fetch(request);
    }

    // Addendum T (T4.2, ROADMAP step 222): the deal board at /deals. Flag ENABLE_DEALS_PAGE off: 404. Same page and scripts as the homepage.
    if (url.pathname === '/deals') {
      if (!dealsPageEnabled(env)) return new Response('Not found', { status: 404 });
      let html;
      try { html = await loadHtmlAsset(env, 'index.html'); } catch { html = await loadHtmlAsset(env, ''); }
      const indexable = dealsPageIndexable(env);
      return new Response(renderDealsPage(html, indexable), { headers: { 'Content-Type': 'text/html; charset=utf-8', ...(indexable ? {} : { 'X-Robots-Tag': 'noindex' }) } });
    }

    // Addendum T (T0.2, ROADMAP step 198): v13 planner prototype split. Flag-gated behind ENABLE_PLANNER_V11 (default off: 404).
    if (url.pathname === '/start' || url.pathname === '/start.html') {
      if (!plannerStartEnabled(env)) {
        return new Response('Not found', { status: 404 });
      }
      const html = await loadHtmlAsset(env, 'start.html');
      return new Response(html, {
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'X-Robots-Tag': 'noindex',
        },
      });
    }
    if (url.pathname.startsWith('/planner/')) {
      if (!plannerStartEnabled(env)) {
        return new Response('Not found', { status: 404 });
      }
      if (!env?.ASSETS) return new Response('Not found', { status: 404 });
      return env.ASSETS.fetch(request);
    }

    // Addendum G task G9: the Home card pages. The card itself is private (noindex, never cached, no partner links).
    if (url.pathname === '/home-card') {
      if (!homeCardEnabled(env)) return new Response('Not found', { status: 404 });
      const html = await loadHtmlAsset(env, 'home-card.html');
      return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    }
    // Planner v11 (T2.2): the saved plan view. Flag ENABLE_PLANNER_V11 off: 404.
    if (url.pathname.startsWith('/p/')) return handleTripPlanView(request, env, url.pathname.slice(3));
    if (url.pathname.startsWith('/card/')) return handleCardView(request, env, url.pathname.slice(6), { logEvent });

    // Addendum G task G5: the standalone passport page. Flag-gated (ENABLE_PASSPORT_CHECK, default off: 404). The blocks are
    // written from the same rule data the checker uses; the check itself runs in the browser, so no expiry date and no travel
    // date is sent, put in a URL or stored.
    if (url.pathname === '/passport') {
      if (env.ENABLE_PASSPORT_CHECK !== 'true') {
        return new Response('Not found', { status: 404 });
      }
      const { renderPassportBlocks } = await import('./passportPage.js');
      const html = (await loadHtmlAsset(env, 'passport.html')).replace('<!--PASSPORT_BLOCKS-->', renderPassportBlocks());
      return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    }

    // G179 country guides: /blog/<country>-travel-guide, Worker-rendered from data. Flag off or unknown country falls through (404).
    if (url.pathname.startsWith('/blog/') && url.pathname.endsWith('-travel-guide')) {
      const { handleCountryGuide } = await import('./countryGuides.js');
      const { COUNTRY_GUIDES } = await import('./data/countryGuides.js');
      const res = handleCountryGuide(url.pathname, env, { guides: COUNTRY_GUIDES });
      if (res) return res;
    }

    if (url.pathname === '/hub' || url.pathname === '/reward-terms') {
      if (env.ENABLE_T3_REFERRALS !== 'true') {
        return new Response('Not found', { status: 404 });
      }
      const filename = url.pathname === '/hub' ? 'hub.html' : 'reward-terms.html';
      const html = await loadHtmlAsset(env, filename);
      return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    }

    // Package M6 (ROADMAP step 146): Answer-engine basics
    if (url.pathname === '/how-it-works' || url.pathname === '/how-it-works.html') {
      const html = await loadHtmlAsset(env, 'how-it-works.html');
      return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    }

    if (url.pathname === '/llms.txt') {
      try {
        const text = await loadHtmlAsset(env, 'llms.txt');
        return new Response(text, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } });
      } catch {
        return new Response('Not found', { status: 404 });
      }
    }

    if (url.pathname === '/c07b7b13e9a149c5950d24490f058097.txt') {
      return new Response('c07b7b13e9a149c5950d24490f058097', {
        headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=86400' },
      });
    }

    // Holiday Fare Report (Addendum M, M5): flag-gated (ENABLE_REPORTS, default false).
    if (url.pathname === '/reports' || url.pathname.startsWith('/reports/')) {
      if (env.ENABLE_REPORTS !== 'true') {
        return new Response('Not found', { status: 404 });
      }
      if (url.pathname === '/reports' || url.pathname === '/reports/') {
        return new Response(null, { status: 302, headers: { Location: '/reports/holiday-2026' } });
      }
      if (url.pathname === '/reports/holiday-2026' || url.pathname === '/reports/holiday-2026.html') {
        if (request.method !== 'GET' && request.method !== 'HEAD') {
          return new Response('Method not allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
        }
        const html = renderHolidayReport(env);
        return new Response(request.method === 'HEAD' ? null : html, {
          headers: {
            'Content-Type': 'text/html; charset=utf-8',
            'Cache-Control': 'public, max-age=3600',
          },
        });
      }
      if (url.pathname === '/reports/holiday-2026.csv') {
        if (request.method !== 'GET' && request.method !== 'HEAD') {
          return new Response('Method not allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
        }
        return new Response(request.method === 'HEAD' ? null : HOLIDAY_REPORT_CSV, {
          headers: {
            'Content-Type': 'text/csv; charset=utf-8',
            'Content-Disposition': 'attachment; filename="holiday-2026.csv"',
            'Cache-Control': 'public, max-age=3600',
          },
        });
      }
      if (url.pathname === '/reports/holiday-2026-departures.csv') {
        if (request.method !== 'GET' && request.method !== 'HEAD') {
          return new Response('Method not allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
        }
        return new Response(request.method === 'HEAD' ? null : HOLIDAY_DEPARTURES_CSV, {
          headers: {
            'Content-Type': 'text/csv; charset=utf-8',
            'Content-Disposition': 'attachment; filename="holiday-2026-departures.csv"',
            'Cache-Control': 'public, max-age=3600',
          },
        });
      }
      return new Response('Not found', { status: 404 });
    }

    // /sitemap-routes.xml is the path that actually reaches this handler in production: a static
    // sitemap.xml (pSEO /data/ pages + blog) ships as an asset and shadows /sitemap.xml, since that
    // path isn't in wrangler.jsonc's run_worker_first. /sitemap.xml stays matched here so direct
    // Worker calls (and the existing test) keep working.
    if (url.pathname === '/sitemap.xml' || url.pathname === '/sitemap-routes.xml') {
      let urls = [];
      // F3: VALID_ORIGINS includes TLV (a design-partner testing origin, deliberately
      // de-prioritized/not-marketed -- see CLAUDE.md's "Decisions locked" section). Every other
      // public acquisition surface in this codebase (the pSEO generator, the Sparkfare Index
      // dashboard) explicitly excludes it from what actually gets marketed/indexed; this sitemap
      // hadn't been, which would have publicly advertised TLV routes to search engines.
      const origins = Array.from(VALID_ORIGINS).filter((o) => o !== 'TLV');

      const now = new Date();
      for (const origin of origins) {
        const raw = await loadJsonAsset(env, `sparkfare_ranked_deals${origin === 'JFK' ? '' : '_other_origins'}.json`);
        // F3: real records have no `destination` field (it's `display_name`) -- deal.destination
        // was always undefined, so every URL below collapsed to the same bogus ".../undefined"
        // link, and priced_no_deal (the single largest real-data bucket -- 18 JFK routes, 119
        // more across the other origins) was never even considered, despite plenty of those
        // having well over the 10-observation/14-day thin-page bar. findRouteRecord()'s own
        // three-bucket coverage (deals/featured/priced_no_deal) is the existing correct pattern.
        const allDeals = [...(raw.deals || []), ...(raw.featured || []), ...(raw.priced_no_deal || [])].filter(d => d.origin === origin);

        for (const deal of allDeals) {
          const obs = deal.observations || (deal.price_history ? deal.price_history.map(p => ({price: p, date: now.toISOString()})) : []);
          const dq = dealQuality(obs, deal, now);

          if (dq.spanDays >= 14 && dq.baselineN >= 10) {
            urls.push(`https://sparkfare.com/flight/${origin}/${encodeURIComponent(deal.display_name)}`);
          }
        }
      }
      
      if (dealsPageIndexable(env)) urls.push('https://sparkfare.com/deals');
      if (ptoEnabled(env)) urls.push(...ptoSitemapUrls(env.APP_URL || 'https://sparkfare.com'));
      // G179 country guides: indexable, listed only while ENABLE_COUNTRY_GUIDES is on (D-172).
      {
        const { guideSitemapUrls } = await import('./countryGuides.js');
        const { COUNTRY_GUIDES } = await import('./data/countryGuides.js');
        urls.push(...guideSitemapUrls(env, COUNTRY_GUIDES, env.APP_URL || 'https://sparkfare.com'));
      }

      // Remove duplicates
      urls = [...new Set(urls)];
      
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  ${urls.map(u => `
  <url>
    <loc>${u}</loc>
    <changefreq>daily</changefreq>
  </url>`).join('')}
</urlset>`;

      return new Response(xml.trim(), {
        headers: { 
          'Content-Type': 'application/xml',
          'Cache-Control': 'public, max-age=14400'
        }
      });
    }


    // T6: Embeddable Widget Generator
    if (url.pathname === '/embed') {
      // embed.html has never existed in this repo (the working embeddable widget is /widget), so
      // this threw 'Asset not found' -> Cloudflare error 1101 on every request. If the asset is
      // absent, fall through to the normal custom 404 instead of crashing.
      try {
        const html = await loadHtmlAsset(env, 'embed.html');
        return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
      } catch (err) {
        console.warn('/embed: no embed.html asset, serving 404:', err.message);
      }
    }

    // T6: Widget Embed UI
    if (url.pathname === '/widget') {
      const html = await loadHtmlAsset(env, 'widget.html');
      return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    }

    // T6: Widget API Endpoint
    if (url.pathname.startsWith('/api/widget/')) {
      const parts = url.pathname.split('/');
      if (parts.length === 5) {
        const origin = parts[3].toUpperCase();
        const dest = decodeURIComponent(parts[4]).toUpperCase();
        
        if (VALID_ORIGINS.has(origin)) {
          // IP Rate Limiting (100 requests per hour per origin per IP)
          const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
          const nowSeconds = Math.floor(Date.now() / 1000);
          const windowStart = nowSeconds - 3600; // 1 hour window
          
          if (env.DB) {
            try {
              // Purge old limits
              await env.DB.prepare('DELETE FROM widget_rate_limits WHERE window_start < ?').bind(windowStart).run();
              
              const record = await env.DB.prepare('SELECT request_count FROM widget_rate_limits WHERE ip_hash = ? AND origin = ?').bind(ip, origin).first();
              
              if (record && record.request_count >= 100) {
                return new Response('Rate limit exceeded', { status: 429 });
              }
              
              await env.DB.prepare(`
                INSERT INTO widget_rate_limits (ip_hash, origin, request_count, window_start)
                VALUES (?, ?, 1, ?)
                ON CONFLICT(ip_hash, origin) DO UPDATE SET request_count = request_count + 1
              `).bind(ip, origin, nowSeconds).run();
            } catch (e) {
              console.error('Rate limiting error:', e);
            }
          }

          const raw = await loadJsonAsset(env, `sparkfare_ranked_deals${origin === 'JFK' ? '' : '_other_origins'}.json`);
          const dealList = raw.deals || [];
          // Real ranked-deals records carry `display_name` (e.g. "Paris, France"), never a
          // `destination` field -- matching on `.destination` made every lookup throw/miss (same
          // class of bug as the T5 route pages, F3). `dest` is already upper-cased above, so
          // compare case-insensitively.
          const matchesRoute = (d) =>
            d.origin === origin && typeof d.display_name === 'string' && d.display_name.toUpperCase() === dest;
          const targetDeal = dealList.find(matchesRoute) || (raw.featured || []).find(matchesRoute) || null;

          if (targetDeal) {
            const now = new Date();
            const obs = targetDeal.observations || (targetDeal.price_history ? targetDeal.price_history.map(p => ({price: p, date: now.toISOString()})) : []);
            const { dealQuality } = await import('./dealQuality.js');
            const dq = dealQuality(obs, targetDeal, now);
            
            if (dq.eligible) {
              targetDeal.basis_text = dq.basis_text;
              return jsonResponse(200, { ok: true, deal: targetDeal }, { 'Cache-Control': 'public, max-age=3600' });
            } else {
              return jsonResponse(404, { ok: false, error: 'Deal not currently eligible' });
            }
          } else {
            return jsonResponse(404, { ok: false, error: 'Deal not found' });
          }
        }
      }
      return jsonResponse(400, { ok: false, error: 'Invalid origin or destination' });
    }

    return handleRequest(request, env, ctx);
  },
  async scheduled(event, env) {
    if (event.cron === DAILY_FETCH_TRIGGER_CRON) {
      try {
        await dispatchDailyFetch(env);
      } catch (error) {
        console.error('Daily fetch dispatch threw:', error);
      }
      // G8: 03:30 UTC is 19:30 to 23:30 on the evening before in every US time zone, so this is the run that sends "You're set"
      // (flag-gated inside; failure-isolated from the dispatch above).
      if (!localMorningEnabled(env)) {
        try {
          await runYoureSetEmails(env, { homeCardSummary });
        } catch (error) {
          console.error("Scheduled You're set emails failed:", error);
        }
      }
      return;
    }
    // Q7: the hourly trigger. Dark behind ENABLE_LOCAL_MORNING_SEND; with the flag off it does nothing and the 08:00 UTC run below is the daily run, as before.
    // With the flag on it replaces that run: the once-a-day jobs run on the first hourly run at or after 08:00 UTC (one row in daily_job_runs per day), the
    // recipient jobs run in each hour in which some origin is in its local morning (the send budget defers anyone whose own clock says otherwise), and the
    // evening-before email is tried every hour (it only sends from 18:00 local the day before, and quiet hours stop it from 21:00).
    if (event.cron === HOURLY_CRON) {
      if (!localMorningEnabled(env)) return;
      const now = new Date();
      const plan = hourlyPlan(now);
      if (plan.daily && await claimDailyRun(env, 'general_daily', now)) await runGeneralJobs(env, 'daily');
      try {
        await runYoureSetEmails(env, { homeCardSummary, now });
      } catch (error) {
        console.error("Scheduled You're set emails failed:", error);
      }
      if (plan.recipients) await runGeneralJobs(env, 'recipients');
      return;
    }
    // N8 (Addendum N): the same-day data alert has its own cron (09:30 UTC, after the 08:00 digest) and returns early. Flag-gated inside.
    if (event.cron === DATA_ALERT_CRON) {
      try {
        const { sendDataAlertEmail } = await import('./email.js');
        await runDataAlerts(env, { send: sendDataAlertEmail });
      } catch (error) {
        console.error('Scheduled data alerts failed:', error);
      }
      // N11: the metrics layer's daily store rides this same trigger (no new cron). Failure-isolated: it must never affect the alert above.
      try {
        const stored = await writeMetricsDaily(env);
        if (stored.failed?.length) console.error('Scheduled metrics_daily: some KPIs failed:', stored.failed);
      } catch (error) {
        console.error('Scheduled metrics_daily failed:', error);
      }
      return;
    }
    // Workplan Step 117: the weekly link-health check runs on its own, separate cron
    // (WEEKLY_LINK_HEALTH_CRON) and returns early -- it has nothing to do with the daily
    // digest/reconciliation flow below and shouldn't accidentally trigger it.
    if (event.cron === WEEKLY_LINK_HEALTH_CRON) {
      try {
        await checkAffiliateLinkHealth(env);
      } catch (error) {
        console.error('Scheduled affiliate link health check failed:', error);
      }
      // The weekly standup brief (step 65) rides this same Monday trigger. Failure-isolated: a problem
      // building it must never affect the link check above or anything else.
      try {
        await runWeeklyStandup(env);
      } catch (error) {
        console.error('Scheduled weekly standup failed:', error);
      }
      // Country guide freshness (G179): first Tuesday of the month only, on this same trigger, failure-isolated. Reports; never edits copy.
      try {
        const { isFirstTuesday } = await import('./guideFreshness.js');
        if (isFirstTuesday(new Date())) await runCountryGuideFreshness(env);
      } catch (error) {
        console.error('Scheduled country guide freshness check failed:', error);
      }
      // Rule watcher (Addendum G, G2): same Monday trigger, flag-gated, failure-isolated.
      if (ruleWatcherEnabled(env)) {
        try {
          await runRuleWatcher(env);
        } catch (error) {
          console.error('Scheduled rule watcher failed:', error);
        }
      }
      return;
    }

    // Legacy daily run (08:00 UTC). With ENABLE_LOCAL_MORNING_SEND on, the hourly trigger above does this work instead.
    if (localMorningEnabled(env) && event.cron === '0 8 * * *') return;
    await runGeneralJobs(env, 'all');
  },
  async email(message, env, ctx) {
    if (message.to.toLowerCase() === 'hello@sparkfare.com') {
      const { sendSupportAutoResponder } = await import('./email.js');
      try {
        await sendSupportAutoResponder(env, message.from);
      } catch (error) {
        console.error('Failed to send auto-responder:', error);
      }
    }
  },
};
