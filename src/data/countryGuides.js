// Registry of country guides (G179, D-170), keyed by lowercase slug. Only guides that pass scripts/country-guide-lint.mjs belong here. A guide may omit
// sections it lists in `omitted` with a reason (publish with gaps). Every fact is {text, officialUrl, sourceUrl, asOf}.
import japan from '../../content/country_guides/guides/japan.json' with { type: 'json' };
import unitedKingdom from '../../content/country_guides/guides/united-kingdom.json' with { type: 'json' };
import france from '../../content/country_guides/guides/france.json' with { type: 'json' };
import italy from '../../content/country_guides/guides/italy.json' with { type: 'json' };
import colombia from '../../content/country_guides/guides/colombia.json' with { type: 'json' };

export const COUNTRY_GUIDES = { japan, 'united-kingdom': unitedKingdom, france, italy, colombia };
