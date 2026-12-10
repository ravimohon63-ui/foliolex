import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { m } from 'motion/react';
import { MOTION_DURATIONS_S, MOTION_EASE_ARRAY, useMotionOk } from '../motion';
import {
  fetchOnThisDayEntries,
  fetchWikipediaOutcome,
  type OnThisDayEntry,
} from '../services/wikipedia';
import { buildAskHref } from '../utils/routing';
import { FolioLogoMark } from './ds/FolioLogoMark';
import { Footer } from './home/Footer';
import { Hero } from './home/Hero';
import { Manifesto } from './home/Manifesto';
import { Masthead } from './home/Masthead';
import type { LiveProofData } from './home/ProofSheet';
import type { ThreePullsSourceData } from './home/ThreePulls';

const ThreePulls = lazy(() =>
  import('./home/ThreePulls').then((mod) => ({ default: mod.ThreePulls })),
);
const EntryIndex = lazy(() =>
  import('./home/EntryIndex').then((mod) => ({ default: mod.EntryIndex })),
);
const AlmanacTape = lazy(() =>
  import('./home/AlmanacTape').then((mod) => ({ default: mod.AlmanacTape })),
);

interface HomePageProps {
  query: string;
  onQueryChange: (nextValue: string) => void;
  onSearch: (searchTerm: string) => void;
  onNavigate: (href: string) => void;
  onOpenCommandPalette: () => void;
  notesCount: number;
}

const SUGGESTION_CHIPS = [
  'Photosynthesis',
  'Ada Lovelace',
  'CRISPR',
  'Quantum computing',
  'Climate change',
  'Napoleon Bonaparte',
  'Saturn',
  'Rosetta Stone',
  'COVID-19 pandemic',
  'Battle of Gettysburg',
  'Alan Turing',
  'Chloroplast',
] as const;

const WARMUP_STORAGE_KEY = 'folio:press-warmup-seen:v1';

