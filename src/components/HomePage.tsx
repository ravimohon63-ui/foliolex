import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { m } from 'motion/react';
import {
  MOTION_DURATIONS_S,
  MOTION_EASE_ARRAY,
  MOTION_SPRINGS,
  useMotionOk,
} from '../motion';
import {
  fetchOnThisDayEntries,
  fetchWikipediaOutcome,
  type OnThisDayEntry,
} from '../services/wikipedia';
import { buildAskHref } from '../utils/routing';
import { playPressThock, playStampClick } from '../utils/sound';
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

const RANDOM_PROOF_POOL = [
  'Rosetta Stone',
  'Photosynthesis',
  'Ada Lovelace',
  'Saturn',
  'CRISPR',
  'Voyager 1',
  'Archimedes',
  'Tardigrade',
  'Apollo 11',
  'Chloroplast',
] as const;

const WARMUP_STORAGE_KEY = 'folio:press-warmup-seen:v1';
const WARMUP_LETTERS = ['F', 'O', 'L', 'I', 'O'] as const;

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
  const [rollingTitle, setRollingTitle] = useState<string | null>(null);
  const [threePullsSource, setThreePullsSource] = useState<ThreePullsSourceData | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);
  const slotTimerRef = useRef<number | null>(null);

  // First-visit tasteful press warm-up (max 1.15s, skippable, skipped under ?autostart=1 or reduced motion)
  const [showWarmup, setShowWarmup] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      if (new URLSearchParams(window.location.search).get('autostart') === '1') return false;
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

    const timer = window.setTimeout(dismiss, 1150);
    window.addEventListener('pointerdown', dismiss, { once: true });
    window.addEventListener('keydown', dismiss, { once: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('pointerdown', dismiss);
      window.removeEventListener('keydown', dismiss);
    };
  }, [showWarmup, motionOk]);

  useEffect(() => {
    return () => {
      if (slotTimerRef.current) window.clearTimeout(slotTimerRef.current);
    };
  }, []);

  const loadProofForTitle = useCallback(async (title: string, signal: AbortSignal) => {
    setProofLoading(true);
    setProofError(false);

    const outcome = await fetchWikipediaOutcome(title, signal).catch(() => null);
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
  }, []);

  const loadLiveHomeEdition = useCallback(
    (signal: AbortSignal) => {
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
        await loadProofForTitle(candidateTitle, signal);
      };

      void run();
    },
    [loadProofForTitle],
  );

  useEffect(() => {
    const controller = new AbortController();
    loadLiveHomeEdition(controller.signal);
    return () => controller.abort();
  }, [loadLiveHomeEdition, reloadNonce]);

  const handlePullRandomProof = useCallback(() => {
    const current = liveProof?.articleTitle;
    const pool = RANDOM_PROOF_POOL.filter((t) => t !== current);
    const chosen = pool[Math.floor(Math.random() * pool.length)] || 'Rosetta Stone';

    if (!motionOk) {
      const controller = new AbortController();
      void loadProofForTitle(chosen, controller.signal);
      return;
    }

    let step = 0;
    const spinSteps = 5;
    const tick = () => {
      if (step < spinSteps) {
        const preview = RANDOM_PROOF_POOL[(step + Math.floor(Math.random() * 4)) % RANDOM_PROOF_POOL.length];
        setRollingTitle(preview);
        playPressThock();
        step += 1;
        slotTimerRef.current = window.setTimeout(tick, 85);
      } else {
        setRollingTitle(null);
        playStampClick();
        const controller = new AbortController();
        void loadProofForTitle(chosen, controller.signal);
      }
    };
    tick();
  }, [liveProof?.articleTitle, loadProofForTitle, motionOk]);

  const handleHeroSearch = (term: string) => {
    const trimmed = term.trim();
    if (!trimmed) return;
    if (trimmed.endsWith('?')) {
      onNavigate(buildAskHref(trimmed));
      return;
    }
    onSearch(trimmed);
  };

  const placeholderPrompts = [
    onThisDay.items[0]?.articleTitle
      ? `How does ${onThisDay.items[0].articleTitle} compare across primary sources?`
      : 'How do plants convert light into chemical energy?',
    'Ada Lovelace',
    'Why do ice ages cycle every 100,000 years?',
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[var(--paper)] text-[var(--ink)]">
      {/* First-visit letterpress warm-up loader (<=1.15s, skippable, FOLIO stamped letter by letter) */}
      {showWarmup && motionOk && (
        <m.div
          aria-hidden="true"
          initial={{ y: 0 }}
          animate={{ y: '-100%' }}
          transition={{
            duration: MOTION_DURATIONS_S.d520,
            delay: 0.58,
            ease: MOTION_EASE_ARRAY.press,
          }}
          className="fixed inset-0 z-[var(--z-curtain)] flex flex-col items-center justify-center bg-[var(--ink)] text-[var(--paper)] pointer-events-none"
        >
          <div className="flex items-center gap-3 sm:gap-4">
            <FolioLogoMark size={38} />
            <div className="flex items-baseline gap-1">
              {WARMUP_LETTERS.map((ch, idx) => (
                <m.span
                  key={ch + idx}
                  initial={{ y: -18, opacity: 0, scale: 1.18 }}
                  animate={{ y: 0, opacity: 1, scale: 1 }}
                  transition={{
                    ...MOTION_SPRINGS.stamp,
                    delay: idx * 0.055,
                  }}
                  style={{ textShadow: '3px 3px 0 var(--plate)' }}
                  className="ds-headline text-[46px] sm:text-[62px] leading-none text-[var(--paper)]"
                >
                  {ch}
                </m.span>
              ))}
            </div>
          </div>
          <span className="mt-4 ds-mono text-[10px] uppercase tracking-[0.2em] text-[var(--paper)] opacity-70">
            SETTING TYPE · PRESS READY
          </span>
        </m.div>
      )}

      <Masthead
        onNavigate={onNavigate}
        onOpenCommandPalette={onOpenCommandPalette}
        notesCount={notesCount}
      />

      <main className="flex-1 overflow-x-clip">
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
          rollingTitle={rollingTitle}
          onRetryProof={() => setReloadNonce((n) => n + 1)}
          onPullRandomProof={handlePullRandomProof}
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
