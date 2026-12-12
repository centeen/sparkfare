// Sitewide footer (D-203 Coastal Calm; referral positioning decided 2026-10-07). One definition, injected on every static page with
// <script src="/site-footer.js" defer></script>. The Worker-rendered pages and emails read the same referral wording from
// src/referralCopy.js; tests/referral_copy.test.js fails if the two copies differ.
// The footer is the full-width Twilight Slate block: brand + mission, three link columns, the two referral lines, and a bottom bar with
// the copyright and the "A+ Larger text" toggle (html.sf-large-text, remembered in this browser). A page's own <footer> text (for
// example the photo credit) moves into the bottom bar instead of being lost.
(function () {
  var LINE_1 = "Sparkfare is a deal-information service. We don't sell, book or arrange travel, and we never take payment. When you click a fare, you buy from the airline or booking site you choose.";
  var LINE_2 = 'Prices are indications and can change. Sponsored links may earn Sparkfare a commission.';
  var MISSION = 'It only sparks when the fare\'s real.';

  if (typeof document === 'undefined' || document.getElementById('site-referral-footer')) return;

  var COLUMNS = [
    ['Planner', [['Start a plan', '/'], ['Vacation days', '/time-off'], ['Away Mode', '/away-mode'], ['Home card', '/home-card']]],
    ['Fares', [['Deals board', '/deals'], ['Check a price', '/check'], ['All routes', '/data/'], ['Daily digest', '/digest']]],
    ['Trust & info', [['How it works', '/how-it-works'], ['Sparkfare Plus', '/pricing'], ['Affiliate disclosure', '/disclosure'], ['Blog', '/blog/'], ['Referral hub', '/hub'], ['About', '/about'], ['Privacy', '/privacy'], ['Terms', '/terms']]]
  ];

  var css = [
    '.sf-footer{position:relative;clear:both;margin:var(--space-8) 0 0;padding:var(--space-7) 0 var(--space-5);background:var(--sf-slate);color:color-mix(in srgb,var(--sf-on-slate) 85%,transparent);',
    'font:14px/1.55 var(--font-body);text-align:left;box-shadow:0 0 0 100vmax var(--sf-slate);clip-path:inset(0 -100vmax)}',
    '.sf-footer a{color:var(--sf-on-slate);text-decoration:none;display:inline-flex;align-items:center;min-height:44px;min-width:44px}',
    '.sf-footer a:hover{text-decoration:underline}',
    '.sf-footer a:focus-visible,.sf-footer button:focus-visible{outline:2px solid var(--sf-accent-hero);outline-offset:2px}',
    '.sf-footer-grid{display:grid;grid-template-columns:1.4fr 1fr 1fr 1fr;gap:var(--space-6)}',
    '.sf-footer-brand{display:flex;align-items:center;gap:8px;font:800 20px var(--font-display);letter-spacing:-0.02em;color:var(--sf-on-slate)}',
    '.sf-footer h2{margin:0 0 var(--space-2);font:700 13px var(--font-mono);letter-spacing:.08em;text-transform:uppercase;color:var(--sf-accent-hero)}',
    '.sf-footer ul{list-style:none;margin:0;padding:0}',
    '.sf-footer p,.sf-footer small,.sf-footer li{color:color-mix(in srgb,var(--sf-on-slate) 85%,transparent)}',
    '.sf-footer-mission{margin:var(--space-3) 0 0;max-width:34ch}',
    '.sf-footer-legal{margin:var(--space-6) 0 0;padding-top:var(--space-5);border-top:1px solid color-mix(in srgb,var(--sf-on-slate) 18%,transparent)}',
    '.sf-footer-legal p{margin:0 0 var(--space-2);max-width:var(--measure)}',
    '.sf-footer-bar{display:flex;flex-wrap:wrap;gap:var(--space-3) var(--space-5);align-items:center;justify-content:space-between;margin-top:var(--space-4);font-size:13px}',
    '.sf-footer-bar p{margin:0}',
    '.sf-footer-notes{flex:1 1 280px}',
    '.sf-footer-a11y{min-height:44px;min-width:44px;padding:0 var(--space-4);background:transparent;color:var(--sf-on-slate);border:1px solid color-mix(in srgb,var(--sf-on-slate) 35%,transparent);border-radius:var(--radius-pill);font:600 13px var(--font-body);cursor:pointer}',
    '.sf-footer-a11y[aria-pressed="true"]{background:var(--sf-on-slate);color:var(--sf-slate)}',
    '@media (max-width:767px){.sf-footer-grid{grid-template-columns:1fr 1fr}.sf-footer-grid>div:first-child{grid-column:1/-1}.sf-footer a{min-height:44px;min-width:44px}}'
  ].join('');
  var style = document.createElement('style');
  style.textContent = css;
  (document.head || document.documentElement).appendChild(style);

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  }

  var footer = el('footer', 'sf-footer');
  footer.id = 'site-referral-footer';
  var grid = el('div', 'sf-footer-grid');

  var brand = el('div');
  var mark = el('div', 'sf-footer-brand');
  mark.innerHTML = '<svg viewBox="0 0 44 44" width="26" height="26" aria-hidden="true"><path d="M8,8 L8,36 L30,36 L27,29 L30,22 L27,15 L30,8 Z" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/><circle cx="18" cy="22" r="3.5" fill="var(--sf-accent)"/></svg>';
  mark.appendChild(document.createTextNode('Sparkfare'));
  brand.appendChild(mark);
  brand.appendChild(el('p', 'sf-footer-mission', MISSION));
  grid.appendChild(brand);

  COLUMNS.forEach(function (col) {
    var d = el('div');
    d.appendChild(el('h2', '', col[0]));
    var ul = el('ul');
    col[1].forEach(function (l) {
      var li = el('li');
      var a = el('a', '', l[0]);
      a.href = l[1];
      li.appendChild(a);
      ul.appendChild(li);
    });
    d.appendChild(ul);
    grid.appendChild(d);
  });
  footer.appendChild(grid);

  var legal = el('div', 'sf-footer-legal');
  legal.appendChild(el('p', '', LINE_1));
  legal.appendChild(el('p', '', LINE_2));
  var bar = el('div', 'sf-footer-bar');
  var notes = el('div', 'sf-footer-notes');
  notes.appendChild(el('p', '', '\u00A9 ' + new Date().getFullYear() + ' Sparkfare'));

  // A page's own <footer> text (the photo credit on the deal board, for example) is kept, in the bottom bar.
  var old = document.querySelector('footer:not(.sf-footer)');
  if (old) {
    while (old.firstChild) notes.appendChild(old.firstChild);
    old.parentNode.removeChild(old);
  }
  bar.appendChild(notes);

  var KEY = 'sparkfare_large_text';
  var btn = el('button', 'sf-footer-a11y', 'A+ Larger text');
  btn.type = 'button';
  function apply(on) {
    document.documentElement.classList.toggle('sf-large-text', on);
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  }
  var saved = false;
  try { saved = localStorage.getItem(KEY) === '1'; } catch (e) { saved = false; }
  apply(saved);
  btn.addEventListener('click', function () {
    var on = !document.documentElement.classList.contains('sf-large-text');
    apply(on);
    try { localStorage.setItem(KEY, on ? '1' : '0'); } catch (e) { /* storage can be blocked */ }
  });
  bar.appendChild(btn);
  legal.appendChild(bar);
  footer.appendChild(legal);

  // The footer's content sits in the same column as the page: the wrapper only limits the width, the colour runs full width (see .sf-footer).
  var inner = el('div');
  inner.style.cssText = 'max-width:var(--max-width);margin:0 auto;padding:0 var(--space-4)';
  while (footer.firstChild) inner.appendChild(footer.firstChild);
  footer.appendChild(inner);
  document.body.appendChild(footer);
})();