export function HomePage({
  query,
  onQueryChange,
  onSearch,
  onNavigate,
  onOpenCommandPalette,
  notesCount,
}: HomePageProps) {
  const motionOk = useMotionOk();
  const [onThisDay, setOnThisDay] = useState<{ date: string; items: OnThisDayEntry[] }>({
    date: '',
    items: [],
  });
  const [loadingOtd, setLoadingOtd] = useState(true);
  const [liveProof, setLiveProof] = useState<LiveProofData | null>(null);
  const [proofLoading, setProofLoading] = useState(true);
  const [proofError, setProofError] = useState(false);
  const [threePullsSource, setThreePullsSource] = useState<ThreePullsSourceData | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  // First-visit tasteful press warm-up (max 1.1s, skippable, skipped under reduced motion)
  const [showWarmup, setShowWarmup] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
      return !window.sessionStorage.getItem(WARMUP_STORAGE_KEY);
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (!showWarmup) return;
    if (!motionOk) {
      setShowWarmup(false);
      return;
    }

    const dismiss = () => {
      try {
        window.sessionStorage.setItem(WARMUP_STORAGE_KEY, '1');
      } catch {
        // Ignore private browsing quota errors
      }
      setShowWarmup(false);
    };

    const timer = window.setTimeout(dismiss, 1050);
    window.addEventListener('pointerdown', dismiss, { once: true });
    window.addEventListener('keydown', dismiss, { once: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('pointerdown', dismiss);
      window.removeEventListener('keydown', dismiss);
    };
  }, [showWarmup, motionOk]);

  const loadLiveHomeEdition = useCallback((signal: AbortSignal) => {
    setProofLoading(true);
    setProofError(false);

    const run = async () => {
      const otd = await fetchOnThisDayEntries(signal).catch(() => ({
        date: '',
        items: [],
      }));
      if (signal.aborted) return;
      setOnThisDay(otd);
      setLoadingOtd(false);

      const candidateTitle = otd.items[0]?.articleTitle || 'Photosynthesis';
      const outcome = await fetchWikipediaOutcome(candidateTitle, signal).catch(() => null);
      if (signal.aborted) return;

      if (outcome?.kind !== 'article') {
        setProofLoading(false);
        setProofError(true);
        return;
      }

      const { fetchWikipediaReceipts } = await import('../services/wikipediaCitations');
      const receiptResult = await fetchWikipediaReceipts(outcome.article.pageId, signal).catch(
        () => null,
      );
      if (signal.aborted) return;

      if (!receiptResult) {
        setProofLoading(false);
        setProofError(true);
        return;
      }

      setThreePullsSource({
        articleTitle: outcome.article.title,
        blocks: receiptResult.blocks,
        referencesById: receiptResult.referencesById,
      });

      let foundProof: LiveProofData | null = null;
      for (const block of receiptResult.blocks) {
        if (block.type !== 'paragraph' || !block.sentences) continue;
        const cited = block.sentences.find(
          (s) => s.refIds.length > 0 && s.text.length > 45 && s.text.length < 240,
        );
        if (cited) {
          const ref = receiptResult.referencesById[cited.refIds[0]];
          if (ref) {
            foundProof = {
              articleTitle: outcome.article.title,
              sentenceText: cited.text,
              ref,
            };
            break;
          }
        }
      }

      setLiveProof(foundProof);
      setProofLoading(false);
      setProofError(!foundProof);
    };

    void run();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadLiveHomeEdition(controller.signal);
    return () => controller.abort();
  }, [loadLiveHomeEdition, reloadNonce]);

  const handleHeroSearch = (term: string) => {
    const trimmed = term.trim();
    if (!trimmed) return;
    if (trimmed.endsWith('?')) {
      onNavigate(buildAskHref(trimmed));
      return;
    }
    onSearch(trimmed);
  };

  // Real prompt suggestions built from live OTD titles when available
  const placeholderPrompts = [
    onThisDay.items[0]?.articleTitle
      ? `How does ${onThisDay.items[0].articleTitle} compare across primary sources?`
      : 'How do plants convert light into chemical energy?',
    'Ada Lovelace',
    'Why do ice ages cycle every 100,000 years?',
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[var(--paper)] text-[var(--ink)]">
      {/* Optional non-blocking 1.1s first-visit ink warm-up */}
      {showWarmup && motionOk && (
        <m.div
          aria-hidden="true"
          initial={{ y: 0 }}
          animate={{ y: '-100%' }}
          transition={{
            duration: MOTION_DURATIONS_S.d520,
            delay: 0.45,
            ease: MOTION_EASE_ARRAY.press,
          }}
          className="fixed inset-0 z-[var(--z-curtain)] flex items-center justify-center bg-[var(--ink)] text-[var(--paper)] pointer-events-none"
        >
          <div className="flex items-center gap-4">
            <FolioLogoMark size={38} />
            <span className="ds-headline text-[42px] leading-none text-[var(--paper)]">
              FOLIO
            </span>
          </div>
        </m.div>
      )}

      <Masthead
        onNavigate={onNavigate}
        onOpenCommandPalette={onOpenCommandPalette}
        notesCount={notesCount}
      />

      <main className="flex-1">
        <Hero
          query={query}
          onQueryChange={onQueryChange}
          onSubmitQuery={handleHeroSearch}
          onSelectTopic={onSearch}
          suggestions={SUGGESTION_CHIPS}
          placeholderPrompts={placeholderPrompts}
          proof={liveProof}
          proofLoading={proofLoading}
          proofError={proofError}
          onRetryProof={() => setReloadNonce((n) => n + 1)}
        />

        <Suspense fallback={<div className="min-h-[320px]" aria-hidden="true" />}>
          <ThreePulls
            sourceData={threePullsSource}
            loading={proofLoading}
            onNavigate={onNavigate}
          />
        </Suspense>

        <Manifesto />

        <Suspense fallback={<div className="min-h-[280px]" aria-hidden="true" />}>
          <EntryIndex onNavigate={onNavigate} />
        </Suspense>

        <Suspense fallback={<div className="min-h-[280px]" aria-hidden="true" />}>
          <AlmanacTape
            dateLabel={onThisDay.date}
            items={onThisDay.items}
            loading={loadingOtd}
            onSelectArticle={onSearch}
          />
        </Suspense>
      </main>

      <Footer onNavigate={onNavigate} />
    </div>
  );
}
