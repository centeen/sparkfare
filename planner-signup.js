// D-196: the email alert form and the "Sign up" link on the planner page. Same signup path and wording as the deal board (index.html):
// POST /api/signup, and /alert-via-signup.js (D-081) swaps the button to account sign-up while that flag is on. Classic script, loaded
// with defer after nav-auth.js and before alert-via-signup.js.
(function () {
  'use strict';
  var form = document.getElementById('signup-form');
  var status = document.getElementById('signup-status');
  var label = document.getElementById('signup-origin-label');
  var hidden = document.getElementById('origin_iata');
  var from = document.getElementById('dealFrom');
  var sample = document.getElementById('sample-digest-link');

  var clerk = null;
  window.loadClerk = function () { return clerk || (clerk = loadClerkLight()); };

  // "Sign in" in the header, as on the board (nav-auth.js): Sign out for a signed-in visitor, whose Sign up link is hidden.
  // Clerk is loaded only when its cookies say there may be a session.
  if (hasClerkSessionHint()) window.loadClerk().then(syncNavAuthState);
  else syncNavAuthState(null);
  if (!form) return;

  // The alert follows the airport chosen above the fares.
  function sync() {
    var code = (from && from.value) || 'JFK';
    label.textContent = code;
    hidden.value = code;
    if (sample) sample.href = '/digest/' + encodeURIComponent(code) + '/latest';
  }
  if (from) {
    from.addEventListener('change', sync);
    new MutationObserver(sync).observe(from, { childList: true });
  }
  sync();

  // Route pages and emails link to /?origin=JFK#signup-form. The fares above load after the jump, so jump again once they have.
  if (window.location.hash === '#signup-form') window.addEventListener('load', function () { setTimeout(function () { form.scrollIntoView({ block: 'center' }); }, 600); });

  var cookie = document.cookie.match(/(^| )ref=([^;]+)/);
  var referralCode = new URLSearchParams(window.location.search).get('ref') || (cookie ? cookie[2] : null);

  function say(el, text, kind) { el.textContent = text; el.className = 'status-message' + (kind ? ' ' + kind : ''); }

  window.sparkfareHomeSignup = async function (opts) {
    var payload = {
      id: 'local_' + Date.now(),
      email: String(opts.email || '').trim(),
      origin_iata: String(opts.origin || '').trim().toUpperCase(),
      trip_length: '7-10',
      subscription_tier: 'free',
      source: opts.source
    };
    if (referralCode) payload.ref = referralCode;
    var utm = typeof window.sparkfareUtm === 'function' ? window.sparkfareUtm() : null;
    if (utm) payload.utm = utm;
    if (!payload.email) return say(opts.statusEl, 'Please complete the required fields before creating your alert.', 'error');
    say(opts.statusEl, 'Creating your alert…');
    try {
      var c = await window.loadClerk();
      var token = c && c.session ? await c.session.getToken() : null;
      var account = c && c.user && c.user.primaryEmailAddress && c.user.primaryEmailAddress.emailAddress;
      if (account) payload.email = account;
      var headers = { 'Content-Type': 'application/json' };
      if (token) headers.Authorization = 'Bearer ' + token;
      var res = await fetch('/api/signup', { method: 'POST', headers: headers, body: JSON.stringify(payload) });
      var result = await res.json().catch(function () { return { ok: false, error: 'Request failed' }; });
      if (!res.ok || !result.ok) throw new Error(result.error || 'Signup failed');
      say(opts.statusEl, account
        ? 'Alert created for ' + payload.origin_iata + ". You're signed in, so it uses your account email (" + payload.email + '), which is already verified. Sign out to set up an alert for a different address.'
        : 'Alert created for ' + payload.origin_iata + '. Check your email to verify, and your first deal alert will follow.', 'success');
      var plus = document.createElement('a');
      plus.href = '/pricing?src=signup';
      plus.textContent = 'Join the Plus waitlist';
      opts.statusEl.append(' Interested in Sparkfare Plus? ', plus, '.');
      opts.form.reset();
      sync();
      if (result.user && result.user.id) {
        try {
          localStorage.setItem('sparkfare_user_id', result.user.id);
          if (result.user.ref_code) localStorage.setItem('sparkfare_ref_code', result.user.ref_code);
        } catch (e) { /* storage is optional */ }
      }
    } catch (error) {
      say(opts.statusEl, error.message || 'Something went wrong while creating the alert.', 'error');
    }
  };

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    var data = new FormData(form);
    window.sparkfareHomeSignup({ email: data.get('email'), origin: data.get('origin_iata'), source: 'home', statusEl: status, form: form });
  });
})();
