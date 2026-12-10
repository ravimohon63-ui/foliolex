import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  BookOpen,
  FileText,
  StickyNote as NoteIcon,
} from 'lucide-react';
import type { CreateStickyNoteInput } from '../App';
import {
  DepthRewriteApiError,
  isRateLimitStatusOrMessage,
  requestArticleDisagreements,
  requestArticleDepthRewrite,
  requestScopedAsk,
  requestVerifyCitationClaim,
  type ScopedAskResult,
} from '../services/articleDepth';
import {
  fetchWikidataKeyFacts,
  fetchWikipediaOutcome,
  fetchWikipediaSimilarTitles,
  fetchWikipediaSummaryOutcome,
} from '../services/wikipedia';
import {
  fetchWikipediaDisambiguationOptions,
  fetchWikipediaReceipts,
} from '../services/wikipediaCitations';
import {
  assignFiguresToSections,
  groupArticleIntoSections,
  type AssignedSectionFigure,
} from '../utils/articleSections';
import {
  buildTitleDepthCacheKey,
  computeBlocksContentHash,
  parseCachedDepthEntry,
  type CachedDepthEntry,
  type DepthLevel,
} from '../utils/depthRewrite';
import { computeRewriteDiff } from '../utils/diffEngine';
import { restoreLivingTab, setLivingTabPouring } from '../utils/livingTab';
import { extractArticlePlaces } from '../utils/placesExtract';
import { buildArticleHref } from '../utils/routing';
import { extractSourceDisagreements } from '../utils/sourceDisagreements';
import {
  inferReferenceMetadata,
  type ArticleReference,
  type SourceDisagreement,
  type SourceVerificationResult,
} from '../utils/sourceReceipts';
import {
  getParagraphPlainText,
  type StickyNote,
  type StickyNoteType,
} from '../utils/stickyNotes';
import { extractArticleTimeline } from '../utils/timeline';
import {
  isValidFigurePlate,
  type ArticleBlock,
  type DisambiguationOption,
  type KeyFactRow,
  type WikipediaArticle,
} from '../utils/wikipediaParser';
import { ArticleBody } from './article/ArticleBody';
import { ArticleKeyFactsBlock, ArticleTrailingBlocks } from './article/ArticleBlocks';
import { ArticleHeader } from './article/ArticleHeader';
import { ReaderChrome } from './article/ReaderChrome';
import { ArticleSpine } from './ds/ArticleSpine';
import { Colophon } from './ds/Colophon';
import { DepthJugControl } from './ds/DepthJugControl';
import { EntityPeekPanel } from './ds/EntityPeekPanel';
import { Headline } from './ds/Headline';
import { PillButton } from './ds/PillButton';
import { PressJamIllustration } from './ds/PressJamIllustration';
import { PressRun } from './ds/PressRun';
import {
  readReaderPreferences,
  writeReaderPreferences,
  type ReaderPreferences,
} from './ds/ReaderControls';
import { ReadingProgressBar } from './ds/ReadingProgressBar';
import { ReceiptRail, type RailTabMode } from './ds/ReceiptRail';
import type { OpenReceiptItem } from './ds/ReceiptStub';

const ConstellationGraph = lazy(() =>
  import('./article/ConstellationGraph').then((m) => ({
    default: m.ConstellationGraph,
  })),
);

interface ArticlePageProps {
  searchTerm: string;
  initialDepth?: DepthLevel;
  focusedNoteId?: string;
  onConsumeFocusedNote?: () => void;
  notes: readonly StickyNote[];
  onCreateNote: (input: CreateStickyNoteInput) => StickyNote;
  onUpdateNoteBody: (noteId: string, body: string) => void;
  onUpdateNoteType: (noteId: string, type: StickyNoteType) => void;
  onDeleteNote: (noteId: string) => void;
  onSearch: (nextTerm: string) => void;
  onBack: () => void;
  onNavigate: (href: string) => void;
  onOpenCommandPalette: () => void;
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

interface HoveredCitationPreview {
  text: string;
  meta: string;
  x: number;
  y: number;
}

interface DisambiguationData {
  title: string;
  url: string;
  options: DisambiguationOption[];
}

type FetchStatus = 'loading' | 'success' | 'disambiguation' | 'not-found' | 'error';

const RATE_LIMIT_RETRY_DELAYS_SEC = [2, 4, 8] as const;

function readLocalDepthCache(
  title: string,
  level: DepthLevel,
  contentHash: string,
): CachedDepthEntry | null {
  try {
    const raw = window.localStorage.getItem(
      buildTitleDepthCacheKey(title, level, contentHash),
    );
    return parseCachedDepthEntry(raw);
  } catch {
    return null;
  }
}

function writeLocalDepthCache(
  title: string,
  level: DepthLevel,
  contentHash: string,
  entry: CachedDepthEntry,
): void {
  try {
    window.localStorage.setItem(
      buildTitleDepthCacheKey(title, level, contentHash),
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
  initialDepth,
  focusedNoteId = '',
  onConsumeFocusedNote,
  notes,
  onCreateNote,
  onUpdateNoteBody,
  onUpdateNoteType,
  onDeleteNote,
  onSearch,
  onBack,
  onNavigate,
  onOpenCommandPalette,
}: ArticlePageProps) {
  const [draftQuery, setDraftQuery] = useState(searchTerm);
  const [article, setArticle] = useState<WikipediaArticle | null>(null);
  const [disambiguation, setDisambiguation] = useState<DisambiguationData | null>(null);
  const [suggestedTitles, setSuggestedTitles] = useState<string[]>([]);
  const [displayedBlocks, setDisplayedBlocks] = useState<ArticleBlock[]>([]);
  const [isLoadingBody, setIsLoadingBody] = useState(false);

  const [referencesById, setReferencesById] = useState<Record<string, ArticleReference>>({});
  const [verifiedConflicts, setVerifiedConflicts] = useState<SourceDisagreement[]>([]);
  const [isCheckingDisagreements, setIsCheckingDisagreements] = useState(false);

  // Structured data: Wikidata facts
  const [wikidataFacts, setWikidataFacts] = useState<KeyFactRow[]>([]);
  const [loadingFacts, setLoadingFacts] = useState(false);

  // Right Rail state (open receipts + notes + mobile drawer)
  const [railMode, setRailMode] = useState<RailTabMode>('receipts');
  const [openReceipts, setOpenReceipts] = useState<OpenReceiptItem[]>([]);
  const [litReceiptKey, setLitReceiptKey] = useState<string | null>(null);
  const [isMobileRailOpen, setIsMobileRailOpen] = useState(false);
  const [verificationByRefId, setVerificationByRefId] = useState<
    Record<string, SourceVerificationResult | undefined>
  >({});
  const [verifyingRefIds, setVerifyingRefIds] = useState<Record<string, boolean>>({});
  const [hoveredCitation, setHoveredCitation] = useState<HoveredCitationPreview | null>(null);

  // Thread / EntityPeek & Constellation state
  const [entityStack, setEntityStack] = useState<string[]>([]);
  const [activeEntityDimSentenceKey, setActiveEntityDimSentenceKey] = useState<string | null>(null);
  const [lastHoveredEntity, setLastHoveredEntity] = useState<string | null>(null);
  const [constellationOpen, setConstellationOpen] = useState(false);

  // Depth Jug state (full-article one-shot rewrite + ChangeLog diff)
  const [visualDepth, setVisualDepth] = useState<DepthLevel>('standard');
  const [committedDepth, setCommittedDepth] = useState<DepthLevel>('standard');
  const [rewrittenBlocks, setRewrittenBlocks] = useState<ArticleBlock[] | null>(null);
  const [showingSourceWording, setShowingSourceWording] = useState(false);
  const [isHoldSourcePeeking, setIsHoldSourcePeeking] = useState(false);
  const [isRewriting, setIsRewriting] = useState(false);
  const [rewriteTransitionSeq, setRewriteTransitionSeq] = useState(0);
  const [depthStatusMessage, setDepthStatusMessage] = useState<string | null>(null);
  const [failedRewriteLevel, setFailedRewriteLevel] = useState<Exclude<DepthLevel, 'standard'> | null>(
    null,
  );
  const [liveAnnouncement, setLiveAnnouncement] = useState('');

  // Scoped Ask inside article
  const [scopedAskOpen, setScopedAskOpen] = useState(false);
  const [scopedAskInput, setScopedAskInput] = useState('');
  const [scopedAskLoading, setScopedAskLoading] = useState(false);
  const [scopedAskResult, setScopedAskResult] = useState<ScopedAskResult | null>(null);
  const [scopedAskError, setScopedAskError] = useState<string | null>(null);

  // Reading craft: focus mode & preferences
  const [focusMode, setFocusMode] = useState(false);
  const [readerPrefs, setReaderPrefs] = useState<ReaderPreferences>(() =>
    readReaderPreferences(),
  );

  // Sticky Notes pinning & highlights
  const [pendingPin, setPendingPin] = useState<PendingPinSelection | null>(null);
  const [highlightedNoteId, setHighlightedNoteId] = useState<string | null>(null);
  const [highlightedAnchorId, setHighlightedAnchorId] = useState<string | null>(null);
  const [autoFocusNoteId, setAutoFocusNoteId] = useState<string | null>(null);

  const [status, setStatus] = useState<FetchStatus>('loading');
  const [reloadToken, setReloadToken] = useState(0);
  const [cachedOfflineTitles, setCachedOfflineTitles] = useState<string[]>([]);

  const isRewritingRef = useRef(false);
  const rewriteAbortRef = useRef<AbortController | null>(null);
  const initialDepthAppliedRef = useRef(false);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const scopedAskInputRef = useRef<HTMLInputElement | null>(null);
  const articleLayoutRef = useRef<HTMLDivElement | null>(null);
  const articleBodyRef = useRef<HTMLDivElement | null>(null);
  const paragraphTextsByIndexRef = useRef<Map<number, string>>(new Map());
  const highlightTimerRef = useRef<number | null>(null);
  const lastReceiptFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    setDraftQuery(searchTerm);
  }, [searchTerm]);

