// Registry of country guides (G179, D-170), keyed by lowercase slug. Only guides that pass scripts/country-guide-lint.mjs belong here. A guide may omit
// sections it lists in `omitted` with a reason (publish with gaps). Every fact is {text, officialUrl, sourceUrl, asOf}.
import japan from '../../content/country_guides/guides/japan.json' with { type: 'json' };
import unitedKingdom from '../../content/country_guides/guides/united-kingdom.json' with { type: 'json' };
import france from '../../content/country_guides/guides/france.json' with { type: 'json' };
import italy from '../../content/country_guides/guides/italy.json' with { type: 'json' };
import colombia from '../../content/country_guides/guides/colombia.json' with { type: 'json' };
import greece from '../../content/country_guides/guides/greece.json' with { type: 'json' };
import costaRica from '../../content/country_guides/guides/costa-rica.json' with { type: 'json' };
import dominicanRepublic from '../../content/country_guides/guides/dominican-republic.json' with { type: 'json' };
import aruba from '../../content/country_guides/guides/aruba.json' with { type: 'json' };
import bahamas from '../../content/country_guides/guides/bahamas.json' with { type: 'json' };
import austria from '../../content/country_guides/guides/austria.json' with { type: 'json' };
import vietnam from '../../content/country_guides/guides/vietnam.json' with { type: 'json' };
import iceland from '../../content/country_guides/guides/iceland.json' with { type: 'json' };
import denmark from '../../content/country_guides/guides/denmark.json' with { type: 'json' };
import australia from '../../content/country_guides/guides/australia.json' with { type: 'json' };
import poland from '../../content/country_guides/guides/poland.json' with { type: 'json' };

// Pilot guides are "approved" (D-172). Batch 1 guides are "pending_review": linted and tested, but not served or listed until approved.
export const COUNTRY_GUIDES = { japan, 'united-kingdom': unitedKingdom, france, italy, colombia, greece, 'costa-rica': costaRica, 'dominican-republic': dominicanRepublic, aruba, bahamas, austria, vietnam, iceland, denmark, australia, poland };
