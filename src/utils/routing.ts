import type { DepthLevel } from './depthRewrite.ts';

export type AppView =
  | 'home'
  | 'article'
  | 'notebook'
  | 'search'
  | 'ask'
  | 'compare'
  | 'specimens'
  | 'colophon';

export interface FolioRoute {
  view: AppView;
  searchTerm: string;
  focusedNoteId: string;
  depth?: DepthLevel;
  compareA?: string;
  compareB?: string;
}

export function encodeWikiSlug(title: string): string {
  return encodeURIComponent(title.trim().replace(/\s+/g, '_'));
}

export function decodeWikiSlug(slug: string): string {
  try {
    return decodeURIComponent(slug).replace(/_/g, ' ').trim();
  } catch {
    return slug.replace(/_/g, ' ').trim();
  }
}

export function buildArticleHref(
  title: string,
  options?: { noteId?: string; depth?: DepthLevel },
): string {
  const path = `/wiki/${encodeWikiSlug(title)}`;
  const params = new URLSearchParams();
  if (options?.depth && options.depth !== 'standard') {
    params.set('depth', options.depth);
  }
  if (options?.noteId) {
    params.set('note', options.noteId);
  }
  const qs = params.toString();
  return qs ? `${path}?${qs}` : path;
}

export function buildSearchHref(query: string): string {
  const cleaned = query.trim();
  if (!cleaned) {
    return '/search';
  }
  return `/search?${new URLSearchParams({ q: cleaned }).toString()}`;
}

export function buildAskHref(query = '', scopeTitle = ''): string {
  const params = new URLSearchParams();
  if (query.trim()) {
    params.set('q', query.trim());
  }
  if (scopeTitle.trim()) {
    params.set('article', scopeTitle.trim());
  }
  const qs = params.toString();
  return qs ? `/ask?${qs}` : '/ask';
}

export function buildCompareHref(a = '', b = ''): string {
  const params = new URLSearchParams();
  if (a.trim()) {
    params.set('a', a.trim());
  }
  if (b.trim()) {
    params.set('b', b.trim());
  }
  const qs = params.toString();
  return qs ? `/compare?${qs}` : '/compare';
}

export function parseFolioLocation(pathname: string, search: string): {
  route: FolioRoute;
  canonicalRedirect: string | null;
} {
  const cleanPath = pathname.replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(search);
  const q = (params.get('q') ?? '').trim();
  const note = (params.get('note') ?? '').trim();
  const viewParam = params.get('view');
  const rawDepth = params.get('depth');
  const depth: DepthLevel | undefined =
    rawDepth === 'simple' || rawDepth === 'standard' || rawDepth === 'expert'
      ? rawDepth
      : undefined;

  // Backward-compatible redirects from legacy ?view=notebook and ?q=...
  if (cleanPath === '/' && viewParam === 'notebook') {
    return {
      route: { view: 'notebook', searchTerm: '', focusedNoteId: '' },
      canonicalRedirect: '/notebook',
    };
  }
  if (cleanPath === '/' && q) {
    const canonical = buildArticleHref(q, { noteId: note || undefined, depth });
    return {
      route: {
        view: 'article',
        searchTerm: q,
        focusedNoteId: note,
        depth,
      },
      canonicalRedirect: canonical,
    };
  }

  if (cleanPath.startsWith('/wiki/')) {
    const rawSlug = cleanPath.slice('/wiki/'.length);
    const title = decodeWikiSlug(rawSlug);
    if (title) {
      return {
        route: {
          view: 'article',
          searchTerm: title,
          focusedNoteId: note,
          depth,
        },
        canonicalRedirect: null,
      };
    }
  }

  if (cleanPath === '/notebook') {
    return {
      route: { view: 'notebook', searchTerm: '', focusedNoteId: '' },
      canonicalRedirect: null,
    };
  }

  if (cleanPath === '/specimens') {
    return {
      route: { view: 'specimens', searchTerm: '', focusedNoteId: '' },
      canonicalRedirect: null,
    };
  }

  if (cleanPath === '/colophon') {
    return {
      route: { view: 'colophon', searchTerm: '', focusedNoteId: '' },
      canonicalRedirect: null,
    };
  }

  if (cleanPath === '/search') {
    return {
      route: { view: 'search', searchTerm: q, focusedNoteId: '' },
      canonicalRedirect: null,
    };
  }

  if (cleanPath === '/ask') {
    return {
      route: {
        view: 'ask',
        searchTerm: q,
        focusedNoteId: '',
        compareA: (params.get('article') ?? '').trim() || undefined,
      },
      canonicalRedirect: null,
    };
  }

  if (cleanPath === '/compare') {
    return {
      route: {
        view: 'compare',
        searchTerm: '',
        focusedNoteId: '',
        compareA: (params.get('a') ?? '').trim() || undefined,
        compareB: (params.get('b') ?? '').trim() || undefined,
      },
      canonicalRedirect: null,
    };
  }

  return {
    route: { view: 'home', searchTerm: '', focusedNoteId: '' },
    canonicalRedirect: null,
  };
}
