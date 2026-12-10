import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { domAnimation, LazyMotion, MotionConfig } from 'motion/react';
import { HomePage } from './components/HomePage';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PressCurtain } from './components/ds/PressCurtain';
import { PressRun } from './components/ds/PressRun';
import { normalizeSearchQuery } from './design-system/tokens';
import {
  FpsMeter,
  navigateWithTransition,
  scrollFolioTo,
  SmoothScroll,
} from './motion';
import {
  buildArticleHref,
  parseFolioLocation,
  type FolioRoute,
} from './utils/routing';
import {
  generateNoteTiltDeg,
  readStickyNotesFromStorage,
  writeStickyNotesToStorage,
  type StickyNote,
  type StickyNoteType,
} from './utils/stickyNotes';
import { restoreLivingTab } from './utils/livingTab';

const CursorAccent = lazy(() => import('./components/ds/CursorAccent'));
const EasterEggs = lazy(() => import('./components/ds/EasterEggs'));
const ShortcutOverlay = lazy(() =>
  import('./components/ds/ShortcutOverlay').then((m) => ({ default: m.ShortcutOverlay })),
);
const SearchCommand = lazy(() =>
  import('./components/ds/SearchCommand').then((m) => ({ default: m.SearchCommand })),
);

const ArticlePage = lazy(() =>
  import('./components/ArticlePage').then((m) => ({ default: m.ArticlePage })),
);
const NotebookPage = lazy(() =>
  import('./components/NotebookPage').then((m) => ({ default: m.NotebookPage })),
);
const AskPage = lazy(() =>
  import('./components/AskPage').then((m) => ({ default: m.AskPage })),
);
const ComparePage = lazy(() =>
  import('./components/ComparePage').then((m) => ({ default: m.ComparePage })),
);
const SearchResultsPage = lazy(() =>
  import('./components/SearchResultsPage').then((m) => ({ default: m.SearchResultsPage })),
);
const SpecimensPage = lazy(() =>
  import('./components/SpecimensPage').then((m) => ({ default: m.SpecimensPage })),
);
const ColophonPage = lazy(() =>
  import('./components/ColophonPage').then((m) => ({ default: m.ColophonPage })),
);

export interface CreateStickyNoteInput {
  articleTitle: string;
  articleUrl: string;
  searchTerm: string;
  quote: string;
  paragraphIndex: number;
  paragraphText: string;
  startOffset: number;
  endOffset: number;
}

function getRoutePageTitle(route: FolioRoute): string {
  switch (route.view) {
    case 'article':
      return route.searchTerm ? `${route.searchTerm} — Folio` : 'Folio';
    case 'notebook':
      return 'Notebook — Folio';
    case 'ask':
      return route.searchTerm ? `${route.searchTerm} — Ask Folio` : 'Ask — Folio';
    case 'compare':
      return 'Compare — Folio';
    case 'search':
      return route.searchTerm ? `Search: ${route.searchTerm} — Folio` : 'Search — Folio';
    case 'specimens':
      return 'Specimens — Folio';
    case 'colophon':
      return 'Colophon — Folio';
    case 'home':
    default:
      return 'Folio — Read with receipts';
  }
}

function RouteFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="min-h-screen flex flex-col items-center justify-center bg-[var(--paper)] px-6 text-[var(--ink)]"
    >
      <div className="w-full max-w-md space-y-5">
        <PressRun caption="Setting type…" />
        <div className="space-y-3">
          <div className="h-3 w-full bg-[var(--tan)]" />
          <div className="h-3 w-5/6 bg-[var(--tan)]" />
          <div className="h-3 w-3/4 bg-[var(--tan)]" />
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [route, setRoute] = useState<FolioRoute>(() => {
    const parsed = parseFolioLocation(window.location.pathname, window.location.search);
    if (parsed.canonicalRedirect) {
      window.history.replaceState(null, '', parsed.canonicalRedirect);
    }
    return parsed.route;
  });

  const [homeQuery, setHomeQuery] = useState('');
  const [lastArticleTerm, setLastArticleTerm] = useState(
    route.view === 'article' ? route.searchTerm : '',
  );
  const [commandOpen, setCommandOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [routeAnnouncement, setRouteAnnouncement] = useState('');

  const [notes, setNotes] = useState<StickyNote[]>(() =>
    readStickyNotesFromStorage(),
  );

  const updateAndPersistNotes = useCallback(
    (updater: (prev: StickyNote[]) => StickyNote[]) => {
      setNotes((prev) => {
        const next = updater(prev);
        writeStickyNotesToStorage(next);
        return next;
      });
    },
    [],
  );

  const handleCreateNote = useCallback(
    (input: CreateStickyNoteInput): StickyNote => {
      const now = Date.now();
      const id =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? `note-${crypto.randomUUID()}`
          : `note-${now}-${Math.random().toString(36).slice(2, 7)}`;

      const created: StickyNote = {
        id,
        articleTitle: input.articleTitle,
        articleUrl: input.articleUrl,
        searchTerm: input.searchTerm,
        quote: input.quote,
        paragraphIndex: input.paragraphIndex,
        paragraphText: input.paragraphText,
        startOffset: input.startOffset,
        endOffset: input.endOffset,
        body: '',
        type: 'important',
        tiltDeg: generateNoteTiltDeg(now + Math.random() * 100),
        createdAt: now,
        updatedAt: now,
      };

      updateAndPersistNotes((prev) => [...prev, created]);
      return created;
    },
    [updateAndPersistNotes],
  );

  const handleUpdateNoteBody = useCallback(
    (noteId: string, body: string) => {
      const now = Date.now();
      updateAndPersistNotes((prev) =>
        prev.map((n) => (n.id === noteId ? { ...n, body, updatedAt: now } : n)),
      );
    },
    [updateAndPersistNotes],
  );

  const handleUpdateNoteType = useCallback(
    (noteId: string, type: StickyNoteType) => {
      const now = Date.now();
      updateAndPersistNotes((prev) =>
        prev.map((n) => (n.id === noteId ? { ...n, type, updatedAt: now } : n)),
      );
    },
    [updateAndPersistNotes],
  );

  const handleUpdateNoteMeta = useCallback(
    (noteId: string, patch: { collection?: string; tags?: string[] }) => {
      const now = Date.now();
      updateAndPersistNotes((prev) =>
        prev.map((n) => (n.id === noteId ? { ...n, ...patch, updatedAt: now } : n)),
      );
    },
    [updateAndPersistNotes],
  );

  const handleDeleteNote = useCallback(
    (noteId: string) => {
      updateAndPersistNotes((prev) => prev.filter((n) => n.id !== noteId));
    },
    [updateAndPersistNotes],
  );

  const syncAfterRouteChange = useCallback((nextRoute: FolioRoute, resetScroll: boolean) => {
    const nextTitle = getRoutePageTitle(nextRoute);
    restoreLivingTab(nextTitle);
    document.title = nextTitle;
    setRouteAnnouncement(nextTitle);

    if (resetScroll && !nextRoute.focusedNoteId && !window.location.hash) {
      scrollFolioTo(0, { immediate: true });
    }

    // Move keyboard focus safely to the new route's primary H1 on next frame
    window.requestAnimationFrame(() => {
      const h1 = document.querySelector<HTMLElement>('main h1, h1');
      if (h1 && document.activeElement !== h1) {
        if (!h1.hasAttribute('tabindex')) {
          h1.setAttribute('tabindex', '-1');
        }
        h1.focus({ preventScroll: true });
      }
    });
  }, []);

  // Listen to browser back/forward navigation with lightweight fade transition
  useEffect(() => {
    const handlePopState = () => {
      const parsed = parseFolioLocation(window.location.pathname, window.location.search);
      navigateWithTransition('fade', () => {
        setRoute(parsed.route);
        if (parsed.route.view === 'article' && parsed.route.searchTerm) {
          setLastArticleTerm(parsed.route.searchTerm);
        }
      });
      syncAfterRouteChange(parsed.route, false);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [syncAfterRouteChange]);

  // Global Cmd/Ctrl+K + ? pressroom shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((v) => !v);
        return;
      }

      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);
      if (isTyping) return;

      if (e.key === '?' || (e.shiftKey && (e.key === '/' || e.code === 'Slash'))) {
        e.preventDefault();
        setShortcutsOpen((v) => !v);
      }
    };
    const onOpenShortcuts = () => setShortcutsOpen(true);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('folio:open-shortcuts', onOpenShortcuts);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('folio:open-shortcuts', onOpenShortcuts);
    };
  }, []);

  const navigateToHref = useCallback(
    (href: string) => {
      const targetUrl = new URL(href, window.location.origin);
      const parsed = parseFolioLocation(targetUrl.pathname, targetUrl.search);
      const finalHref = parsed.canonicalRedirect || `${targetUrl.pathname}${targetUrl.search}${targetUrl.hash}`;

      window.history.pushState(null, '', finalHref);
      navigateWithTransition('press', () => {
        setRoute(parsed.route);
        if (parsed.route.view === 'article' && parsed.route.searchTerm) {
          setLastArticleTerm(parsed.route.searchTerm);
        }
        if (!parsed.route.focusedNoteId && !targetUrl.hash) {
          window.scrollTo({ top: 0, behavior: 'auto' });
        }
      });
      syncAfterRouteChange(parsed.route, true);
    },
    [syncAfterRouteChange],
  );

  const navigateToArticle = useCallback(
    (rawQuery: string, noteId = '') => {
      const cleaned = normalizeSearchQuery(rawQuery);
      if (!cleaned) return;
      navigateToHref(buildArticleHref(cleaned, { noteId: noteId || undefined }));
    },
    [navigateToHref],
  );

  const navigateHome = useCallback(() => {
    setHomeQuery('');
    navigateToHref('/');
  }, [navigateToHref]);

  const navigateBackFromSubpage = useCallback(() => {
    if (lastArticleTerm) {
      navigateToArticle(lastArticleTerm);
    } else {
      navigateHome();
    }
  }, [lastArticleTerm, navigateToArticle, navigateHome]);

  let content: React.ReactNode = null;

  if (route.view === 'article' && route.searchTerm) {
    content = (
      <Suspense fallback={<RouteFallback />}>
        <ArticlePage
          searchTerm={route.searchTerm}
          initialDepth={route.depth}
          focusedNoteId={route.focusedNoteId}
          onConsumeFocusedNote={() =>
            setRoute((prev) => ({ ...prev, focusedNoteId: '' }))
          }
          notes={notes}
          onCreateNote={handleCreateNote}
          onUpdateNoteBody={handleUpdateNoteBody}
          onUpdateNoteType={handleUpdateNoteType}
          onDeleteNote={handleDeleteNote}
          onSearch={(nextTerm) => navigateToArticle(nextTerm)}
          onBack={navigateHome}
          onNavigate={navigateToHref}
          onOpenCommandPalette={() => setCommandOpen(true)}
        />
      </Suspense>
    );
  } else if (route.view === 'notebook') {
    content = (
      <Suspense fallback={<RouteFallback />}>
        <NotebookPage
          notes={notes}
          onBack={navigateBackFromSubpage}
          onOpenNoteSpot={(term, noteId) => navigateToArticle(term, noteId)}
          onDeleteNote={handleDeleteNote}
          onUpdateNoteMeta={handleUpdateNoteMeta}
          onNavigate={navigateToHref}
        />
      </Suspense>
    );
  } else if (route.view === 'ask') {
    content = (
      <Suspense fallback={<RouteFallback />}>
        <AskPage
          initialQuestion={route.searchTerm}
          initialArticle={route.compareA}
          onBack={navigateBackFromSubpage}
          onNavigate={navigateToHref}
          onOpenArticle={(title) => navigateToArticle(title)}
        />
      </Suspense>
    );
  } else if (route.view === 'compare') {
    content = (
      <Suspense fallback={<RouteFallback />}>
        <ComparePage
          initialA={route.compareA}
          initialB={route.compareB}
          onBack={navigateBackFromSubpage}
          onNavigate={navigateToHref}
          onOpenArticle={(title) => navigateToArticle(title)}
        />
      </Suspense>
    );
  } else if (route.view === 'search') {
    content = (
      <Suspense fallback={<RouteFallback />}>
        <SearchResultsPage
          initialQuery={route.searchTerm}
          onBack={navigateBackFromSubpage}
          onSearchArticle={(title) => navigateToArticle(title)}
          onNavigate={navigateToHref}
        />
      </Suspense>
    );
  } else if (route.view === 'specimens') {
    content = (
      <Suspense fallback={<RouteFallback />}>
        <SpecimensPage onBack={navigateBackFromSubpage} onNavigate={navigateToHref} />
      </Suspense>
    );
  } else if (route.view === 'colophon') {
    content = (
      <Suspense fallback={<RouteFallback />}>
        <ColophonPage onBack={navigateBackFromSubpage} onNavigate={navigateToHref} />
      </Suspense>
    );
  } else {
    content = (
      <HomePage
        query={homeQuery}
        onQueryChange={setHomeQuery}
        onSearch={(term) => navigateToArticle(term)}
        onNavigate={navigateToHref}
        onOpenCommandPalette={() => setCommandOpen(true)}
        notesCount={notes.length}
      />
    );
  }

  return (
    <LazyMotion features={domAnimation}>
      <MotionConfig reducedMotion="user">
        <ErrorBoundary>
          <SmoothScroll active={route.view === 'home' || route.view === 'specimens'} />
          <div role="status" aria-live="polite" className="sr-only">
            {routeAnnouncement}
          </div>
          {content}
          <PressCurtain />
          <FpsMeter />
          <Suspense fallback={null}>
            <CursorAccent />
            <EasterEggs />
            {commandOpen && (
              <SearchCommand
                open={commandOpen}
                onClose={() => setCommandOpen(false)}
                onNavigate={navigateToHref}
              />
            )}
            {shortcutsOpen && (
              <ShortcutOverlay open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
            )}
          </Suspense>
        </ErrorBoundary>
      </MotionConfig>
    </LazyMotion>
  );
}
