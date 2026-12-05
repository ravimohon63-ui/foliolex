import { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  Calendar,
  Compass,
  FileText,
  GitBranch,
  GitCompareArrows,
  Layers,
  MessageSquareText,
  Scale,
  Sparkles,
} from 'lucide-react';
import { HOME_HERO_COPY } from '../design-system/scenes';
import {
  fetchOnThisDayEntries,
  fetchWikipediaOutcome,
  type OnThisDayEntry,
} from '../services/wikipedia';
import { fetchWikipediaReceipts } from '../services/wikipediaCitations';
import type { DepthLevel } from '../utils/depthRewrite';
import {
  buildArticleHref,
  buildAskHref,
  buildCompareHref,
} from '../utils/routing';
import type { ArticleReference } from '../utils/sourceReceipts';
import { Colophon } from './ds/Colophon';
import { DepthJugControl } from './ds/DepthJugControl';
import { EntityPeekPanel } from './ds/EntityPeekPanel';
import { FolioLogoMark } from './ds/FolioLogoMark';
import { LineArtHero } from './ds/LineArtHero';
import { PlateMark } from './ds/PlateMark';
import { PWAInstallButton } from './ds/PWAStatus';
import { ReceiptStub } from './ds/ReceiptStub';
import { SearchBar } from './ds/SearchBar';
import { ThemeToggle } from './ds/ThemeToggle';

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
] as const;

interface LiveProofData {
  articleTitle: string;
  sentenceText: string;
  ref: ArticleReference;
}

const DEMO_DEPTH_TEXTS: Record<
  DepthLevel,
  {
    text: string;
    diffNote: string;
  }
> = {
  simple: {
    text: 'Plants use chlorophyll inside green leaves to catch sunlight, turning water and carbon dioxide into sugar for energy and releasing oxygen.',
    diffNote: 'Replaced "oxygenic photosynthesis" and "carbohydrate molecules" with everyday words while keeping source [1].',
  },
  standard: {
    text: 'Photosynthesis is a system of biological processes by which photosynthetic organisms, such as most plants, algae, and cyanobacteria, convert light energy, typically from sunlight, into the chemical energy necessary to fuel their activities.',
    diffNote: 'Original Wikipedia wording preserved verbatim.',
  },
  expert: {
    text: 'In oxygenic photoautotrophs, thylakoid-bound photosystems harvest photons to drive electron transport, synthesizing ATP and NADPH that reduce inorganic CO2 into hexose phosphates via the Calvin–Benson cycle.',
    diffNote: 'Specified photosystems, ATP/NADPH intermediates, and the Calvin–Benson pathway grounded in [1].',
  },
};

