import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ArrowLeft,
  BookOpen,
  FileText,
  GitCompareArrows,
  Maximize2,
  MessageSquareText,
  Minimize2,
  Scale,
  Send,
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
} from '../utils/articleSections';
import {
  buildTitleDepthCacheKey,
  computeBlocksContentHash,
  parseCachedDepthEntry,
  type CachedDepthEntry,
  type DepthLevel,
} from '../utils/depthRewrite';
import { computeRewriteDiff } from '../utils/diffEngine';
import {
  buildArticleHref,
  buildCompareHref,
} from '../utils/routing';
import { extractSourceDisagreements } from '../utils/sourceDisagreements';
import {
  inferReferenceMetadata,
  type ArticleReference,
  type InlineEntityMention,
  type SourceDisagreement,
  type SourceVerificationResult,
} from '../utils/sourceReceipts';
import {
  getParagraphPlainText,
  resolveParagraphHighlightRanges,
  splitSentenceWithNoteHighlights,
  type StickyNote,
  type StickyNoteType,
} from '../utils/stickyNotes';
import { extractArticleTimeline } from '../utils/timeline';
import type {
  ArticleBlock,
  DisambiguationOption,
  KeyFactRow,
  WikipediaArticle,
} from '../utils/wikipediaParser';
import { ArticleSectionsNav } from './ds/ArticleSectionsNav';
import { ArticleSpine } from './ds/ArticleSpine';
import { Colophon } from './ds/Colophon';
import { ConflictCard } from './ds/ConflictCard';
import { DepthJugControl } from './ds/DepthJugControl';
import { DiffBlock } from './ds/DiffBlock';
import { DuotoneFigure } from './ds/DuotoneFigure';
import { EntityPeekPanel } from './ds/EntityPeekPanel';
import { FolioLogoMark } from './ds/FolioLogoMark';
import { Headline } from './ds/Headline';
import { KeyFactsTable } from './ds/KeyFactsTable';
import { PillButton } from './ds/PillButton';
import {
  readReaderPreferences,
  ReaderControls,
  ShortcutsSheet,
  writeReaderPreferences,
  type ReaderPreferences,
} from './ds/ReaderControls';
import { ReadingProgressBar } from './ds/ReadingProgressBar';
import { ReceiptRail, type RailTabMode } from './ds/ReceiptRail';
import type { OpenReceiptItem } from './ds/ReceiptStub';
import { RevealSection } from './ds/RevealSection';
import { SearchBar } from './ds/SearchBar';
import { ThemeToggle } from './ds/ThemeToggle';
import { TimelinePanel } from './ds/TimelinePanel';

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

  // Thread / EntityPeek state
  const [entityStack, setEntityStack] = useState<string[]>([]);
  const [activeEntityDimSentenceKey, setActiveEntityDimSentenceKey] = useState<string | null>(null);
  const [lastHoveredEntity, setLastHoveredEntity] = useState<string | null>(null);

  // Depth Jug state (full-article one-shot rewrite + ChangeLog diff)
  const [visualDepth, setVisualDepth] = useState<DepthLevel>('standard');
  const [committedDepth, setCommittedDepth] = useState<DepthLevel>('standard');
  const [rewrittenBlocks, setRewrittenBlocks] = useState<ArticleBlock[] | null>(null);
  const [showingSourceWording, setShowingSourceWording] = useState(false);
  const [isRewriting, setIsRewriting] = useState(false);
  const [depthStatusMessage, setDepthStatusMessage] = useState<string | null>(null);
  const [failedRewriteLevel, setFailedRewriteLevel] = useState<Exclude<DepthLevel, 'standard'> | null>(
    null,
  );

  // Scoped Ask inside article
  const [scopedAskOpen, setScopedAskOpen] = useState(false);
  const [scopedAskInput, setScopedAskInput] = useState('');
  const [scopedAskLoading, setScopedAskLoading] = useState(false);
  const [scopedAskResult, setScopedAskResult] = useState<ScopedAskResult | null>(null);
  const [scopedAskError, setScopedAskError] = useState<string | null>(null);

  // Reading craft: focus mode, preferences, shortcuts modal
  const [focusMode, setFocusMode] = useState(false);
  const [readerPrefs, setReaderPrefs] = useState<ReaderPreferences>(() =>
    readReaderPreferences(),
  );
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  // Sticky Notes pinning & highlights
  const [pendingPin, setPendingPin] = useState<PendingPinSelection | null>(null);
  const [highlightedNoteId, setHighlightedNoteId] = useState<string | null>(null);
  const [highlightedAnchorId, setHighlightedAnchorId] = useState<string | null>(null);
  const [autoFocusNoteId, setAutoFocusNoteId] = useState<string | null>(null);

  const [status, setStatus] = useState<FetchStatus>('loading');
  const [reloadToken, setReloadToken] = useState(0);

  const isRewritingRef = useRef(false);
  const rewriteAbortRef = useRef<AbortController | null>(null);
  const initialDepthAppliedRef = useRef(false);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const scopedAskInputRef = useRef<HTMLInputElement | null>(null);
  const articleLayoutRef = useRef<HTMLDivElement | null>(null);
  const articleBodyRef = useRef<HTMLDivElement | null>(null);
  const paragraphTextsByIndexRef = useRef<Map<number, string>>(new Map());
  const highlightTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setDraftQuery(searchTerm);
  }, [searchTerm]);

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
        return;
      }

      const contentHash = computeBlocksContentHash(article.blocks);
      const cached = readLocalDepthCache(article.title, nextDepth, contentHash);
      if (cached) {
        setVisualDepth(nextDepth);
        setCommittedDepth(nextDepth);
        setRewrittenBlocks(cached.blocks);
        setDisplayedBlocks(cached.blocks);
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

  // Extract structured sections, timeline, linked entities, and citation telemetry
  const sections = useMemo(
    () => groupArticleIntoSections(displayedBlocks),
    [displayedBlocks],
  );

  const timelineEvents = useMemo(
    () => extractArticleTimeline(displayedBlocks),
    [displayedBlocks],
  );

  const linkedEntities = useMemo(() => {
    const counts = new Map<string, number>();
    for (const block of displayedBlocks) {
      if (block.type !== 'paragraph' || !block.sentences) continue;
      for (const s of block.sentences) {
        for (const ent of s.entities ?? []) {
          counts.set(ent.title, (counts.get(ent.title) ?? 0) + 1);
        }
      }
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([title]) => title);
  }, [displayedBlocks]);

  const citationStats = useMemo(() => {
    let totalSentences = 0;
    let sourcedSentences = 0;
    for (const block of displayedBlocks) {
      if (block.type !== 'paragraph' || !block.sentences) continue;
      for (const s of block.sentences) {
        totalSentences += 1;
        if (s.refIds.some((id) => Boolean(referencesById[id]))) {
          sourcedSentences += 1;
        }
      }
    }
    return { totalSentences, sourcedSentences };
  }, [displayedBlocks, referencesById]);

  const orderedFootnoteRefs = useMemo(() => {
    return Object.values(referencesById).sort((a, b) => {
      const na = Number.parseInt(a.label, 10);
      const nb = Number.parseInt(b.label, 10);
      if (Number.isFinite(na) && Number.isFinite(nb)) return na - nb;
      return a.label.localeCompare(b.label);
    });
  }, [referencesById]);

  // Open or focus receipt stub in the right rail WITHOUT moving page scroll
  const handleOpenReceipt = useCallback(
    (key: string, sentenceText: string, refIds: string[], paragraphIndex = 0) => {
      setOpenReceipts((prev) => {
        const filtered = prev.filter((item) => item.key !== key);
        const stub: OpenReceiptItem = {
          key,
          sentenceText,
          refIds,
          paragraphIndex,
        };
        return [stub, ...filtered].slice(0, 8);
      });
      setLitReceiptKey(key);
      setRailMode('receipts');
      if (typeof window !== 'undefined' && window.innerWidth < 1280) {
        setIsMobileRailOpen(true);
      }
    },
    [],
  );

  const handleCloseReceipt = useCallback((key: string) => {
    setOpenReceipts((prev) => prev.filter((item) => item.key !== key));
    setLitReceiptKey((prev) => (prev === key ? null : prev));
  }, []);

  const handleCloseAllReceipts = useCallback(() => {
    setOpenReceipts([]);
    setLitReceiptKey(null);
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
    for (const block of displayedBlocks) {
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

  // Global Article keyboard shortcuts (/, F, D, E, Esc, ?)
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
      } else if (event.key === '?' || (event.shiftKey && (event.key === '/' || event.code === 'Slash'))) {
        event.preventDefault();
        setShortcutsOpen((v) => !v);
      } else if (event.key.toLowerCase() === 'd' && status === 'success' && !isRewritingRef.current) {
        event.preventDefault();
        const order: DepthLevel[] = ['simple', 'standard', 'expert'];
        const curIdx = order.indexOf(committedDepth);
        const nextLevel = order[(curIdx + 1) % order.length];
        void handleSelectDepth(nextLevel);
      } else if (event.key.toLowerCase() === 'e' && lastHoveredEntity) {
        event.preventDefault();
        handlePushEntity(lastHoveredEntity);
      } else if (event.key === 'Escape') {
        if (entityStack.length > 0) return; // handled by EntityPeekPanel
        if (shortcutsOpen) return;
        if (openReceipts.length > 0) {
          event.preventDefault();
          const top = openReceipts[0];
          if (top) handleCloseReceipt(top.key);
        } else if (focusMode) {
          setFocusMode(false);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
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
    shortcutsOpen,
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

    // Set per-article generated share card OG image
    const ogImgUrl = `${window.location.origin}/api/og/${encodeURIComponent(
      article.title.replace(/\s+/g, '_'),
    )}.svg?sourced=${citationStats.sourcedSentences}&total=${citationStats.totalSentences}`;
    const ogMeta = document.querySelector('meta[property="og:image"]');
    if (ogMeta) ogMeta.setAttribute('content', ogImgUrl);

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

  const renderTextWithHighlightsAndEntities = (
    text: string,
    startOffset: number,
    paragraphRanges: ReturnType<typeof resolveParagraphHighlightRanges>,
    entities: readonly InlineEntityMention[] | undefined,
    sentenceStart: number,
    sentenceKey: string,
    keyBase: string,
  ) => {
    // First split sticky note ranges inside this sentence
    const segments =
      paragraphRanges.length > 0
        ? splitSentenceWithNoteHighlights(text, startOffset, paragraphRanges)
        : [{ text, noteId: null }];

    const renderEntitiesInsidePlainChunk = (chunkText: string, chunkLocalOffset: number) => {
      if (!entities || entities.length === 0) {
        return chunkText;
      }

      const chunkStartInSentence = chunkLocalOffset;
      const chunkEndInSentence = chunkStartInSentence + chunkText.length;

      const overlapping = entities.filter(
        (ent) => ent.startOffset >= chunkStartInSentence && ent.endOffset <= chunkEndInSentence,
      );
      if (overlapping.length === 0) {
        return chunkText;
      }

      const parts: React.ReactNode[] = [];
      let cursor = 0;
      for (const ent of overlapping) {
        const relStart = ent.startOffset - chunkStartInSentence;
        const relEnd = ent.endOffset - chunkStartInSentence;
        if (relStart < cursor || relEnd > chunkText.length) continue;
        if (relStart > cursor) {
          parts.push(chunkText.slice(cursor, relStart));
        }
        const mentionText = chunkText.slice(relStart, relEnd);
        parts.push(
          <button
            key={`${keyBase}-ent-${relStart}`}
            type="button"
            data-entity-chip="true"
            onClick={() => handlePushEntity(ent.title, sentenceKey)}
            onMouseEnter={() => setLastHoveredEntity(ent.title)}
            className="inline border-b-[1.5px] border-[var(--orange)]/80 bg-[var(--orange-soft)]/30 px-[1px] rounded-[2px] text-inherit font-inherit leading-inherit transition-colors hover:bg-[var(--orange-soft)] cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--orange)]"
          >
            {mentionText}
          </button>,
        );
        cursor = relEnd;
      }
      if (cursor < chunkText.length) {
        parts.push(chunkText.slice(cursor));
      }
      return parts;
    };

    let runningOffsetInSentence = startOffset - sentenceStart;

    return segments.map((seg, segIdx) => {
      const segLocalOffset = Math.max(0, runningOffsetInSentence);
      runningOffsetInSentence += seg.text.length;

      if (!seg.noteId) {
        return (
          <span key={`${keyBase}-txt-${segIdx}`}>
            {renderEntitiesInsidePlainChunk(seg.text, segLocalOffset)}
          </span>
        );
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
          className={`inline text-inherit underline decoration-[var(--orange)] decoration-[2.5px] underline-offset-[4px] rounded-[2px] cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-[var(--orange)] ${
            isAnchorHighlighted
              ? 'bg-[var(--orange-soft)]'
              : 'bg-[var(--orange-soft)]/50 hover:bg-[var(--orange-soft)]'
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
      return renderTextWithHighlightsAndEntities(
        block.text,
        0,
        paragraphRanges,
        undefined,
        0,
        `${keyPrefix}-plain`,
        keyPrefix,
      );
    }

    let charCursor = 0;

    return block.sentences.map((sentence, sIdx) => {
      const leadingSpaceStart = charCursor;
      const leadingSpace =
        sIdx > 0 ? (
          <span key={`${keyPrefix}-sp-${sIdx}`}>
            {renderTextWithHighlightsAndEntities(
              ' ',
              leadingSpaceStart,
              paragraphRanges,
              undefined,
              leadingSpaceStart,
              `${keyPrefix}-${sIdx}`,
              `${keyPrefix}-sp-${sIdx}`,
            )}
          </span>
        ) : null;
      if (sIdx > 0) charCursor += 1;

      const sentenceStart = charCursor;
      charCursor += sentence.text.length;

      const validRefIds = sentence.refIds.filter((id) => Boolean(referencesById[id]));
      const receiptKey = `${keyPrefix}-${sIdx}`;
      const isLit = litReceiptKey === receiptKey;
      const isDimmedByPeek =
        Boolean(entityStack.length > 0 && activeEntityDimSentenceKey) &&
        activeEntityDimSentenceKey !== receiptKey;

      const labels = validRefIds
        .map((id) => referencesById[id]?.label || id)
        .filter(Boolean);
      const firstRef = validRefIds[0] ? referencesById[validRefIds[0]] : null;

      return (
        <span
          key={receiptKey}
          data-sentence-key={receiptKey}
          data-lit={isLit ? 'true' : undefined}
          className={`transition-opacity duration-200 ${isDimmedByPeek ? 'opacity-45' : 'opacity-100'}`}
        >
          {leadingSpace}
          <span className={isLit ? 'ds-sentence-lit transition-colors' : undefined}>
            {renderTextWithHighlightsAndEntities(
              sentence.text,
              sentenceStart,
              paragraphRanges,
              sentence.entities,
              sentenceStart,
              receiptKey,
              receiptKey,
            )}
          </span>

          {validRefIds.length > 0 && (
            <button
              type="button"
              data-receipt-btn="true"
              aria-label={`Show source ${labels.join(', ')} for this sentence`}
              aria-expanded={isLit}
              onClick={() => handleOpenReceipt(receiptKey, sentence.text, validRefIds)}
              onMouseEnter={(e) => {
                if (typeof window !== 'undefined' && window.matchMedia?.('(hover: hover)').matches && firstRef) {
                  const meta = inferReferenceMetadata(firstRef);
                  const rect = e.currentTarget.getBoundingClientRect();
                  setHoveredCitation({
                    text: firstRef.text.slice(0, 110) + (firstRef.text.length > 110 ? '…' : ''),
                    meta: `${meta.tierLabel}${meta.domain ? ` · ${meta.domain}` : ''}`,
                    x: Math.min(Math.max(rect.left, 140), window.innerWidth - 150),
                    y: rect.top - 10,
                  });
                }
              }}
              onMouseLeave={() => setHoveredCitation(null)}
              className={`no-print inline-flex items-center justify-center align-super ml-[2px] mr-[2px] rounded px-1 py-[1px] ds-mono text-[10px] font-bold leading-none transition-transform duration-150 hover:-translate-y-[1px] cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--orange)] ${
                isLit
                  ? 'border border-[var(--ink)] bg-[var(--orange)] text-[#111111]'
                  : 'border border-[var(--rule)] bg-[var(--cream-2)] text-[var(--orange-ink)] hover:border-[var(--ink)] hover:bg-[var(--cream-3)]'
              }`}
            >
              [{labels[0]}
              {labels.length > 1 ? `+${labels.length - 1}` : ''}]
            </button>
          )}
        </span>
      );
    });
  };

  // Match paragraph-to-confirmed-conflict so ConflictCards appear inline right after the contested sentence's paragraph
  const conflictByParagraphText = useMemo(() => {
    const map = new Map<string, Array<{ conflict: SourceDisagreement; index: number }>>();
    verifiedConflicts.forEach((conflict, index) => {
      const target = (conflict.targetSentence || '').replace(/\s+/g, ' ').trim();
      const key = target.toLowerCase().slice(0, 80);
      const list = map.get(key) ?? [];
      list.push({ conflict, index });
      map.set(key, list);
    });
    return map;
  }, [verifiedConflicts]);

  const sectionFigures = useMemo(
    () => assignFiguresToSections(sections, article?.leadImage, article?.figures ?? [], 700),
    [sections, article?.leadImage, article?.figures],
  );

  return (
    <div
      className="min-h-screen flex flex-col bg-[var(--cream)] text-[var(--ink)]"
      data-reader-font={readerPrefs.font}
      data-reader-size={readerPrefs.size}
      data-reader-leading={readerPrefs.leading}
    >
      {status === 'success' && article && (
        <ReadingProgressBar
          contentKey={`${article.pageId}-${committedDepth}-${displayedBlocks.length}-${isLoadingBody}`}
        />
      )}

      {/* Masthead (hidden in Focus mode) */}
      {!focusMode ? (
        <header className="no-print mx-auto flex w-full max-w-[1380px] flex-wrap items-center justify-between gap-3 sm:gap-4 px-4 pt-5 pb-4 sm:px-8 border-b border-[var(--rule)]">
          <div className="flex items-center gap-5 sm:gap-7">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                onBack();
              }}
              className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 rounded-md focus-visible:outline-2 focus-visible:outline-[var(--orange)]"
            >
              <FolioLogoMark size={22} />
              <span className="ds-headline-sm text-[22px] leading-none">Folio</span>
            </a>

            <nav aria-label="Article navigation" className="flex items-center gap-5">
              <button
                type="button"
                onClick={onBack}
                className="ds-nav-link hidden sm:inline-flex"
              >
                <ArrowLeft aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={2} />
                <span>Home</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('/notebook')}
                className="ds-nav-link"
              >
                <span>Notebook</span>
                {notes.length > 0 && (
                  <span className="ds-mono text-[11px] font-semibold text-[var(--orange-ink)]">
                    ({notes.length})
                  </span>
                )}
              </button>
            </nav>
          </div>

          <SearchBar
            inputRef={searchInputRef}
            value={draftQuery}
            onChange={setDraftQuery}
            onSubmit={(next) => next.trim() && onSearch(next.trim())}
            placeholder="Search articles… (/)"
            className="order-3 w-full sm:order-none sm:ml-auto sm:w-[240px] md:w-[280px]"
          />

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenCommandPalette}
              aria-label="Open command palette"
              className="hidden md:inline-flex ds-pill-sm ds-mono text-[11px] text-[var(--ink-2)]"
            >
              <span>⌘K</span>
            </button>

            <ReaderControls
              prefs={readerPrefs}
              onChangePrefs={handleChangePrefs}
              focusMode={focusMode}
              onToggleFocus={() => setFocusMode((v) => !v)}
              onPrint={() => window.print()}
              onOpenShortcuts={() => setShortcutsOpen(true)}
            />

            <ThemeToggle compact />
          </div>
        </header>
      ) : (
        <div className="no-print fixed top-4 right-4 z-40">
          <PillButton onClick={() => setFocusMode(false)}>
            <Minimize2 className="h-4 w-4" aria-hidden="true" />
            <span>Exit Focus (F)</span>
          </PillButton>
        </div>
      )}

      {/* Tablet / Mobile compact utility ribbon (< lg for Depth, < xl for Receipts & Notes) */}
      {status === 'success' && article && !focusMode && (
        <div className="no-print mx-auto flex w-full max-w-[1380px] flex-wrap items-center justify-between gap-4 px-4 pt-4 sm:px-8 xl:hidden">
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
              showingSourceWording={showingSourceWording}
              onToggleSourceWording={handleToggleSourceWording}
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
              <FileText className="h-3.5 w-3.5 text-[var(--orange-ink)]" aria-hidden="true" />
              <span>Receipts ({openReceipts.length})</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setRailMode('sources');
                setIsMobileRailOpen(true);
              }}
              className="ds-pill-sm"
            >
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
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
              <NoteIcon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Notes ({articleNotes.length})</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Three-Column Editorial Spread */}
      <main className="mx-auto w-full max-w-[1380px] flex-1 px-4 pt-6 pb-16 sm:px-8 sm:pt-8 sm:pb-20">
        {status === 'loading' && (
          <div
            role="status"
            aria-live="polite"
            aria-label="Loading article"
            className="mx-auto flex max-w-[66ch] flex-col items-center py-8"
          >
            <span className="sr-only">Loading article for {searchTerm}</span>
            <div
              data-skeleton-headline="true"
              className="mb-8 h-14 w-3/4 rounded-lg bg-[var(--tan)] animate-pulse sm:h-16"
            />
            <div className="mb-8 h-[2px] w-14 bg-[var(--rule)]" />
            <div className="w-full space-y-4">
              <div data-skeleton-line="true" className="h-4 w-full rounded bg-[var(--tan)] animate-pulse" />
              <div data-skeleton-line="true" className="h-4 w-11/12 rounded bg-[var(--tan)] animate-pulse" />
              <div data-skeleton-line="true" className="h-4 w-5/6 rounded bg-[var(--tan)] animate-pulse" />
              <div data-skeleton-line="true" className="h-4 w-full rounded bg-[var(--tan)] animate-pulse" />
              <div data-skeleton-line="true" className="h-4 w-3/4 rounded bg-[var(--tan)] animate-pulse" />
            </div>
          </div>
        )}

        {status === 'not-found' && (
          <section className="mx-auto max-w-2xl py-12 text-center">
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
          <section className="mx-auto max-w-2xl py-12 text-center">
            <Headline align="center" className="mb-8 text-balance">
              Something went wrong
            </Headline>
            <PillButton onClick={() => setReloadToken((n) => n + 1)}>Retry</PillButton>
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
            {/* Column 1: Spine (232px) */}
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
                showingSourceWording={showingSourceWording}
                onToggleSourceWording={handleToggleSourceWording}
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
              />
            )}

            {/* Column 2: Center Editorial Document */}
            <div
              ref={articleLayoutRef}
              className={`ds-reader-surface relative min-w-0 flex-1 ${
                focusMode ? 'mx-auto max-w-[68ch]' : 'max-w-[68ch]'
              }`}
              data-reader-font={readerPrefs.font}
              data-reader-size={readerPrefs.size}
              data-reader-leading={readerPrefs.leading}
            >
              <article aria-labelledby="article-headline" aria-busy={isRewriting}>
                <header className="mb-8 border-b border-[var(--rule-strong)] pb-6 sm:mb-10 sm:pb-8">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <span className="ds-eyebrow">
                      {citationStats.totalSentences > 0
                        ? `${citationStats.sourcedSentences} / ${citationStats.totalSentences} sentences receipted`
                        : 'Folio Edition'}
                    </span>

                    <div className="no-print flex flex-wrap items-center gap-2">
                      {verifiedConflicts.length > 0 && (
                        <button
                          type="button"
                          onClick={handleJumpToFirstConflict}
                          className="ds-pill-sm ds-badge-clay ds-mono text-[10.5px] uppercase tracking-[0.06em]"
                        >
                          <Scale className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Contested ({verifiedConflicts.length})</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => onNavigate(buildCompareHref(article.title, ''))}
                        className="ds-pill-sm ds-mono text-[10.5px] uppercase tracking-[0.06em]"
                      >
                        <GitCompareArrows className="h-3.5 w-3.5 text-[var(--orange-ink)]" aria-hidden="true" />
                        <span>Compare</span>
                      </button>
                    </div>
                  </div>

                  <Headline
                    key={article.title}
                    id="article-headline"
                    align="left"
                    sizeClassName="text-[40px] sm:text-[56px] md:text-[64px] text-balance"
                  >
                    {article.title}
                  </Headline>

                  {article.description && (
                    <p className="mt-4 ds-serif text-[19px] italic leading-snug text-[var(--ink-2)]">
                      {article.description}
                    </p>
                  )}

                  <div className="no-print mt-4 flex flex-wrap items-center gap-2 lg:hidden">
                    <ArticleSectionsNav
                      sections={sections}
                      onSelectSection={handleSelectSection}
                    />
                    <button
                      type="button"
                      onClick={() => setFocusMode((v) => !v)}
                      className="ds-pill-sm"
                    >
                      <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Focus</span>
                    </button>
                  </div>
                </header>

                {/* Wikidata Key Facts Table */}
                {!focusMode && (
                  <KeyFactsTable
                    facts={wikidataFacts}
                    wikidataId={article.wikidataId}
                    loading={loadingFacts}
                    className="my-8"
                  />
                )}

                {/* Article Prose & Inline ConflictCards */}
                <div
                  ref={articleBodyRef}
                  className={`transition-opacity duration-200 ${
                    isRewriting ? 'opacity-65' : 'opacity-100'
                  }`}
                >
                  {(() => {
                    let leadRendered = false;
                    let globalParagraphIndex = 0;
                    let renderedConflictIdx = 0;

                    return sections.map((section, sectionIdx) => {
                      const firstParagraphIdx = section.blocks.findIndex(
                        (b) => b.type === 'paragraph',
                      );
                      const isNumberedSection = Boolean(section.numberLabel && section.title);
                      const assignedFigure = sectionFigures[sectionIdx] ?? null;

                      const SectionWrapper = sectionIdx > 0 ? RevealSection : 'section';

                      return (
                        <SectionWrapper
                          key={`${committedDepth}-${section.id}-${sectionIdx}`}
                          id={isNumberedSection ? section.id : undefined}
                          aria-labelledby={
                            isNumberedSection ? `${section.id}-heading` : undefined
                          }
                          className={
                            isNumberedSection
                              ? sectionIdx === 0
                                ? 'pt-2 scroll-mt-8'
                                : 'mt-12 border-t border-[var(--rule)] pt-8 scroll-mt-8 sm:mt-16 sm:pt-10'
                              : ''
                          }
                        >
                          {isNumberedSection && (
                            <div className="mb-4">
                              <span className="ds-eyebrow mb-2 block">
                                {section.numberLabel} / SECTION
                              </span>
                              <h2 id={`${section.id}-heading`} className="ds-section-heading">
                                {section.title}
                              </h2>
                            </div>
                          )}

                          <div className="flex flex-col md:block md:flow-root">
                            {assignedFigure && (
                              <DuotoneFigure
                                figure={assignedFigure.figure}
                                float={assignedFigure.float}
                                priority={assignedFigure.isLead}
                                className="order-2 md:order-none"
                              />
                            )}

                            {section.blocks.map((block, blockIdx) => {
                              const prevBlock = blockIdx > 0 ? section.blocks[blockIdx - 1] : null;
                              const isPreOrFirstParagraph =
                                firstParagraphIdx === -1 || blockIdx <= firstParagraphIdx;
                              const orderClass = assignedFigure
                                ? isPreOrFirstParagraph
                                  ? 'order-1 md:order-none'
                                  : 'order-3 md:order-none'
                                : '';
                              const immediatelyFollowsMobilePlate =
                                Boolean(assignedFigure) &&
                                firstParagraphIdx !== -1 &&
                                blockIdx === firstParagraphIdx + 1;

                              if (block.type === 'heading') {
                                const headingMargin =
                                  blockIdx === 0
                                    ? ''
                                    : immediatelyFollowsMobilePlate
                                      ? 'mt-1 md:mt-7'
                                      : block.level === 3
                                        ? 'mt-7'
                                        : 'mt-6';

                                if (block.level === 3) {
                                  return (
                                    <h3
                                      key={`${committedDepth}-${sectionIdx}-h3-${blockIdx}`}
                                      className={`ds-article-heading pt-2 text-[21px] sm:text-[22px] ${headingMargin} ${orderClass}`.trim()}
                                    >
                                      {block.text}
                                    </h3>
                                  );
                                }
                                return (
                                  <h4
                                    key={`${committedDepth}-${sectionIdx}-h4-${blockIdx}`}
                                    className={`ds-article-heading pt-1 text-[18px] ${headingMargin} ${orderClass}`.trim()}
                                  >
                                    {block.text}
                                  </h4>
                                );
                              }

                              const currentParagraphIdx = globalParagraphIndex;
                              globalParagraphIndex += 1;

                              const isArticleLead = !leadRendered;
                              if (isArticleLead) {
                                leadRendered = true;
                              }

                              const isFirstSectionParagraph =
                                isNumberedSection && blockIdx === firstParagraphIdx;

                              let paraMarginClass = '';
                              if (blockIdx > 0) {
                                if (immediatelyFollowsMobilePlate) {
                                  paraMarginClass =
                                    prevBlock?.type === 'heading'
                                      ? 'mt-0 md:mt-3'
                                      : 'mt-0 md:mt-[1.2em]';
                                } else if (prevBlock?.type === 'heading') {
                                  paraMarginClass = prevBlock.level === 3 ? 'mt-3' : 'mt-2.5';
                                } else {
                                  paraMarginClass = 'mt-[1.2em]';
                                }
                              }

                              // Check if any verified ConflictCard attaches to a sentence inside this paragraph
                              const attachedConflicts: Array<{
                                conflict: SourceDisagreement;
                                index: number;
                              }> = [];
                              if (block.sentences) {
                                for (const s of block.sentences) {
                                  const key = s.text.replace(/\s+/g, ' ').trim().toLowerCase().slice(0, 80);
                                  const hits = conflictByParagraphText.get(key);
                                  if (hits) {
                                    for (const h of hits) {
                                      if (!attachedConflicts.some((a) => a.index === h.index)) {
                                        attachedConflicts.push(h);
                                      }
                                    }
                                  }
                                }
                              }

                              const renderedParagraph = isArticleLead ? (
                                <div className="mb-2 md:mb-6">
                                  <div aria-hidden="true" className="mb-4 h-[3px] w-12 bg-[var(--orange)]" />
                                  <p
                                    data-note-paragraph-index={currentParagraphIdx}
                                    className="ds-article-lead ds-drop-cap"
                                  >
                                    {renderParagraphInlineContent(
                                      block,
                                      `${committedDepth}-${sectionIdx}-p-${blockIdx}`,
                                      currentParagraphIdx,
                                    )}
                                  </p>
                                </div>
                              ) : (
                                <p
                                  data-note-paragraph-index={currentParagraphIdx}
                                  className={`ds-article-prose ${
                                    isFirstSectionParagraph ? 'ds-drop-cap' : ''
                                  }`.trim()}
                                >
                                  {renderParagraphInlineContent(
                                    block,
                                    `${committedDepth}-${sectionIdx}-p-${blockIdx}`,
                                    currentParagraphIdx,
                                  )}
                                </p>
                              );

                              const wrapClasses = `${paraMarginClass} ${orderClass}`.trim() || undefined;

                              if (attachedConflicts.length === 0) {
                                return (
                                  <div
                                    key={`${committedDepth}-${sectionIdx}-pwrap-${blockIdx}`}
                                    className={wrapClasses}
                                  >
                                    {renderedParagraph}
                                  </div>
                                );
                              }

                              return (
                                <div
                                  key={`${committedDepth}-${sectionIdx}-pwrap-${blockIdx}`}
                                  className={wrapClasses}
                                >
                                  {renderedParagraph}
                                  {attachedConflicts.map((item) => {
                                    const domId = `conflict-${renderedConflictIdx}`;
                                    renderedConflictIdx += 1;
                                    return (
                                      <ConflictCard
                                        key={`${domId}-${item.index}`}
                                        id={domId}
                                        conflict={item.conflict}
                                        referencesById={referencesById}
                                        onOpenReceiptIds={(claimText, ids) =>
                                          handleOpenReceipt(`conflict-${item.index}`, claimText, ids)
                                        }
                                      />
                                    );
                                  })}
                                </div>
                              );
                            })}
                          </div>
                        </SectionWrapper>
                      );
                    });
                  })()}
                </div>

                {isLoadingBody && (
                  <div
                    role="status"
                    aria-live="polite"
                    aria-label="Loading rest of article"
                    className="mt-8 space-y-4"
                  >
                    <span className="sr-only">Loading remaining article sections</span>
                    <div className="h-4 w-full rounded bg-[var(--tan)] animate-pulse" />
                    <div className="h-4 w-11/12 rounded bg-[var(--tan)] animate-pulse" />
                    <div className="h-4 w-5/6 rounded bg-[var(--tan)] animate-pulse" />
                    <div className="h-4 w-3/4 rounded bg-[var(--tan)] animate-pulse" />
                  </div>
                )}

                {/* Transparent Diff ChangeLog whenever depth !== standard */}
                <DiffBlock
                  level={committedDepth}
                  diffs={rewriteDiffs}
                  showingSourceWording={showingSourceWording}
                  onToggleSourceWording={handleToggleSourceWording}
                />

                {/* Dated Events Timeline */}
                {!isLoadingBody && !focusMode && (
                  <TimelinePanel
                    events={timelineEvents}
                    onJumpToParagraph={handleJumpToParagraph}
                    className="mt-12"
                  />
                )}

                {/* Scoped Follow-up Ask inside the article */}
                {!focusMode && (
                  <RevealSection
                    id="scoped-ask-box"
                    aria-label={`Ask a question about ${article.title}`}
                    className="ds-card-riso no-print mt-12 p-4 sm:p-6"
                  >
                    <div className="mb-4 flex items-center justify-between gap-2">
                      <span className="ds-eyebrow flex items-center gap-2">
                        <MessageSquareText className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Ask about {article.title} · Scoped with Receipts</span>
                      </span>
                      {!scopedAskOpen && (
                        <button
                          type="button"
                          onClick={() => {
                            setScopedAskOpen(true);
                            window.setTimeout(() => scopedAskInputRef.current?.focus(), 30);
                          }}
                          className="ds-mono text-[10.5px] font-bold underline decoration-[var(--orange)] underline-offset-4 cursor-pointer"
                        >
                          Open
                        </button>
                      )}
                    </div>

                    <form onSubmit={handleSubmitScopedAsk} className="flex flex-wrap gap-2">
                      <input
                        ref={scopedAskInputRef}
                        type="text"
                        value={scopedAskInput}
                        onFocus={() => setScopedAskOpen(true)}
                        onChange={(e) => setScopedAskInput(e.target.value)}
                        placeholder={`Ask a specific question grounded in this article…`}
                        aria-label={`Ask a question about ${article.title}`}
                        className="w-full min-w-0 sm:w-auto sm:flex-1 rounded-full border border-[var(--rule-strong)] bg-[var(--cream-3)] px-4 py-2 ds-ui text-[13.5px] font-medium text-[var(--ink)] placeholder:text-[var(--ink-3)] focus:border-[var(--orange)] focus:outline-none focus:ring-2 focus:ring-[var(--orange-soft)]"
                      />
                      <button
                        type="submit"
                        disabled={scopedAskLoading || !scopedAskInput.trim()}
                        className="ds-pill-button shrink-0 disabled:opacity-50"
                      >
                        <Send className="h-4 w-4" aria-hidden="true" />
                        <span>{scopedAskLoading ? 'Checking…' : 'Ask'}</span>
                      </button>
                    </form>

                    {scopedAskError && (
                      <p className="mt-4 ds-ui text-[13px] font-semibold text-[var(--clay)]">
                        {scopedAskError}
                      </p>
                    )}

                    {scopedAskResult && (
                      <div className="mt-4 border-t border-[var(--rule)] pt-4">
                        {!scopedAskResult.answerable ||
                        scopedAskResult.answerSentences.length === 0 ? (
                          <p className="ds-serif text-[16px] text-[var(--ink-2)]">
                            {scopedAskResult.reason ||
                              'The cited sources on this page do not directly confirm an answer to that question.'}
                          </p>
                        ) : (
                          <div className="space-y-2 ds-serif text-[16.5px] leading-relaxed text-[var(--ink)]">
                            <p>
                              {scopedAskResult.answerSentences.map((s, idx) => (
                                <span key={`ask-s-${idx}`}>
                                  {idx > 0 ? ' ' : ''}
                                  {s.text}
                                  {s.refIds.length > 0 && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleOpenReceipt(
                                          `scoped-ask-${idx}`,
                                          s.text,
                                          s.refIds,
                                        )
                                      }
                                      className="ml-1 inline-flex items-center rounded border border-[var(--rule-strong)] bg-[var(--cream-3)] px-1 py-[1px] ds-mono text-[10px] font-bold text-[var(--orange-ink)] align-super cursor-pointer"
                                    >
                                      [{s.refIds.map((r) => referencesById[r]?.label || r).join(',')}]
                                    </button>
                                  )}
                                </span>
                              ))}
                            </p>
                          </div>
                        )}
                      </div>
                    )}
                  </RevealSection>
                )}

                {/* Print / PDF Numbered Footnotes (hidden on screen, rendered on print) */}
                {orderedFootnoteRefs.length > 0 && (
                  <section className="print-only-footnotes" aria-label="Printed citations">
                    <h2 className="ds-serif text-[16pt] font-bold mb-4">
                      Sources &amp; Citations — {article.title}
                    </h2>
                    <ol className="space-y-2 text-[9.5pt] leading-snug">
                      {orderedFootnoteRefs.map((ref) => (
                        <li key={`print-fn-${ref.id}`}>
                          <strong>[{ref.label}]</strong> {ref.text}
                          {ref.url ? ` — ${ref.url}` : ''}
                        </li>
                      ))}
                    </ol>
                  </section>
                )}

                <footer className="mt-12 border-t border-[var(--rule)] pt-8 text-center">
                  <p className="ds-label text-[var(--ink-2)] leading-relaxed">
                    Text adapted from Wikipedia (
                    <a
                      href={article.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline decoration-[var(--rule)] underline-offset-4 hover:text-[var(--ink)] hover:decoration-[var(--orange)]"
                    >
                      {article.title}
                    </a>
                    ), licensed under{' '}
                    <a
                      href="https://creativecommons.org/licenses/by-sa/4.0/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline decoration-[var(--rule)] underline-offset-4 hover:text-[var(--ink)] hover:decoration-[var(--orange)]"
                    >
                      CC BY-SA 4.0
                    </a>
                    .
                  </p>
                </footer>
              </article>
            </div>

            {/* Column 3: Receipt Rail (356px desktop + mobile sheet drawer) */}
            {!focusMode && (
              <ReceiptRail
                mode={railMode}
                onModeChange={setRailMode}
                openReceipts={openReceipts}
                referencesById={referencesById}
                disagreements={verifiedConflicts}
                verificationByRefId={verificationByRefId}
                verifyingRefIds={verifyingRefIds}
                onVerifyRef={(sentenceText, ref) => void handleVerifyRef(sentenceText, ref)}
                onCloseReceipt={handleCloseReceipt}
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

      {!focusMode && <Colophon onNavigate={onNavigate} />}

      {/* Desktop non-touch micro-tooltip when hovering [n] citation mark */}
      {hoveredCitation && (
        <div
          role="tooltip"
          style={{
            left: `${hoveredCitation.x}px`,
            top: `${hoveredCitation.y}px`,
          }}
          className="no-print pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-full max-w-[280px] rounded-xl border border-[var(--rule-strong)] bg-[var(--cream-3)] px-3.5 py-2.5 text-left shadow-[var(--surface-shadow-hover)]"
        >
          <p className="ds-mono text-[9.5px] font-bold uppercase tracking-[0.08em] text-[var(--orange-ink)]">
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
          className="ds-pill-sm no-print fixed z-40 -translate-x-1/2 bg-[var(--cream-3)]"
        >
          <span aria-hidden="true" className="h-2 w-2 rounded-full bg-[var(--orange)]" />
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

      {/* Keyboard Shortcuts Modal (?) */}
      <ShortcutsSheet open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
    </div>
  );
}
