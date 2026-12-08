import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowUpRight, GitCompareArrows } from 'lucide-react';
import {
  fetchWikidataKeyFacts,
  fetchWikipediaOutcome,
} from '../services/wikipedia';
import { fetchWikipediaReceipts } from '../services/wikipediaCitations';
import { buildArticleHref, buildCompareHref } from '../utils/routing';
import type { ArticleReference } from '../utils/sourceReceipts';
import type {
  ArticleBlock,
  KeyFactRow,
  WikipediaArticle,
} from '../utils/wikipediaParser';
import { Colophon } from './ds/Colophon';
import { FolioLogoMark } from './ds/FolioLogoMark';
import { Headline } from './ds/Headline';
import { KeyFactsTable } from './ds/KeyFactsTable';
import { PillButton } from './ds/PillButton';
import { ReceiptStub } from './ds/ReceiptStub';
import { RevealSection } from './ds/RevealSection';
import { ThemeToggle } from './ds/ThemeToggle';

interface ComparePageProps {
  initialA?: string;
  initialB?: string;
  onBack: () => void;
  onNavigate: (href: string) => void;
  onOpenArticle: (title: string) => void;
}

interface SideBundle {
  article: WikipediaArticle | null;
  facts: KeyFactRow[];
  refsById: Record<string, ArticleReference>;
  blocks: ArticleBlock[];
  loading: boolean;
  error: string | null;
}

const EMPTY_SIDE: SideBundle = {
  article: null,
  facts: [],
  refsById: {},
  blocks: [],
  loading: false,
  error: null,
};

async function loadSideBundle(title: string, signal: AbortSignal): Promise<SideBundle> {
  const clean = title.trim();
  if (!clean) return EMPTY_SIDE;
  const outcome = await fetchWikipediaOutcome(clean, signal);
  if (outcome?.kind !== 'article') {
    return { ...EMPTY_SIDE, error: `Could not find "${clean}"` };
  }
  const [facts, receipts] = await Promise.all([
    outcome.article.wikidataId
      ? fetchWikidataKeyFacts(outcome.article.wikidataId, signal).catch(() => [])
      : Promise.resolve([]),
    fetchWikipediaReceipts(outcome.article.pageId, signal).catch(() => null),
  ]);
  return {
    article: outcome.article,
    facts,
    refsById: receipts?.referencesById ?? {},
    blocks: receipts && receipts.blocks.length > 0 ? receipts.blocks : outcome.article.blocks,
    loading: false,
    error: null,
  };
}

