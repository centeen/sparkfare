// Registry of country guides (G179, D-170). One entry per country, keyed by lowercase slug (for example "japan").
// Stage 1 ships it empty on purpose: real guides arrive in Stage 2 (pilot) and Stage 3, each one a JSON file under
// content/country_guides/guides/ imported here. Every fact is {text, officialUrl, sourceUrl, asOf}; see src/countryGuides.js.
export const COUNTRY_GUIDES = {};
