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

  window.ybug_settings = { id: 'y2zqdnqn8wfs95qz75kn' };
  var ybug = document.createElement('script'); ybug.type = 'text/javascript'; ybug.async = true;
  ybug.src = 'https://widget.ybug.io/button/' + window.ybug_settings.id + '.js';
  var s = document.getElementsByTagName('script')[0]; s.parentNode.insertBefore(ybug, s);
})();
