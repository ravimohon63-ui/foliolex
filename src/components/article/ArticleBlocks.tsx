import { MessageSquareText, Send } from 'lucide-react';
import type { ScopedAskResult } from '../../services/articleDepth';
import type { DepthLevel } from '../../utils/depthRewrite';
import type { DiffEntry } from '../../utils/diffEngine';
import type { ArticleReference } from '../../utils/sourceReceipts';
import type { GeoPlaceMention } from '../../utils/placesExtract';
import type { KeyFactRow, TimelineEvent, WikipediaArticle } from '../../utils/wikipediaParser';
import { DiffBlock } from '../ds/DiffBlock';
import { KeyFactsTable } from '../ds/KeyFactsTable';
import { PressRun } from '../ds/PressRun';
import { RevealSection } from '../ds/RevealSection';
import { TimelinePanel } from '../ds/TimelinePanel';

interface ArticleBlocksProps {
  article: WikipediaArticle;
  focusMode: boolean;
  isLoadingBody: boolean;
  wikidataFacts: readonly KeyFactRow[];
  loadingFacts: boolean;
  committedDepth: DepthLevel;
  rewriteDiffs: readonly DiffEntry[];
  totalSentences: number;
  showingSourceWording: boolean;
  onToggleSourceWording: () => void;
  timelineEvents: readonly TimelineEvent[];
  places?: readonly GeoPlaceMention[];
  onJumpToParagraph: (paragraphIndex: number) => void;
  scopedAskInputRef: React.RefObject<HTMLInputElement | null>;
  scopedAskOpen: boolean;
  onSetScopedAskOpen: (open: boolean) => void;
  scopedAskInput: string;
  onScopedAskInputChange: (val: string) => void;
  scopedAskLoading: boolean;
  scopedAskError: string | null;
  scopedAskResult: ScopedAskResult | null;
  onSubmitScopedAsk: (e: React.FormEvent) => void;
  orderedFootnoteRefs: readonly ArticleReference[];
  referencesById: Record<string, ArticleReference>;
  onOpenReceipt: (key: string, sentenceText: string, refIds: string[]) => void;
}

export function ArticleKeyFactsBlock({
  focusMode,
  wikidataFacts,
  wikidataId,
  loadingFacts,
}: {
  focusMode: boolean;
  wikidataFacts: readonly KeyFactRow[];
  wikidataId?: string;
  loadingFacts: boolean;
}) {
  if (focusMode) return null;
  return (
    <KeyFactsTable
      facts={wikidataFacts}
      wikidataId={wikidataId}
      loading={loadingFacts}
      className="my-8"
    />
  );
}

