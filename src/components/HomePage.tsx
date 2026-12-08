import { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  Calendar,
  Compass,
  FileText,
  GitCompareArrows,
  Layers,
  Scale,
} from 'lucide-react';
import { HOME_HERO_COPY } from '../design-system/scenes';
import {
  fetchOnThisDayEntries,
  fetchWikipediaOutcome,
  type OnThisDayEntry,
} from '../services/wikipedia';
import { fetchWikipediaReceipts } from '../services/wikipediaCitations';
import {
  buildArticleHref,
  buildAskHref,
  buildCompareHref,
} from '../utils/routing';
import type { ArticleReference } from '../utils/sourceReceipts';
import { Colophon } from './ds/Colophon';
import { FolioLogoMark } from './ds/FolioLogoMark';
import { Headline } from './ds/Headline';
import { LineArtHero } from './ds/LineArtHero';
import { PlateMark } from './ds/PlateMark';
import { PWAInstallButton } from './ds/PWAStatus';
import { ReceiptStub } from './ds/ReceiptStub';
import { RevealSection } from './ds/RevealSection';
import { SearchBar } from './ds/SearchBar';
import { ThemeToggle } from './ds/ThemeToggle';
import { TiltStartCard } from './ds/TiltStartCard';
import { TopicMarquee } from './ds/TopicMarquee';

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
  'Taylor Swift',
  'COVID-19 pandemic',
  'Battle of Gettysburg',
  'Rosetta Stone',
  'Chloroplast',
] as const;

