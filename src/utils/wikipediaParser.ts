import type { SentenceReceipt } from './sourceReceipts.ts';

export interface ArticleBlock {
  type: 'heading' | 'paragraph';
  level?: 2 | 3 | 4;
  text: string;
  sentences?: SentenceReceipt[];
}

export interface ArticleFigure {
  src: string;
  originalSrc: string;
  alt: string;
  caption: string;
  attribution?: string;
  width: number;
  height: number;
  sectionTitle?: string;
}

const FALLBACK_IMAGE_TEXT_RE =
  /^(?:article\s+illustration|q\d+\s*pic|illustration|image|picture|photo|photograph|portrait|diagram|figure|map|thumbnail|thumb|placeholder|no\s+image(?:\s+available)?|image\s+unavailable|alt\s+text|alt|refer\s+to\s+caption|file:.+|commons\s+image|wikimedia\s+image|[\w\s().-]+\.(?:jpe?g|png|gif|svg|webp|tiff?))\.?$/i;

export function isFallbackImageText(text: string | null | undefined): boolean {
  const cleaned = (text ?? '').replace(/\s+/g, ' ').trim();
  if (!cleaned) {
    return true;
  }
  return FALLBACK_IMAGE_TEXT_RE.test(cleaned);
}

export function isValidFigurePlate(
  figure: ArticleFigure | null | undefined,
  requireRealCaption = true,
): boolean {
  if (!figure || !figure.src || !figure.src.trim()) {
    return false;
  }
  const caption = (figure.caption ?? '').replace(/\s+/g, ' ').trim();
  const alt = (figure.alt ?? '').replace(/\s+/g, ' ').trim();

  if (requireRealCaption) {
    if (caption.length < 12 || isFallbackImageText(caption)) {
      return false;
    }
    if (alt && isFallbackImageText(alt) && !/^refer\s+to\s+caption$/i.test(alt)) {
      return false;
    }
    return true;
  }

  return caption.length > 0 && !isFallbackImageText(caption);
}

export interface KeyFactRow {
  propertyId: string;
  label: string;
  value: string;
}

export interface TimelineEvent {
  id: string;
  year: number;
  dateLabel: string;
  text: string;
  paragraphIndex: number;
}

export interface WikipediaArticle {
  pageId: number;
  title: string;
  url: string;
  description?: string;
  wikidataId?: string;
  leadImage?: ArticleFigure | null;
  figures?: ArticleFigure[];
  blocks: ArticleBlock[];
}

export interface DisambiguationOption {
  title: string;
  description?: string;
}

export type WikipediaLookupOutcome =
  | {
      kind: 'article';
      article: WikipediaArticle;
    }
  | {
      kind: 'disambiguation';
      pageId: number;
      title: string;
      url: string;
    };

const BACK_MATTER_HEADINGS = new Set([
  'see also',
  'references',
  'citations',
  'explanatory footnotes',
  'general and cited references',
  'further reading',
  'external links',
  'notes',
  'gallery',
  'bibliography',
  'sources',
  'works cited',
  'footnotes',
]);

export function buildWikipediaTitleUrl(searchTerm: string): string {
  const params = new URLSearchParams({
    action: 'query',
    titles: searchTerm.trim(),
    redirects: '1',
    prop: 'extracts|info|pageprops|pageimages|description',
    inprop: 'url',
    piprop: 'thumbnail|original',
    pithumbsize: '900',
    explaintext: '1',
    exsectionformat: 'wiki',
    format: 'json',
    origin: '*',
  });
  return `https://en.wikipedia.org/w/api.php?${params.toString()}`;
}

export function buildWikipediaSearchUrl(searchTerm: string, limit = 1): string {
  const params = new URLSearchParams({
    action: 'query',
    list: 'search',
    srsearch: searchTerm.trim(),
    srlimit: String(limit),
    srinfo: 'suggestion',
    format: 'json',
    origin: '*',
  });
  return `https://en.wikipedia.org/w/api.php?${params.toString()}`;
}

export function buildWikipediaOpensearchUrl(searchTerm: string, limit = 6): string {
  const params = new URLSearchParams({
    action: 'opensearch',
    search: searchTerm.trim(),
    limit: String(Math.min(Math.max(limit, 1), 10)),
    namespace: '0',
    redirects: 'resolve',
    format: 'json',
    origin: '*',
  });
  return `https://en.wikipedia.org/w/api.php?${params.toString()}`;
}

export function buildWikipediaSummaryUrl(searchTerm: string): string {
  const slug = encodeURIComponent(searchTerm.trim().replace(/\s+/g, '_'));
  return `https://en.wikipedia.org/api/rest_v1/page/summary/${slug}`;
}

export function buildFallbackWikipediaUrl(title: string): string {
  const slug = encodeURIComponent(title.trim().replace(/\s+/g, '_'));
  return `https://en.wikipedia.org/wiki/${slug}`;
}