  useEffect(() => {
    if (isRewriting && article) {
      setLivingTabPouring(article.title, visualDepth);
      return () => restoreLivingTab(`${article.title} — Folio`);
    }
    return undefined;
  }, [isRewriting, article, visualDepth]);

  const handleChangePrefs = useCallback((next: ReaderPreferences) => {
    setReaderPrefs(next);
    writeReaderPreferences(next);
  }, []);

  // Load article, receipts, figures, Wikidata facts, and run server disagreement verifier
  useEffect(() => {
    const trimmed = searchTerm.trim();
    rewriteAbortRef.current?.abort();
    rewriteAbortRef.current = null;
    isRewritingRef.current = false;
    initialDepthAppliedRef.current = false;

    setIsRewriting(false);
    setDepthStatusMessage(null);
    setFailedRewriteLevel(null);
    setVisualDepth('standard');
    setCommittedDepth('standard');
    setRewrittenBlocks(null);
    setShowingSourceWording(false);
    setIsHoldSourcePeeking(false);
    setRewriteTransitionSeq(0);

    setOpenReceipts([]);
    setLitReceiptKey(null);
    setVerificationByRefId({});
    setVerifyingRefIds({});
    setVerifiedConflicts([]);
    setIsCheckingDisagreements(false);
    setReferencesById({});
    setDisambiguation(null);
    setSuggestedTitles([]);
    setWikidataFacts([]);
    setLoadingFacts(false);
    setIsLoadingBody(false);
    setPendingPin(null);
    setIsMobileRailOpen(false);
    setAutoFocusNoteId(null);
    setEntityStack([]);
    setConstellationOpen(false);
    setActiveEntityDimSentenceKey(null);
    setScopedAskOpen(false);
    setScopedAskResult(null);
    setScopedAskError(null);
    setScopedAskInput('');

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
      if (controller.signal.aborted) return true;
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
      // Load Wikidata key facts in parallel if wikibase QID is known
      if (baseArticle.wikidataId) {
        setLoadingFacts(true);
        fetchWikidataKeyFacts(baseArticle.wikidataId, controller.signal)
          .then((rows) => {
            if (!controller.signal.aborted) {
              setWikidataFacts(rows);
              setLoadingFacts(false);
            }
          })
          .catch(() => {
            if (!controller.signal.aborted) setLoadingFacts(false);
          });
      }

      const receiptResult = await fetchWikipediaReceipts(
        baseArticle.pageId,
        controller.signal,
      ).catch(() => null);

      if (controller.signal.aborted) return;

      let resolvedArticle: WikipediaArticle = baseArticle;
      let resolvedRefs = receiptResult?.referencesById ?? {};

      if (receiptResult && receiptResult.blocks.length > 0) {
        resolvedArticle = {
          ...baseArticle,
          blocks: receiptResult.blocks,
          figures:
            receiptResult.figures && receiptResult.figures.length > 0
              ? receiptResult.figures
              : baseArticle.figures,
        };
      } else {
        const fallbackOutcome = await fetchWikipediaOutcome(
          baseArticle.title,
          controller.signal,
        );
        if (controller.signal.aborted) return;
        if (fallbackOutcome?.kind === 'disambiguation') {
          const handled = await handleDisambiguationOutcome(
            fallbackOutcome.pageId,
            fallbackOutcome.title,
            fallbackOutcome.url,
          );
          if (handled) return;
        }
        if (fallbackOutcome?.kind === 'article') {
          resolvedArticle = fallbackOutcome.article;
        }
        resolvedRefs = {};
      }

      setReferencesById(resolvedRefs);
      setArticle(resolvedArticle);
      setDisplayedBlocks(resolvedArticle.blocks);
      setIsLoadingBody(false);

      // Run high-recall candidate scan; ONLY verify via server LLM before showing ConflictCards
      const candidates = extractSourceDisagreements(
        resolvedArticle.blocks,
        Object.values(resolvedRefs),
      );

      if (candidates.length > 0 && Object.keys(resolvedRefs).length > 0) {
        setIsCheckingDisagreements(true);
        requestArticleDisagreements({
          pageId: resolvedArticle.pageId,
          title: resolvedArticle.title,
          blocks: resolvedArticle.blocks,
          references: Object.values(resolvedRefs),
          signal: controller.signal,
        })
          .then((res) => {
            if (controller.signal.aborted) return;
            // Strict §8.6 rule: never render unverified conflicts
            const confirmed = res.conflicts.filter((c) => Boolean(c.verifiedByLlm));
            setVerifiedConflicts(confirmed);
            setIsCheckingDisagreements(false);
          })
          .catch(() => {
            if (controller.signal.aborted) return;
            setVerifiedConflicts([]);
            setIsCheckingDisagreements(false);
          });
      }
    };

    const loadArticle = async () => {
      const summaryOutcome = await fetchWikipediaSummaryOutcome(trimmed, controller.signal);
      if (controller.signal.aborted) return;

      if (summaryOutcome?.kind === 'disambiguation') {
        const handled = await handleDisambiguationOutcome(
          summaryOutcome.pageId,
          summaryOutcome.title,
          summaryOutcome.url,
        );
        if (handled) return;
      }

      if (summaryOutcome?.kind === 'article') {
        setArticle(summaryOutcome.article);
        setDisplayedBlocks(summaryOutcome.article.blocks);
        setIsLoadingBody(true);
        setStatus('success');
        await hydrateArticleBody(summaryOutcome.article);
        return;
      }

      const queryOutcome = await fetchWikipediaOutcome(trimmed, controller.signal);
      if (controller.signal.aborted) return;

      if (queryOutcome?.kind === 'disambiguation') {
        const handled = await handleDisambiguationOutcome(
          queryOutcome.pageId,
          queryOutcome.title,
          queryOutcome.url,
        );
        if (handled) return;
      }

      if (queryOutcome?.kind === 'article') {
        const matched = queryOutcome.article;
        setArticle(matched);
        setDisplayedBlocks(matched.blocks.slice(0, 1));
        setIsLoadingBody(true);
        setStatus('success');
        await hydrateArticleBody(matched);
        return;
      }

      const similar = await fetchWikipediaSimilarTitles(trimmed, 3, controller.signal).catch(
        () => [],
      );
      if (controller.signal.aborted) return;
      setArticle(null);
      setDisplayedBlocks([]);
      setSuggestedTitles(similar.slice(0, 3));
      setStatus('not-found');
    };

    loadArticle().catch((err: unknown) => {
      if (controller.signal.aborted) return;
      if (err instanceof DOMException && err.name === 'AbortError') return;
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

  useEffect(() => {
    if (status !== 'error' || typeof window === 'undefined' || !('caches' in window)) {
      return;
    }
    let cancelled = false;
    window.caches
      .open('folio-articles-v2')
      .then((cache) => cache.keys())
      .then((requests) => {
        if (cancelled) return;
        const titles: string[] = [];
        for (const req of requests) {
          const url = new URL(req.url);
          if (url.pathname.startsWith('/api/wiki/summary/')) {
            const slug = url.pathname.replace('/api/wiki/summary/', '');
            const decoded = decodeURIComponent(slug).replace(/_/g, ' ').trim();
            if (decoded && !titles.includes(decoded)) {
              titles.push(decoded);
            }
          }
        }
        setCachedOfflineTitles(titles.slice(0, 8));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [status]);

  const executeWithRateLimitRetries = async <T,>(
    run: (signal: AbortSignal) => Promise<T>,
    controller: AbortController,
  ): Promise<T> => {
    for (let attempt = 0; attempt <= RATE_LIMIT_RETRY_DELAYS_SEC.length; attempt += 1) {
      try {
        return await run(controller.signal);
      } catch (err: unknown) {
        if (controller.signal.aborted) throw err;
        if (err instanceof DOMException && err.name === 'AbortError') throw err;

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

  const handleSelectDepth = useCallback(
    async (nextDepth: DepthLevel) => {
      if (isRewritingRef.current || isLoadingBody || !article) {
        return;
      }

      if (nextDepth === committedDepth && !failedRewriteLevel) {
        if (showingSourceWording) {
          setShowingSourceWording(false);
          if (rewrittenBlocks) {
            setDisplayedBlocks(rewrittenBlocks);
          }
        }
        return;
      }

      setFailedRewriteLevel(null);
      setDepthStatusMessage(null);
      setShowingSourceWording(false);
      setLitReceiptKey(null);

      // Update URL cleanly without triggering full reload
      const nextUrl = buildArticleHref(article.title, {
        depth: nextDepth === 'standard' ? undefined : nextDepth,
      });
      window.history.replaceState({ view: 'article' }, '', nextUrl);

      // Standard restores original Wikipedia text immediately and never calls Gemini
      if (nextDepth === 'standard') {
        setVisualDepth('standard');
        setCommittedDepth('standard');
        setRewrittenBlocks(null);
        setDisplayedBlocks(article.blocks);
        setLiveAnnouncement('Standard edition restored');
        return;
      }

      const contentHash = computeBlocksContentHash(article.blocks);
      const cached = readLocalDepthCache(article.title, nextDepth, contentHash);
      if (cached) {
        setVisualDepth(nextDepth);
        setCommittedDepth(nextDepth);
        setRewrittenBlocks(cached.blocks);
        setDisplayedBlocks(cached.blocks);
        setRewriteTransitionSeq((n) => n + 1);
        setLiveAnnouncement(
          nextDepth === 'simple' ? 'Simple edition poured' : 'Expert edition poured',
        );
        return;
      }

      // Single full-article server call with progressive NDJSON chunk updates
      isRewritingRef.current = true;
      setIsRewriting(true);
      setVisualDepth(nextDepth);
      setDepthStatusMessage('Pouring full edition…');

      const controller = new AbortController();
      rewriteAbortRef.current = controller;

      try {
        const result = await executeWithRateLimitRetries(
          (signal) =>
            requestArticleDepthRewrite({
              pageId: article.pageId,
              title: article.title,
              level: nextDepth,
              blocks: article.blocks,
              fullArticle: true,
              onProgressChunk: (progressiveBlocks, chunkIdx, total) => {
                if (controller.signal.aborted) return;
                setDisplayedBlocks(progressiveBlocks);
                setDepthStatusMessage(
                  total > 1
                    ? `Pouring section ${chunkIdx + 1} of ${total}…`
                    : 'Pouring full edition…',
                );
              },
              signal,
            }),
          controller,
        );

        if (controller.signal.aborted) return;

        const entry: CachedDepthEntry = {
          blocks: result.blocks,
          chunksCompleted: 1,
          totalChunks: 1,
        };
        writeLocalDepthCache(article.title, nextDepth, contentHash, entry);

        setRewrittenBlocks(entry.blocks);
        setDisplayedBlocks(entry.blocks);
        setCommittedDepth(nextDepth);
        setDepthStatusMessage(null);
        setFailedRewriteLevel(null);
        setRewriteTransitionSeq((n) => n + 1);
        setLiveAnnouncement(
          nextDepth === 'simple' ? 'Simple edition poured' : 'Expert edition poured',
        );
      } catch (err: unknown) {
        if (controller.signal.aborted) return;
        if (err instanceof DOMException && err.name === 'AbortError') return;

        // Silent non-blocking fallback to source text
        setVisualDepth(committedDepth);
        setDisplayedBlocks(
          committedDepth !== 'standard' && rewrittenBlocks
            ? rewrittenBlocks
            : article.blocks,
        );
        setDepthStatusMessage('Source text preserved — rewrite paused.');
        setFailedRewriteLevel(nextDepth);
      } finally {
        if (rewriteAbortRef.current === controller) {
          rewriteAbortRef.current = null;
        }
        isRewritingRef.current = false;
        setIsRewriting(false);
      }
    },
    [
      article,
      committedDepth,
      failedRewriteLevel,
      isLoadingBody,
      rewrittenBlocks,
      showingSourceWording,
    ],
  );

  // Honor ?depth=simple / ?depth=expert deep links once article finishes hydrating
  useEffect(() => {
    if (
      status === 'success' &&
      article &&
      !isLoadingBody &&
      initialDepth &&
      initialDepth !== 'standard' &&
      !initialDepthAppliedRef.current
    ) {
      initialDepthAppliedRef.current = true;
      void handleSelectDepth(initialDepth);
    }
  }, [status, article, isLoadingBody, initialDepth, handleSelectDepth]);

  const handleToggleSourceWording = useCallback(() => {
    if (!article || committedDepth === 'standard' || !rewrittenBlocks) {
      return;
    }
    setShowingSourceWording((prev) => {
      const next = !prev;
      setDisplayedBlocks(next ? article.blocks : rewrittenBlocks);
      return next;
    });
  }, [article, committedDepth, rewrittenBlocks]);

  // Compute transparent diff changelog when depth is simple or expert
  const rewriteDiffs = useMemo(() => {
    if (!article || committedDepth === 'standard' || !rewrittenBlocks) {
      return [];
    }
    return computeRewriteDiff(article.blocks, rewrittenBlocks);
  }, [article, committedDepth, rewrittenBlocks]);

  const effectiveDisplayedBlocks = useMemo(() => {
    if (isHoldSourcePeeking && article && committedDepth !== 'standard') {
      return article.blocks;
    }
    return displayedBlocks;
  }, [isHoldSourcePeeking, article, committedDepth, displayedBlocks]);

  // Extract structured sections, timeline, linked entities, and citation telemetry
  const sections = useMemo(
    () => groupArticleIntoSections(effectiveDisplayedBlocks),
    [effectiveDisplayedBlocks],
  );

  const timelineEvents = useMemo(
    () => extractArticleTimeline(effectiveDisplayedBlocks),
    [effectiveDisplayedBlocks],
  );

  const articlePlaces = useMemo(
    () => extractArticlePlaces(effectiveDisplayedBlocks, wikidataFacts),
    [effectiveDisplayedBlocks, wikidataFacts],
  );

  const linkedEntityNodes = useMemo(() => {
    const counts = new Map<string, number>();
    for (const block of effectiveDisplayedBlocks) {
      if (block.type !== 'paragraph' || !block.sentences) continue;
      for (const s of block.sentences) {
        for (const ent of s.entities ?? []) {
          counts.set(ent.title, (counts.get(ent.title) ?? 0) + 1);
        }
      }
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([title, weight]) => ({ title, weight }));
  }, [effectiveDisplayedBlocks]);

  const linkedEntities = useMemo(
    () => linkedEntityNodes.map((n) => n.title),
    [linkedEntityNodes],
  );

  const citationStats = useMemo(() => {
    let totalSentences = 0;
    let sourcedSentences = 0;
    for (const block of effectiveDisplayedBlocks) {
      if (block.type !== 'paragraph' || !block.sentences) continue;
      for (const s of block.sentences) {
        totalSentences += 1;
        if (s.refIds.some((id) => Boolean(referencesById[id]))) {
          sourcedSentences += 1;
        }
      }
    }
    return { totalSentences, sourcedSentences };
  }, [effectiveDisplayedBlocks, referencesById]);

  const readingMinutesLeft = useMemo(() => {
    let words = 0;
    for (const block of effectiveDisplayedBlocks) {
      if (block.type === 'paragraph' && block.text) {
        words += block.text.trim().split(/\s+/).length;
      }
    }
    return Math.max(1, Math.round(words / 220));
  }, [effectiveDisplayedBlocks]);

  const orderedFootnoteRefs = useMemo(() => {
    return Object.values(referencesById).sort((a, b) => {
      const na = Number.parseInt(a.label, 10);
      const nb = Number.parseInt(b.label, 10);
      if (Number.isFinite(na) && Number.isFinite(nb)) return na - nb;
      return a.label.localeCompare(b.label);
    });
  }, [referencesById]);

  // Open or focus receipt stub in the right rail WITHOUT moving desktop page scroll
  const handleOpenReceipt = useCallback(
    (
      key: string,
      sentenceText: string,
      refIds: string[],
      paragraphIndex = 0,
      sourceRect?: DOMRect,
    ) => {
      if (document.activeElement instanceof HTMLElement) {
        lastReceiptFocusRef.current = document.activeElement;
      }
      setOpenReceipts((prev) => {
        const filtered = prev.filter((item) => item.key !== key);
        const stub: OpenReceiptItem = {
          key,
          sentenceText,
          refIds,
          paragraphIndex,
          sourceRect: sourceRect
            ? {
                left: sourceRect.left,
                top: sourceRect.top,
                width: sourceRect.width,
                height: sourceRect.height,
              }
            : undefined,
        };
        return [stub, ...filtered].slice(0, 8);
      });
      setLitReceiptKey(key);
      setRailMode('receipts');
      setLiveAnnouncement('Slip opened');
      if (typeof window !== 'undefined' && window.innerWidth < 1280) {
        setIsMobileRailOpen(true);
        if (window.innerWidth < 768) {
          const target = document.querySelector(`[data-sentence-key="${CSS.escape(key)}"]`);
          if (target instanceof HTMLElement) {
            const rect = target.getBoundingClientRect();
            const desiredTop = window.innerHeight * 0.25;
            window.scrollBy({ top: rect.top - desiredTop, behavior: 'smooth' });
          }
        }
      }
    },
    [],
  );

  const handlePromoteReceipt = useCallback((key: string) => {
    setOpenReceipts((prev) => {
      const target = prev.find((item) => item.key === key);
      if (!target) return prev;
      return [target, ...prev.filter((item) => item.key !== key)];
    });
    setLitReceiptKey(key);
  }, []);

  const handleCloseReceipt = useCallback((key: string) => {
    setOpenReceipts((prev) => {
      const next = prev.filter((item) => item.key !== key);
      if (prev[0]?.key === key && lastReceiptFocusRef.current?.isConnected) {
        const focusEl = lastReceiptFocusRef.current;
        window.requestAnimationFrame(() => focusEl.focus());
      }
      return next;
    });
    setLitReceiptKey((prev) => (prev === key ? null : prev));
  }, []);

  const handleCloseAllReceipts = useCallback(() => {
    setOpenReceipts([]);
    setLitReceiptKey(null);
    if (lastReceiptFocusRef.current?.isConnected) {
      lastReceiptFocusRef.current.focus();
    }
  }, []);

  const handleFocusSentenceFromRail = useCallback((key: string) => {
    setLitReceiptKey(key);
    const el = document.querySelector(`[data-sentence-key="${CSS.escape(key)}"]`);
    if (el instanceof HTMLElement) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, []);

  const handleVerifyRef = useCallback(
    async (sentenceText: string, ref: ArticleReference) => {
      if (verifyingRefIds[ref.id]) return;
      setVerifyingRefIds((prev) => ({ ...prev, [ref.id]: true }));
      try {
        const result = await requestVerifyCitationClaim(sentenceText, ref);
        setVerificationByRefId((prev) => ({ ...prev, [ref.id]: result }));
      } catch (err: unknown) {
        setVerificationByRefId((prev) => ({
          ...prev,
          [ref.id]: {
            refId: ref.id,
            verdict: 'unverified',
            matchScore: 0,
            quotedPassage: null,
            rationale:
              err instanceof Error
                ? err.message
                : 'Unable to fetch source URL for automatic passage matching.',
            sourceUrl: ref.url,
          },
        }));
      } finally {
        setVerifyingRefIds((prev) => ({ ...prev, [ref.id]: false }));
      }
    },
    [verifyingRefIds],
  );

  // EntityPeek stack management (5+ hops preserving scroll & receipts)
  const handlePushEntity = useCallback((title: string, sentenceKey?: string) => {
    const clean = title.trim();
    if (!clean) return;
    if (sentenceKey) {
      setActiveEntityDimSentenceKey(sentenceKey);
    }
    setEntityStack((prev) => {
      if (prev[prev.length - 1]?.toLowerCase() === clean.toLowerCase()) {
        return prev;
      }
      return [...prev, clean];
    });
  }, []);

  const handlePopEntity = useCallback(() => {
    setEntityStack((prev) => {
      if (prev.length <= 1) {
        setActiveEntityDimSentenceKey(null);
        return [];
      }
      return prev.slice(0, -1);
    });
  }, []);

  const handleCloseEntityPeek = useCallback(() => {
    setEntityStack([]);
    setActiveEntityDimSentenceKey(null);
  }, []);

  // Scoped Ask inside active article
  const handleSubmitScopedAsk = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = scopedAskInput.trim();
    if (!q || !article || scopedAskLoading) return;
    setScopedAskLoading(true);
    setScopedAskError(null);
    try {
      const res = await requestScopedAsk({
        question: q,
        articleTitle: article.title,
        blocks: article.blocks,
        referencesById,
      });
      setScopedAskResult(res);
    } catch (err: unknown) {
      setScopedAskError(
        err instanceof Error ? err.message : 'Unable to answer using this article right now.',
      );
    } finally {
      setScopedAskLoading(false);
    }
  };

  // Sticky Notes per article
  const articleNotes = useMemo(() => {
    if (!article) return [];
    const targetTitle = article.title.toLowerCase();
    return notes.filter((n) => n.articleTitle.toLowerCase() === targetTitle);
  }, [notes, article]);

  paragraphTextsByIndexRef.current.clear();
  {
    let pCounter = 0;
    for (const block of effectiveDisplayedBlocks) {
      if (block.type === 'paragraph') {
        paragraphTextsByIndexRef.current.set(pCounter, getParagraphPlainText(block));
        pCounter += 1;
      }
    }
  }

  const flashHighlight = useCallback((kind: 'note' | 'anchor' | 'both', id: string) => {
    if (highlightTimerRef.current !== null) {
      window.clearTimeout(highlightTimerRef.current);
    }
    if (kind === 'note' || kind === 'both') setHighlightedNoteId(id);
    if (kind === 'anchor' || kind === 'both') setHighlightedAnchorId(id);
    highlightTimerRef.current = window.setTimeout(() => {
      setHighlightedNoteId(null);
      setHighlightedAnchorId(null);
      highlightTimerRef.current = null;
    }, 2200);
  }, []);

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current !== null) {
        window.clearTimeout(highlightTimerRef.current);
      }
    };
  }, []);

  const handleSelectSection = (sectionId: string) => {
    const target = document.getElementById(sectionId);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleJumpToParagraph = (paragraphIndex: number) => {
    const target = articleLayoutRef.current?.querySelector(
      `[data-note-paragraph-index="${paragraphIndex}"]`,
    );
    if (target instanceof HTMLElement) {
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const handleJumpToFirstConflict = () => {
    const target = document.getElementById('conflict-0');
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const handleClickUnderline = useCallback(
    (noteId: string) => {
      setRailMode('notes');
      if (typeof window !== 'undefined' && window.innerWidth < 1280) {
        setIsMobileRailOpen(true);
      }
      flashHighlight('note', noteId);
      window.setTimeout(() => {
        const noteEl = document.querySelector(`[data-sticky-note-id="${noteId}"]`);
        if (noteEl instanceof HTMLElement) {
          noteEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 60);
    },
    [flashHighlight],
  );

  const handleClickNoteCard = useCallback(
    (noteId: string) => {
      const container = articleLayoutRef.current;
      if (!container) return;
      const markEl = container.querySelector(`[data-note-underline-id="${noteId}"]`);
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

  // Jump cleanly to focused note when navigated from Notebook ("Go to spot")
  useEffect(() => {
    if (!focusedNoteId || status !== 'success' || isLoadingBody) return;
    const container = articleLayoutRef.current;
    if (!container) return;
    const targetNote = articleNotes.find((n) => n.id === focusedNoteId);
    if (!targetNote) return;

    setRailMode('notes');
    const timer = window.setTimeout(() => {
      const markEl = container.querySelector(`[data-note-underline-id="${focusedNoteId}"]`);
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

  // Selection detection inside the article body for showing floating "Pin a note" pill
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

      if (startEl.closest('[data-sticky-note-id], [data-conflict-card], input, textarea')) {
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

  // Global Article keyboard shortcuts (/, F, D, E, S hold-to-peek, Esc, ?)
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);

      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        onOpenCommandPalette();
        return;
      }

      if (isTyping) return;

      if (event.key === '/') {
        event.preventDefault();
        searchInputRef.current?.focus();
      } else if (event.key.toLowerCase() === 'f') {
        event.preventDefault();
        setFocusMode((v) => !v);
      } else if (event.key.toLowerCase() === 'd' && status === 'success' && !isRewritingRef.current) {
        event.preventDefault();
        const order: DepthLevel[] = ['simple', 'standard', 'expert'];
        const curIdx = order.indexOf(committedDepth);
        const nextLevel = order[(curIdx + 1) % order.length];
        void handleSelectDepth(nextLevel);
      } else if (
        event.key.toLowerCase() === 's' &&
        !event.repeat &&
        status === 'success' &&
        committedDepth !== 'standard' &&
        rewrittenBlocks
      ) {
        setIsHoldSourcePeeking(true);
      } else if (event.key.toLowerCase() === 'e' && lastHoveredEntity) {
        event.preventDefault();
        handlePushEntity(lastHoveredEntity);
      } else if (event.key === 'Escape') {
        if (entityStack.length > 0) return; // handled by EntityPeekPanel
        if (document.querySelector('[data-testid="constellation-dialog"]')) return;
        if (document.querySelector('[aria-label="Keyboard shortcuts"]')) return;
        if (openReceipts.length > 0) {
          event.preventDefault();
          const top = openReceipts[0];
          if (top) handleCloseReceipt(top.key);
        } else if (focusMode) {
          setFocusMode(false);
        }
      }
    };

    const onKeyUp = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === 's') {
        setIsHoldSourcePeeking(false);
      }
    };

    const onWindowBlur = () => setIsHoldSourcePeeking(false);

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onWindowBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onWindowBlur);
    };
  }, [
    committedDepth,
    entityStack.length,
    focusMode,
    handleCloseReceipt,
    handlePushEntity,
    handleSelectDepth,
    lastHoveredEntity,
    onOpenCommandPalette,
    openReceipts,
    rewrittenBlocks,
    status,
  ]);

  // Dynamic Article + BreadcrumbList JSON-LD, document title, OG tags & canonical URL
  useEffect(() => {
    if (status !== 'success' || !article) return;

    const prevTitle = document.title;
    document.title = `${article.title} — Folio`;

    const canonicalHref = `${window.location.origin}${buildArticleHref(article.title)}`;
    let canonical = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = canonicalHref;

    // Set per-article generated PNG share card OG image
    const ogImgUrl = `${window.location.origin}/api/og/${encodeURIComponent(
      article.title.replace(/\s+/g, '_'),
    )}.png?sourced=${citationStats.sourcedSentences}&total=${citationStats.totalSentences}`;
    const ogMeta = document.querySelector('meta[property="og:image"]');
    if (ogMeta) ogMeta.setAttribute('content', ogImgUrl);
    const ogAltMeta = document.querySelector('meta[property="og:image:alt"]');
    if (ogAltMeta) ogAltMeta.setAttribute('content', `${article.title} — Folio receipted edition`);
    const twMeta = document.querySelector('meta[name="twitter:image"]');
    if (twMeta) twMeta.setAttribute('content', ogImgUrl);

    const ldData = [
      {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: article.title,
        description: article.description || `Folio edition of ${article.title} with sentence-level receipts.`,
        url: canonicalHref,
        image: article.leadImage?.src || ogImgUrl,
        publisher: {
          '@type': 'Organization',
          name: 'Folio',
        },
        citation: orderedFootnoteRefs.slice(0, 12).map((r) => r.url || r.text),
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: 'Home',
            item: window.location.origin,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: article.title,
            item: canonicalHref,
          },
        ],
      },
    ];

    const scriptEl = document.createElement('script');
    scriptEl.type = 'application/ld+json';
    scriptEl.id = 'folio-article-jsonld';
    scriptEl.textContent = JSON.stringify(ldData);
    document.getElementById('folio-article-jsonld')?.remove();
    document.head.appendChild(scriptEl);

    return () => {
      document.title = prevTitle;
      document.getElementById('folio-article-jsonld')?.remove();
    };
  }, [
    status,
    article,
    citationStats.sourcedSentences,
    citationStats.totalSentences,
    orderedFootnoteRefs,
  ]);

  const handlePinSelectedNote = () => {
    if (!pendingPin || !article) return;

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
    setRailMode('notes');
    setAutoFocusNoteId(created.id);
    flashHighlight('both', created.id);

    if (typeof window !== 'undefined' && window.innerWidth < 1280) {
      setIsMobileRailOpen(true);
    }
  };

  const hasHeaderLeadFigure = Boolean(
    article?.leadImage && isValidFigurePlate(article.leadImage, true),
  );

  const sectionFigures = useMemo(() => {
    const mapped = assignFiguresToSections(
      sections,
      hasHeaderLeadFigure ? null : article?.leadImage,
      article?.figures ?? [],
      700,
    );
    const out: Record<number, AssignedSectionFigure | undefined> = {};
    mapped.forEach((fig, idx) => {
      if (fig) out[idx] = fig;
    });
    return out;
  }, [sections, hasHeaderLeadFigure, article?.leadImage, article?.figures]);

  return (
    <div
      className="min-h-screen flex flex-col bg-[var(--paper)] text-[var(--ink)]"
      data-reader-font={readerPrefs.font}
      data-reader-size={readerPrefs.size}
      data-reader-leading={readerPrefs.leading}
    >
      <div role="status" aria-live="polite" className="sr-only">
        {liveAnnouncement}
      </div>

      {/* Inked Reading Progress Rule */}
      {status === 'success' && article && <ReadingProgressBar contentKey={article.title} />}

      {/* Slim 44px Hide-on-Scroll Reader Header */}
      <ReaderChrome
        draftQuery={draftQuery}
        onDraftQueryChange={setDraftQuery}
        onSearch={(term) => onSearch(term)}
        searchInputRef={searchInputRef}
        notesCount={notes.length}
        readerPrefs={readerPrefs}
        onChangePrefs={handleChangePrefs}
        focusMode={focusMode}
        onToggleFocus={() => setFocusMode((v) => !v)}
        onOpenShortcuts={() => window.dispatchEvent(new CustomEvent('folio:open-shortcuts'))}
        onOpenCommandPalette={onOpenCommandPalette}
        onBack={onBack}
        onNavigate={onNavigate}
      />

      {/* Tablet / Mobile utility ribbon (< lg for Depth, < xl for Galley Slips / Sources / Notes) */}
      {status === 'success' && article && !focusMode && (
        <div className="no-print mx-auto flex w-full max-w-[1440px] flex-wrap items-center justify-between gap-4 px-4 pt-4 sm:px-8 xl:hidden">
          <div className="lg:hidden">
            <DepthJugControl
              variant="inline"
              depth={visualDepth}
              onSelectDepth={handleSelectDepth}
              isRewriting={isRewriting}
              disabled={isRewriting || isLoadingBody}
              statusMessage={isLoadingBody ? null : depthStatusMessage}
              showRetry={Boolean(failedRewriteLevel)}
              onRetry={() => failedRewriteLevel && void handleSelectDepth(failedRewriteLevel)}
              showingSourceWording={showingSourceWording || isHoldSourcePeeking}
              onToggleSourceWording={handleToggleSourceWording}
              onHoldSourceWording={setIsHoldSourcePeeking}
              diffCount={rewriteDiffs.length}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setRailMode('receipts');
                setIsMobileRailOpen(true);
              }}
              className="ds-pill-sm"
            >
              <FileText className="h-3.5 w-3.5 text-[var(--plate-ink)]" aria-hidden="true" strokeWidth={1.75} />
              <span>Slips ({openReceipts.length})</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setRailMode('sources');
                setIsMobileRailOpen(true);
              }}
              className="ds-pill-sm"
            >
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" strokeWidth={1.75} />
              <span>Sources ({orderedFootnoteRefs.length})</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setRailMode('notes');
                setIsMobileRailOpen(true);
              }}
              className="ds-pill-sm"
            >
              <NoteIcon className="h-3.5 w-3.5" aria-hidden="true" strokeWidth={1.75} />
              <span>Notes ({articleNotes.length})</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Three-Column Proof Sheet Spread */}
      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 pt-6 pb-16 sm:px-8 sm:pt-8 sm:pb-20">
        {status === 'loading' && (
          <div
            role="status"
            aria-live="polite"
            aria-label="Loading article"
            className="mx-auto flex max-w-[66ch] flex-col items-start py-10"
          >
            <span className="sr-only">Loading article for {searchTerm}</span>
            <p className="ds-eyebrow mb-3">Edition in press</p>
            <h1 className="ds-headline text-[42px] sm:text-[60px] mb-6 text-balance">
              {searchTerm}
            </h1>
            <PressRun caption="Setting type…" className="mb-8" />
            <div className="w-full space-y-3 border-t border-[var(--rule)] pt-6">
              <div data-skeleton-line="true" className="h-4 w-full bg-[var(--tan)]" />
              <div data-skeleton-line="true" className="h-4 w-11/12 bg-[var(--tan)]" />
              <div data-skeleton-line="true" className="h-4 w-5/6 bg-[var(--tan)]" />
              <div data-skeleton-line="true" className="h-4 w-3/4 bg-[var(--tan)]" />
            </div>
          </div>
        )}

        {status === 'not-found' && (
          <section className="mx-auto max-w-xl py-12 text-center">
            <PressJamIllustration kind="crumpled" className="mb-5" />
            <Headline align="center" className="mb-6 text-balance">
              We couldn&rsquo;t find that.
            </Headline>

            {suggestedTitles.length > 0 && (
              <div className="mb-8 flex flex-col items-center gap-4">
                <p className="ds-label text-[var(--ink-2)]">Did you mean</p>
                <div className="flex flex-wrap justify-center gap-2">
                  {suggestedTitles.map((title) => (
                    <PillButton key={title} onClick={() => onSearch(title)}>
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
          <section className="mx-auto max-w-xl py-12 text-center">
            <PressJamIllustration kind="spill" className="mb-5" />
            <p className="ds-eyebrow mb-2">
              {typeof navigator !== 'undefined' && !navigator.onLine
                ? 'Set in lead — reading from your archive'
                : 'Press interrupted'}
            </p>
            <Headline align="center" className="mb-6 text-balance">
              Something went wrong
            </Headline>
            <div className="flex flex-wrap justify-center gap-3">
              <PillButton variant="primary" onClick={() => setReloadToken((n) => n + 1)}>
                Retry
              </PillButton>
              <PillButton onClick={onBack}>Return home</PillButton>
            </div>

            {cachedOfflineTitles.length > 0 && (
              <div className="mt-8 border-t border-[var(--rule)] pt-6 text-left">
                <p className="ds-eyebrow mb-3 text-center">
                  Available in your offline archive
                </p>
                <div className="flex flex-wrap justify-center gap-2">
                  {cachedOfflineTitles.map((title) => (
                    <PillButton key={title} size="sm" onClick={() => onSearch(title)}>
                      {title}
                    </PillButton>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        {status === 'disambiguation' && disambiguation && (
          <section aria-labelledby="disambiguation-headline" className="mx-auto max-w-2xl py-4">
            <header className="mb-10 text-center sm:mb-12">
              <Headline
                id="disambiguation-headline"
                align="center"
                sizeClassName="text-5xl text-balance sm:text-6xl md:text-7xl"
              >
                {disambiguation.title}
              </Headline>
              <div aria-hidden="true" className="mx-auto mt-8 h-[2px] w-14 bg-[var(--rule)]" />
            </header>

            <p className="ds-label mb-6 text-center text-[var(--ink-2)]">
              {disambiguation.title} may refer to:
            </p>

            <ul className="flex flex-wrap justify-center gap-2">
              {disambiguation.options.map((opt) => (
                <li key={opt.title}>
                  <PillButton onClick={() => onSearch(opt.title)} title={opt.description}>
                    {opt.title}
                  </PillButton>
                </li>
              ))}
            </ul>
          </section>
        )}

        {status === 'success' && article && (
          <div className="flex items-start justify-center gap-8 xl:gap-10">
            {/* Column 1: Spine (220px) */}
            {!focusMode && (
              <ArticleSpine
                depth={visualDepth}
                onSelectDepth={handleSelectDepth}
                isRewriting={isRewriting}
                isLoadingBody={isLoadingBody}
                depthStatusMessage={isLoadingBody ? null : depthStatusMessage}
                showRetry={Boolean(failedRewriteLevel)}
                onRetryDepth={() =>
                  failedRewriteLevel && void handleSelectDepth(failedRewriteLevel)
                }
                showingSourceWording={showingSourceWording || isHoldSourcePeeking}
                onToggleSourceWording={handleToggleSourceWording}
                onHoldSourceWording={setIsHoldSourcePeeking}
                diffCount={rewriteDiffs.length}
                sections={sections}
                onSelectSection={handleSelectSection}
                conflictCount={verifiedConflicts.length}
                isCheckingDisagreements={isCheckingDisagreements}
                onJumpToFirstConflict={handleJumpToFirstConflict}
                linkedEntities={linkedEntities}
                onPeekEntity={(title) => handlePushEntity(title)}
                onOpenScopedAsk={() => {
                  setScopedAskOpen(true);
                  window.setTimeout(() => {
                    document
                      .getElementById('scoped-ask-box')
                      ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    scopedAskInputRef.current?.focus();
                  }, 50);
                }}
                onToggleFocus={() => setFocusMode((v) => !v)}
                onPrint={() => window.print()}
                onOpenConstellation={() => setConstellationOpen(true)}
                onExportPoster={() => {
                  if (!article) return;
                  setLiveAnnouncement('Printing broadsheet poster PNG');
                  void import('../utils/posterExport').then(({ exportArticlePosterPng }) =>
                    exportArticlePosterPng({
                      title: article.title,
                      description: article.description,
                      wikidataId: article.wikidataId,
                      sourcedSentences: citationStats.sourcedSentences,
                      totalSentences: citationStats.totalSentences,
                      facts: wikidataFacts,
                      leadImageSrc: article.leadImage?.src,
                      darkTheme: document.documentElement.getAttribute('data-theme') === 'dark',
                    }).then(() => setLiveAnnouncement('Broadsheet poster downloaded')),
                  );
                }}
                readingMinutesLeft={readingMinutesLeft}
              />
            )}

            {/* Column 2: Center Editorial Document (max 66ch) */}
            <div
              ref={articleLayoutRef}
              className={`ds-reader-surface relative min-w-0 flex-1 ${
                focusMode ? 'mx-auto max-w-[66ch]' : 'max-w-[66ch]'
              }`}
              data-reader-font={readerPrefs.font}
              data-reader-size={readerPrefs.size}
              data-reader-leading={readerPrefs.leading}
            >
              <article aria-labelledby="article-headline" aria-busy={isRewriting}>
                <ArticleHeader
                  article={article}
                  committedDepth={committedDepth}
                  showingSourceWording={showingSourceWording || isHoldSourcePeeking}
                  sections={sections}
                  referencesById={referencesById}
                  verifiedConflicts={verifiedConflicts}
                  verificationByRefId={verificationByRefId}
                  sourcedSentences={citationStats.sourcedSentences}
                  totalSentences={citationStats.totalSentences}
                  onJumpToFirstConflict={handleJumpToFirstConflict}
                  onSelectSection={handleSelectSection}
                  onSelectSentenceKey={(sentenceKey) =>
                    handleFocusSentenceFromRail(sentenceKey)
                  }
                  onToggleFocus={() => setFocusMode((v) => !v)}
                  onNavigate={onNavigate}
                  onOpenConstellation={() => setConstellationOpen(true)}
                  onExportPoster={() => {
                    if (!article) return;
                    setLiveAnnouncement('Printing broadsheet poster PNG');
                    void import('../utils/posterExport').then(({ exportArticlePosterPng }) =>
                      exportArticlePosterPng({
                        title: article.title,
                        description: article.description,
                        wikidataId: article.wikidataId,
                        sourcedSentences: citationStats.sourcedSentences,
                        totalSentences: citationStats.totalSentences,
                        facts: wikidataFacts,
                        leadImageSrc: article.leadImage?.src,
                        darkTheme: document.documentElement.getAttribute('data-theme') === 'dark',
                      }).then(() => setLiveAnnouncement('Broadsheet poster downloaded')),
                    );
                  }}
                />

                <ArticleKeyFactsBlock
                  focusMode={focusMode}
                  wikidataFacts={wikidataFacts}
                  wikidataId={article.wikidataId}
                  loadingFacts={loadingFacts}
                />

                <ArticleBody
                  articleBodyRef={articleBodyRef}
                  sections={sections}
                  sectionFigures={sectionFigures}
                  committedDepth={committedDepth}
                  isRewriting={isRewriting}
                  isLoadingBody={isLoadingBody}
                  showingSourceWording={showingSourceWording}
                  isHoldSourcePeeking={isHoldSourcePeeking}
                  rewriteDiffs={rewriteDiffs}
                  rewriteTransitionSeq={rewriteTransitionSeq}
                  referencesById={referencesById}
                  verifiedConflicts={verifiedConflicts}
                  litReceiptKey={litReceiptKey}
                  entityStackLength={entityStack.length}
                  activeEntityDimSentenceKey={activeEntityDimSentenceKey}
                  articleNotes={articleNotes}
                  highlightedAnchorId={highlightedAnchorId}
                  onOpenReceipt={(key, sentenceText, refIds, pIdx, rect) =>
                    handleOpenReceipt(key, sentenceText, refIds, pIdx, rect)
                  }
                  onHoverCitation={setHoveredCitation}
                  onPushEntity={(title, sentenceKey) =>
                    handlePushEntity(title, sentenceKey)
                  }
                  onHoverEntity={setLastHoveredEntity}
                  onClickNoteUnderline={handleClickUnderline}
                />

                <ArticleTrailingBlocks
                  article={article}
                  focusMode={focusMode}
                  isLoadingBody={isLoadingBody}
                  committedDepth={committedDepth}
                  rewriteDiffs={rewriteDiffs}
                  totalSentences={citationStats.totalSentences}
                  showingSourceWording={showingSourceWording || isHoldSourcePeeking}
                  onToggleSourceWording={handleToggleSourceWording}
                  timelineEvents={timelineEvents}
                  places={articlePlaces}
                  onJumpToParagraph={handleJumpToParagraph}
                  scopedAskInputRef={scopedAskInputRef}
                  scopedAskOpen={scopedAskOpen}
                  onSetScopedAskOpen={setScopedAskOpen}
                  scopedAskInput={scopedAskInput}
                  onScopedAskInputChange={setScopedAskInput}
                  scopedAskLoading={scopedAskLoading}
                  scopedAskError={scopedAskError}
                  scopedAskResult={scopedAskResult}
                  onSubmitScopedAsk={handleSubmitScopedAsk}
                  orderedFootnoteRefs={orderedFootnoteRefs}
                  referencesById={referencesById}
                  onOpenReceipt={(key, sentenceText, refIds) =>
                    handleOpenReceipt(key, sentenceText, refIds)
                  }
                />
              </article>
            </div>

            {/* Column 3: Galley Receipt Rail (360px desktop + tablet drawer / phone bottom sheet) */}
            {!focusMode && (
              <ReceiptRail
                articleTitle={article.title}
                mode={railMode}
                onModeChange={setRailMode}
                openReceipts={openReceipts}
                referencesById={referencesById}
                disagreements={verifiedConflicts}
                verificationByRefId={verificationByRefId}
                verifyingRefIds={verifyingRefIds}
                onVerifyRef={(sentenceText, ref) => void handleVerifyRef(sentenceText, ref)}
                onCloseReceipt={handleCloseReceipt}
                onPromoteReceipt={handlePromoteReceipt}
                onCloseAllReceipts={handleCloseAllReceipts}
                onFocusSentence={handleFocusSentenceFromRail}
                notes={articleNotes}
                highlightedNoteId={highlightedNoteId}
                autoFocusNoteId={autoFocusNoteId}
                onUpdateNoteBody={onUpdateNoteBody}
                onUpdateNoteType={onUpdateNoteType}
                onDeleteNote={onDeleteNote}
                onScrollToNoteAnchor={(noteId) => handleClickNoteCard(noteId)}
                isMobileOpen={isMobileRailOpen}
                onCloseMobile={() => setIsMobileRailOpen(false)}
                isCheckingDisagreements={isCheckingDisagreements}
              />
            )}
          </div>
        )}
      </main>

      {/* Mobile & Focus Mode Mini 56px Depth Jug FAB */}
      {status === 'success' && article && !isLoadingBody && (
        <div className={focusMode ? 'block' : 'lg:hidden'}>
          <DepthJugControl
            variant="mini"
            depth={visualDepth}
            onSelectDepth={handleSelectDepth}
            isRewriting={isRewriting}
            disabled={isRewriting || isLoadingBody}
            statusMessage={depthStatusMessage}
            showingSourceWording={showingSourceWording || isHoldSourcePeeking}
            onToggleSourceWording={handleToggleSourceWording}
            onHoldSourceWording={setIsHoldSourcePeeking}
          />
        </div>
      )}

      {!focusMode && <Colophon onNavigate={onNavigate} />}

      {/* Desktop non-touch micro-tooltip when hovering [n] citation mark */}
      {hoveredCitation && (
        <div
          role="tooltip"
          style={{
            left: `${hoveredCitation.x}px`,
            top: `${hoveredCitation.y}px`,
          }}
          className="no-print pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-full max-w-[280px] rounded-xl border border-[var(--ink)] bg-[var(--paper-3)] px-3.5 py-2.5 text-left "
        >
          <p className="ds-mono text-[9.5px] font-bold uppercase tracking-[0.08em] text-[var(--plate-ink)]">
            {hoveredCitation.meta}
          </p>
          <p className="mt-1 ds-ui text-[11.5px] leading-snug text-[var(--ink)]">
            {hoveredCitation.text}
          </p>
        </div>
      )}

      {/* Floating "Pin a note" pill near active text selection */}
      {status === 'success' && article && pendingPin && (
        <button
          type="button"
          data-pin-note-pill="true"
          style={{
            left: `${pendingPin.left}px`,
            top: `${pendingPin.top}px`,
          }}
          onMouseDown={(event) => event.preventDefault()}
          onClick={handlePinSelectedNote}
          className="ds-pill-sm no-print fixed z-40 -translate-x-1/2 bg-[var(--paper-3)]"
        >
          <span aria-hidden="true" className="h-2 w-2 rounded-full bg-[var(--plate)]" />
          <span>Pin a note</span>
        </button>
      )}

      {/* Stackable EntityPeek Panel (Follow the Thread) */}
      <EntityPeekPanel
        stack={entityStack}
        onPushEntity={(title) => handlePushEntity(title)}
        onPopEntity={handlePopEntity}
        onJumpStackIndex={(idx) => setEntityStack((prev) => prev.slice(0, idx + 1))}
        onClose={handleCloseEntityPeek}
        onOpenFullArticle={(title) => {
          handleCloseEntityPeek();
          onSearch(title);
        }}
      />

      {status === 'success' && article && constellationOpen && (
        <Suspense fallback={null}>
          <ConstellationGraph
            open={constellationOpen}
            centerTitle={article.title}
            entities={linkedEntityNodes}
            onClose={() => setConstellationOpen(false)}
            onPeekEntity={(title) => {
              setConstellationOpen(false);
              handlePushEntity(title);
            }}
            onOpenFullArticle={(title) => {
              setConstellationOpen(false);
              onSearch(title);
            }}
          />
        </Suspense>
      )}
    </div>
  );
}