export function ArticleTrailingBlocks({
  article,
  focusMode,
  isLoadingBody,
  committedDepth,
  rewriteDiffs,
  totalSentences,
  showingSourceWording,
  onToggleSourceWording,
  timelineEvents,
  places = [],
  onJumpToParagraph,
  scopedAskInputRef,
  scopedAskOpen,
  onSetScopedAskOpen,
  scopedAskInput,
  onScopedAskInputChange,
  scopedAskLoading,
  scopedAskError,
  scopedAskResult,
  onSubmitScopedAsk,
  orderedFootnoteRefs,
  referencesById,
  onOpenReceipt,
}: Omit<ArticleBlocksProps, 'wikidataFacts' | 'loadingFacts'>) {
  return (
    <>
      <DiffBlock
        level={committedDepth}
        diffs={rewriteDiffs}
        totalSentences={totalSentences}
        showingSourceWording={showingSourceWording}
        onToggleSourceWording={onToggleSourceWording}
        onJumpToSentence={(_orig, rewritten) => {
          const allSentences = document.querySelectorAll<HTMLElement>('[data-sentence-key]');
          for (const el of allSentences) {
            if (el.textContent?.includes(rewritten.slice(0, 32))) {
              el.scrollIntoView({ behavior: 'smooth', block: 'center' });
              break;
            }
          }
        }}
      />

      {!isLoadingBody && !focusMode && (
        <TimelinePanel
          events={timelineEvents}
          places={places}
          onJumpToParagraph={onJumpToParagraph}
          className="mt-12"
        />
      )}

      {!focusMode && (
        <RevealSection
          id="scoped-ask-box"
          aria-label={`Ask a question about ${article.title}`}
          className="ds-card-riso no-print mt-12 p-4 sm:p-6"
        >
          <div className="mb-4 flex items-center justify-between gap-2">
            <span className="ds-eyebrow flex items-center gap-2">
              <MessageSquareText className="h-3.5 w-3.5" aria-hidden="true" strokeWidth={1.75} />
              <span>Ask about {article.title} · Scoped with Receipts</span>
            </span>
            {!scopedAskOpen && (
              <button
                type="button"
                onClick={() => {
                  onSetScopedAskOpen(true);
                  window.setTimeout(() => scopedAskInputRef.current?.focus(), 30);
                }}
                className="ds-mono text-[10.5px] font-bold underline decoration-[var(--plate)] underline-offset-4 cursor-pointer"
              >
                Open
              </button>
            )}
          </div>

          <form onSubmit={onSubmitScopedAsk} className="flex flex-wrap gap-2">
            <input
              ref={scopedAskInputRef}
              type="text"
              value={scopedAskInput}
              onFocus={() => onSetScopedAskOpen(true)}
              onChange={(e) => onScopedAskInputChange(e.target.value)}
              placeholder="Ask a specific question grounded in this article…"
              aria-label={`Ask a question about ${article.title}`}
              className="w-full min-w-0 sm:w-auto sm:flex-1 border-[1.5px] border-[var(--ink)] bg-[var(--paper-3)] px-4 py-2 ds-ui text-[13.5px] font-medium text-[var(--ink)] placeholder:text-[var(--ink-3)]"
            />
            <button
              type="submit"
              disabled={scopedAskLoading || !scopedAskInput.trim()}
              className="ds-pill-button shrink-0 disabled:opacity-50"
            >
              <Send className="h-4 w-4" aria-hidden="true" strokeWidth={1.75} />
              <span>{scopedAskLoading ? 'Checking…' : 'Ask'}</span>
            </button>
          </form>

          {scopedAskLoading && (
            <div className="mt-4">
              <PressRun caption="Pulling a proof…" />
            </div>
          )}

          {scopedAskError && (
            <p className="mt-4 ds-ui text-[13px] font-semibold text-[var(--clay)]">
              {scopedAskError}
            </p>
          )}

          {scopedAskResult && (
            <div className="mt-4 border-t border-[var(--rule)] pt-4">
              {!scopedAskResult.answerable || scopedAskResult.answerSentences.length === 0 ? (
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
                            onClick={() => onOpenReceipt(`scoped-ask-${idx}`, s.text, s.refIds)}
                            className="ml-1 inline-flex items-center border border-[var(--ink)] bg-[var(--paper-3)] px-1 py-[1px] ds-mono text-[10px] font-bold text-[var(--plate-ink)] align-super cursor-pointer"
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

      {/* Print-only footnotes */}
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
        <p className="ds-mono text-[11px] uppercase tracking-[0.06em] text-[var(--ink-2)] leading-relaxed">
          {committedDepth !== 'standard' && !showingSourceWording
            ? `Adapted (${committedDepth}) from Wikipedia (`
            : 'Text from Wikipedia ('}
          <a
            href={article.url}
            target="_blank"
            rel="noopener noreferrer"
            className="underline decoration-[var(--plate)] underline-offset-4 hover:text-[var(--plate-ink)]"
          >
            {article.title}
          </a>
          ), licensed under{' '}
          <a
            href="https://creativecommons.org/licenses/by-sa/4.0/"
            target="_blank"
            rel="noopener noreferrer"
            className="underline decoration-[var(--plate)] underline-offset-4 hover:text-[var(--plate-ink)]"
          >
            CC BY-SA 4.0
          </a>
          .
        </p>
      </footer>
    </>
  );
}