export function parseWikipediaExtract(extract: string): ArticleBlock[] {
  if (!extract || typeof extract !== 'string') {
    return [];
  }

  const lines = extract.split('\n');
  const rawBlocks: ArticleBlock[] = [];
  let skipDepth: number | null = null;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      continue;
    }

    const headingMatch = line.match(/^(=+)\s*(.+?)\s*\1$/);
    if (headingMatch) {
      const equalsCount = headingMatch[1].length;
      const headingText = headingMatch[2].trim();
      const normalizedHeading = headingText.toLowerCase();

      if (skipDepth !== null && equalsCount <= skipDepth) {
        skipDepth = null;
      }

      if (skipDepth !== null) {
        continue;
      }

      if (BACK_MATTER_HEADINGS.has(normalizedHeading)) {
        skipDepth = equalsCount;
        continue;
      }

      if (!headingText) {
        continue;
      }

      const clampedLevel = Math.min(Math.max(equalsCount, 2), 4) as 2 | 3 | 4;
      rawBlocks.push({
        type: 'heading',
        level: clampedLevel,
        text: headingText,
      });
      continue;
    }

    if (skipDepth !== null) {
      continue;
    }

    const cleanedLine = line
      .replace(/\[(?:\d+|[a-z]|note \d+|citation needed|clarification needed)\]/gi, '')
      .replace(/\s+\)/g, ')')
      .replace(/\(\s+/g, '(')
      .replace(/\s+([.,;:!?])/g, '$1')
      .replace(/\s{2,}/g, ' ')
      .trim();

    if (!cleanedLine) {
      continue;
    }

    if (/^[.,;:!?]+$/.test(cleanedLine)) {
      const prev = rawBlocks[rawBlocks.length - 1];
      if (prev && prev.type === 'paragraph' && !prev.text.endsWith(cleanedLine)) {
        prev.text = `${prev.text}${cleanedLine}`;
      }
      continue;
    }

    rawBlocks.push({
      type: 'paragraph',
      text: cleanedLine,
    });
  }

  const pruned: ArticleBlock[] = [];
  for (let i = 0; i < rawBlocks.length; i += 1) {
    const current = rawBlocks[i];
    if (current.type === 'paragraph') {
      pruned.push(current);
      continue;
    }

    let hasParagraphInSection = false;
    const currentLevel = current.level ?? 2;
    for (let j = i + 1; j < rawBlocks.length; j += 1) {
      const next = rawBlocks[j];
      if (next.type === 'paragraph') {
        hasParagraphInSection = true;
        break;
      }
      if ((next.level ?? 2) <= currentLevel) {
        break;
      }
    }

    if (hasParagraphInSection) {
      pruned.push(current);
    }
  }

  return pruned;
}

interface RawWikiPage {
  pageid?: number;
  title?: string;
  extract?: string;
  fullurl?: string;
  description?: string;
  missing?: string | boolean;
  thumbnail?: { source?: string; width?: number; height?: number };
  original?: { source?: string; width?: number; height?: number };
  pageprops?: {
    disambiguation?: string;
    wikibase_item?: string;
  };
}

export function extractQueryOutcome(data: unknown): WikipediaLookupOutcome | null {
  if (!data || typeof data !== 'object') {
    return null;
  }

  const query = (data as { query?: { pages?: Record<string, RawWikiPage> } }).query;
  const pages = query?.pages;
  if (!pages || typeof pages !== 'object') {
    return null;
  }

  const pageList = Object.values(pages);
  if (pageList.length === 0) {
    return null;
  }

  const page = pageList[0];
  if (!page || page.missing !== undefined || !page.pageid || page.pageid < 0 || !page.title) {
    return null;
  }

  const url = page.fullurl || buildFallbackWikipediaUrl(page.title);
  if (page.pageprops && 'disambiguation' in page.pageprops) {
    return {
      kind: 'disambiguation',
      pageId: page.pageid,
      title: page.title,
      url,
    };
  }

  const blocks = parseWikipediaExtract(page.extract ?? '');
  if (blocks.length === 0) {
    return null;
  }

  const thumb = page.thumbnail;
  const rawDescription = (page.description ?? '').replace(/\s+/g, ' ').trim();
  const leadImage: ArticleFigure | null =
    thumb?.source && thumb.width && thumb.height && rawDescription.length >= 12 && !isFallbackImageText(rawDescription)
      ? {
          src: thumb.source,
          originalSrc: page.original?.source || thumb.source,
          alt: rawDescription,
          caption: rawDescription,
          attribution: 'Wikimedia Commons · CC BY-SA',
          width: thumb.width,
          height: thumb.height,
        }
      : null;

  return {
    kind: 'article',
    article: {
      pageId: page.pageid,
      title: page.title,
      url,
      description: page.description,
      wikidataId: page.pageprops?.wikibase_item,
      leadImage,
      blocks,
    },
  };
}