export function ComparePage({
  initialA = 'Quantum computing',
  initialB = 'Artificial intelligence',
  onBack,
  onNavigate,
  onOpenArticle,
}: ComparePageProps) {
  const [inputA, setInputA] = useState(initialA || 'Quantum computing');
  const [inputB, setInputB] = useState(initialB || 'Artificial intelligence');
  const [sideA, setSideA] = useState<SideBundle>(EMPTY_SIDE);
  const [sideB, setSideB] = useState<SideBundle>(EMPTY_SIDE);
  const [activeStub, setActiveStub] = useState<{
    sentence: string;
    refs: ArticleReference[];
  } | null>(null);

  const runCompare = (a: string, b: string) => {
    const controller = new AbortController();
    setActiveStub(null);

    if (a.trim()) {
      setSideA((prev) => ({ ...prev, loading: true, error: null }));
      loadSideBundle(a, controller.signal)
        .then((res) => !controller.signal.aborted && setSideA(res))
        .catch(() => !controller.signal.aborted && setSideA({ ...EMPTY_SIDE, error: 'Load failed' }));
    }
    if (b.trim()) {
      setSideB((prev) => ({ ...prev, loading: true, error: null }));
      loadSideBundle(b, controller.signal)
        .then((res) => !controller.signal.aborted && setSideB(res))
        .catch(() => !controller.signal.aborted && setSideB({ ...EMPTY_SIDE, error: 'Load failed' }));
    }
    return () => controller.abort();
  };

  useEffect(() => {
    const a = initialA || 'Quantum computing';
    const b = initialB || 'Artificial intelligence';
    setInputA(a);
    setInputB(b);
    return runCompare(a, b);
  }, [initialA, initialB]);

  const renderSide = (side: SideBundle, label: string) => {
    if (side.loading) {
      return (
        <div className="ds-card-riso p-4 sm:p-6 space-y-4" aria-busy="true">
          <div className="h-8 w-2/3 rounded bg-[var(--tan)] animate-pulse" />
          <div className="h-4 w-full rounded bg-[var(--tan)] animate-pulse" />
          <div className="h-4 w-5/6 rounded bg-[var(--tan)] animate-pulse" />
          <div className="h-32 w-full rounded bg-[var(--tan)] animate-pulse" />
        </div>
      );
    }
    if (side.error || !side.article) {
      return (
        <div className="ds-card-riso p-4 sm:p-6">
          <p className="ds-eyebrow mb-2">{label}</p>
          <p className="ds-body text-[var(--ink-2)]">{side.error || 'Enter a topic to compare.'}</p>
        </div>
      );
    }

    const citedParagraphs = side.blocks
      .filter((b) => b.type === 'paragraph' && b.sentences && b.sentences.length > 0)
      .slice(0, 3);

    return (
      <section className="ds-card-riso p-4 sm:p-6 space-y-6">
        <div className="border-b border-[var(--rule)] pb-4 flex items-baseline justify-between gap-2">
          <div className="min-w-0">
            <span className="ds-eyebrow">{label}</span>
            <h2 className="ds-section-heading mt-2">{side.article.title}</h2>
          </div>
          <a
            href={buildArticleHref(side.article.title)}
            onClick={(e) => {
              e.preventDefault();
              onOpenArticle(side.article!.title);
            }}
            className="inline-flex items-center gap-2 ds-mono text-[11px] font-bold underline decoration-[var(--orange)] decoration-2 underline-offset-4 shrink-0"
          >
            <span>Open</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>

        <KeyFactsTable facts={side.facts} wikidataId={side.article.wikidataId} />

        <div className="space-y-4">
          <p className="ds-eyebrow">Lead Claims &amp; Receipts</p>
          {citedParagraphs.map((para, pIdx) => (
            <p key={pIdx} className="ds-serif text-[16.5px] leading-[1.6] text-[var(--ink)]">
              {(para.sentences ?? []).slice(0, 2).map((s, sIdx) => {
                const refs = s.refIds
                  .map((id) => side.refsById[id])
                  .filter((r): r is ArticleReference => Boolean(r));
                return (
                  <span key={`${pIdx}-${sIdx}`}>
                    {sIdx > 0 ? ' ' : ''}
                    {s.text}
                    {refs.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setActiveStub({ sentence: s.text, refs })}
                        className="ml-1 inline-flex items-center rounded border border-[var(--rule-strong)] bg-[var(--orange)] px-1 py-[1px] ds-mono text-[10px] font-bold text-[#111111] align-super cursor-pointer"
                      >
                        [{refs[0].label}]
                      </button>
                    )}
                  </span>
                );
              })}
            </p>
          ))}
        </div>
      </section>
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--cream)] text-[var(--ink)]">
      <header className="mx-auto flex w-full max-w-[1040px] items-center justify-between gap-4 border-b border-[var(--rule)] px-4 py-5 sm:px-8">
        <div className="flex items-center gap-6">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2.5 rounded-md cursor-pointer"
          >
            <FolioLogoMark size={22} />
            <span className="ds-headline-sm text-[22px]">Folio</span>
          </button>
          <button type="button" onClick={onBack} className="ds-nav-link">
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Home</span>
          </button>
        </div>
        <ThemeToggle compact />
      </header>

      <main className="mx-auto w-full max-w-[1024px] flex-1 px-4 pt-6 pb-16 sm:px-8 sm:pt-8 sm:pb-20">
        <div className="mb-8 text-center">
          <span className="ds-eyebrow flex items-center justify-center gap-2">
            <GitCompareArrows className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Multi-Document Side-by-Side</span>
          </span>
          <Headline align="center" className="mt-2">
            Compare
          </Headline>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            onNavigate(buildCompareHref(inputA, inputB));
          }}
          className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-12 items-center"
        >
          <input
            type="text"
            value={inputA}
            onChange={(e) => setInputA(e.target.value)}
            placeholder="First topic…"
            aria-label="First comparison topic"
            className="sm:col-span-5 w-full min-w-0 rounded-full border border-[var(--rule-strong)] bg-[var(--cream-3)] px-4 py-2.5 ds-ui text-[14px] font-medium text-[var(--ink)] placeholder:text-[var(--ink-3)] shadow-[var(--pill-shadow)] focus:border-[var(--orange)] focus:outline-none focus:ring-2 focus:ring-[var(--orange-soft)]"
          />
          <input
            type="text"
            value={inputB}
            onChange={(e) => setInputB(e.target.value)}
            placeholder="Second topic…"
            aria-label="Second comparison topic"
            className="sm:col-span-5 w-full min-w-0 rounded-full border border-[var(--rule-strong)] bg-[var(--cream-3)] px-4 py-2.5 ds-ui text-[14px] font-medium text-[var(--ink)] placeholder:text-[var(--ink-3)] shadow-[var(--pill-shadow)] focus:border-[var(--orange)] focus:outline-none focus:ring-2 focus:ring-[var(--orange-soft)]"
          />
          <button type="submit" className="sm:col-span-2 ds-pill-button w-full">
            Compare
          </button>
        </form>

        {activeStub && (
          <div className="mb-6">
            <ReceiptStub
              receipt={{
                key: 'compare-stub',
                sentenceText: activeStub.sentence,
                refIds: activeStub.refs.map((r) => r.id),
                paragraphIndex: 0,
              }}
              references={activeStub.refs}
              disagreement={null}
              verificationByRefId={{}}
              verifyingRefIds={{}}
              onVerifyRef={() => {}}
              onClose={() => setActiveStub(null)}
              onFocusSentence={() => {}}
              isFocused
            />
          </div>
        )}

        <RevealSection className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {renderSide(sideA, 'Document A')}
          {renderSide(sideB, 'Document B')}
        </RevealSection>
      </main>

      <Colophon onNavigate={onNavigate} />
    </div>
  );
}
