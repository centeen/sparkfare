// The planner homepage (Addendum T, T4.3; ROADMAP step 222; Q2a). Served at "/" only when ENABLE_PLANNER_HOME, ENABLE_PLANNER_START (or V11) and
// ENABLE_DEALS_PAGE are all exactly "true": the board must already live at /deals before it leaves the front page. It is the same page as
// /start (start.html: trip box, worries, example plan, How it works, fares, vacation days) with a real search head and a link to the board.
// Flag off: "/" is the deal board, untouched. Pure string work, no I/O.
import { plannerStartEnabled, dealsPageEnabled } from './plannerFlags.js';

export const HOME_TITLE = 'Sparkfare: plan the trip, then find the fare';
export const HOME_DESCRIPTION = 'Tell Sparkfare where you are going and when. Get a dated checklist for the house, pets, mail and paperwork, plus fares from your airport shown against their own price history.';
const URL_HOME = 'https://sparkfare.com/';
const IMG = 'https://sparkfare.com/og-default.png';
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

export function homePageEnabled(env) {
  return env?.ENABLE_PLANNER_HOME === 'true' && plannerStartEnabled(env) && dealsPageEnabled(env);
}

function jsonLd() {
  return JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'Organization', '@id': URL_HOME + '#organization', name: 'Sparkfare', url: URL_HOME, logo: 'https://sparkfare.com/apple-touch-icon.png' },
      { '@type': 'WebSite', '@id': URL_HOME + '#website', name: 'Sparkfare', url: URL_HOME, description: HOME_DESCRIPTION, publisher: { '@id': URL_HOME + '#organization' } },
    ],
  }, null, 2);
}

export function homeHead() {
  const t = esc(HOME_TITLE); const d = esc(HOME_DESCRIPTION);
  return [
    `<meta name="description" content="${d}">`,
    `<link rel="canonical" href="${URL_HOME}">`,
    `<meta property="og:title" content="${t}">`, `<meta property="og:description" content="${d}">`, '<meta property="og:type" content="website">',
    `<meta property="og:url" content="${URL_HOME}">`, '<meta property="og:site_name" content="Sparkfare">', `<meta property="og:image" content="${IMG}">`,
    '<meta property="og:image:width" content="1200">', '<meta property="og:image:height" content="630">',
    '<meta property="og:image:alt" content="Sparkfare: it only sparks when the fare\'s real.">',
    '<meta name="twitter:card" content="summary_large_image">', `<meta name="twitter:title" content="${t}">`, `<meta name="twitter:description" content="${d}">`, `<meta name="twitter:image" content="${IMG}">`,
    '<script type="application/ld+json">\n' + jsonLd() + '\n</script>',
  ].join('\n');
}

// start.html with the noindex tag and the plain title replaced by the homepage head, and the footer linking to the board.
export function renderHomePage(startHtml) {
  let h = String(startHtml);
  h = h.replace('<meta name="robots" content="noindex">\n', '').replace('<meta name="robots" content="noindex">', '');
  h = h.replace(/<title>[^<]*<\/title>/, () => `<title>${esc(HOME_TITLE)}</title>\n${homeHead()}`);
  h = h.replace('<p class="tiny" id="dealsFoot"></p>', () => '<p class="tiny" id="dealsFoot"></p>\n <p class="tiny allboard"><a href="/deals">See every deal on the board</a></p>');
  h = h.replace('<a href="/disclosure">Disclosure</a>', () => '<a href="/deals">Deals</a><a href="/check">Check a price</a><a href="/time-off">Time off</a><a href="/away-mode">Away Mode</a><a href="/disclosure">Disclosure</a>');
  return h;
}
