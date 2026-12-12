// Partner deep-link targets (handoff 2026-12-12, A2). A target is a full network-generated URL for one page of a
// partner, stored exactly as the owner supplied it. Never build, shorten, re-encode or edit one here, and never add a
// target the owner has not opened and confirmed (A4).
//
// /out/<slug>?target=<name> uses the target when it exists for that slug; any other case (no target, an unknown name,
// an unknown slug) returns null and the caller keeps the partner's default link. Nothing links to a target yet.
export const PARTNER_TARGETS = {
  tiqets: {
    // Owner confirmed 2026-12-12 that this lands on https://www.tiqets.com/en/things-to-do-in-paris-c66746/
    paris: 'https://tiqets.tpo.lu/K9JG3bBo',
  },
};

const NAME = /^[a-z0-9-]{1,40}$/;

/** { name, url } for a known target, else null. Own-property lookups only, so 'constructor' or '__proto__' never match. */
export function resolvePartnerTarget(slug, name) {
  if (typeof slug !== 'string' || typeof name !== 'string' || !NAME.test(name)) return null;
  if (!Object.prototype.hasOwnProperty.call(PARTNER_TARGETS, slug)) return null;
  const targets = PARTNER_TARGETS[slug];
  if (!Object.prototype.hasOwnProperty.call(targets, name)) return null;
  return { name, url: targets[name] };
}
