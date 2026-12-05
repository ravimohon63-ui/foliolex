import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowUpRight, MessageSquareText, Send } from 'lucide-react';
import { requestScopedAsk, type ScopedAskResult } from '../services/articleDepth';
import {
  fetchWikipediaOutcome,
  fetchWikipediaSearchHits,
} from '../services/wikipedia';
import { fetchWikipediaReceipts } from '../services/wikipediaCitations';
import { buildArticleHref } from '../utils/routing';
import type { ArticleReference } from '../utils/sourceReceipts';
import { Colophon } from './ds/Colophon';
import { FolioLogoMark } from './ds/FolioLogoMark';
import { Headline } from './ds/Headline';
import { PillButton } from './ds/PillButton';
import { ReceiptStub } from './ds/ReceiptStub';
import { ThemeToggle } from './ds/ThemeToggle';

interface AskPageProps {
  initialQuestion: string;
  initialArticle?: string;
  onBack: () => void;
  onNavigate: (href: string) => void;
  onOpenArticle: (title: string) => void;
}

const EXAMPLE_QUESTIONS = [
  { q: 'How did Ada Lovelace envision the Analytical Engine?', article: 'Ada Lovelace' },
  { q: 'How does light-dependent reaction produce ATP in photosynthesis?', article: 'Photosynthesis' },
  { q: 'How does CRISPR-Cas9 target a specific DNA sequence?', article: 'CRISPR' },
] as const;

