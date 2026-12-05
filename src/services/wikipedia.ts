import {
  buildWikipediaOpensearchUrl,
  buildWikipediaSearchUrl,
  buildWikipediaSummaryUrl,
  buildWikipediaTitleUrl,
  extractFirstSearchTitle,
  extractQueryOutcome,
  extractSearchTitlesAndSuggestion,
  extractSummaryOutcome,
  parseWikipediaOpensearchResponse,
  type WikipediaArticle,
  type WikipediaLookupOutcome,
} from '../utils/wikipediaParser';

export async function fetchWikipediaOpensearch(
  searchTerm: string,
  limit = 6,
  signal?: AbortSignal,
): Promise<string[]> {
  const trimmed = searchTerm.trim();
  if (!trimmed) {
    return [];
  }

  const response = await fetch(buildWikipediaOpensearchUrl(trimmed, limit), { signal });
  if (!response.ok) {
    throw new Error(`Wikipedia opensearch returned ${response.status}`);
  }
  const data: unknown = await response.json();
  return parseWikipediaOpensearchResponse(data, limit);
}

export async function fetchWikipediaSummaryOutcome(
  searchTerm: string,
  signal?: AbortSignal,
): Promise<WikipediaLookupOutcome | null> {
  const trimmed = searchTerm.trim();
  if (!trimmed) {
    return null;
  }

  try {
    const response = await fetch(buildWikipediaSummaryUrl(trimmed), { signal });
    if (!response.ok) {
      return null;
    }
    const data: unknown = await response.json();
    return extractSummaryOutcome(data);
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    return null;
  }
}

export async function fetchWikipediaSummary(
  searchTerm: string,
  signal?: AbortSignal,
): Promise<WikipediaArticle | null> {
  const outcome = await fetchWikipediaSummaryOutcome(searchTerm, signal);
  return outcome && outcome.kind === 'article' ? outcome.article : null;
}

export async function fetchWikipediaOutcome(
  searchTerm: string,
  signal?: AbortSignal,
): Promise<WikipediaLookupOutcome | null> {
  const trimmed = searchTerm.trim();
  if (!trimmed) {
    return null;
  }

  // First try direct title lookup with redirects enabled
  const directResponse = await fetch(buildWikipediaTitleUrl(trimmed), { signal });
  if (!directResponse.ok) {
    throw new Error(`Wikipedia returned ${directResponse.status}`);
  }
  const directData: unknown = await directResponse.json();
  const directOutcome = extractQueryOutcome(directData);
  if (directOutcome) {
    return directOutcome;
  }

  // Fall back to full-text Wikipedia search to resolve close matches
  const searchResponse = await fetch(buildWikipediaSearchUrl(trimmed, 1), { signal });
  if (!searchResponse.ok) {
    throw new Error(`Wikipedia search returned ${searchResponse.status}`);
  }
  const searchData: unknown = await searchResponse.json();
  const matchedTitle = extractFirstSearchTitle(searchData);
  if (!matchedTitle) {
    return null;
  }

  const matchedResponse = await fetch(buildWikipediaTitleUrl(matchedTitle), { signal });
  if (!matchedResponse.ok) {
    throw new Error(`Wikipedia returned ${matchedResponse.status}`);
  }
  const matchedData: unknown = await matchedResponse.json();
  return extractQueryOutcome(matchedData);
}

export async function fetchWikipediaArticle(
  searchTerm: string,
  signal?: AbortSignal,
): Promise<WikipediaArticle | null> {
  const outcome = await fetchWikipediaOutcome(searchTerm, signal);
  return outcome && outcome.kind === 'article' ? outcome.article : null;
}

export async function fetchWikipediaSimilarTitles(
  searchTerm: string,
  limit = 3,
  signal?: AbortSignal,
): Promise<string[]> {
  const trimmed = searchTerm.trim();
  if (!trimmed) {
    return [];
  }

  const collected: string[] = [];
  const seen = new Set<string>();
  const normalizedQuery = trimmed.toLowerCase();

  const pushAll = (items: string[]) => {
    for (const item of items) {
      const clean = item.trim();
      if (!clean) {
        continue;
      }
      const key = clean.toLowerCase();
      if (key === normalizedQuery || seen.has(key)) {
        continue;
      }
      seen.add(key);
      collected.push(clean);
      if (collected.length >= limit) {
        break;
      }
    }
  };

  const [opensearchHits, searchRes] = await Promise.all([
    fetchWikipediaOpensearch(trimmed, 6, signal).catch(() => []),
    fetch(buildWikipediaSearchUrl(trimmed, limit), { signal })
      .then(async (res) => (res.ok ? extractSearchTitlesAndSuggestion(await res.json(), limit) : { titles: [], suggestion: null }))
      .catch(() => ({ titles: [], suggestion: null })),
  ]);

  pushAll(opensearchHits);
  if (collected.length < limit) {
    pushAll(searchRes.titles);
  }

  if (collected.length < limit && searchRes.suggestion) {
    const sugHits = await fetchWikipediaOpensearch(searchRes.suggestion, limit, signal).catch(
      () => [],
    );
    pushAll(sugHits);
  }

  // Fallback to shorter prefix if the query had no direct hits (e.g. heavy typo at end)
  if (collected.length < limit && trimmed.length >= 4) {
    const prefix = trimmed.slice(0, Math.max(2, Math.floor(trimmed.length / 2)));
    const prefixHits = await fetchWikipediaOpensearch(prefix, limit, signal).catch(() => []);
    pushAll(prefixHits);
  }

  return collected.slice(0, limit);
}
