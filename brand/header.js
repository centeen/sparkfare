// N5: load the channel/landing script on every page that has the shared header (inert until its ENABLED switch is on).
(function () {
  if (window.__sfAttribution || document.querySelector('script[data-sf-attribution]')) return;
  var s = document.createElement('script');
  s.src = '/attribution.js';
  s.async = true;
  s.setAttribute('data-sf-attribution', '1');
  (document.head || document.documentElement).appendChild(s);
})();

// Microsoft Clarity. clarity.js decides which pages it runs on.
(function () {
  if (window.__sfClarity || document.querySelector('script[data-sf-clarity]')) return;
  var s = document.createElement('script');
  s.src = '/clarity.js';
  s.async = true;
  s.setAttribute('data-sf-clarity', '1');
  (document.head || document.documentElement).appendChild(s);
})();

// Ybug feedback button. ybug.js decides which pages it runs on.
(function () {
  if (window.__sfYbug || document.querySelector('script[data-sf-ybug]')) return;
  var s = document.createElement('script');
  s.src = '/ybug.js';
  s.async = true;
  s.setAttribute('data-sf-ybug', '1');
  (document.head || document.documentElement).appendChild(s);
})();

// "Sign up" opens the Clerk sign-up page (accounts.sparkfare.com/sign-up). The static href returns to /account; here it is changed to
// return to the page the visitor is on. Hidden for signed-in visitors by nav-auth.js and the homepage session check.
(function () {
  var link = document.getElementById('sign-up-nav-link');
  if (!link) return;
  // Guard C1: the return URL is the origin, the path and the airport code only. Every other query parameter and the hash are dropped
  // (trip dates and search inputs must not be handed to a third-party host). Sign-in, the 404 page and pages whose path holds a
  // private token return to /account.
  var path = window.location.pathname;
  var is404 = /^Page not found/.test(document.title || '');
  var privatePath = /^\/(sign-in|sign-up|card|departing|home-card)(\/|$|\.html)/.test(path);
  var back = window.location.origin + ((is404 || privatePath) ? '/account' : path);
  if (!is404 && !privatePath) {
    var code = (new URLSearchParams(window.location.search).get('origin') || '').trim().toUpperCase();
    if (/^[A-Z]{3}$/.test(code)) back += '?origin=' + code;
  }
  link.setAttribute('href', 'https://accounts.sparkfare.com/sign-up?redirect_url=' + encodeURIComponent(back));
})();

// K-B1: collapses the shared header's links behind the Menu button on phones. The links are already in the HTML
// (crawlers and no-script visitors see them); this only adds the toggle.
(function () {
  var nav = document.querySelector('nav.sf-nav');
  if (!nav) return;
  var btn = nav.querySelector('.sf-menu-btn');
  if (!btn) return;
  nav.classList.add('sf-js');
  function setOpen(open) {
    nav.classList.toggle('sf-open', open);
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
  }
  btn.addEventListener('click', function () { setOpen(!nav.classList.contains('sf-open')); });
  // choosing a link closes the panel (matters for #deals, which does not reload the homepage)
  var menu = nav.querySelector('.sf-menu');
  if (menu) menu.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('a')) setOpen(false); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && nav.classList.contains('sf-open')) { setOpen(false); btn.focus(); }
  });
})();

// T4.4: (D-203) the planner's entry points. "My plan" in the header (only when this browser has a saved plan) and any block marked
// data-planner-entry are shown only when GET /api/planner/status says the planner is on; off, that route is 404 and the page is unchanged.
// A visitor with no saved plan on a page with no such block makes no request at all. The answer is remembered for ten minutes per tab.
(function () {
  if (typeof document.querySelectorAll !== 'function') return;
  var blocks = document.querySelectorAll('[data-planner-entry]');
  var hasPlan = false;
  try { var o = JSON.parse(localStorage.getItem('sparkfare_v13_plan') || 'null'); hasPlan = !!(o && o.made); } catch (e) { hasPlan = false; }
  if (!blocks.length && !hasPlan) return;
  var KEY = 'sparkfare_planner_status';
  function reveal() {
    for (var i = 0; i < blocks.length; i++) blocks[i].hidden = false;
    var nav = document.querySelector('nav.sf-nav');
    if (hasPlan && nav) {
      var existing = nav.querySelector('a[data-my-plan]');
      if (existing) { existing.hidden = false; return; }
      var a = document.createElement('a');
      a.href = '/start'; a.textContent = 'My plan'; a.setAttribute('data-my-plan', '1');
      // On the planner page itself the link opens the plan in place instead of reloading the page.
      if (document.querySelector('script[src="/planner/main.js"]')) a.setAttribute('data-action', 'back-to-my-plan');
      var first = nav.querySelector('.sf-menu a[href^="/deals"]');
      if (first && first.parentNode) first.parentNode.insertBefore(a, first);
    }
  }
  var cached = null;
  try { cached = JSON.parse(sessionStorage.getItem(KEY) || 'null'); } catch (e) { cached = null; }
  if (cached && typeof cached.t === 'number' && Date.now() - cached.t < 600000) { if (cached.enabled) reveal(); return; }
  fetch('/api/planner/status', { cache: 'no-store' })
    .then(function (r) { return r.ok ? r.json() : { enabled: false }; })
    .then(function (d) {
      var enabled = Boolean(d && d.enabled);
      try { sessionStorage.setItem(KEY, JSON.stringify({ enabled: enabled, t: Date.now() })); } catch (e) { /* storage can be blocked */ }
      if (enabled) reveal();
    })
    .catch(function () { /* offline or blocked: leave the page as it is */ });
})();