interface LiveProofData {
  articleTitle: string;
  sentenceText: string;
  ref: ArticleReference;
}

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
  const [proofStubOpen, setProofStubOpen] = useState(true);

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

      // Pull a real live proof sentence + citation from On This Day's first entry or Photosynthesis fallback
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
      {/* Three-Zone Single-Row Editorial Masthead */}
      <header className="mx-auto flex w-full max-w-[1040px] flex-wrap items-center justify-between gap-4 border-b border-[var(--rule)] px-4 py-5 sm:px-8">
        <div className="flex items-center gap-4">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 rounded-md focus-visible:outline-2 focus-visible:outline-[var(--orange)]"
          >
            <FolioLogoMark size={24} />
            <span className="ds-headline-sm text-[24px] leading-none">
              {HOME_HERO_COPY.brandName}
            </span>
          </a>
          <PlateMark className="hidden md:inline-flex" />
        </div>

        <nav aria-label="Primary navigation" className="flex items-center gap-5 sm:gap-7">
          <button
            type="button"
            onClick={() => onNavigate('/ask')}
            className="ds-nav-link"
          >
            Ask
          </button>

          <button
            type="button"
            onClick={() =>
              onNavigate(buildCompareHref('Quantum computing', 'Artificial intelligence'))
            }
            className="ds-nav-link"
          >
            Compare
          </button>

          <button
            type="button"
            onClick={() => onNavigate('/notebook')}
            className="ds-nav-link"
          >
            <span>Notebook</span>
            {notesCount > 0 && (
              <span className="ds-mono text-[11px] font-semibold text-[var(--orange-ink)]">
                ({notesCount})
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onNavigate('/specimens')}
            className="hidden sm:inline-flex ds-nav-link"
          >
            Specimens
          </button>
        </nav>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenCommandPalette}
            aria-label="Open command palette"
            className="hidden sm:inline-flex ds-pill-sm ds-mono text-[11px] text-[var(--ink-2)]"
          >
            ⌘K
          </button>

          <PWAInstallButton />
          <ThemeToggle compact />
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[1040px] flex-1 flex-col gap-16 px-4 pt-10 pb-20 sm:gap-20 sm:px-8 sm:pt-14 sm:pb-24">
        {/* 1. Asymmetric Broadsheet Hero Spread */}
        <section
          aria-label="Search Folio"
          className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12"
        >
          <div className="lg:col-span-7 flex flex-col items-start text-left">
            <span className="ds-eyebrow mb-4">Read With Receipts · Open Encyclopedia</span>

            <Headline
              align="left"
              sizeClassName=""
              className="mb-5 text-balance"
              style={{ fontSize: 'clamp(46px, 6.6vw, 82px)' }}
            >
              {HOME_HERO_COPY.promptLine}
            </Headline>

            <p className="ds-serif mb-7 max-w-[44ch] text-[18px] leading-[1.55] text-[var(--ink-2)]">
              Every factual sentence linked to its primary citation, surfaced source
              disagreements, and live reading depth without noise.
            </p>

            <SearchBar
              size="lg"
              value={query}
              onChange={onQueryChange}
              onSubmit={handleHeroSearch}
              placeholder={HOME_HERO_COPY.searchPlaceholder}
              className="w-full"
            />

            <TopicMarquee topics={SUGGESTION_CHIPS} onSelect={onSearch} className="mt-5" />
          </div>

          {/* Right Atmospheric Study Plate */}
          <div className="lg:col-span-5">
            <div className="ds-study-plate p-6 sm:p-8">
              <div className="mb-3 flex items-center justify-between gap-2">
                <span className="ds-mono whitespace-nowrap text-[10px] uppercase tracking-[0.14em] text-[var(--ink-3)]">
                  Plate 01 · Study
                </span>
                <span className="ds-mono whitespace-nowrap text-[10px] uppercase tracking-[0.14em] text-[var(--orange-ink)]">
                  Archive
                </span>
              </div>

              <div className="mx-auto aspect-[312/232] w-full max-w-[290px] py-2">
                <LineArtHero className="h-full w-full max-h-none" />
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-[var(--rule-2)] pt-3">
                <span className="ds-serif text-[13px] italic text-[var(--ink-2)]">
                  Verified citations &amp; reading depth
                </span>
                <span className="ds-mono text-[10px] text-[var(--ink-3)]">
                  48.2°N
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* 2. Live Receipt Demo */}
        <RevealSection aria-labelledby="proof-strip-heading">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-[var(--rule)] pb-4">
            <div>
              <span className="ds-eyebrow flex items-center gap-2">
                <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Live Receipt Demo</span>
              </span>
              <h2 id="proof-strip-heading" className="ds-section-heading mt-2">
                See where every claim came from
              </h2>
            </div>

            {liveProof && (
              <button
                type="button"
                onClick={() => onSearch(liveProof.articleTitle)}
                className="ds-nav-link ds-mono text-[11px] font-semibold uppercase tracking-[0.08em]"
              >
                <span>Read {liveProof.articleTitle}</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="ds-card-riso p-6 sm:p-8">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--rule-2)] pb-3">
              <span className="ds-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--ink-3)]">
                {liveProof ? `Excerpt · ${liveProof.articleTitle}` : 'Loading live Wikipedia citation…'}
              </span>
              <span className="ds-mono text-[10.5px] text-[var(--ink-3)]">
                Click marker to tear or fold stub
              </span>
            </div>

            {!liveProof ? (
              <div className="grid grid-cols-1 gap-8 md:grid-cols-12 items-start">
                <div className="md:col-span-7 space-y-4">
                  <div className="h-5 w-full rounded bg-[var(--tan)] animate-pulse" />
                  <div className="h-5 w-11/12 rounded bg-[var(--tan)] animate-pulse" />
                  <div className="h-5 w-3/4 rounded bg-[var(--tan)] animate-pulse" />
                </div>
                <div className="md:col-span-5 h-52 rounded-2xl bg-[var(--tan)] animate-pulse" />
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-8 md:grid-cols-12 items-start">
                <div className="md:col-span-7">
                  <p className="ds-serif text-[21px] sm:text-[23px] leading-[1.55] text-[var(--ink)]">
                    <span className={proofStubOpen ? 'ds-sentence-lit' : undefined}>
                      {liveProof.sentenceText}
                    </span>
                    <button
                      type="button"
                      onClick={() => setProofStubOpen((v) => !v)}
                      aria-expanded={proofStubOpen}
                      aria-label={`Toggle source [${liveProof.ref.label}] receipt`}
                      className="ml-1.5 inline-flex items-center rounded border border-[var(--rule-strong)] bg-[var(--orange)] px-1.5 py-[1px] ds-mono text-[11px] font-bold text-[#111111] align-super cursor-pointer transition-transform hover:scale-105"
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
        </RevealSection>

        {/* 3. Four Entry Plates */}
        <RevealSection aria-labelledby="start-here-heading">
          <div className="mb-6 border-b border-[var(--rule)] pb-4">
            <span className="ds-eyebrow">Four Ways In</span>
            <h2 id="start-here-heading" className="ds-section-heading mt-2">
              Start here
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 sm:gap-5">
            <TiltStartCard
              index={0}
              onClick={() => onNavigate(buildArticleHref('Photosynthesis', { depth: 'simple' }))}
            >
              <div>
                <span className="ds-eyebrow flex items-center justify-between">
                  <span>01 · Concept</span>
                  <Compass className="h-4 w-4 text-[var(--ink-3)]" aria-hidden="true" />
                </span>
                <h3 className="ds-article-heading mt-3 text-[21px] leading-snug">
                  Understand a concept
                </h3>
                <p className="mt-2 ds-body text-[var(--ink-2)]">
                  Open Photosynthesis poured in Simple mode with its diff changelog visible.
                </p>
              </div>
              <span className="mt-5 inline-flex items-center gap-1.5 ds-mono text-[11px] font-semibold text-[var(--orange-ink)]">
                <span>Simple Photosynthesis</span>
                <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
              </span>
            </TiltStartCard>

            <TiltStartCard
              index={1}
              onClick={() => onNavigate(buildArticleHref('Ada Lovelace'))}
            >
              <div>
                <span className="ds-eyebrow flex items-center justify-between">
                  <span>02 · Biography</span>
                  <Layers className="h-4 w-4 text-[var(--ink-3)]" aria-hidden="true" />
                </span>
                <h3 className="ds-article-heading mt-3 text-[21px] leading-snug">
                  Trace a life
                </h3>
                <p className="mt-2 ds-body text-[var(--ink-2)]">
                  Read Ada Lovelace with Wikidata key facts, portraits, and an interactive timeline.
                </p>
              </div>
              <span className="mt-5 inline-flex items-center gap-1.5 ds-mono text-[11px] font-semibold text-[var(--orange-ink)]">
                <span>Explore Ada Lovelace</span>
                <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
              </span>
            </TiltStartCard>

            <TiltStartCard
              index={2}
              onClick={() =>
                onNavigate(buildCompareHref('Quantum computing', 'Artificial intelligence'))
              }
            >
              <div>
                <span className="ds-eyebrow flex items-center justify-between">
                  <span>03 · Compare</span>
                  <GitCompareArrows className="h-4 w-4 text-[var(--ink-3)]" aria-hidden="true" />
                </span>
                <h3 className="ds-article-heading mt-3 text-[21px] leading-snug">
                  Compare two things
                </h3>
                <p className="mt-2 ds-body text-[var(--ink-2)]">
                  Align facts, claims, and source provenance between Quantum Computing &amp; AI.
                </p>
              </div>
              <span className="mt-5 inline-flex items-center gap-1.5 ds-mono text-[11px] font-semibold text-[var(--orange-ink)]">
                <span>Open Side-by-Side</span>
                <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
              </span>
            </TiltStartCard>

            <TiltStartCard
              index={3}
              onClick={() => onNavigate(buildArticleHref('Climate change'))}
            >
              <div>
                <span className="ds-eyebrow flex items-center justify-between text-[var(--clay)]">
                  <span>04 · Controversy</span>
                  <Scale className="h-4 w-4 text-[var(--clay)]" aria-hidden="true" />
                </span>
                <h3 className="ds-article-heading mt-3 text-[21px] leading-snug">
                  Follow a controversy
                </h3>
                <p className="mt-2 ds-body text-[var(--ink-2)]">
                  Inspect contested claims verified against primary climate reports &amp; citations.
                </p>
              </div>
              <span className="mt-5 inline-flex items-center gap-1.5 ds-mono text-[11px] font-semibold text-[var(--clay)]">
                <span>Inspect Climate Change</span>
                <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
              </span>
            </TiltStartCard>
          </div>
        </RevealSection>

        {/* 4. On This Day Broadsheet Almanac Strip */}
        <RevealSection aria-labelledby="otd-heading">
          <div className="mb-6 border-b border-[var(--rule)] pb-4">
            <span className="ds-eyebrow flex items-center gap-2">
              <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
              <span>On This Day · {onThisDay.date || 'Today in History'}</span>
            </span>
            <h2 id="otd-heading" className="ds-section-heading mt-2">
              From the archives
            </h2>
          </div>

          {loadingOtd ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 sm:gap-5">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="ds-card-riso h-44 animate-pulse bg-[var(--tan)]" />
              ))}
            </div>
          ) : onThisDay.items.length === 0 ? (
            <p className="ds-body text-[var(--ink-3)]">
              Archives unavailable right now. Search any topic above to read with receipts.
            </p>
          ) : (
            <div className="ds-card-riso grid grid-cols-1 divide-y divide-[var(--rule)] overflow-hidden sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
              {onThisDay.items.slice(0, 4).map((item, idx) => (
                <button
                  key={`${item.articleTitle}-${idx}`}
                  type="button"
                  onClick={() => onSearch(item.articleTitle)}
                  className="group flex flex-col justify-between p-6 text-left transition-colors hover:bg-[var(--cream-3)] cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--orange)]"
                >
                  <div>
                    <span className="ds-headline-sm text-[30px] leading-none text-[var(--orange-ink)] tabular-nums">
                      {item.year > 0 ? item.year : `${Math.abs(item.year)} BCE`}
                    </span>
                    <p className="ds-serif mt-3 text-[15.5px] leading-relaxed text-[var(--ink)] line-clamp-3">
                      {item.text}
                    </p>
                  </div>
                  <span className="mt-5 inline-flex items-center gap-1.5 ds-mono text-[11px] font-semibold text-[var(--ink-2)] group-hover:text-[var(--orange-ink)]">
                    <span className="truncate">{item.articleTitle}</span>
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
                  </span>
                </button>
              ))}
            </div>
          )}
        </RevealSection>
      </main>

      {/* 5. Footer */}
      <Colophon onNavigate={onNavigate} />
    </div>
  );
}