export function AskPage({
  initialQuestion,
  initialArticle = '',
  onBack,
  onNavigate,
  onOpenArticle,
}: AskPageProps) {
  const [question, setQuestion] = useState(initialQuestion);
  const [scopeTitle, setScopeTitle] = useState(initialArticle);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resolvedTitle, setResolvedTitle] = useState<string | null>(null);
  const [referencesById, setReferencesById] = useState<Record<string, ArticleReference>>({});
  const [askResult, setAskResult] = useState<ScopedAskResult | null>(null);
  const [nearestArticles, setNearestArticles] = useState<Array<{ title: string; snippet: string }>>(
    [],
  );
  const [activeSentenceIdx, setActiveSentenceIdx] = useState<number | null>(null);

  const runAsk = async (rawQ: string, explicitTitle = '') => {
    const cleanQ = rawQ.trim();
    if (!cleanQ) return;

    setLoading(true);
    setError(null);
    setAskResult(null);
    setActiveSentenceIdx(null);
    setNearestArticles([]);

    try {
      const searchTarget = explicitTitle.trim() || cleanQ;
      const hits = await fetchWikipediaSearchHits(searchTarget, 4).catch(() => []);
      setNearestArticles(hits);

      const topTitle = explicitTitle.trim() || hits[0]?.title || cleanQ;
      const outcome = await fetchWikipediaOutcome(topTitle);
      if (outcome?.kind !== 'article') {
        setResolvedTitle(null);
        setAskResult({
          answerable: false,
          answerSentences: [],
          reason: 'No matching encyclopedia article was found to supply verified citations.',
        });
        setLoading(false);
        return;
      }

      const receipts = await fetchWikipediaReceipts(outcome.article.pageId).catch(() => null);
      const blocks =
        receipts && receipts.blocks.length > 0 ? receipts.blocks : outcome.article.blocks;
      const refs = receipts?.referencesById ?? {};

      setResolvedTitle(outcome.article.title);
      setReferencesById(refs);

      const res = await requestScopedAsk({
        question: cleanQ,
        articleTitle: outcome.article.title,
        blocks,
        referencesById: refs,
      });

      setAskResult(res);
      if (res.answerSentences.length > 0) {
        setActiveSentenceIdx(0);
      }
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to complete the receipted answer right now.',
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialQuestion.trim()) {
      void runAsk(initialQuestion, initialArticle);
    }
  }, [initialQuestion, initialArticle]);

  const activeSentence =
    askResult && activeSentenceIdx !== null ? askResult.answerSentences[activeSentenceIdx] : null;
  const activeRefs = activeSentence
    ? activeSentence.refIds
        .map((id) => referencesById[id])
        .filter((r): r is ArticleReference => Boolean(r))
    : [];

  return (
    <div className="min-h-screen flex flex-col bg-[var(--cream)] text-[var(--ink)]">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3 px-6 pt-6 pb-4 sm:px-10">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 rounded-md focus-visible:outline-2 focus-visible:outline-[var(--orange)] cursor-pointer"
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

      <main className="mx-auto w-full max-w-5xl flex-1 px-6 pt-6 pb-20 sm:px-10">
        <div className="mb-8 text-center">
          <span className="ds-eyebrow flex items-center justify-center gap-1.5">
            <MessageSquareText className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Receipt-Strict Retrieval · Zero Uncited Claims</span>
          </span>
          <Headline className="mt-2">Ask with receipts</Headline>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void runAsk(question, scopeTitle);
          }}
          className="mx-auto max-w-2xl space-y-3"
        >
          <div className="ds-search-shell px-4 py-1.5 gap-2">
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask a factual question…"
              aria-label="Question"
              className="w-full bg-transparent font-['Archivo'] text-[15px] font-semibold text-[var(--ink)] placeholder:text-[var(--ink-3)] focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading || !question.trim()}
              className="ds-pill-button min-h-[38px] px-4 py-1 text-[12.5px] disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{loading ? 'Searching…' : 'Ask'}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <input
              type="text"
              value={scopeTitle}
              onChange={(e) => setScopeTitle(e.target.value)}
              placeholder="Scope to article (e.g. Photosynthesis)"
              aria-label="Optional article scope"
              className="w-full sm:w-72 rounded-full border border-[var(--rule)] bg-[var(--cream-2)] px-3.5 py-1.5 font-['Archivo'] text-[12px] font-semibold text-[var(--ink)] placeholder:text-[var(--ink-3)] focus:outline-none focus:border-[var(--ink)]"
            />
            <div className="flex flex-wrap gap-1.5">
              {EXAMPLE_QUESTIONS.map((ex) => (
                <button
                  key={ex.q}
                  type="button"
                  onClick={() => {
                    setQuestion(ex.q);
                    setScopeTitle(ex.article);
                    void runAsk(ex.q, ex.article);
                  }}
                  className="rounded-full border border-[var(--rule)] bg-[var(--cream-2)] px-2.5 py-1 ds-mono text-[10px] font-semibold text-[var(--ink-2)] hover:border-[var(--ink)] hover:text-[var(--ink)] cursor-pointer"
                >
                  {ex.article}
                </button>
              ))}
            </div>
          </div>
        </form>

        {loading && (
          <div className="mx-auto mt-10 max-w-2xl space-y-3" aria-busy="true">
            <div className="h-5 w-full rounded bg-[var(--tan)] animate-pulse" />
            <div className="h-5 w-11/12 rounded bg-[var(--tan)] animate-pulse" />
            <div className="h-5 w-3/4 rounded bg-[var(--tan)] animate-pulse" />
          </div>
        )}

        {error && (
          <div className="mx-auto mt-8 max-w-2xl rounded-2xl border-2 border-[var(--clay)] bg-[var(--clay-soft)] p-5">
            <p className="ds-body text-[var(--ink)]">{error}</p>
          </div>
        )}

        {!loading && askResult && (
          <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
            <section className="lg:col-span-7 ds-card-riso rounded-2xl p-6">
              {resolvedTitle && (
                <div className="mb-4 flex items-center justify-between gap-2 border-b border-[var(--rule)] pb-3">
                  <span className="ds-eyebrow">Grounded in: {resolvedTitle}</span>
                  <a
                    href={buildArticleHref(resolvedTitle)}
                    onClick={(e) => {
                      e.preventDefault();
                      onOpenArticle(resolvedTitle);
                    }}
                    className="inline-flex items-center gap-1 ds-mono text-[10.5px] font-bold underline decoration-[var(--orange)] underline-offset-4"
                  >
                    <span>Read full article</span>
                    <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                  </a>
                </div>
              )}

              {!askResult.answerable || askResult.answerSentences.length === 0 ? (
                <div className="space-y-4">
                  <p className="font-['Newsreader'] text-[18px] leading-relaxed text-[var(--ink)]">
                    {askResult.reason ||
                      'The cited sources retrieved for this question do not establish a verified answer.'}
                  </p>
                  {nearestArticles.length > 0 && (
                    <div>
                      <p className="ds-mono mb-2 text-[10.5px] uppercase tracking-[0.1em] text-[var(--ink-3)]">
                        Nearest articles you can inspect directly
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {nearestArticles.map((hit) => (
                          <PillButton
                            key={hit.title}
                            onClick={() => onOpenArticle(hit.title)}
                            className="min-h-[34px] px-3 py-1 text-[12px]"
                          >
                            {hit.title}
                          </PillButton>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <p className="font-['Newsreader'] text-[19px] leading-[1.68] text-[var(--ink)]">
                  {askResult.answerSentences.map((sentence, idx) => {
                    const isActive = activeSentenceIdx === idx;
                    return (
                      <span key={`ans-${idx}`}>
                        {idx > 0 ? ' ' : ''}
                        <span className={isActive ? 'ds-sentence-lit' : undefined}>
                          {sentence.text}
                        </span>
                        {sentence.refIds.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setActiveSentenceIdx(idx)}
                            className={`ml-1 inline-flex items-center rounded border px-1 py-[1px] ds-mono text-[10.5px] font-bold align-super cursor-pointer ${
                              isActive
                                ? 'border-[var(--ink)] bg-[var(--orange)] text-[#111111]'
                                : 'border-[var(--rule)] bg-[var(--cream-3)] text-[var(--orange)] hover:border-[var(--ink)]'
                            }`}
                          >
                            [{sentence.refIds.map((r) => referencesById[r]?.label || r).join(',')}]
                          </button>
                        )}
                      </span>
                    );
                  })}
                </p>
              )}
            </section>

            <aside className="lg:col-span-5">
              {activeSentence && activeRefs.length > 0 ? (
                <ReceiptStub
                  receipt={{
                    key: `ask-stub-${activeSentenceIdx}`,
                    sentenceText: activeSentence.text,
                    refIds: activeSentence.refIds,
                    paragraphIndex: activeSentenceIdx ?? 0,
                  }}
                  references={activeRefs}
                  disagreement={null}
                  verificationByRefId={{}}
                  verifyingRefIds={{}}
                  onVerifyRef={() => {}}
                  onClose={() => setActiveSentenceIdx(null)}
                  onFocusSentence={() => {}}
                  isFocused
                />
              ) : (
                <div className="rounded-2xl border border-dashed border-[var(--rule)] bg-[var(--cream-2)] p-5">
                  <p className="ds-eyebrow mb-1.5">Citation Receipts</p>
                  <p className="ds-body text-[var(--ink-2)]">
                    Every answer sentence carries live encyclopedia citations. Click any mark to
                    inspect its source stub here.
                  </p>
                </div>
              )}
            </aside>
          </div>
        )}
      </main>

      <Colophon onNavigate={onNavigate} />
    </div>
  );
}
