// Planner link mapping (Addendum T, T3.1; ROADMAP step 218; section 8.1). Pure and zero-import: it runs in the Worker (tests) and, through
// scripts/sync-plan-links.js, in the browser (planner/plan-links.js). Edit this file, then run `node scripts/sync-plan-links.js`.
//
// Every step link and kit tile resolves to one of four things, never a guess:
//   official  a government or carrier page (https), shown with an "Official" tag;
//   free      a plain search page with no relationship behind it (Q6 (b): generic wording, no brand named), shown as "Free link";
//   partner   a Sparkfare partner, only when that slug is LIVE (the caller passes the live set from GET /api/partners), through
//             /out/<slug>?src=planner&rule=<step id>&bucket=<bucket>, marked sponsored, with the commission line before the first one in a group;
//   none      nothing to link (a partner that is not live, a city page not built yet): the step still shows, without a button.
// D-088: Rover and TrustedHousesitters are named as plain, unpaid links through /out/ (Hub Guard read of the strings, K7). No affiliate tag,
// no sub id, nothing about the traveler in the address. Kennels and house-check services stay plain searches.

export const PLANNER_SRC = 'planner';
export const SPONSORED_REL = 'sponsored nofollow noopener noreferrer';
export const FREE_REL = 'nofollow noopener noreferrer';
export const OFFICIAL_REL = 'noopener noreferrer';
export const GROUP_DISCLOSURE = 'Sponsored links here: Sparkfare may earn a commission if you buy through them, at no extra cost to you.';

const q = (s) => encodeURIComponent(s);
// Free links: a search the visitor runs themselves. No brand, no tracking, no commission.
export const FREE_SEARCH = {
  'search:pet-boarding': 'https://www.google.com/maps/search/' + q('pet boarding near me'),
  'search:house-check-services': 'https://www.google.com/maps/search/' + q('house check service near me'),
  'search:smart-plugs': 'https://www.google.com/search?q=' + q('smart plugs'),
  'search:airport-parking': 'https://www.google.com/search?q=' + q('airport parking'),
  'search:port-parking': 'https://www.google.com/search?q=' + q('cruise port parking'),
};

// Unpaid brand links. The Worker's /out/ route redirects these when no live partner row exists for the slug; order never follows payment.
export const UNPAID_LINKS = {
  rover: 'https://www.rover.com/?utm_source=sparkfare',
  trustedhousesitters: 'https://www.trustedhousesitters.com/?utm_source=sparkfare',
};
// The keys keep their old 'search:' names because the step library and the questions point at them.
export const BRAND_LINKS = {
  'search:pet-sitters': { slug: 'rover', title: 'Hire a local pet sitter on Rover', sub: 'Paid visits, overnight stays or boarding.', btn: 'Go to Rover' },
  'search:pet-swap': { slug: 'trustedhousesitters', title: 'Swap a free stay for pet care on TrustedHousesitters', sub: 'A sitter lives in for free and cares for your pet. You pay a membership fee.', btn: 'Go to TrustedHousesitters' },
  'search:house-sitters': { slug: 'trustedhousesitters', title: 'Swap a free stay for a house sitter on TrustedHousesitters', sub: 'A sitter lives in for free and looks after your home. You pay a membership fee.', btn: 'Go to TrustedHousesitters' },
};
export const SITTER_NOTE = "Sparkfare doesn't vet sitters. Choose someone you trust.";
export const LANE_NOTE = 'Some links go to partners. Sparkfare may earn a commission, at no extra cost to you.';

// The partner slugs the planner may link, and what each tile falls back to when the slug is not live.
export const PLANNER_PARTNERS = ['us-global-mail', 'parking-access', 'welcome-pickups', 'wise', 'yesim', 'nordvpn', 'tiqets', 'gocity', 'bounce', 'rocket-languages', 'timekettle', 'airhelp'];
// Slugs that are never linked from the planner: insurance is blocked until the legal review; flights have their own card.
export const NEVER_LINKED = ['safetywing', 'aviasales'];

