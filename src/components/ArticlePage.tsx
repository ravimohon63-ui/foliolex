import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { ArrowLeft } from 'lucide-react';
import type { CreateStickyNoteInput } from '../App';
import {
  DepthRewriteApiError,
  isRateLimitStatusOrMessage,
  requestArticleDepthRewrite,
} from '../services/articleDepth';
import {
  fetchWikipediaOutcome,
  fetchWikipediaSimilarTitles,
  fetchWikipediaSummaryOutcome,
} from '../services/wikipedia';
import {
  fetchWikipediaDisambiguationOptions,
  fetchWikipediaReceipts,
} from '../services/wikipediaCitations';
import { groupArticleIntoSections } from '../utils/articleSections';
import {
  buildTitleDepthCacheKey,
  parseCachedDepthEntry,
  splitBlocksIntoWordChunks,
  type CachedDepthEntry,
  type DepthLevel,
} from '../utils/depthRewrite';
import { extractSourceDisagreements } from '../utils/sourceDisagreements';
import {
  findDisagreementForRefs,
  type ArticleReference,
  type SourceDisagreement,
} from '../utils/sourceReceipts';
import {
  computeNonOverlappingNotePositions,
  getParagraphPlainText,
  resolveParagraphHighlightRanges,
  splitSentenceWithNoteHighlights,
  type StickyNote,
  type StickyNoteType,
} from '../utils/stickyNotes';
import type {
  ArticleBlock,
  DisambiguationOption,
  WikipediaArticle,
} from '../utils/wikipediaParser';
import { ArticleSectionsNav } from './ds/ArticleSectionsNav';
import { DepthJugControl } from './ds/DepthJugControl';
import { Headline } from './ds/Headline';
import { PillButton } from './ds/PillButton';
import { ReadingProgressBar } from './ds/ReadingProgressBar';
import { SearchBar } from './ds/SearchBar';
import { SourceReceiptPanel } from './ds/SourceReceiptPanel';
import { StickyNoteCard } from './ds/StickyNoteCard';
import { StickyNotesDrawer } from './ds/StickyNotesDrawer';

interface ArticlePageProps {
  searchTerm: string;
  focusedNoteId?: string;
  onConsumeFocusedNote?: () => void;
  notes: readonly StickyNote[];
  onCreateNote: (input: CreateStickyNoteInput) => StickyNote;
  onUpdateNoteBody: (noteId: string, body: string) => void;
  onUpdateNoteType: (noteId: string, type: StickyNoteType) => void;
  onDeleteNote: (noteId: string) => void;
  onSearch: (nextTerm: string) => void;
  onBack: () => void;
  onOpenNotebook: () => void;
}

interface PendingPinSelection {
  quote: string;
  paragraphIndex: number;
  paragraphText: string;
  startOffset: number;
  endOffset: number;
  left: number;
  top: number;
}

interface ActiveReceipt {
  key: string;
  sentenceText: string;
  refIds: string[];
}

interface FailedRewriteAction {
  kind: 'depth' | 'continue';
  level: Exclude<DepthLevel, 'standard'>;
}

interface DisambiguationData {
  title: string;
  url: string;
  options: DisambiguationOption[];
}

type FetchStatus = 'loading' | 'success' | 'disambiguation' | 'not-found' | 'error';

const RATE_LIMIT_RETRY_DELAYS_SEC = [2, 4, 8] as const;

function readLocalDepthCache(title: string, level: DepthLevel): CachedDepthEntry | null {
  try {
    const raw = window.localStorage.getItem(buildTitleDepthCacheKey(title, level));
    return parseCachedDepthEntry(raw);
  } catch {
    return null;
  }
}

function writeLocalDepthCache(
  title: string,
  level: DepthLevel,
  entry: CachedDepthEntry,
): void {
  try {
    window.localStorage.setItem(
      buildTitleDepthCacheKey(title, level),
      JSON.stringify(entry),
    );
  } catch {
    // Ignore storage quota or private-mode restriction
  }
}

