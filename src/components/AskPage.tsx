import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowUpRight, MessageSquareText, Send } from 'lucide-react';
import { m } from 'motion/react';
import { MOTION_EASE_ARRAY, MOTION_SPRINGS, useMotionOk } from '../motion';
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
import { PressJamIllustration } from './ds/PressJamIllustration';
import { PressRun } from './ds/PressRun';
import { QueryFlag } from './ds/QueryFlag';
import { ReceiptStub } from './ds/ReceiptStub';
import { Stamp } from './ds/Stamp';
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
  const motionOk = useMotionOk();
  const [question, setQuestion] = useState(initialQuestion);
  const [submittedQuestion, setSubmittedQuestion] = useState(initialQuestion);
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
  const [revealedCount, setRevealedCount] = useState(0);
  const revealTimerRef = useRef<number | null>(null);

  const runAsk = async (rawQ: string, explicitTitle = '') => {
    const cleanQ = rawQ.trim();
    if (!cleanQ) return;

    setSubmittedQuestion(cleanQ);
    setLoading(true);
    setError(null);
    setAskResult(null);
    setActiveSentenceIdx(null);
    setNearestArticles([]);
    setRevealedCount(0);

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

  // 90ms-staggered sentence reveal; any keydown immediately reveals full answer
  const totalAnswerSentences = askResult?.answerSentences.length ?? 0;

  useEffect(() => {
    if (revealTimerRef.current) {
      window.clearInterval(revealTimerRef.current);
      revealTimerRef.current = null;
    }
    if (!askResult || !askResult.answerable || totalAnswerSentences === 0) {
      setRevealedCount(0);
      return;
    }

    if (!motionOk) {
      setRevealedCount(totalAnswerSentences);
      return;
    }

    setRevealedCount(1);
    revealTimerRef.current = window.setInterval(() => {
      setRevealedCount((prev) => {
        if (prev >= totalAnswerSentences) {
          if (revealTimerRef.current) window.clearInterval(revealTimerRef.current);
          return totalAnswerSentences;
        }
        return prev + 1;
      });
    }, 90);

    const skipAll = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (revealTimerRef.current) window.clearInterval(revealTimerRef.current);
      setRevealedCount(totalAnswerSentences);
    };

    window.addEventListener('keydown', skipAll, { once: true });
    return () => {
      if (revealTimerRef.current) window.clearInterval(revealTimerRef.current);
      window.removeEventListener('keydown', skipAll);
    };
  }, [askResult, motionOk, totalAnswerSentences]);

  const activeSentence =
    askResult && activeSentenceIdx !== null ? askResult.answerSentences[activeSentenceIdx] : null;
  const activeRefs = activeSentence
    ? activeSentence.refIds
        .map((id) => referencesById[id])
        .filter((r): r is ArticleReference => Boolean(r))
    : [];

  return (
    <div className="min-h-screen flex flex-col bg-[var(--paper)] text-[var(--ink)]">
      <header className="mx-auto flex w-full max-w-[1280px] items-center justify-between gap-4 border-b border-[var(--rule)] px-4 py-4 sm:px-8">
        <div className="flex items-center gap-6">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2.5 cursor-pointer"
          >
            <FolioLogoMark size={20} />
            <span className="ds-headline-sm text-[20px]">Folio</span>
          </button>
          <button type="button" onClick={onBack} className="ds-nav-link">
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" strokeWidth={1.75} />
            <span>Home</span>
          </button>
        </div>

        <ThemeToggle compact />
      </header>

      <main className="mx-auto w-full max-w-[1180px] flex-1 px-4 pt-8 pb-16 sm:px-8 sm:pt-10 sm:pb-20">
        <div className="mb-8 border-b-2 border-[var(--ink)] pb-6">
          <span className="ds-eyebrow flex items-center gap-2">
            <MessageSquareText className="h-3.5 w-3.5" aria-hidden="true" strokeWidth={1.75} />
            <span>Proof Query Desk · Zero Uncited Claims</span>
          </span>
          <div className="relative mt-2 select-text">
            <span
              aria-hidden="true"
              className="pointer-events-none select-none absolute top-0 left-0 ds-headline ds-overprint-plate text-[clamp(40px,7vw,92px)] leading-[0.9] tracking-[-0.03em]"
              style={{ transform: 'translate3d(4px, 4px, 0)' }}
            >
              {submittedQuestion.trim() ? submittedQuestion : 'Ask with receipts'}
            </span>
            <h1 className="relative z-[1] ds-headline text-[clamp(40px,7vw,92px)] leading-[0.9] tracking-[-0.03em]">
              {submittedQuestion.trim() ? submittedQuestion : 'Ask with receipts'}
            </h1>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void runAsk(question, scopeTitle);
          }}
          className="space-y-4"
        >
          <div className="ds-search-shell px-4 py-2 gap-3">
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask a factual question…"
              aria-label="Question"
              className="w-full min-w-0 bg-transparent ds-ui text-[15px] font-medium text-[var(--ink)] placeholder:text-[var(--ink-3)] focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading || !question.trim()}
              className="ds-pill-button primary shrink-0 disabled:opacity-50"
            >
              <Send className="h-4 w-4" aria-hidden="true" strokeWidth={1.75} />
              <span>{loading ? 'Pulling proof…' : 'Ask'}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <input
              type="text"
              value={scopeTitle}
              onChange={(e) => setScopeTitle(e.target.value)}
              placeholder="Scope to article (e.g. Photosynthesis)"
              aria-label="Optional article scope"
              className="w-full sm:w-72 border-[1.5px] border-[var(--ink)] bg-[var(--paper-2)] px-3.5 py-2 ds-ui text-[12.5px] font-medium text-[var(--ink)] placeholder:text-[var(--ink-3)]"
            />
            <div className="flex flex-wrap gap-2">
              {EXAMPLE_QUESTIONS.map((ex) => (
                <button
                  key={ex.q}
                  type="button"
                  onClick={() => {
                    setQuestion(ex.q);
                    setScopeTitle(ex.article);
                    void runAsk(ex.q, ex.article);
                  }}
                  className="ds-pill-sm"
                >
                  {ex.article}
                </button>
              ))}
            </div>
          </div>
        </form>

        {loading && (
          <div className="mt-10 max-w-2xl space-y-4" aria-busy="true">
            <PressRun caption="Pulling a proof…" />
            <div className="space-y-3 pt-2">
              <div className="h-4 w-full bg-[var(--tan)]" />
              <div className="h-4 w-11/12 bg-[var(--tan)]" />
              <div className="h-4 w-3/4 bg-[var(--tan)]" />
            </div>
          </div>
        )}

        {error && (
          <div className="mt-8 max-w-2xl border-2 border-[var(--clay)] bg-[var(--clay-soft)] p-6">
            <PressJamIllustration kind="spill" className="mb-3 !mx-0" />
            <p className="ds-eyebrow mb-1 text-[var(--clay)]">Proof Interrupted</p>
            <p className="ds-body text-[var(--ink)]">{error}</p>
          </div>
        )}

        {!loading && askResult && (
          <m.div
            initial={motionOk ? { opacity: 0, y: 14 } : false}
            animate={{ opacity: 1, y: 0 }}
            transition={motionOk ? MOTION_SPRINGS.press : { duration: 0 }}
            className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-12 items-start"
          >
            <section className="lg:col-span-7 ds-card-riso p-5 sm:p-7">
              {resolvedTitle && (
                <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--rule)] pb-4">
                  <div className="flex items-center gap-3">
                    <span className="ds-eyebrow">Grounded in: {resolvedTitle}</span>
                    {askResult.answerable && askResult.answerSentences.length > 0 && (
                      <Stamp kind="stet" label="Cited" animate />
                    )}
                  </div>
                  <a
                    href={buildArticleHref(resolvedTitle)}
                    onClick={(e) => {
                      e.preventDefault();
                      onOpenArticle(resolvedTitle);
                    }}
                    className="inline-flex items-center gap-1.5 ds-mono text-[11px] font-bold underline decoration-[var(--plate)] decoration-2 underline-offset-4 hover:text-[var(--plate-ink)]"
                  >
                    <span>Read full article</span>
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" strokeWidth={1.75} />
                  </a>
                </div>
              )}

              {!askResult.answerable || askResult.answerSentences.length === 0 ? (
                <div className="space-y-5">
                  <QueryFlag label="AU? No verified answer" />
                  <PressJamIllustration kind="crumpled" className="!mx-0" />
                  <p className="ds-serif text-[18px] leading-relaxed text-[var(--ink)]">
                    {askResult.reason ||
                      'The cited sources retrieved for this question do not establish a verified answer.'}
                  </p>
                  {nearestArticles.length > 0 && (
                    <div className="border-t border-[var(--rule)] pt-4">
                      <p className="ds-mono mb-3 text-[11px] uppercase tracking-[0.1em] text-[var(--ink-3)]">
                        Nearest articles you can inspect directly
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {nearestArticles.map((hit) => (
                          <button
                            type="button"
                            key={hit.title}
                            onClick={() => onOpenArticle(hit.title)}
                            className="ds-pill-sm"
                          >
                            {hit.title}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div>
                  {revealedCount < totalAnswerSentences && (
                    <div className="mb-3 flex justify-end">
                      <button
                        type="button"
                        onClick={() => setRevealedCount(totalAnswerSentences)}
                        className="ds-mono text-[10.5px] font-semibold text-[var(--plate-ink)] underline cursor-pointer"
                      >
                        Press any key to show full proof
                      </button>
                    </div>
                  )}

                  <p className="ds-serif text-[19.5px] leading-[1.68] text-[var(--ink)]">
                    {askResult.answerSentences.slice(0, revealedCount).map((sentence, idx) => {
                      const isActive = activeSentenceIdx === idx;
                      return (
                        <m.span
                          key={`ans-${idx}`}
                          initial={motionOk ? { opacity: 0, y: 4 } : false}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.2, ease: MOTION_EASE_ARRAY.out }}
                        >
                          {idx > 0 ? ' ' : ''}
                          <span className={isActive ? 'ds-sentence-lit' : undefined}>
                            {sentence.text}
                          </span>
                          {sentence.refIds.length > 0 && (
                            <button
                              type="button"
                              onClick={() => setActiveSentenceIdx(idx)}
                              aria-label={`Inspect slip for sentence ${idx + 1}`}
                              className={`ml-1 inline-flex items-center border px-1 py-[1px] ds-mono text-[10.5px] font-bold align-super cursor-pointer ${
                                isActive
                                  ? 'border-[var(--ink)] bg-[var(--plate)] text-[var(--on-plate)]'
                                  : 'border-[var(--rule)] bg-[var(--paper-3)] text-[var(--plate-ink)] hover:border-[var(--ink)]'
                              }`}
                            >
                              [{sentence.refIds.map((r) => referencesById[r]?.label || r).join(',')}]
                            </button>
                          )}
                        </m.span>
                      );
                    })}
                  </p>
                </div>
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
                <div className="border-[1.5px] border-dashed border-[var(--ink)] bg-[var(--paper-2)] p-6">
                  <p className="ds-eyebrow mb-2">Galley Slips</p>
                  <p className="ds-body text-[var(--ink-2)]">
                    Every answer sentence carries live encyclopedia citations. Click any mark to
                    pull out its galley slip here.
                  </p>
                </div>
              )}
            </aside>
          </m.div>
        )}
      </main>

      <Colophon onNavigate={onNavigate} />
    </div>
  );
}
