// Ybug feedback button (https://ybug.io). Loaded by brand/header.js on pages with the shared header and directly by start.html.
// A report carries a screenshot, the page address and browser details, so the button stays off pages whose screen or address is private:
// sign-in, leave-by plan, passport check, Home card, private-link pages and any address with a query we don't recognise.
// privacy.html describes this; keep the two in step.
(function () {
  if (window.__sfYbug) return;
  window.__sfYbug = true;
  var loc = window.location;
  if (loc.hostname !== 'sparkfare.com' && loc.hostname !== 'www.sparkfare.com') return; // not previews or local copies
  var path = loc.pathname.replace(/\.html$/, '');
  if (/^\/(sign-in|sign-up|plan|passport|home-card|card|p|departing|prefs|admin|kpi|api)(\/|$)/.test(path)) return;
  var safeQuery = /^(origin|dest|destination|budget|h|utm_[a-z_]+|gclid|fbclid)$/;
  var keys = new URLSearchParams(loc.search).keys();
  for (var k = keys.next(); !k.done; k = keys.next()) if (!safeQuery.test(k.value)) return;

  // D-203: the launcher is Sparkfare's own pill (Twilight Slate, terracotta dot, bottom right); Ybug's built-in launcher is hidden and the pill opens
  // the same feedback form. The pill is added only once Ybug's script has loaded and offers open(), so a blocked or failed widget leaves no dead button.
  window.ybug_settings = { id: 'y2zqdnqn8wfs95qz75kn', hide_launcher: true };
  function addPill() {
    if (document.querySelector('.sf-feedback-pill') || !window.Ybug || typeof window.Ybug.open !== 'function') return;
    var st = document.createElement('style');
    st.textContent = '.sf-feedback-pill{position:fixed;right:16px;bottom:16px;z-index:2147483000;display:inline-flex;align-items:center;gap:8px;min-height:44px;padding:0 18px;background:var(--sf-slate);color:var(--sf-on-slate);border:1px solid color-mix(in srgb,var(--sf-on-slate) 15%,transparent);border-radius:999px;box-shadow:var(--sf-shadow-lg);font:600 14px var(--font-body);cursor:pointer}'
      + '.sf-feedback-pill:hover{background:var(--sf-slate-hover)}.sf-feedback-pill:focus-visible{outline:2px solid var(--sf-accent-hero);outline-offset:2px}'
      + '.sf-feedback-pill i{width:8px;height:8px;border-radius:50%;background:var(--sf-accent)}';
    document.head.appendChild(st);
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'sf-feedback-pill';
    b.innerHTML = '<i aria-hidden="true"></i>Feedback';
    b.addEventListener('click', function () { try { window.Ybug.open('feedback'); } catch (e) { window.Ybug.open(); } });
    document.body.appendChild(b);
  }
  var ybug = document.createElement('script'); ybug.type = 'text/javascript'; ybug.async = true;
  ybug.src = 'https://widget.ybug.io/button/' + window.ybug_settings.id + '.js';
  ybug.onload = function () { addPill(); setTimeout(addPill, 1500); };
  var s = document.getElementsByTagName('script')[0]; s.parentNode.insertBefore(ybug, s);
})();
