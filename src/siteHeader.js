// K-B1 / D-203 (Coastal Calm): the one site header. Every static page, both generators and the Worker templates carry this exact markup
// (scripts/apply-shared-header.mjs writes it into the static pages; tests/k_b1_shared_header.test.js checks that every
// page, generator and template matches this string). The markup is server-rendered so crawlers see the links; the small
// script only collapses the menu on phones, opens it from the menu button and reveals the signed-in items.
//
// Centre links: My plan (hidden until brand/header.js sees a saved plan and the planner is on, so it never links to a 404), Deals, Vacation days,
// Away Mode. Right: Sign in and "Start a plan". Phone: logo, "Start a plan" and a menu button; the menu also has How it works and Sign up.
// Check a price, Routes, Blog, Referrals, About, Terms, Privacy and Disclosure live in the footer (site-footer.js).
export const SITE_NAV_HTML = `<nav class="site-nav sf-nav" aria-label="Main">
      <a href="/" class="brand-link">
        <svg class="brand-mark" viewBox="0 0 44 44" aria-hidden="true">
          <path d="M8,8 L8,36 L30,36 L27,29 L30,22 L27,15 L30,8 Z" fill="none" stroke="var(--ink)" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>
          <circle cx="18" cy="22" r="3.5" fill="var(--sf-accent)"/>
        </svg>
        Sparkfare
      </a>
      <div class="sf-menu" id="sf-menu">
        <a href="/deals#deals">Deals</a>
        <a href="/time-off">Vacation days</a>
        <a href="/away-mode">Away Mode</a>
        <a href="/how-it-works" class="sf-menu-phone">How it works</a>
        <div class="sf-account">
          <details class="sf-account-menu sf-signed-in-only" hidden>
            <summary>Account</summary>
            <div class="sf-account-links"><a href="/watchlists">Watchlists</a><a href="/trips">Trips</a><a href="/account">Preferences</a></div>
          </details>
          <a class="sign-in-link" id="sign-in-nav-link" href="/sign-in">Sign in</a>
          <a class="sign-up-link sf-signed-out-only sf-menu-phone" id="sign-up-nav-link" href="https://accounts.sparkfare.com/sign-up?redirect_url=https%3A%2F%2Fsparkfare.com%2Faccount">Sign up</a>
        </div>
      </div>
      <a href="/" class="sf-cta" id="sf-nav-cta">Start a plan &rarr;</a>
      <button type="button" class="sf-menu-btn" aria-label="Menu" aria-expanded="false" aria-controls="sf-menu">☰</button>
    </nav>
    <link rel="stylesheet" href="/brand/header.css">
    <script src="/brand/header.js"></script>`;

// The Worker-rendered pages: the same markup. (The Leave-by plan link left the header in D-203; the plan stays reachable from Away Mode and the footer.)
export function siteNavHtml() {
  return SITE_NAV_HTML;
}
