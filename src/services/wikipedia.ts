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
  type KeyFactRow,
  type WikipediaArticle,
  type WikipediaLookupOutcome,
} from '../utils/wikipediaParser';

export interface EntityPeekData {
  title: string;
  description?: string;
  extract: string;
  url: string;
  image?: { src: string; width: number; height: number; alt: string } | null;
  facts: KeyFactRow[];
  receiptCount: number;
}

export interface OnThisDayEntry {
  year: number;
  text: string;
  articleTitle: string;
  extract?: string;
  thumbnail?: string | null;
}

const ENTITY_PEEK_CLIENT_CACHE = new Map<string, EntityPeekData>();
const WIKIDATA_CLIENT_CACHE = new Map<string, KeyFactRow[]>();

export async function fetchWikipediaOpensearch(
  searchTerm: string,
  limit = 6,
  signal?: AbortSignal,
): Promise<string[]> {
  const trimmed = searchTerm.trim();
  if (!trimmed) {
    return [];
  }

  const proxyUrl = `/api/wiki/opensearch?search=${encodeURIComponent(trimmed)}&limit=${limit}`;
  const response = await fetch(proxyUrl, { signal }).catch(() =>
    fetch(buildWikipediaOpensearchUrl(trimmed, limit), { signal }),
  );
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
    const slug = encodeURIComponent(trimmed.replace(/\s+/g, '_'));
    const response = await fetch(`/api/wiki/summary/${slug}`, { signal }).catch(() =>
      fetch(buildWikipediaSummaryUrl(trimmed), { signal }),
    );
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

function buildProxyQueryUrl(directUrl: string): string {
  const qIndex = directUrl.indexOf('?');
  return qIndex >= 0 ? `/api/wiki/query${directUrl.slice(qIndex)}` : directUrl;
}

export async function fetchWikipediaOutcome(
  searchTerm: string,
  signal?: AbortSignal,
): Promise<WikipediaLookupOutcome | null> {
  const trimmed = searchTerm.trim();
  if (!trimmed) {
    return null;
  }

  const directUrl = buildWikipediaTitleUrl(trimmed);
  const directResponse = await fetch(buildProxyQueryUrl(directUrl), { signal }).catch(() =>
    fetch(directUrl, { signal }),
  );
  if (!directResponse.ok) {
    throw new Error(`Wikipedia returned ${directResponse.status}`);
  }
  const directData: unknown = await directResponse.json();
  const directOutcome = extractQueryOutcome(directData);
  if (directOutcome) {
    return directOutcome;
  }

  const searchUrl = buildWikipediaSearchUrl(trimmed, 1);
  const searchResponse = await fetch(buildProxyQueryUrl(searchUrl), { signal }).catch(() =>
    fetch(searchUrl, { signal }),
  );
  if (!searchResponse.ok) {
    throw new Error(`Wikipedia search returned ${searchResponse.status}`);
  }
  const searchData: unknown = await searchResponse.json();
  const matchedTitle = extractFirstSearchTitle(searchData);
  if (!matchedTitle) {
    return null;
  }

  const matchedUrl = buildWikipediaTitleUrl(matchedTitle);
  const matchedResponse = await fetch(buildProxyQueryUrl(matchedUrl), { signal }).catch(() =>
    fetch(matchedUrl, { signal }),
  );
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
      if (!clean) continue;
      const key = clean.toLowerCase();
      if (key === normalizedQuery || seen.has(key)) continue;
      seen.add(key);
      collected.push(clean);
      if (collected.length >= limit) break;
    }
  };

  const searchUrl = buildWikipediaSearchUrl(trimmed, limit);
  const [opensearchHits, searchRes] = await Promise.all([
    fetchWikipediaOpensearch(trimmed, 6, signal).catch(() => []),
    fetch(buildProxyQueryUrl(searchUrl), { signal })
      .catch(() => fetch(searchUrl, { signal }))
      .then(async (res) =>
        res.ok
          ? extractSearchTitlesAndSuggestion(await res.json(), limit)
          : { titles: [], suggestion: null },
      )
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
  if (collected.length < limit && trimmed.length >= 4) {
    const prefix = trimmed.slice(0, Math.max(2, Math.floor(trimmed.length / 2)));
    const prefixHits = await fetchWikipediaOpensearch(prefix, limit, signal).catch(() => []);
    pushAll(prefixHits);
  }

  return collected.slice(0, limit);
}

export async function fetchWikipediaSearchHits(
  searchTerm: string,
  limit = 12,
  signal?: AbortSignal,
): Promise<Array<{ title: string; snippet: string }>> {
  const trimmed = searchTerm.trim();
  if (!trimmed) return [];
  const params = new URLSearchParams({
    action: 'query',
    list: 'search',
    srsearch: trimmed,
    srlimit: String(limit),
    format: 'json',
    origin: '*',
  });
  const url = `/api/wiki/query?${params.toString()}`;
  const resp = await fetch(url, { signal });
  if (!resp.ok) return [];
  const data = (await resp.json()) as {
    query?: { search?: Array<{ title?: string; snippet?: string }> };
  };
  return (data.query?.search ?? [])
    .filter((h) => typeof h.title === 'string')
    .map((h) => ({
      title: h.title!,
      snippet: String(h.snippet ?? '').replace(/<[^>]+>/g, ''),
    }));
}

export async function fetchWikidataKeyFacts(
  qid: string,
  signal?: AbortSignal,
): Promise<KeyFactRow[]> {
  const clean = qid.trim().toUpperCase();
  if (!clean) return [];
  const cached = WIKIDATA_CLIENT_CACHE.get(clean);
  if (cached) return cached;

  const resp = await fetch(`/api/wikidata/${encodeURIComponent(clean)}`, { signal });
  if (!resp.ok) return [];
  const data = (await resp.json()) as { facts?: KeyFactRow[] };
  const rows = Array.isArray(data.facts) ? data.facts : [];
  WIKIDATA_CLIENT_CACHE.set(clean, rows);
  return rows;
}

export async function fetchEntityPeek(
  title: string,
  signal?: AbortSignal,
): Promise<EntityPeekData> {
  const key = title.trim().toLowerCase();
  const cached = ENTITY_PEEK_CLIENT_CACHE.get(key);
  if (cached) return cached;

  const resp = await fetch('/api/entity/peek', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title }),
    signal,
  });
  if (!resp.ok) {
    throw new Error(`Unable to peek ${title}`);
  }
  const data = (await resp.json()) as EntityPeekData;
  ENTITY_PEEK_CLIENT_CACHE.set(key, data);
  return data;
}

export async function fetchOnThisDayEntries(
  signal?: AbortSignal,
): Promise<{ date: string; items: OnThisDayEntry[] }> {
  const resp = await fetch('/api/onthisday', { signal });
  if (!resp.ok) return { date: '', items: [] };
  const data = (await resp.json()) as { date?: string; items?: OnThisDayEntry[] };
  return {
    date: data.date ?? '',
    items: Array.isArray(data.items) ? data.items : [],
  };
}