export function extractPageFromQueryResponse(data: unknown): WikipediaArticle | null {
  const outcome = extractQueryOutcome(data);
  return outcome && outcome.kind === 'article' ? outcome.article : null;
}

interface RawRestSummary {
  type?: string;
  title?: string;
  pageid?: number;
  extract?: string;
  description?: string;
  wikibase_item?: string;
  thumbnail?: { source?: string; width?: number; height?: number };
  originalimage?: { source?: string; width?: number; height?: number };
  content_urls?: {
    desktop?: {
      page?: string;
    };
  };
}

export function extractSummaryOutcome(data: unknown): WikipediaLookupOutcome | null {
  if (!data || typeof data !== 'object') {
    return null;
  }

  const summary = data as RawRestSummary;
  if (!summary.pageid || summary.pageid < 0 || !summary.title) {
    return null;
  }

  const url = summary.content_urls?.desktop?.page || buildFallbackWikipediaUrl(summary.title);
  if (summary.type === 'disambiguation') {
    return {
      kind: 'disambiguation',
      pageId: summary.pageid,
      title: summary.title,
      url,
    };
  }

  if (typeof summary.extract !== 'string' || !summary.extract.trim()) {
    return null;
  }

  const thumb = summary.thumbnail;
  const rawDescription = (summary.description ?? '').replace(/\s+/g, ' ').trim();
  const leadImage: ArticleFigure | null =
    thumb?.source && thumb.width && thumb.height && rawDescription.length >= 12 && !isFallbackImageText(rawDescription)
      ? {
          src: thumb.source,
          originalSrc: summary.originalimage?.source || thumb.source,
          alt: rawDescription,
          caption: rawDescription,
          attribution: 'Wikimedia Commons · CC BY-SA',
          width: thumb.width,
          height: thumb.height,
        }
      : null;

  return {
    kind: 'article',
    article: {
      pageId: summary.pageid,
      title: summary.title,
      url,
      description: summary.description,
      wikidataId: summary.wikibase_item,
      leadImage,
      blocks: [
        {
          type: 'paragraph',
          text: summary.extract.trim(),
        },
      ],
    },
  };
}

export function extractSummaryFromRestResponse(data: unknown): WikipediaArticle | null {
  const outcome = extractSummaryOutcome(data);
  return outcome && outcome.kind === 'article' ? outcome.article : null;
}

export function parseWikipediaOpensearchResponse(data: unknown, limit = 6): string[] {
  if (!Array.isArray(data) || data.length < 2 || !Array.isArray(data[1])) {
    return [];
  }

  const seen = new Set<string>();
  const titles: string[] = [];
  for (const item of data[1]) {
    if (typeof item !== 'string') {
      continue;
    }
    const cleaned = item.trim();
    if (!cleaned) {
      continue;
    }
    const key = cleaned.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      titles.push(cleaned);
    }
    if (titles.length >= limit) {
      break;
    }
  }
  return titles;
}

export function extractSearchTitlesAndSuggestion(data: unknown, limit = 3): {
  titles: string[];
  suggestion: string | null;
} {
  if (!data || typeof data !== 'object') {
    return { titles: [], suggestion: null };
  }

  const query = (data as {
    query?: {
      search?: Array<{ title?: string }>;
      searchinfo?: { suggestion?: string };
    };
  }).query;

  const titles: string[] = [];
  const seen = new Set<string>();
  if (Array.isArray(query?.search)) {
    for (const hit of query.search) {
      const title = typeof hit?.title === 'string' ? hit.title.trim() : '';
      if (!title) {
        continue;
      }
      const key = title.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        titles.push(title);
      }
      if (titles.length >= limit) {
        break;
      }
    }
  }

  const rawSuggestion = query?.searchinfo?.suggestion;
  const suggestion =
    typeof rawSuggestion === 'string' && rawSuggestion.trim()
      ? rawSuggestion.trim()
      : null;

  return { titles, suggestion };
}

export function extractFirstSearchTitle(data: unknown): string | null {
  if (!data || typeof data !== 'object') {
    return null;
  }

  const results = (data as { query?: { search?: Array<{ title?: string }> } }).query?.search;
  if (!Array.isArray(results) || results.length === 0) {
    return null;
  }

  const firstTitle = results[0]?.title;
  return typeof firstTitle === 'string' && firstTitle.trim().length > 0 ? firstTitle.trim() : null;
}

export function parseQueryFromSearchParams(search: string): string {
  const params = new URLSearchParams(search);
  return (params.get('q') ?? '').trim();
}

export function buildSearchQueryString(term: string): string {
  const trimmed = term.trim();
  if (!trimmed) {
    return '';
  }
  const params = new URLSearchParams({ q: trimmed });
  return `?${params.toString()}`;
}