export function HomePage({
  query,
  onQueryChange,
  onSearch,
  onNavigate,
  onOpenCommandPalette,
  notesCount,
}: HomePageProps) {
  const [onThisDay, setOnThisDay] = useState<{ date: string; items: OnThisDayEntry[] }>({
    date: '',
    items: [],
  });
  const [loadingOtd, setLoadingOtd] = useState(true);
  const [liveProof, setLiveProof] = useState<LiveProofData | null>(null);

  // Interactive micro-demo states
  const [proofStubOpen, setProofStubOpen] = useState(true);
  const [demoReceiptOpen, setDemoReceiptOpen] = useState(false);
  const [demoDepth, setDemoDepth] = useState<DepthLevel>('standard');
  const [peekStack, setPeekStack] = useState<string[]>([]);

  useEffect(() => {
    const controller = new AbortController();

    const loadHomeData = async () => {
      const otd = await fetchOnThisDayEntries(controller.signal).catch(() => ({
        date: '',
        items: [],
      }));
      if (controller.signal.aborted) return;
      setOnThisDay(otd);
      setLoadingOtd(false);

      // Pull a real live proof sentence + citation from On This Day's first entry or Ada Lovelace fallback
      const candidateTitle = otd.items[0]?.articleTitle || 'Photosynthesis';
      const outcome = await fetchWikipediaOutcome(candidateTitle, controller.signal).catch(
        () => null,
      );
      if (controller.signal.aborted || outcome?.kind !== 'article') return;

      const receiptResult = await fetchWikipediaReceipts(
        outcome.article.pageId,
        controller.signal,
      ).catch(() => null);
      if (controller.signal.aborted || !receiptResult) return;

      for (const block of receiptResult.blocks) {
        if (block.type !== 'paragraph' || !block.sentences) continue;
        const cited = block.sentences.find(
          (s) => s.refIds.length > 0 && s.text.length > 45 && s.text.length < 240,
        );
        if (cited) {
          const ref = receiptResult.referencesById[cited.refIds[0]];
          if (ref) {
            setLiveProof({
              articleTitle: outcome.article.title,
              sentenceText: cited.text,
              ref,
            });
            break;
          }
        }
      }
    };

    void loadHomeData();
    return () => controller.abort();
  }, []);

  const handleHeroSearch = (term: string) => {
    const trimmed = term.trim();
    if (!trimmed) return;
    if (trimmed.endsWith('?')) {
      onNavigate(buildAskHref(trimmed));
      return;
    }
    onSearch(trimmed);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--cream)] text-[var(--ink)]">
      {/* Masthead */}
      <header className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-6 pt-6 pb-4 sm:px-10 sm:pt-8">
        <div className="flex items-center gap-3">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 rounded-md focus-visible:outline-2 focus-visible:outline-[var(--orange)]"
          >
            <FolioLogoMark size={26} />
            <span
              className="ds-headline text-2xl sm:text-[28px] leading-none tracking-[0.02em]"
              style={{ textShadow: '2px 2px 0px var(--orange)' }}
            >
              {HOME_HERO_COPY.brandName}
            </span>
          </a>
          <PlateMark className="hidden md:inline-flex" />
        </div>

        <nav aria-label="Primary navigation" className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('/ask')}
            className="ds-pill-button min-h-[38px] px-3.5 py-1.5 text-[12px]"
          >
            <MessageSquareText className="h-3.5 w-3.5 text-[var(--orange)]" aria-hidden="true" />
            <span>Ask</span>
          </button>

          <button
            type="button"
            onClick={() =>
              onNavigate(buildCompareHref('Quantum computing', 'Artificial intelligence'))
            }
            className="ds-pill-button min-h-[38px] px-3.5 py-1.5 text-[12px]"
          >
            <GitCompareArrows className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Compare</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('/notebook')}
            className="ds-pill-button min-h-[38px] px-3.5 py-1.5 text-[12px]"
          >
            <span>Notebook</span>
            {notesCount > 0 && (
              <span className="ds-mono text-[10.5px] text-[var(--orange)]">({notesCount})</span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenCommandPalette}
            aria-label="Open command palette"
            className="hidden sm:inline-flex items-center rounded-full border-2 border-[var(--ink)] bg-[var(--cream-2)] px-3 py-1.5 ds-mono text-[11px] font-bold shadow-[0_3px_0_var(--orange)] hover:bg-[var(--cream-3)] cursor-pointer"
          >
            ⌘K
          </button>

          <PWAInstallButton />
          <ThemeToggle compact />
        </nav>
      </header>

      <main className="flex-1">
        {/* Hero: Clear above-the-fold thesis + search + 6 chips */}
        <section className="mx-auto max-w-5xl px-6 pt-4 pb-10 sm:px-10 sm:pt-8 sm:pb-12">
          <div className="flex flex-col items-center text-center">
            <div className="mb-4 w-[130px] sm:w-[156px]">
              <LineArtHero className="w-full h-auto max-h-none" />
            </div>

            <span className="ds-eyebrow mb-2">Read With Receipts · Open Encyclopedia</span>

            <h1
              className="ds-headline text-balance text-center mb-4"
              style={{ fontSize: 'clamp(56px, 10.5vw, 124px)' }}
            >
              {HOME_HERO_COPY.promptLine}
            </h1>

            <p className="font-['Newsreader'] text-[18px] sm:text-[21px] leading-[1.48] text-[var(--ink-2)] max-w-[46ch] mb-6">
              An encyclopedia typeset for deep reading, where every cited claim tears open a
              receipt in the margin—with live depth control and source conflicts surfaced in place.
            </p>

            <SearchBar
              size="lg"
              value={query}
              onChange={onQueryChange}
              onSubmit={handleHeroSearch}
              placeholder={HOME_HERO_COPY.searchPlaceholder}
              className="w-full max-w-xl"
            />

            {/* 6 Quick Topic Chips */}
            <div
              aria-label="Suggested topics"
              className="mt-5 flex flex-wrap items-center justify-center gap-2"
            >
              {SUGGESTION_CHIPS.map((topic) => (
                <button
                  key={topic}
                  type="button"
                  onClick={() => onSearch(topic)}
                  className="rounded-full border border-[var(--ink)] bg-[var(--cream-2)] px-3.5 py-1.5 font-['Archivo'] text-[12px] font-bold text-[var(--ink)] shadow-[2px_2px_0_var(--orange)] transition-transform hover:-translate-x-[1px] hover:-translate-y-[1px] hover:bg-[var(--cream-3)] cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--orange)]"
                >
                  {topic}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Proof Strip: Real live sentence + real torn ReceiptStub immediately visible */}
        <section
          aria-label="Live citation proof"
          className="mx-auto max-w-5xl px-6 pb-12 sm:px-10"
        >
          <div className="ds-card-riso rounded-2xl p-5 sm:p-7">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--rule)] pb-3">
              <span className="ds-eyebrow flex items-center gap-1.5">
                <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Proof Strip · Live Wikipedia Receipt</span>
              </span>
              {liveProof && (
                <button
                  type="button"
                  onClick={() => onSearch(liveProof.articleTitle)}
                  className="inline-flex items-center gap-1 ds-mono text-[10.5px] font-bold uppercase tracking-[0.06em] underline decoration-[var(--orange)] underline-offset-4 cursor-pointer"
                >
                  <span>Read {liveProof.articleTitle}</span>
                  <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                </button>
              )}
            </div>

            {!liveProof ? (
              <div className="grid grid-cols-1 gap-5 md:grid-cols-12 items-start">
                <div className="md:col-span-7 space-y-2.5">
                  <div className="h-5 w-full rounded bg-[var(--tan)] animate-pulse" />
                  <div className="h-5 w-11/12 rounded bg-[var(--tan)] animate-pulse" />
                  <div className="h-5 w-3/4 rounded bg-[var(--tan)] animate-pulse" />
                </div>
                <div className="md:col-span-5 h-32 rounded-xl bg-[var(--tan)] animate-pulse" />
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-6 md:grid-cols-12 items-start">
                <div className="md:col-span-7">
                  <p className="ds-mono mb-2 text-[10px] uppercase tracking-[0.12em] text-[var(--ink-3)]">
                    From &ldquo;{liveProof.articleTitle}&rdquo; — click mark to tear/fold
                  </p>
                  <p className="font-['Newsreader'] text-[20px] leading-[1.6] text-[var(--ink)]">
                    <span className={proofStubOpen ? 'ds-sentence-lit' : undefined}>
                      {liveProof.sentenceText}
                    </span>
                    <button
                      type="button"
                      onClick={() => setProofStubOpen((v) => !v)}
                      aria-expanded={proofStubOpen}
                      aria-label={`Toggle source [${liveProof.ref.label}] receipt`}
                      className="ml-1.5 inline-flex items-center rounded border border-[var(--ink)] bg-[var(--orange)] px-1.5 py-[1px] ds-mono text-[11px] font-bold text-[#111111] align-super cursor-pointer"
                    >
                      [{liveProof.ref.label}]
                    </button>
                  </p>
                </div>

                <div className="md:col-span-5">
                  {proofStubOpen ? (
                    <ReceiptStub
                      receipt={{
                        key: 'home-proof-stub',
                        sentenceText: liveProof.sentenceText,
                        refIds: [liveProof.ref.id],
                        paragraphIndex: 0,
                      }}
                      references={[liveProof.ref]}
                      disagreement={null}
                      verificationByRefId={{}}
                      verifyingRefIds={{}}
                      onVerifyRef={() => onSearch(liveProof.articleTitle)}
                      onClose={() => setProofStubOpen(false)}
                      onFocusSentence={() => onSearch(liveProof.articleTitle)}
                      isFocused
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => setProofStubOpen(true)}
                      className="ds-pill-button"
                    >
                      Re-open receipt [{liveProof.ref.label}]
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Start Here: 4 Working Entry Paths */}
        <section
          aria-labelledby="start-here-heading"
          className="mx-auto max-w-5xl px-6 py-8 sm:px-10"
        >
          <div className="mb-6 flex items-baseline justify-between gap-4 border-b border-[var(--rule)] pb-3">
            <div>
              <span className="ds-eyebrow">Four Ways In</span>
              <h2 id="start-here-heading" className="ds-section-heading mt-1">
                Start here
              </h2>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <button
              type="button"
              onClick={() => onNavigate(buildArticleHref('Photosynthesis', { depth: 'simple' }))}
              className="ds-card-riso group flex flex-col justify-between rounded-2xl p-5 text-left transition-transform hover:-translate-x-[2px] hover:-translate-y-[2px] cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--orange)]"
            >
              <div>
                <span className="ds-eyebrow flex items-center justify-between">
                  <span>01 / CONCEPT</span>
                  <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <h3 className="mt-2 font-['Newsreader'] text-[20px] font-semibold leading-snug text-[var(--ink)]">
                  Understand a concept
                </h3>
                <p className="mt-2 ds-body text-[var(--ink-2)]">
                  Open Photosynthesis poured in Simple mode with its diff changelog visible.
                </p>
              </div>
              <span className="mt-4 inline-flex items-center gap-1 ds-mono text-[11px] font-bold text-[var(--orange)]">
                <span>Launch Simple Photosynthesis</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate(buildArticleHref('Ada Lovelace'))}
              className="ds-card-riso group flex flex-col justify-between rounded-2xl p-5 text-left transition-transform hover:-translate-x-[2px] hover:-translate-y-[2px] cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--orange)]"
            >
              <div>
                <span className="ds-eyebrow flex items-center justify-between">
                  <span>02 / BIOGRAPHY</span>
                  <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <h3 className="mt-2 font-['Newsreader'] text-[20px] font-semibold leading-snug text-[var(--ink)]">
                  Trace a life
                </h3>
                <p className="mt-2 ds-body text-[var(--ink-2)]">
                  Read Ada Lovelace with Wikidata key facts, portraits, and an interactive timeline.
                </p>
              </div>
              <span className="mt-4 inline-flex items-center gap-1 ds-mono text-[11px] font-bold text-[var(--orange)]">
                <span>Explore Ada Lovelace</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                onNavigate(buildCompareHref('Quantum computing', 'Artificial intelligence'))
              }
              className="ds-card-riso group flex flex-col justify-between rounded-2xl p-5 text-left transition-transform hover:-translate-x-[2px] hover:-translate-y-[2px] cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--orange)]"
            >
              <div>
                <span className="ds-eyebrow flex items-center justify-between">
                  <span>03 / COMPARE</span>
                  <GitCompareArrows className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <h3 className="mt-2 font-['Newsreader'] text-[20px] font-semibold leading-snug text-[var(--ink)]">
                  Compare two things
                </h3>
                <p className="mt-2 ds-body text-[var(--ink-2)]">
                  Align facts, claims, and source provenance between Quantum Computing &amp; AI.
                </p>
              </div>
              <span className="mt-4 inline-flex items-center gap-1 ds-mono text-[11px] font-bold text-[var(--orange)]">
                <span>Open Side-by-Side</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate(buildArticleHref('Climate change'))}
              className="ds-card-riso group flex flex-col justify-between rounded-2xl p-5 text-left transition-transform hover:-translate-x-[2px] hover:-translate-y-[2px] cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--orange)]"
            >
              <div>
                <span className="ds-eyebrow flex items-center justify-between text-[var(--clay)]">
                  <span>04 / CONTROVERSY</span>
                  <Scale className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <h3 className="mt-2 font-['Newsreader'] text-[20px] font-semibold leading-snug text-[var(--ink)]">
                  Follow a controversy
                </h3>
                <p className="mt-2 ds-body text-[var(--ink-2)]">
                  Inspect contested claims verified against primary climate reports &amp; citations.
                </p>
              </div>
              <span className="mt-4 inline-flex items-center gap-1 ds-mono text-[11px] font-bold text-[var(--clay)]">
                <span>Inspect Climate Change</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </button>
          </div>
        </section>

        {/* Live On This Day Strip */}
        <section
          aria-labelledby="otd-heading"
          className="mx-auto max-w-5xl px-6 py-8 sm:px-10"
        >
          <div className="mb-5 flex items-baseline justify-between gap-4 border-b border-[var(--rule)] pb-3">
            <div>
              <span className="ds-eyebrow flex items-center gap-1.5">
                <Calendar className="h-3 w-3" aria-hidden="true" />
                <span>On This Day · {onThisDay.date || 'Today in History'}</span>
              </span>
              <h2 id="otd-heading" className="ds-section-heading mt-1">
                From the archives
              </h2>
            </div>
          </div>

          {loadingOtd ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-32 rounded-2xl bg-[var(--tan)] animate-pulse" />
              ))}
            </div>
          ) : onThisDay.items.length === 0 ? (
            <p className="ds-body text-[var(--ink-3)]">
              Archives unavailable right now. Search any topic above to read with receipts.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {onThisDay.items.slice(0, 4).map((item, idx) => (
                <button
                  key={`${item.articleTitle}-${idx}`}
                  type="button"
                  onClick={() => onSearch(item.articleTitle)}
                  className="ds-card-riso flex flex-col justify-between rounded-2xl p-4 text-left transition-transform hover:-translate-x-[1px] hover:-translate-y-[1px] cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--orange)]"
                >
                  <div>
                    <span className="font-['Anton'] text-[26px] leading-none text-[var(--orange)] tabular-nums">
                      {item.year > 0 ? item.year : `${Math.abs(item.year)} BCE`}
                    </span>
                    <p className="mt-2 font-['Newsreader'] text-[14.5px] leading-snug text-[var(--ink)] line-clamp-3">
                      {item.text}
                    </p>
                  </div>
                  <span className="mt-3 inline-flex items-center gap-1 ds-mono text-[10.5px] font-bold text-[var(--ink-2)] underline decoration-[var(--orange)] underline-offset-4">
                    <span>{item.articleTitle}</span>
                    <ArrowUpRight className="h-3 w-3 shrink-0" aria-hidden="true" />
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Three Working Pillar Micro-Demos */}
        <section
          aria-labelledby="pillars-heading"
          className="mx-auto max-w-5xl px-6 pt-8 pb-16 sm:px-10"
        >
          <div className="mb-6 border-b border-[var(--rule)] pb-3">
            <span className="ds-eyebrow flex items-center gap-1.5">
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              <span>Interactive Architecture</span>
            </span>
            <h2 id="pillars-heading" className="ds-section-heading mt-1">
              Three ideas you can try right here
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {/* Pillar 1: Live Receipt Micro-Demo */}
            <article className="ds-card-riso rounded-2xl p-5 flex flex-col justify-between">
              <div>
                <span className="ds-eyebrow">Pillar 01 · Receipts</span>
                <h3 className="mt-1 font-['Newsreader'] text-[21px] font-semibold">
                  See where it came from
                </h3>
                <p className="mt-3 font-['Newsreader'] text-[16px] leading-relaxed text-[var(--ink)]">
                  <span className={demoReceiptOpen ? 'ds-sentence-lit' : undefined}>
                    Ada Lovelace wrote the first published algorithm intended for Charles
                    Babbage&rsquo;s Analytical Engine.
                  </span>
                  <button
                    type="button"
                    onClick={() => setDemoReceiptOpen((v) => !v)}
                    aria-expanded={demoReceiptOpen}
                    className="ml-1 inline-flex items-center rounded border border-[var(--ink)] bg-[var(--orange)] px-1 py-[1px] ds-mono text-[10px] font-bold text-[#111111] align-super cursor-pointer"
                  >
                    [1]
                  </button>
                </p>

                {demoReceiptOpen && (
                  <div className="mt-4 rounded-xl border border-[var(--ink)] bg-[var(--cream-3)] p-3 ds-receipt-panel">
                    <p className="ds-mono text-[10px] font-bold text-[var(--orange)]">
                      [1] Note G · Sketch of the Analytical Engine (1843)
                    </p>
                    <p className="mt-1 font-['Archivo'] text-[12px] text-[var(--ink-2)]">
                      Menabrea, Luigi Federico (1843). Notes by the Translator A.A.L. Scientific
                      Memoirs, Vol. 3.
                    </p>
                  </div>
                )}
              </div>
              <p className="mt-4 ds-mono text-[10.5px] text-[var(--ink-3)]">
                Click [1] above to tear open or fold the margin citation.
              </p>
            </article>

            {/* Pillar 2: Live Depth Jug Micro-Demo */}
            <article className="ds-card-riso rounded-2xl p-5 flex flex-col justify-between">
              <div>
                <span className="ds-eyebrow">Pillar 02 · Depth &amp; Diff</span>
                <h3 className="mt-1 font-['Newsreader'] text-[21px] font-semibold">
                  Read it your way
                </h3>
                <div className="mt-3">
                  <DepthJugControl
                    variant="inline"
                    depth={demoDepth}
                    onSelectDepth={setDemoDepth}
                    isRewriting={false}
                  />
                </div>
                <p className="mt-3 font-['Newsreader'] text-[15.5px] leading-relaxed text-[var(--ink)]">
                  {DEMO_DEPTH_TEXTS[demoDepth].text}
                </p>
              </div>
              <p className="mt-3 rounded-lg border border-[var(--rule)] bg-[var(--cream-3)] px-2.5 py-2 ds-mono text-[10.5px] text-[var(--sage)]">
                {DEMO_DEPTH_TEXTS[demoDepth].diffNote}
              </p>
            </article>

            {/* Pillar 3: Live Thread / EntityPeek Micro-Demo */}
            <article className="ds-card-riso rounded-2xl p-5 flex flex-col justify-between">
              <div>
                <span className="ds-eyebrow flex items-center gap-1.5">
                  <GitBranch className="h-3 w-3" aria-hidden="true" />
                  <span>Pillar 03 · Entity Thread</span>
                </span>
                <h3 className="mt-1 font-['Newsreader'] text-[21px] font-semibold">
                  Follow the thread
                </h3>
                <p className="mt-3 font-['Newsreader'] text-[16px] leading-relaxed text-[var(--ink)]">
                  Peek into{' '}
                  <button
                    type="button"
                    onClick={() => setPeekStack(['Analytical Engine'])}
                    className="border-b-2 border-[var(--orange)] bg-[var(--orange-soft)]/35 px-1 font-semibold hover:bg-[var(--orange-soft)] cursor-pointer"
                  >
                    Analytical Engine
                  </button>{' '}
                  or{' '}
                  <button
                    type="button"
                    onClick={() => setPeekStack(['Chloroplast'])}
                    className="border-b-2 border-[var(--orange)] bg-[var(--orange-soft)]/35 px-1 font-semibold hover:bg-[var(--orange-soft)] cursor-pointer"
                  >
                    Chloroplast
                  </button>{' '}
                  without ever losing the paragraph you are reading.
                </p>
              </div>
              <p className="mt-4 ds-mono text-[10.5px] text-[var(--ink-3)]">
                Stack multiple linked hops live in the side peek panel.
              </p>
            </article>
          </div>
        </section>
      </main>

      <Colophon onNavigate={onNavigate} />

      <EntityPeekPanel
        stack={peekStack}
        onPushEntity={(title) =>
          setPeekStack((prev) =>
            prev[prev.length - 1]?.toLowerCase() === title.toLowerCase()
              ? prev
              : [...prev, title],
          )
        }
        onPopEntity={() => setPeekStack((prev) => prev.slice(0, -1))}
        onJumpStackIndex={(idx) => setPeekStack((prev) => prev.slice(0, idx + 1))}
        onClose={() => setPeekStack([])}
        onOpenFullArticle={(title) => {
          setPeekStack([]);
          onSearch(title);
        }}
      />
    </div>
  );
}
