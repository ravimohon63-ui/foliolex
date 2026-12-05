import { useCallback, useEffect, useState } from 'react';
import { normalizeSearchQuery } from './design-system/tokens';
import { ArticlePage } from './components/ArticlePage';
import { HomePage } from './components/HomePage';
import { NotebookPage } from './components/NotebookPage';
import {
  buildArticleNoteHref,
  generateNoteTiltDeg,
  parseAppRoute,
  readStickyNotesFromStorage,
  writeStickyNotesToStorage,
  type StickyNote,
  type StickyNoteType,
} from './utils/stickyNotes';
import { buildSearchQueryString } from './utils/wikipediaParser';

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

export default function App() {
  const initialRoute = parseAppRoute(window.location.search);

  const [view, setView] = useState<'home' | 'article' | 'notebook'>(initialRoute.view);
  const [query, setQuery] = useState(initialRoute.searchTerm);
  const [activeSearchTerm, setActiveSearchTerm] = useState(initialRoute.searchTerm);
  const [focusedNoteId, setFocusedNoteId] = useState(initialRoute.focusedNoteId);
  const [lastArticleTerm, setLastArticleTerm] = useState(initialRoute.searchTerm);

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

  const handleDeleteNote = useCallback(
    (noteId: string) => {
      updateAndPersistNotes((prev) => prev.filter((n) => n.id !== noteId));
    },
    [updateAndPersistNotes],
  );

  useEffect(() => {
    const handlePopState = () => {
      const parsed = parseAppRoute(window.location.search);
      setView(parsed.view);
      setActiveSearchTerm(parsed.searchTerm);
      setQuery(parsed.searchTerm);
      setFocusedNoteId(parsed.focusedNoteId);
      if (parsed.view === 'article' && parsed.searchTerm) {
        setLastArticleTerm(parsed.searchTerm);
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigateToArticle = (rawQuery: string, noteId = '') => {
    const cleaned = normalizeSearchQuery(rawQuery);
    if (!cleaned) {
      return;
    }
    setView('article');
    setQuery(cleaned);
    setActiveSearchTerm(cleaned);
    setLastArticleTerm(cleaned);
    setFocusedNoteId(noteId);
    const nextUrl = noteId
      ? buildArticleNoteHref(cleaned, noteId)
      : `${window.location.pathname}${buildSearchQueryString(cleaned)}`;
    window.history.pushState({ view: 'article', q: cleaned, note: noteId }, '', nextUrl);
    if (!noteId) {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  };

  const navigateHome = () => {
    setView('home');
    setActiveSearchTerm('');
    setQuery('');
    setFocusedNoteId('');
    setLastArticleTerm('');
    window.history.pushState({ view: 'home' }, '', window.location.pathname);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const navigateToNotebook = () => {
    if (view === 'article' && activeSearchTerm) {
      setLastArticleTerm(activeSearchTerm);
    }
    setView('notebook');
    setFocusedNoteId('');
    window.history.pushState(
      { view: 'notebook' },
      '',
      `${window.location.pathname}?view=notebook`,
    );
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const navigateBackFromNotebook = () => {
    if (lastArticleTerm) {
      navigateToArticle(lastArticleTerm);
      return;
    }
    navigateHome();
  };

  if (view === 'notebook') {
    return (
      <NotebookPage
        notes={notes}
        onBack={navigateBackFromNotebook}
        onOpenNoteSpot={(term, noteId) => navigateToArticle(term, noteId)}
        onDeleteNote={handleDeleteNote}
      />
    );
  }

  if (view === 'article' && activeSearchTerm) {
    return (
      <ArticlePage
        searchTerm={activeSearchTerm}
        focusedNoteId={focusedNoteId}
        onConsumeFocusedNote={() => setFocusedNoteId('')}
        notes={notes}
        onCreateNote={handleCreateNote}
        onUpdateNoteBody={handleUpdateNoteBody}
        onUpdateNoteType={handleUpdateNoteType}
        onDeleteNote={handleDeleteNote}
        onSearch={(nextTerm) => navigateToArticle(nextTerm)}
        onBack={navigateHome}
        onOpenNotebook={navigateToNotebook}
      />
    );
  }

  return (
    <HomePage
      query={query}
      onQueryChange={setQuery}
      onSearch={(term) => navigateToArticle(term)}
      onOpenNotebook={navigateToNotebook}
    />
  );
}
