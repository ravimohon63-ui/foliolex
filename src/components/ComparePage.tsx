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
        <div className="ds-card-riso rounded-2xl p-6 space-y-3" aria-busy="true">
          <div className="h-8 w-2/3 rounded bg-[var(--tan)] animate-pulse" />
          <div className="h-4 w-full rounded bg-[var(--tan)] animate-pulse" />
          <div className="h-4 w-5/6 rounded bg-[var(--tan)] animate-pulse" />
          <div className="h-32 w-full rounded bg-[var(--tan)] animate-pulse" />
        </div>
      );
    }
    if (side.error || !side.article) {
      return (
        <div className="ds-card-riso rounded-2xl p-6">
          <p className="ds-eyebrow mb-1">{label}</p>
          <p className="ds-body text-[var(--ink-2)]">{side.error || 'Enter a topic to compare.'}</p>
        </div>
      );
    }

    const citedParagraphs = side.blocks
      .filter((b) => b.type === 'paragraph' && b.sentences && b.sentences.length > 0)
      .slice(0, 3);

    return (
      <section className="ds-card-riso rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="border-b border-[var(--rule)] pb-3 flex items-baseline justify-between gap-2">
          <div>
            <span className="ds-eyebrow">{label}</span>
            <h2 className="ds-headline-sm mt-1 text-[28px]">{side.article.title}</h2>
          </div>
          <a
            href={buildArticleHref(side.article.title)}
            onClick={(e) => {
              e.preventDefault();
              onOpenArticle(side.article!.title);
            }}
            className="inline-flex items-center gap-1 ds-mono text-[10.5px] font-bold underline decoration-[var(--orange)] underline-offset-4 shrink-0"
          >
            <span>Open</span>
            <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
          </a>
        </div>

        <KeyFactsTable facts={side.facts} wikidataId={side.article.wikidataId} />

        <div className="space-y-3">
          <p className="ds-eyebrow">Lead Claims &amp; Receipts</p>
          {citedParagraphs.map((para, pIdx) => (
            <p key={pIdx} className="font-['Newsreader'] text-[16px] leading-[1.6] text-[var(--ink)]">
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
                        className="ml-1 inline-flex items-center rounded border border-[var(--ink)] bg-[var(--orange)] px-1 py-[1px] ds-mono text-[10px] font-bold text-[#111111] align-super cursor-pointer"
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
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-6 pt-6 pb-4 sm:px-10">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 rounded-md cursor-pointer"
          >
            <FolioLogoMark size={22} />
            <span className="ds-headline-sm text-[22px]">Folio</span>
          </button>
          <PillButton onClick={onBack} className="min-h-[36px] px-3 text-[12px]">
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back</span>
          </PillButton>
        </div>
        <ThemeToggle compact />
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-6 pt-6 pb-20 sm:px-10">
        <div className="mb-8 text-center">
          <span className="ds-eyebrow flex items-center justify-center gap-1.5">
            <GitCompareArrows className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Multi-Document Side-by-Side</span>
          </span>
          <Headline className="mt-2">Compare</Headline>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            onNavigate(buildCompareHref(inputA, inputB));
          }}
          className="mb-8 grid grid-cols-1 gap-3 sm:grid-cols-12 items-center"
        >
          <input
            type="text"
            value={inputA}
            onChange={(e) => setInputA(e.target.value)}
            placeholder="First topic…"
            aria-label="First comparison topic"
            className="sm:col-span-5 rounded-full border-2 border-[var(--ink)] bg-[var(--cream-3)] px-4 py-2.5 font-['Archivo'] text-[14px] font-semibold text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-[var(--orange)]"
          />
          <input
            type="text"
            value={inputB}
            onChange={(e) => setInputB(e.target.value)}
            placeholder="Second topic…"
            aria-label="Second comparison topic"
            className="sm:col-span-5 rounded-full border-2 border-[var(--ink)] bg-[var(--cream-3)] px-4 py-2.5 font-['Archivo'] text-[14px] font-semibold text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-[var(--orange)]"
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

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {renderSide(sideA, 'Document A')}
          {renderSide(sideB, 'Document B')}
        </div>
      </main>

      <Colophon onNavigate={onNavigate} />
    </div>
  );
}
