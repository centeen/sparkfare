// Planner link mapping (Addendum T, T3.1; ROADMAP step 218; section 8.1). Pure and zero-import: it runs in the Worker (tests) and, through
// scripts/sync-plan-links.js, in the browser (planner/plan-links.js). Edit this file, then run `node scripts/sync-plan-links.js`.
//
// Every step link and kit tile resolves to one of four things, never a guess:
//   official  a government or carrier page (https), shown with an "Official" tag;
//   free      a plain search page with no relationship behind it (Q6 (b): generic wording, no brand named), shown as "Free link";
//   partner   a Sparkfare partner, only when that slug is LIVE (the caller passes the live set from GET /api/partners), through
//             /out/<slug>?src=planner&rule=<step id>&bucket=<bucket>, marked sponsored, with the commission line before the first one in a group;
//   none      nothing to link (a partner that is not live, a city page not built yet): the step still shows, without a button.
// Brands with no affiliate relationship are not named or linked, with one owner-approved exception: SITE_LINKS (Rover, TrustedHousesitters), plain links.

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

// Plain links to a company's own front page, no relationship behind them (owner decision 2026-12-10: the pet-sitter and house-sitter
// steps go straight to Rover and TrustedHousesitters). No tracking, no tag, no commission; shown as "Their site", never as sponsored.
// The target keys keep their old 'search:' names so every step and tile that pointed at the old search still resolves.
export const SITE_LINKS = {
  'search:pet-sitters': 'https://www.rover.com',
  'search:house-sitters': 'https://www.trustedhousesitters.com',
};

// Choosing one of these answers also opens the matching site in a new tab (owner request 2026-12-10): "A new sitter" for the pet,
// "A house-sitter stays" for the house. The answer is saved as usual; the tab is a convenience, not a requirement.
export const CHOOSE_OPENS = { 'pet.paid': 'search:pet-sitters', 'house.paid': 'search:house-sitters' };
export function chooseOpensUrl(id, key) {
  const t = CHOOSE_OPENS[String(id) + '.' + String(key)];
  return t ? SITE_LINKS[t] : null;
}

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
  housesitter: { type: 'free', target: 'search:house-sitters' },
  housecheck: { type: 'free', target: 'search:house-check-services' },
  holdmail: { type: 'official', target: 'https://www.usps.com/manage/hold-mail.htm' },
  mailbox: { type: 'partner', target: 'us-global-mail' },
  delay: { type: 'partner', target: 'airhelp' },
};

export function partnerHref(slug, ruleId, bucket) {
  if (!PLANNER_PARTNERS.includes(slug)) return null;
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
      if (SITE_LINKS[t]) return { kind: 'site', href: SITE_LINKS[t], rel: FREE_REL, sponsored: false, tag: 'Their site' };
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