// Kit tile key -> link. `key` is set on each tile in planner/kit.js.
export const KIT_LINKS = {
  flights: { type: 'flights' },
  parking: { type: 'partner', target: 'parking-access', fallback: { type: 'free', target: 'search:airport-parking' } },
  ride: { type: 'partner', target: 'welcome-pickups' },
  money: { type: 'partner', target: 'wise' },
  esim: { type: 'partner', target: 'yesim' },
  vpn: { type: 'partner', target: 'nordvpn' },
  tickets: { type: 'partner', target: 'tiqets' },
  citypass: { type: 'partner', target: 'gocity' },
  spanish: { type: 'partner', target: 'rocket-languages' },
  translator: { type: 'partner', target: 'timekettle' },
  storage: { type: 'partner', target: 'bounce' },
  sitter: { type: 'free', target: 'search:pet-sitters' },
  sitterswap: { type: 'free', target: 'search:pet-swap' },
  housesitter: { type: 'free', target: 'search:house-sitters' },
  housecheck: { type: 'free', target: 'search:house-check-services' },
  holdmail: { type: 'official', target: 'https://www.usps.com/manage/hold-mail.htm' },
  mailbox: { type: 'partner', target: 'us-global-mail' },
  delay: { type: 'partner', target: 'airhelp' },
};

export function partnerHref(slug, ruleId, bucket) {
  return PLANNER_PARTNERS.includes(slug) ? outHref(slug, ruleId, bucket) : null;
}
function outHref(slug, ruleId, bucket) {
  const rule = String(ruleId || '').replace(/[^a-z0-9-]/gi, '').slice(0, 60);
  const b = String(bucket || '').replace(/[^a-z0-9+-]/gi, '').slice(0, 16);
  return '/out/' + slug + '?src=' + PLANNER_SRC + '&rule=' + q(rule) + '&bucket=' + q(b);
}

// link: { type, target, label? }. ctx: { livePartners: Set|array of live slugs, ruleId, bucket, officialUrl }.
// Returns { kind, href, rel, sponsored, tag } or null.
export function resolveLink(link, ctx = {}) {
  if (!link || typeof link !== 'object') return null;
  const live = ctx.livePartners instanceof Set ? ctx.livePartners : new Set(ctx.livePartners || []);
  const t = String(link.target || '');
  switch (link.type) {
    case 'official': {
      const href = /^https:\/\//i.test(t) ? t : (typeof ctx.officialUrl === 'string' && /^https:\/\//i.test(ctx.officialUrl) ? ctx.officialUrl : null);
      return href ? { kind: 'official', href, rel: OFFICIAL_REL, sponsored: false, tag: 'Official' } : null;
    }
    case 'free': {
      const brand = BRAND_LINKS[t];
      if (brand) return { kind: 'brand', href: outHref(brand.slug, ctx.ruleId, ctx.bucket), rel: FREE_REL, sponsored: false, tag: '', label: brand.title };
      const href = FREE_SEARCH[t];
      return href ? { kind: 'free', href, rel: FREE_REL, sponsored: false, tag: 'Free link' } : null;
    }
    case 'partner': {
      if (NEVER_LINKED.includes(t) || !PLANNER_PARTNERS.includes(t)) return null;
      if (!live.has(t)) return link.fallback ? resolveLink(link.fallback, ctx) : null;
      return { kind: 'partner', href: partnerHref(t, ctx.ruleId, ctx.bucket), rel: SPONSORED_REL, sponsored: true, tag: '' , slug: t };
    }
    case 'flights': return { kind: 'flights', href: null, rel: '', sponsored: false, tag: '' }; // the flights card carries the search link
    default: return null;
  }
}

// Marks the first sponsored item in a list so the caller prints the commission line before it. Does not change the input.
export function withGroupDisclosure(items) {
  let seen = false;
  return items.map((it) => {
    if (it && it.resolved && it.resolved.sponsored && !seen) { seen = true; return { ...it, disclose: true }; }
    return it;
  });
}
