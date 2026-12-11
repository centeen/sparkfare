// Microsoft Clarity (heatmaps and session replay), project zrbttkxeso. Loaded by brand/header.js on pages with the shared header and
// directly by start.html. It only runs on the public pages listed below, so a new page is not recorded until it is added here.
// Never add pages that show personal details or carry a private token: account, trips, watchlists, hub, sign-in, plan, passport,
// home card, /p/, /card/, /departing, /prefs. privacy.html describes this; keep the two in step.
(function () {
  if (window.clarity || window.__sfClarity) return;
  window.__sfClarity = true;
  var loc = window.location;
  if (loc.hostname !== 'sparkfare.com' && loc.hostname !== 'www.sparkfare.com') return; // not previews or local copies
  if (navigator.globalPrivacyControl) return;
  var path = loc.pathname.replace(/\.html$/, '').replace(/(.)\/$/, '$1');
  var publicPage = /^\/(index|start|deals|check|away-mode|leave|about|how-it-works|disclosure|privacy|terms|reward-terms|pricing)?$/.test(path)
    || /^\/(blog|data|flight|reports|time-off|digest)(\/|$)/.test(path);
  if (!publicPage) return;
  // Clarity records the address, so any query we don't recognise (tokens, email, referral or plan links) means no recording.
  var safeQuery = /^(origin|dest|destination|budget|h|utm_[a-z_]+|gclid|fbclid)$/;
  var keys = new URLSearchParams(loc.search).keys();
  for (var k = keys.next(); !k.done; k = keys.next()) if (!safeQuery.test(k.value)) return;

  (function (c, l, a, r, i, t, y) {
    c[a] = c[a] || function () { (c[a].q = c[a].q || []).push(arguments); };
    t = l.createElement(r); t.async = 1; t.src = 'https://www.clarity.ms/tag/' + i;
    y = l.getElementsByTagName(r)[0]; y.parentNode.insertBefore(t, y);
  })(window, document, 'clarity', 'script', 'zrbttkxeso');
})();
