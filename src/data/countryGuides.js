// Registry of country guides (G179, D-170), keyed by lowercase slug. Only guides that pass scripts/country-guide-lint.mjs belong here.
// Drafts with known gaps live in content/country_guides/drafts/ and are not served. Every fact is {text, officialUrl, sourceUrl, asOf}.
import japan from '../../content/country_guides/guides/japan.json' with { type: 'json' };
import unitedKingdom from '../../content/country_guides/guides/united-kingdom.json' with { type: 'json' };

export const COUNTRY_GUIDES = { japan, 'united-kingdom': unitedKingdom };
