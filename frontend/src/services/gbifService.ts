// GBIF (Global Biodiversity Information Facility) Live Taxonomy & IUCN Red List Service
// Requires NO API Key - 100% open public REST API (https://api.gbif.org/v1/)

export interface GbifSpeciesTaxonomy {
  usageKey: number;
  scientificName: string;
  canonicalName: string;
  family: string;
  order: string;
  className: string;
  taxonomicStatus: string;
  iucnCategory: string; // "Critically Endangered" | "Endangered" | "Vulnerable" | "Near Threatened" | "Least Concern"
  iucnCode: string; // "CR" | "EN" | "VU" | "NT" | "LC"
  iucnTaxonId?: string;
  isVerified: boolean;
}

const gbifCache = new Map<string, GbifSpeciesTaxonomy>();

// Clean animal common names for optimal GBIF taxonomic search
const cleanSearchTerm = (name: string): string => {
  return name
    .replace(/\(.*?\)/g, '') // remove parenthesized details
    .replace(/\b(Herd|Family|Cubs|Group|Pair|Troop|Stag|Doe|Fawn|Calf|Male|Female)\b/gi, '')
    .trim();
};

export const fetchGbifTaxonomy = async (
  speciesQuery: string
): Promise<GbifSpeciesTaxonomy | null> => {
  const cleaned = cleanSearchTerm(speciesQuery);
  const cacheKey = cleaned.toLowerCase();

  if (gbifCache.has(cacheKey)) {
    return gbifCache.get(cacheKey)!;
  }

  try {
    // 1. Query GBIF Taxonomic Backbone Match
    const matchUrl = `https://api.gbif.org/v1/species/match?name=${encodeURIComponent(cleaned)}`;
    const matchRes = await fetch(matchUrl);
    if (!matchRes.ok) return null;

    const matchData = await matchRes.json();
    if (!matchData.usageKey && !matchData.speciesKey) return null;

    const usageKey = matchData.speciesKey || matchData.usageKey;
    let iucnCategory = 'Least Concern';
    let iucnCode = 'LC';
    let iucnTaxonId: string | undefined = undefined;

    // 2. Query official IUCN Red List Category linked in GBIF
    try {
      const iucnUrl = `https://api.gbif.org/v1/species/${usageKey}/iucnRedListCategory`;
      const iucnRes = await fetch(iucnUrl);
      if (iucnRes.ok) {
        const iucnData = await iucnRes.json();
        if (iucnData.category) {
          iucnCode = iucnData.code || 'NT';
          // Format category nicely
          switch (iucnData.category.toUpperCase()) {
            case 'CRITICALLY_ENDANGERED':
              iucnCategory = 'Critically Endangered';
              iucnCode = 'CR';
              break;
            case 'ENDANGERED':
              iucnCategory = 'Endangered';
              iucnCode = 'EN';
              break;
            case 'VULNERABLE':
              iucnCategory = 'Vulnerable';
              iucnCode = 'VU';
              break;
            case 'NEAR_THREATENED':
              iucnCategory = 'Near Threatened';
              iucnCode = 'NT';
              break;
            case 'LEAST_CONCERN':
              iucnCategory = 'Least Concern';
              iucnCode = 'LC';
              break;
            default:
              iucnCategory = iucnData.category;
              iucnCode = iucnData.code || 'VU';
          }
          iucnTaxonId = iucnData.iucnTaxonID;
        }
      }
    } catch (e) {
      console.warn('GBIF IUCN category fetch error', e);
    }

    const result: GbifSpeciesTaxonomy = {
      usageKey,
      scientificName: matchData.scientificName || cleaned,
      canonicalName: matchData.canonicalName || matchData.species || cleaned,
      family: matchData.family || 'Chordata',
      order: matchData.order || 'Vertebrata',
      className: matchData.class || 'Mammalia',
      taxonomicStatus: matchData.status || 'ACCEPTED',
      iucnCategory,
      iucnCode,
      iucnTaxonId,
      isVerified: matchData.matchType === 'EXACT' || matchData.confidence > 80,
    };

    gbifCache.set(cacheKey, result);
    return result;
  } catch (err) {
    console.warn('GBIF taxonomy lookup failed', err);
    return null;
  }
};