async function abortableSleep(ms: number, signal: AbortSignal): Promise<void> {
  if (signal.aborted) {
    throw new DOMException('Aborted', 'AbortError');
  }
  await new Promise<void>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      window.clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

export function ArticlePage({
  searchTerm,
  focusedNoteId = '',
  onConsumeFocusedNote,
  notes,
  onCreateNote,
  onUpdateNoteBody,
  onUpdateNoteType,
  onDeleteNote,
  onSearch,
  onBack,
  onOpenNotebook,
}: ArticlePageProps) {
  const [draftQuery, setDraftQuery] = useState(searchTerm);
  const [article, setArticle] = useState<WikipediaArticle | null>(null);
  const [disambiguation, setDisambiguation] = useState<DisambiguationData | null>(null);
  const [suggestedTitles, setSuggestedTitles] = useState<string[]>([]);
  const [displayedBlocks, setDisplayedBlocks] = useState<ArticleBlock[]>([]);
  const [isLoadingBody, setIsLoadingBody] = useState(false);
  const [referencesById, setReferencesById] = useState<Record<string, ArticleReference>>({});
  const [disagreements, setDisagreements] = useState<SourceDisagreement[]>([]);
  const [activeReceipt, setActiveReceipt] = useState<ActiveReceipt | null>(null);
  const [status, setStatus] = useState<FetchStatus>('loading');
  const [reloadToken, setReloadToken] = useState(0);

  const [visualDepth, setVisualDepth] = useState<DepthLevel>('standard');
  const [committedDepth, setCommittedDepth] = useState<DepthLevel>('standard');
  const [chunksCompleted, setChunksCompleted] = useState(0);
  const [totalChunks, setTotalChunks] = useState(0);
  const [isRewriting, setIsRewriting] = useState(false);
  const [depthStatusMessage, setDepthStatusMessage] = useState<string | null>(null);
  const [failedRewrite, setFailedRewrite] = useState<FailedRewriteAction | null>(null);

  const [notesVisible, setNotesVisible] = useState(true);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isDesktopMargin, setIsDesktopMargin] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(min-width: 1100px)').matches
      : true,
  );
  const [pendingPin, setPendingPin] = useState<PendingPinSelection | null>(null);
  const [highlightedNoteId, setHighlightedNoteId] = useState<string | null>(null);
  const [highlightedAnchorId, setHighlightedAnchorId] = useState<string | null>(null);
  const [autoFocusNoteId, setAutoFocusNoteId] = useState<string | null>(null);
  const [marginNotePositions, setMarginNotePositions] = useState<Record<string, number>>({});

  const isRewritingRef = useRef(false);
  const rewriteAbortRef = useRef<AbortController | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const articleLayoutRef = useRef<HTMLDivElement | null>(null);
  const articleBodyRef = useRef<HTMLDivElement | null>(null);
  const noteCardElsRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const paragraphTextsByIndexRef = useRef<Map<number, string>>(new Map());
  const highlightTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setDraftQuery(searchTerm);
  }, [searchTerm]);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) {
      return;
    }
    const mq = window.matchMedia('(min-width: 1100px)');
    const sync = () => setIsDesktopMargin(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    const trimmed = searchTerm.trim();
    rewriteAbortRef.current?.abort();
    rewriteAbortRef.current = null;
    isRewritingRef.current = false;
    setIsRewriting(false);
    setDepthStatusMessage(null);
    setFailedRewrite(null);
    setVisualDepth('standard');
    setCommittedDepth('standard');
    setChunksCompleted(0);
    setTotalChunks(0);
    setActiveReceipt(null);
    setDisagreements([]);
    setReferencesById({});
    setDisambiguation(null);
    setSuggestedTitles([]);
    setIsLoadingBody(false);
    setPendingPin(null);
    setIsDrawerOpen(false);
    setAutoFocusNoteId(null);
    setNotesVisible(true);

    if (!trimmed) {
      setArticle(null);
      setDisplayedBlocks([]);
      setStatus('not-found');
      return;
    }

    const controller = new AbortController();
    setStatus('loading');
    setArticle(null);
    setDisplayedBlocks([]);

    const handleDisambiguationOutcome = async (
      pageId: number,
      title: string,
      url: string,
    ): Promise<boolean> => {
      const options = await fetchWikipediaDisambiguationOptions(pageId, controller.signal);
      if (controller.signal.aborted) {
        return true;
      }
      if (options.length > 0) {
        setArticle(null);
        setDisplayedBlocks([]);
        setIsLoadingBody(false);
        setDisambiguation({ title, url, options });
        setStatus('disambiguation');
        return true;
      }
      return false;
    };

    const hydrateArticleBody = async (baseArticle: WikipediaArticle) => {
      const receiptResult = await fetchWikipediaReceipts(
        baseArticle.pageId,
        controller.signal,
      ).catch(() => null);

      if (controller.signal.aborted) {
        return;
      }

      let resolvedArticle: WikipediaArticle = baseArticle;
      let resolvedRefs = receiptResult?.referencesById ?? {};

      if (receiptResult && receiptResult.blocks.length > 0) {
        resolvedArticle = {
          ...baseArticle,
          blocks: receiptResult.blocks,
        };
      } else {
        const fallbackOutcome = await fetchWikipediaOutcome(
          baseArticle.title,
          controller.signal,
        );
        if (controller.signal.aborted) {
          return;
        }
        if (fallbackOutcome?.kind === 'disambiguation') {
          const handled = await handleDisambiguationOutcome(
            fallbackOutcome.pageId,
            fallbackOutcome.title,
            fallbackOutcome.url,
          );
          if (handled) {
            return;
          }
        }
        if (fallbackOutcome?.kind === 'article') {
          resolvedArticle = fallbackOutcome.article;
        }
        resolvedRefs = {};
      }

      const detectedConflicts = extractSourceDisagreements(
        resolvedArticle.blocks,
        Object.values(resolvedRefs),
      );

      setReferencesById(resolvedRefs);
      setDisagreements(detectedConflicts);
      setArticle(resolvedArticle);
      setDisplayedBlocks(resolvedArticle.blocks);
      setIsLoadingBody(false);
    };

    const loadArticle = async () => {
      // Stage 1: Fetch lightweight Wikipedia summary first (follows redirects automatically)
      const summaryOutcome = await fetchWikipediaSummaryOutcome(trimmed, controller.signal);
      if (controller.signal.aborted) {
        return;
      }

      if (summaryOutcome?.kind === 'disambiguation') {
        const handled = await handleDisambiguationOutcome(
          summaryOutcome.pageId,
          summaryOutcome.title,
          summaryOutcome.url,
        );
        if (handled) {
          return;
        }
      }

      if (summaryOutcome?.kind === 'article') {
        setArticle(summaryOutcome.article);
        setDisplayedBlocks(summaryOutcome.article.blocks);
        setIsLoadingBody(true);
        setStatus('success');
        await hydrateArticleBody(summaryOutcome.article);
        return;
      }

      // Stage 2: Query full MediaWiki API (follows redirects & detects disambiguation)
      const queryOutcome = await fetchWikipediaOutcome(trimmed, controller.signal);
      if (controller.signal.aborted) {
        return;
      }

      if (queryOutcome?.kind === 'disambiguation') {
        const handled = await handleDisambiguationOutcome(
          queryOutcome.pageId,
          queryOutcome.title,
          queryOutcome.url,
        );
        if (handled) {
          return;
        }
      }

      if (queryOutcome?.kind === 'article') {
        const matchedArticle = queryOutcome.article;
        setArticle(matchedArticle);
        setDisplayedBlocks(matchedArticle.blocks.slice(0, 1));
        setIsLoadingBody(true);
        setStatus('success');
        await hydrateArticleBody(matchedArticle);
        return;
      }

      // Not found: fetch 3 similar title suggestions cleanly
      const similar = await fetchWikipediaSimilarTitles(trimmed, 3, controller.signal).catch(
        () => [],
      );
      if (controller.signal.aborted) {
        return;
      }
      setArticle(null);
      setDisplayedBlocks([]);
      setSuggestedTitles(similar.slice(0, 3));
      setStatus('not-found');
    };

    loadArticle().catch((err: unknown) => {
      if (controller.signal.aborted) {
        return;
      }
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      setIsLoadingBody(false);
      setArticle(null);
      setDisplayedBlocks([]);
      setDisambiguation(null);
      setStatus('error');
    });

    return () => {
      controller.abort();
      rewriteAbortRef.current?.abort();
    };
  }, [searchTerm, reloadToken]);

  const executeWithRateLimitRetries = async <T,>(
    run: (signal: AbortSignal) => Promise<T>,
    controller: AbortController,
  ): Promise<T> => {
    for (let attempt = 0; attempt <= RATE_LIMIT_RETRY_DELAYS_SEC.length; attempt += 1) {
      try {
        return await run(controller.signal);
      } catch (err: unknown) {
        if (controller.signal.aborted) {
          throw err;
        }
        if (err instanceof DOMException && err.name === 'AbortError') {
          throw err;
        }

        const isRateLimit =
          err instanceof DepthRewriteApiError
            ? err.isRateLimit
            : isRateLimitStatusOrMessage(
                0,
                err instanceof Error ? err.message : String(err ?? ''),
              );

        if (isRateLimit && attempt < RATE_LIMIT_RETRY_DELAYS_SEC.length) {
          const waitSec = RATE_LIMIT_RETRY_DELAYS_SEC[attempt];
          for (let sec = waitSec; sec >= 1; sec -= 1) {
            setDepthStatusMessage(`Warming up, one moment… ${sec}s`);
            await abortableSleep(1000, controller.signal);
          }
          setDepthStatusMessage('Warming up, one moment…');
          continue;
        }

        throw err;
      }
    }

    throw new Error('Unable to adjust depth right now.');
  };

  const handleSelectDepth = async (nextDepth: DepthLevel) => {
    // Strictly ignore repeated clicks while a request is running or body is still hydrating
    if (isRewritingRef.current || isLoadingBody || !article) {
      return;
    }

    if (nextDepth === committedDepth && !failedRewrite) {
      return;
    }

    setFailedRewrite(null);
    setDepthStatusMessage(null);
    setActiveReceipt(null);

    // "Standard" restores original Wikipedia text immediately and never calls Gemini
    if (nextDepth === 'standard') {
      setVisualDepth('standard');
      setCommittedDepth('standard');
      setDisplayedBlocks(article.blocks);
      setChunksCompleted(0);
      setTotalChunks(0);
      return;
    }

    const chunks = splitBlocksIntoWordChunks(article.blocks, 800);
    if (chunks.length === 0) {
      return;
    }

    // Check persistent localStorage cache keyed by article title + level before any request
    const cached = readLocalDepthCache(article.title, nextDepth);
    if (cached) {
      setVisualDepth(nextDepth);
      setCommittedDepth(nextDepth);
      setDisplayedBlocks(cached.blocks);
      setChunksCompleted(cached.chunksCompleted);
      setTotalChunks(Math.max(cached.totalChunks, chunks.length));
      return;
    }

    // Lock depth control while request + any automatic retries are running
    isRewritingRef.current = true;
    setIsRewriting(true);
    setVisualDepth(nextDepth);
    setDepthStatusMessage('Adjusting depth…');

    const controller = new AbortController();
    rewriteAbortRef.current = controller;

    try {
      const result = await executeWithRateLimitRetries(
        (signal) =>
          requestArticleDepthRewrite({
            pageId: article.pageId,
            title: article.title,
            level: nextDepth,
            blocks: chunks[0],
            chunkIndex: 0,
            signal,
          }),
        controller,
      );

      if (controller.signal.aborted) {
        return;
      }

      const entry: CachedDepthEntry = {
        blocks: result.blocks,
        chunksCompleted: 1,
        totalChunks: chunks.length,
      };
      writeLocalDepthCache(article.title, nextDepth, entry);

      setDisplayedBlocks(entry.blocks);
      setCommittedDepth(nextDepth);
      setChunksCompleted(entry.chunksCompleted);
      setTotalChunks(entry.totalChunks);
      setDepthStatusMessage(null);
      setFailedRewrite(null);
    } catch (err: unknown) {
      if (controller.signal.aborted) {
        return;
      }
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }

      // Keep original / current text visible and show a calm retry pill
      setVisualDepth(committedDepth);
      setDepthStatusMessage('Warming up took a little longer — try again when ready.');
      setFailedRewrite({ kind: 'depth', level: nextDepth });
    } finally {
      if (rewriteAbortRef.current === controller) {
        rewriteAbortRef.current = null;
      }
      isRewritingRef.current = false;
      setIsRewriting(false);
    }
  };

  const handleContinueRewrite = async () => {
    if (
      isRewritingRef.current ||
      isLoadingBody ||
      !article ||
      committedDepth === 'standard'
    ) {
      return;
    }

    const chunks = splitBlocksIntoWordChunks(article.blocks, 800);
    if (chunksCompleted >= chunks.length) {
      return;
    }

    // Check cache before making a network request
    const cached = readLocalDepthCache(article.title, committedDepth);
    if (cached && cached.chunksCompleted > chunksCompleted) {
      setDisplayedBlocks(cached.blocks);
      setChunksCompleted(cached.chunksCompleted);
      setTotalChunks(Math.max(cached.totalChunks, chunks.length));
      setFailedRewrite(null);
      setDepthStatusMessage(null);
      return;
    }

    const activeLevel = committedDepth;
    const nextChunkIndex = chunksCompleted;

    isRewritingRef.current = true;
    setIsRewriting(true);
    setFailedRewrite(null);
    setDepthStatusMessage('Adjusting next section…');

    const controller = new AbortController();
    rewriteAbortRef.current = controller;

    try {
      const result = await executeWithRateLimitRetries(
        (signal) =>
          requestArticleDepthRewrite({
            pageId: article.pageId,
            title: article.title,
            level: activeLevel,
            blocks: chunks[nextChunkIndex],
            chunkIndex: nextChunkIndex,
            signal,
          }),
        controller,
      );

      if (controller.signal.aborted) {
        return;
      }

      const mergedBlocks = [...displayedBlocks, ...result.blocks];
      const entry: CachedDepthEntry = {
        blocks: mergedBlocks,
        chunksCompleted: nextChunkIndex + 1,
        totalChunks: chunks.length,
      };
      writeLocalDepthCache(article.title, activeLevel, entry);

      setDisplayedBlocks(entry.blocks);
      setChunksCompleted(entry.chunksCompleted);
      setTotalChunks(entry.totalChunks);
      setDepthStatusMessage(null);
      setFailedRewrite(null);
    } catch (err: unknown) {
      if (controller.signal.aborted) {
        return;
      }
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }

      setDepthStatusMessage('Warming up took a little longer — try again when ready.');
      setFailedRewrite({ kind: 'continue', level: activeLevel });
    } finally {
      if (rewriteAbortRef.current === controller) {
        rewriteAbortRef.current = null;
      }
      isRewritingRef.current = false;
      setIsRewriting(false);
    }
  };

  const handleRetryFailedRewrite = () => {
    if (!failedRewrite || isRewritingRef.current) {
      return;
    }
    const target = failedRewrite;
    setFailedRewrite(null);
    setDepthStatusMessage(null);
    if (target.kind === 'continue') {
      void handleContinueRewrite();
    } else {
      void handleSelectDepth(target.level);
    }
  };

  const handleToggleReceipt = (
    key: string,
    sentenceText: string,
    refIds: string[],
  ) => {
    setActiveReceipt((prev) =>
      prev && prev.key === key ? null : { key, sentenceText, refIds },
    );
  };

  const handleSearchSubmit = (nextValue: string) => {
    const cleaned = nextValue.trim();
    if (!cleaned) {
      return;
    }
    onSearch(cleaned);
  };

  const activeReferences = activeReceipt
    ? activeReceipt.refIds
        .map((id) => referencesById[id])
        .filter((ref): ref is ArticleReference => Boolean(ref))
    : [];

  const activeDisagreement = activeReceipt
    ? findDisagreementForRefs(
        activeReceipt.refIds,
        disagreements,
        activeReceipt.sentenceText,
      )
    : null;

  const canContinue =
    committedDepth !== 'standard' &&
    totalChunks > 0 &&
    chunksCompleted < totalChunks &&
    !isLoadingBody;

  const sections = useMemo(
    () => groupArticleIntoSections(displayedBlocks),
    [displayedBlocks],
  );

  const articleNotes = useMemo(() => {
    if (!article) {
      return [];
    }
    const targetTitle = article.title.toLowerCase();
    return notes.filter((note) => note.articleTitle.toLowerCase() === targetTitle);
  }, [notes, article]);

  // Keep a lookup map from paragraphIndex -> plain text for selection anchoring
  paragraphTextsByIndexRef.current.clear();
  {
    let pCounter = 0;
    for (const block of displayedBlocks) {
      if (block.type === 'paragraph') {
        paragraphTextsByIndexRef.current.set(pCounter, getParagraphPlainText(block));
        pCounter += 1;
      }
    }
  }

  const flashHighlight = useCallback(
    (kind: 'note' | 'anchor' | 'both', id: string) => {
      if (highlightTimerRef.current !== null) {
        window.clearTimeout(highlightTimerRef.current);
      }
      if (kind === 'note' || kind === 'both') {
        setHighlightedNoteId(id);
      }
      if (kind === 'anchor' || kind === 'both') {
        setHighlightedAnchorId(id);
      }
      highlightTimerRef.current = window.setTimeout(() => {
        setHighlightedNoteId(null);
        setHighlightedAnchorId(null);
        highlightTimerRef.current = null;
      }, 2200);
    },
    [],
  );

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current !== null) {
        window.clearTimeout(highlightTimerRef.current);
      }
    };
  }, []);

  const handleSelectSection = (sectionId: string) => {
    const target = document.getElementById(sectionId);
    if (!target) {
      return;
    }
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleClickUnderline = useCallback(
    (noteId: string) => {
      setNotesVisible(true);
      if (isDesktopMargin) {
        const noteEl = articleLayoutRef.current?.querySelector(
          `[data-sticky-note-id="${noteId}"]`,
        );
        if (noteEl instanceof HTMLElement) {
          noteEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      } else {
        setIsDrawerOpen(true);
      }
      flashHighlight('note', noteId);
    },
    [isDesktopMargin, flashHighlight],
  );

  const handleClickNoteCard = useCallback(
    (noteId: string) => {
      const container = articleLayoutRef.current;
      if (!container) {
        return;
      }
      const markEl = container.querySelector(
        `[data-note-underline-id="${noteId}"]`,
      );
      const targetNote = articleNotes.find((n) => n.id === noteId);
      const fallbackEl = targetNote
        ? container.querySelector(
            `[data-note-paragraph-index="${targetNote.paragraphIndex}"]`,
          )
        : null;
      const anchorEl = markEl ?? fallbackEl;
      if (anchorEl instanceof HTMLElement) {
        anchorEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      flashHighlight('anchor', noteId);
    },
    [articleNotes, flashHighlight],
  );

  const recomputeMarginNotePositions = useCallback(() => {
    const layoutEl = articleLayoutRef.current;
    if (!layoutEl || !notesVisible || articleNotes.length === 0) {
      return;
    }

    const layoutRect = layoutEl.getBoundingClientRect();
    const inputs = articleNotes.map((note) => {
      const markEl = layoutEl.querySelector(
        `[data-note-underline-id="${note.id}"]`,
      );
      const paraEl = layoutEl.querySelector(
        `[data-note-paragraph-index="${note.paragraphIndex}"]`,
      );
      const anchorEl = markEl ?? paraEl;
      const targetTop = anchorEl
        ? Math.max(0, anchorEl.getBoundingClientRect().top - layoutRect.top)
        : 0;
      const cardEl = noteCardElsRef.current.get(note.id);
      const height = cardEl ? cardEl.offsetHeight : 168;

      return { id: note.id, targetTop, height };
    });

    const nextPositions = computeNonOverlappingNotePositions(inputs, 14);
    setMarginNotePositions((prev) => {
      const prevKeys = Object.keys(prev);
      const nextKeys = Object.keys(nextPositions);
      if (
        prevKeys.length === nextKeys.length &&
        nextKeys.every((k) => prev[k] === nextPositions[k])
      ) {
        return prev;
      }
      return nextPositions;
    });
  }, [articleNotes, notesVisible]);

  useLayoutEffect(() => {
    if (!isDesktopMargin || status !== 'success') {
      return;
    }
    recomputeMarginNotePositions();
  }, [
    isDesktopMargin,
    status,
    displayedBlocks,
    articleNotes,
    notesVisible,
    isLoadingBody,
    recomputeMarginNotePositions,
  ]);

  useEffect(() => {
    if (!isDesktopMargin || status !== 'success' || !notesVisible) {
      return;
    }

    const handleResize = () => recomputeMarginNotePositions();
    window.addEventListener('resize', handleResize);

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => recomputeMarginNotePositions());
      if (articleLayoutRef.current) {
        observer.observe(articleLayoutRef.current);
      }
      for (const el of noteCardElsRef.current.values()) {
        observer.observe(el);
      }
    }

    return () => {
      window.removeEventListener('resize', handleResize);
      observer?.disconnect();
    };
  }, [isDesktopMargin, status, notesVisible, articleNotes, recomputeMarginNotePositions]);

  // Jump cleanly to focused note when navigated from Notebook ("Go to spot")
  useEffect(() => {
    if (!focusedNoteId || status !== 'success' || isLoadingBody) {
      return;
    }
    const container = articleLayoutRef.current;
    if (!container) {
      return;
    }
    const targetNote = articleNotes.find((n) => n.id === focusedNoteId);
    if (!targetNote) {
      return;
    }

    setNotesVisible(true);
    const timer = window.setTimeout(() => {
      const markEl = container.querySelector(
        `[data-note-underline-id="${focusedNoteId}"]`,
      );
      const paraEl = container.querySelector(
        `[data-note-paragraph-index="${targetNote.paragraphIndex}"]`,
      );
      const anchor = markEl ?? paraEl;
      if (anchor instanceof HTMLElement) {
        anchor.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      flashHighlight('both', focusedNoteId);
      onConsumeFocusedNote?.();
    }, 120);

    return () => window.clearTimeout(timer);
  }, [
    focusedNoteId,
    status,
    isLoadingBody,
    articleNotes,
    flashHighlight,
    onConsumeFocusedNote,
  ]);

  // Selection detection inside the article body for showing the floating "Pin a note" pill
  useEffect(() => {
    if (status !== 'success' || !article) {
      setPendingPin(null);
      return;
    }

    const evaluateSelection = () => {
      const selection = window.getSelection();
      if (!selection || selection.isCollapsed || selection.rangeCount === 0) {
        setPendingPin(null);
        return;
      }

      const range = selection.getRangeAt(0);
      const bodyRoot = articleBodyRef.current;
      if (!bodyRoot) {
        setPendingPin(null);
        return;
      }

      const startEl =
        range.startContainer.nodeType === Node.ELEMENT_NODE
          ? (range.startContainer as Element)
          : range.startContainer.parentElement;

      if (!startEl || !bodyRoot.contains(startEl)) {
        setPendingPin(null);
        return;
      }

      if (startEl.closest('[data-sticky-note-id], button, input, textarea')) {
        setPendingPin(null);
        return;
      }

      const paragraphEl = startEl.closest('[data-note-paragraph-index]');
      if (!(paragraphEl instanceof HTMLElement)) {
        setPendingPin(null);
        return;
      }

      const rawIdx = paragraphEl.getAttribute('data-note-paragraph-index');
      const paragraphIndex = rawIdx ? Number.parseInt(rawIdx, 10) : -1;
      if (!Number.isFinite(paragraphIndex) || paragraphIndex < 0) {
        setPendingPin(null);
        return;
      }

      const paragraphText = paragraphTextsByIndexRef.current.get(paragraphIndex);
      if (!paragraphText) {
        setPendingPin(null);
        return;
      }

      const startMeasure = document.createRange();
      startMeasure.selectNodeContents(paragraphEl);
      try {
        startMeasure.setEnd(range.startContainer, range.startOffset);
      } catch {
        setPendingPin(null);
        return;
      }
      const rawStart = startMeasure.toString().length;

      let rawEnd = paragraphText.length;
      if (paragraphEl.contains(range.endContainer)) {
        const endMeasure = document.createRange();
        endMeasure.selectNodeContents(paragraphEl);
        try {
          endMeasure.setEnd(range.endContainer, range.endOffset);
          rawEnd = endMeasure.toString().length;
        } catch {
          rawEnd = paragraphText.length;
        }
      }

      if (rawEnd <= rawStart) {
        setPendingPin(null);
        return;
      }

      const slice = paragraphText.slice(rawStart, rawEnd);
      const leadingWs = slice.length - slice.trimStart().length;
      const trailingWs = slice.length - slice.trimEnd().length;
      const startOffset = rawStart + leadingWs;
      const endOffset = rawEnd - trailingWs;
      const quote = paragraphText.slice(startOffset, endOffset);

      if (quote.length < 2) {
        setPendingPin(null);
        return;
      }

      let rect = range.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) {
        const firstClientRect = range.getClientRects()[0];
        if (!firstClientRect) {
          setPendingPin(null);
          return;
        }
        rect = firstClientRect;
      }

      const left = Math.min(
        Math.max(rect.left + rect.width / 2, 76),
        window.innerWidth - 76,
      );
      const top = rect.top > 70 ? rect.top - 44 : rect.bottom + 10;

      setPendingPin({
        quote,
        paragraphIndex,
        paragraphText,
        startOffset,
        endOffset,
        left,
        top,
      });
    };

    const handleSelectionTrigger = () => {
      window.requestAnimationFrame(evaluateSelection);
    };

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest('[data-pin-note-pill="true"]')) {
        return;
      }
      setPendingPin(null);
    };

    document.addEventListener('mouseup', handleSelectionTrigger);
    document.addEventListener('touchend', handleSelectionTrigger);
    document.addEventListener('keyup', handleSelectionTrigger);
    document.addEventListener('pointerdown', handlePointerDown);

    return () => {
      document.removeEventListener('mouseup', handleSelectionTrigger);
      document.removeEventListener('touchend', handleSelectionTrigger);
      document.removeEventListener('keyup', handleSelectionTrigger);
      document.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [status, article, displayedBlocks]);

  const handlePinSelectedNote = () => {
    if (!pendingPin || !article) {
      return;
    }

    const created = onCreateNote({
      articleTitle: article.title,
      articleUrl: article.url,
      searchTerm: article.title,
      quote: pendingPin.quote,
      paragraphIndex: pendingPin.paragraphIndex,
      paragraphText: pendingPin.paragraphText,
      startOffset: pendingPin.startOffset,
      endOffset: pendingPin.endOffset,
    });

    setPendingPin(null);
    window.getSelection()?.removeAllRanges();
    setNotesVisible(true);
    setAutoFocusNoteId(created.id);
    flashHighlight('both', created.id);

    if (!isDesktopMargin) {
      setIsDrawerOpen(true);
    }
  };

  const handleToggleNotesPill = () => {
    if (isDesktopMargin) {
      setNotesVisible((prev) => !prev);
    } else {
      setIsDrawerOpen((prev) => !prev);
    }
  };

  const renderHighlightedSegmentText = (
    text: string,
    startOffset: number,
    paragraphRanges: ReturnType<typeof resolveParagraphHighlightRanges>,
    keyBase: string,
  ) => {
    if (paragraphRanges.length === 0) {
      return text;
    }

    const segments = splitSentenceWithNoteHighlights(
      text,
      startOffset,
      paragraphRanges,
    );

    if (segments.length === 1 && !segments[0].noteId) {
      return text;
    }

    return segments.map((seg, segIdx) => {
      if (!seg.noteId) {
        return <span key={`${keyBase}-txt-${segIdx}`}>{seg.text}</span>;
      }
      const noteId = seg.noteId;
      const isAnchorHighlighted = highlightedAnchorId === noteId;
      return (
        <mark
          key={`${keyBase}-hl-${segIdx}-${noteId}`}
          role="button"
          tabIndex={0}
          data-note-underline-id={noteId}
          aria-label={`View sticky note for: ${seg.text}`}
          onClick={(event) => {
            event.stopPropagation();
            handleClickUnderline(noteId);
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              handleClickUnderline(noteId);
            }
          }}
          className={`inline text-inherit underline decoration-[#F4A04A]/90 decoration-[2.5px] underline-offset-[4px] rounded-[2px] cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-[#111111] ${
            isAnchorHighlighted
              ? 'bg-[#F4A04A]/32'
              : 'bg-[#F4A04A]/14 hover:bg-[#F4A04A]/24'
          }`}
        >
          {seg.text}
        </mark>
      );
    });
  };

  const renderParagraphInlineContent = (
    block: ArticleBlock,
    keyPrefix: string,
    paragraphIndex: number,
  ) => {
    const paragraphText = getParagraphPlainText(block);
    const paragraphRanges = resolveParagraphHighlightRanges(
      paragraphText,
      paragraphIndex,
      articleNotes,
    );

    if (!block.sentences || block.sentences.length === 0) {
      return renderHighlightedSegmentText(
        block.text,
        0,
        paragraphRanges,
        keyPrefix,
      );
    }

    let charCursor = 0;

    return block.sentences.map((sentence, sIdx) => {
      const spaceOffset = charCursor;
      const leadingSpace =
        sIdx > 0
          ? renderHighlightedSegmentText(' ', spaceOffset, paragraphRanges, `${keyPrefix}-sp-${sIdx}`)
          : null;
      if (sIdx > 0) {
        charCursor += 1;
      }

      const sentenceStart = charCursor;
      charCursor += sentence.text.length;

      const validRefIds = sentence.refIds.filter((id) =>
        Boolean(referencesById[id]),
      );
      const receiptKey = `${keyPrefix}-${sIdx}`;
      const isActive = activeReceipt?.key === receiptKey;

      return (
        <span key={receiptKey}>
          {leadingSpace}
          <span
            className={
              isActive
                ? 'rounded-[3px] bg-[#F4A04A]/20 px-[2px] -mx-[2px] transition-colors'
                : undefined
            }
          >
            {renderHighlightedSegmentText(
              sentence.text,
              sentenceStart,
              paragraphRanges,
              receiptKey,
            )}
          </span>
          {validRefIds.length > 0 && (
            <button
              type="button"
              data-receipt-dot="true"
              aria-label={`Source receipt for sentence ${sIdx + 1}`}
              aria-expanded={isActive}
              onClick={() =>
                handleToggleReceipt(
                  receiptKey,
                  sentence.text,
                  validRefIds,
                )
              }
              className="inline-flex items-center justify-center align-middle ml-[3px] mr-[2px] p-[5px] -m-[5px] rounded-full cursor-pointer transition-transform duration-150 hover:scale-150 focus-visible:outline-2 focus-visible:outline-[#111111]"
            >
              <span
                aria-hidden="true"
                className={`block h-[6px] w-[6px] rounded-full bg-[#F4A04A] transition-transform duration-150 ${
                  isActive ? 'scale-125 ring-[1.5px] ring-[#111111]' : ''
                }`}
              />
            </button>
          )}
        </span>
      );
    });
  };

  return (
    <div className="min-h-screen bg-[#EFE4D0] text-[#111111]">
      {status === 'success' && article && (
        <ReadingProgressBar
          contentKey={`${article.pageId}-${committedDepth}-${displayedBlocks.length}-${isLoadingBody}`}
        />
      )}

      <header className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-6 pt-7 pb-4 sm:flex-nowrap sm:px-10 sm:pt-9">
        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          <PillButton onClick={onBack}>
            <ArrowLeft aria-hidden="true" className="h-4 w-4" strokeWidth={2} />
            <span>Back</span>
          </PillButton>

          {status === 'success' && article && articleNotes.length > 0 && (
            <PillButton
              onClick={handleToggleNotesPill}
              aria-pressed={isDesktopMargin ? notesVisible : isDrawerOpen}
            >
              <span>Notes ({articleNotes.length})</span>
            </PillButton>
          )}

          <PillButton onClick={onOpenNotebook}>
            <span>Notebook</span>
          </PillButton>
        </div>

        <SearchBar
          inputRef={searchInputRef}
          value={draftQuery}
          onChange={setDraftQuery}
          onSubmit={handleSearchSubmit}
          placeholder="Search Wikipedia..."
          className="w-full sm:w-64 md:w-72"
        />
      </header>

      {status === 'success' && article && (
        <DepthJugControl
          depth={visualDepth}
          onSelectDepth={handleSelectDepth}
          isRewriting={isRewriting}
          disabled={isRewriting || isLoadingBody}
          statusMessage={isLoadingBody ? null : depthStatusMessage}
          showRetry={Boolean(failedRewrite)}
          onRetry={handleRetryFailedRewrite}
        />
      )}

      <main className="mx-auto w-full px-7 pt-6 pb-24 sm:px-12 sm:pt-8 lg:pt-14 sm:pb-32">
        <div ref={articleLayoutRef} className="relative mx-auto max-w-[62ch]">
        {status === 'loading' && (
          <div
            role="status"
            aria-live="polite"
            aria-label="Loading article"
            className="mx-auto flex flex-col items-center py-8"
          >
            <span className="sr-only">Loading article for {searchTerm}</span>
            <div
              data-skeleton-headline="true"
              className="mb-10 h-14 w-3/4 rounded-lg bg-[#D9CBB0] animate-pulse sm:h-16"
            />
            <div className="mb-10 h-[2px] w-14 bg-[#111111]/15" />
            <div className="w-full space-y-4">
              <div data-skeleton-line="true" className="h-4 w-full rounded bg-[#D9CBB0] animate-pulse" />
              <div data-skeleton-line="true" className="h-4 w-11/12 rounded bg-[#D9CBB0] animate-pulse" />
              <div data-skeleton-line="true" className="h-4 w-5/6 rounded bg-[#D9CBB0] animate-pulse" />
              <div data-skeleton-line="true" className="h-4 w-full rounded bg-[#D9CBB0] animate-pulse" />
              <div data-skeleton-line="true" className="h-4 w-3/4 rounded bg-[#D9CBB0] animate-pulse" />
            </div>
          </div>
        )}

        {status === 'not-found' && (
          <section className="py-12 text-center">
            <Headline className="mb-6 text-center text-balance">
              We couldn&rsquo;t find that.
            </Headline>

            {suggestedTitles.length > 0 && (
              <div className="mb-8 flex flex-col items-center gap-3">
                <p className="ds-label text-[#111111]/65">
                  Did you mean
                </p>
                <div className="flex flex-wrap justify-center gap-3">
                  {suggestedTitles.map((title) => (
                    <PillButton
                      key={title}
                      onClick={() => onSearch(title)}
                    >
                      {title}
                    </PillButton>
                  ))}
                </div>
              </div>
            )}

            <PillButton
              onClick={() => {
                setDraftQuery('');
                searchInputRef.current?.focus();
              }}
            >
              Try another search
            </PillButton>
          </section>
        )}

        {status === 'error' && (
          <section className="py-12 text-center">
            <Headline className="mb-8 text-center text-balance">
              Something went wrong
            </Headline>
            <PillButton onClick={() => setReloadToken((n) => n + 1)}>
              Retry
            </PillButton>
          </section>
        )}

        {status === 'disambiguation' && disambiguation && (
          <section aria-labelledby="disambiguation-headline" className="py-4">
            <header className="mb-10 text-center sm:mb-12">
              <h1
                id="disambiguation-headline"
                className="ds-headline text-5xl text-balance sm:text-6xl md:text-7xl"
              >
                {disambiguation.title}
              </h1>
              <div
                aria-hidden="true"
                className="mx-auto mt-8 h-[2px] w-14 bg-[#111111]/20 sm:mt-10"
              />
            </header>

            <p className="ds-label mb-6 text-center text-[#111111]/70">
              {disambiguation.title} may refer to:
            </p>

            <ul className="flex flex-wrap justify-center gap-3">
              {disambiguation.options.map((opt) => (
                <li key={opt.title}>
                  <PillButton
                    onClick={() => onSearch(opt.title)}
                    title={opt.description}
                  >
                    {opt.title}
                  </PillButton>
                </li>
              ))}
            </ul>
          </section>
        )}

        {status === 'success' && article && (
          <article aria-labelledby="article-headline" aria-busy={isRewriting}>
            <header className="mb-10 text-center sm:mb-12">
              <h1
                id="article-headline"
                className="ds-headline text-5xl text-balance sm:text-6xl md:text-7xl"
              >
                {article.title}
              </h1>

              <ArticleSectionsNav
                sections={sections}
                onSelectSection={handleSelectSection}
              />
            </header>

            <div
              ref={articleBodyRef}
              className={`transition-opacity duration-200 ${
                isRewriting ? 'opacity-55' : 'opacity-100'
              }`}
            >
              {(() => {
                let leadRendered = false;
                let globalParagraphIndex = 0;

                return sections.map((section, sectionIdx) => {
                  const firstParagraphIdx = section.blocks.findIndex(
                    (b) => b.type === 'paragraph',
                  );
                  const isNumberedSection = Boolean(
                    section.numberLabel && section.title,
                  );

                  return (
                    <section
                      key={`${committedDepth}-${section.id}-${sectionIdx}`}
                      id={isNumberedSection ? section.id : undefined}
                      aria-labelledby={
                        isNumberedSection ? `${section.id}-heading` : undefined
                      }
                      className={
                        isNumberedSection
                          ? sectionIdx === 0
                            ? 'pt-2 scroll-mt-8'
                            : 'mt-16 border-t border-[#111111]/12 pt-10 scroll-mt-8 sm:mt-20 sm:pt-12'
                          : ''
                      }
                    >
                      {isNumberedSection && (
                        <div className="mb-6">
                          <span className="mb-1.5 block font-['Archivo'] text-[13px] font-bold tracking-[0.08em] text-[#F4A04A] tabular-nums">
                            {section.numberLabel}
                          </span>
                          <h2
                            id={`${section.id}-heading`}
                            className="ds-section-heading"
                          >
                            {section.title}
                          </h2>
                        </div>
                      )}

                      <div className="[&>p+p]:mt-[1.2em] [&>div+p]:mt-[1.2em] [&>h3+p]:mt-3 [&>h4+p]:mt-2.5 [&>p+h3]:mt-7 [&>p+h4]:mt-6">
                        {section.blocks.map((block, blockIdx) => {
                          if (block.type === 'heading') {
                            if (block.level === 3) {
                              return (
                                <h3
                                  key={`${committedDepth}-${sectionIdx}-h3-${blockIdx}-${block.text}`}
                                  className="ds-article-heading pt-2 text-lg sm:text-[19px]"
                                >
                                  {block.text}
                                </h3>
                              );
                            }
                            return (
                              <h4
                                key={`${committedDepth}-${sectionIdx}-h4-${blockIdx}-${block.text}`}
                                className="ds-article-heading pt-1 text-base"
                              >
                                {block.text}
                              </h4>
                            );
                          }

                          const currentParagraphIndex = globalParagraphIndex;
                          globalParagraphIndex += 1;

                          const isArticleLead = !leadRendered;
                          if (isArticleLead) {
                            leadRendered = true;
                            return (
                              <div key={`${committedDepth}-${sectionIdx}-lead-${blockIdx}`}>
                                <div
                                  aria-hidden="true"
                                  data-lead-rule="true"
                                  className="mb-5 h-[3px] w-12 bg-[#F4A04A]"
                                />
                                <p
                                  data-note-paragraph-index={currentParagraphIndex}
                                  className="ds-article-lead"
                                >
                                  {renderParagraphInlineContent(
                                    block,
                                    `${committedDepth}-${sectionIdx}-${blockIdx}`,
                                    currentParagraphIndex,
                                  )}
                                </p>
                              </div>
                            );
                          }

                          const applyDropCap =
                            isNumberedSection && blockIdx === firstParagraphIdx;

                          return (
                            <p
                              key={`${committedDepth}-${sectionIdx}-p-${blockIdx}`}
                              data-note-paragraph-index={currentParagraphIndex}
                              className={`ds-article-prose text-[#111111]/92${
                                applyDropCap ? ' ds-drop-cap' : ''
                              }`}
                            >
                              {renderParagraphInlineContent(
                                block,
                                `${committedDepth}-${sectionIdx}-${blockIdx}`,
                                currentParagraphIndex,
                              )}
                            </p>
                          );
                        })}
                      </div>
                    </section>
                  );
                });
              })()}

              {isLoadingBody && (
                <div
                  role="status"
                  aria-live="polite"
                  aria-label="Loading rest of article"
                  className="mt-[1.2em] space-y-4 pt-2"
                >
                  <span className="sr-only">Loading rest of article</span>
                  <div className="h-4 w-full rounded bg-[#D9CBB0] animate-pulse" />
                  <div className="h-4 w-11/12 rounded bg-[#D9CBB0] animate-pulse" />
                  <div className="h-4 w-5/6 rounded bg-[#D9CBB0] animate-pulse" />
                  <div className="pt-2" />
                  <div className="h-4 w-full rounded bg-[#D9CBB0] animate-pulse" />
                  <div className="h-4 w-9/12 rounded bg-[#D9CBB0] animate-pulse" />
                </div>
              )}

              {canContinue && (
                <div className="mt-8">
                  <PillButton
                    onClick={handleContinueRewrite}
                    disabled={isRewriting}
                    className={isRewriting ? 'opacity-60 cursor-wait' : ''}
                  >
                    {isRewriting ? 'Continuing…' : 'Continue'}
                  </PillButton>
                </div>
              )}
            </div>

            <footer className="mt-16 border-t border-[#111111]/15 pt-8 text-center sm:mt-20">
              <p className="ds-label text-[#111111]/75 leading-relaxed">
                Wikipedia ·{' '}
                <a
                  href="https://creativecommons.org/licenses/by-sa/4.0/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline decoration-[#111111]/35 underline-offset-4 transition-colors hover:text-[#111111] hover:decoration-[#F4A04A] focus-visible:outline-2 focus-visible:outline-[#111111]"
                >
                  CC BY-SA
                </a>{' '}
                ·{' '}
                <a
                  href={article.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline decoration-[#111111]/35 underline-offset-4 transition-colors hover:text-[#111111] hover:decoration-[#F4A04A] focus-visible:outline-2 focus-visible:outline-[#111111]"
                >
                  Source article ↗
                </a>
              </p>
            </footer>
          </article>
        )}

        {status === 'success' && article && notesVisible && articleNotes.length > 0 && (
          <aside
            aria-label="Margin sticky notes"
            className="pointer-events-none hidden min-[1100px]:block absolute top-0 left-full ml-8 bottom-0 w-[200px]"
          >
            {articleNotes.map((note) => {
              const top = marginNotePositions[note.id] ?? 0;
              return (
                <div
                  key={note.id}
                  ref={(el) => {
                    if (el) {
                      noteCardElsRef.current.set(note.id, el);
                    } else {
                      noteCardElsRef.current.delete(note.id);
                    }
                  }}
                  style={{ top: `${top}px` }}
                  className="absolute left-0 right-0 transition-[top] duration-200 motion-reduce:transition-none"
                >
                  <StickyNoteCard
                    note={note}
                    isHighlighted={highlightedNoteId === note.id}
                    shouldAutoFocus={autoFocusNoteId === note.id}
                    onUpdateBody={onUpdateNoteBody}
                    onUpdateType={onUpdateNoteType}
                    onDelete={onDeleteNote}
                    onScrollToAnchor={handleClickNoteCard}
                  />
                </div>
              );
            })}
          </aside>
        )}
        </div>
      </main>

      {pendingPin && (
        <button
          type="button"
          data-pin-note-pill="true"
          onMouseDown={(event) => event.preventDefault()}
          onClick={handlePinSelectedNote}
          style={{
            left: `${pendingPin.left}px`,
            top: `${pendingPin.top}px`,
          }}
          className="fixed z-40 -translate-x-1/2 inline-flex items-center gap-1.5 rounded-full border-2 border-[#111111] bg-[#EFE4D0] px-3.5 py-1.5 font-['Archivo'] text-[12px] font-bold leading-none text-[#111111] shadow-[2px_2px_0px_#F4A04A] transition-transform duration-100 hover:scale-[1.03] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#111111]"
        >
          Pin a note
        </button>
      )}

      {status === 'success' && article && (
        <StickyNotesDrawer
          isOpen={isDrawerOpen}
          notes={articleNotes}
          highlightedNoteId={highlightedNoteId}
          autoFocusNoteId={autoFocusNoteId}
          onClose={() => setIsDrawerOpen(false)}
          onUpdateBody={onUpdateNoteBody}
          onUpdateType={onUpdateNoteType}
          onDelete={onDeleteNote}
          onScrollToAnchor={handleClickNoteCard}
        />
      )}

      {activeReceipt && activeReferences.length > 0 && (
        <SourceReceiptPanel
          sentenceText={activeReceipt.sentenceText}
          references={activeReferences}
          disagreement={activeDisagreement}
          isCheckingDisagreements={false}
          onClose={() => setActiveReceipt(null)}
        />
      )}
    </div>
  );
}
