import { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, ExternalLink, FileText, StickyNote as NoteIcon, X } from 'lucide-react';
import { m } from 'motion/react';
import { MOTION_EASE_ARRAY, MOTION_SPRINGS, useMotionOk } from '../../motion';
import {
  findDisagreementForRefs,
  inferReferenceMetadata,
  type ArticleReference,
  type SourceDisagreement,
  type SourceTier,
  type SourceVerificationResult,
} from '../../utils/sourceReceipts';
import type { StickyNote, StickyNoteType } from '../../utils/stickyNotes';
import { PressRun } from './PressRun';
import { ReceiptStub, type OpenReceiptItem } from './ReceiptStub';
import { SourceTierMeter } from './SourceTierMeter';
import { StickyNoteCard } from './StickyNoteCard';

export type RailTabMode = 'receipts' | 'sources' | 'notes';

interface ReceiptRailProps {
  articleTitle?: string;
  mode: RailTabMode;
  onModeChange: (mode: RailTabMode) => void;
  openReceipts: readonly OpenReceiptItem[];
  referencesById: Record<string, ArticleReference>;
  disagreements: readonly SourceDisagreement[];
  verificationByRefId: Record<string, SourceVerificationResult | undefined>;
  verifyingRefIds: Record<string, boolean>;
  onVerifyRef: (sentenceText: string, ref: ArticleReference) => void;
  onCloseReceipt: (key: string) => void;
  onPromoteReceipt?: (key: string) => void;
  onCloseAllReceipts: () => void;
  onFocusSentence: (key: string) => void;
  notes: readonly StickyNote[];
  highlightedNoteId: string | null;
  autoFocusNoteId: string | null;
  onUpdateNoteBody: (id: string, body: string) => void;
  onUpdateNoteType: (id: string, type: StickyNoteType) => void;
  onDeleteNote: (id: string) => void;
  onScrollToNoteAnchor: (noteId: string) => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
  isCheckingDisagreements?: boolean;
  className?: string;
}

const TIER_FILTERS: ReadonlyArray<{ id: 'all' | SourceTier; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'peer-reviewed', label: 'Peer-reviewed' },
  { id: 'primary', label: 'Primary' },
  { id: 'press', label: 'Press' },
  { id: 'reference', label: 'Reference' },
];

export function ReceiptRail({
  articleTitle,
  mode,
  onModeChange,
  openReceipts,
  referencesById,
  disagreements,
  verificationByRefId,
  verifyingRefIds,
  onVerifyRef,
  onCloseReceipt,
  onPromoteReceipt,
  onCloseAllReceipts,
  onFocusSentence,
  notes,
  highlightedNoteId,
  autoFocusNoteId,
  onUpdateNoteBody,
  onUpdateNoteType,
  onDeleteNote,
  onScrollToNoteAnchor,
  isMobileOpen,
  onCloseMobile,
  isCheckingDisagreements = false,
  className = '',
}: ReceiptRailProps) {
  const motionOk = useMotionOk();
  const [tierFilter, setTierFilter] = useState<'all' | SourceTier>('all');
  const [mobileExpanded, setMobileExpanded] = useState(false);

  // Desktop 1.5px SVG thread coords connecting clicked [n] mark in prose to top slip in rail
  const asideRef = useRef<HTMLElement | null>(null);
  const topSlipAnchorRef = useRef<HTMLDivElement | null>(null);
  const [threadVector, setThreadVector] = useState<{
    x1: number;
    y1: number;
    x2: number;
    y2: number;
  } | null>(null);

  const topReceipt = openReceipts[0];

  useEffect(() => {
    if (
      mode !== 'receipts' ||
      !topReceipt ||
      typeof window === 'undefined' ||
      window.innerWidth < 1280
    ) {
      setThreadVector(null);
      return;
    }

    let rafId = 0;
    const measure = () => {
      const sentenceEl = document.querySelector<HTMLElement>(
        `[data-sentence-key="${CSS.escape(topReceipt.key)}"] [data-receipt-btn="true"]`,
      );
      const slipEl = topSlipAnchorRef.current;
      if (!sentenceEl || !slipEl) {
        setThreadVector(null);
        return;
      }
      const sr = sentenceEl.getBoundingClientRect();
      const ar = slipEl.getBoundingClientRect();
      setThreadVector({
        x1: sr.right,
        y1: sr.top + sr.height / 2,
        x2: ar.left,
        y2: ar.top + 38,
      });
    };

    const schedule = () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(measure);
    };

    schedule();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [mode, topReceipt]);

  const allReferences = useMemo(() => {
    const list = Object.values(referencesById);
    return list.sort((a, b) => {
      const na = Number.parseInt(a.label, 10);
      const nb = Number.parseInt(b.label, 10);
      if (Number.isFinite(na) && Number.isFinite(nb)) return na - nb;
      return a.label.localeCompare(b.label);
    });
  }, [referencesById]);

  const tierCounts = useMemo(() => {
    const counts: Record<'all' | SourceTier, number> = {
      all: allReferences.length,
      'peer-reviewed': 0,
      primary: 0,
      press: 0,
      reference: 0,
    };
    for (const ref of allReferences) {
      const t = inferReferenceMetadata(ref).tier;
      counts[t] += 1;
    }
    return counts;
  }, [allReferences]);

  const filteredReferences = useMemo(() => {
    if (tierFilter === 'all') return allReferences;
    return allReferences.filter((ref) => inferReferenceMetadata(ref).tier === tierFilter);
  }, [allReferences, tierFilter]);

  const railBody = (
    <div className="flex h-full flex-col">
      {/* Ledger index mode tabs */}
      <div className="mb-4 flex items-start justify-between gap-2 border-b border-[var(--rule)] pb-3">
        <div
          role="tablist"
          aria-label="Margin rail views"
          className="flex flex-1 flex-wrap xl:flex-nowrap items-center gap-1.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'receipts'}
            data-active={mode === 'receipts'}
            onClick={() => onModeChange('receipts')}
            className="ds-pill-sm px-2.5 text-[11px] whitespace-nowrap gap-1.5"
          >
            <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" strokeWidth={1.75} />
            <span>Slips ({openReceipts.length})</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={mode === 'sources'}
            data-active={mode === 'sources'}
            onClick={() => onModeChange('sources')}
            className="ds-pill-sm px-2.5 text-[11px] whitespace-nowrap gap-1.5"
          >
            <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" strokeWidth={1.75} />
            <span>Sources ({allReferences.length})</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={mode === 'notes'}
            data-active={mode === 'notes'}
            onClick={() => onModeChange('notes')}
            className="ds-pill-sm px-2.5 text-[11px] whitespace-nowrap gap-1.5"
          >
            <NoteIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" strokeWidth={1.75} />
            <span>Notes ({notes.length})</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close rail drawer"
          className="xl:hidden inline-flex h-8 w-8 shrink-0 items-center justify-center border border-[var(--rule)] bg-[var(--paper-2)] text-[var(--ink-2)] hover:border-[var(--ink)] hover:text-[var(--ink)] cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" strokeWidth={1.75} />
        </button>
      </div>

      {/* Mode 1: Galley Slips Stack */}
      {mode === 'receipts' && (
        <div aria-live="polite" className="space-y-4">
          {openReceipts.length > 0 && (
            <div className="flex items-center justify-between gap-2">
              <span className="ds-mono text-[10px] uppercase tracking-[0.12em] text-[var(--ink-3)]">
                Esc closes top slip
              </span>
              <button
                type="button"
                onClick={onCloseAllReceipts}
                className="ds-mono text-[10.5px] font-semibold underline decoration-[var(--plate)] decoration-2 underline-offset-4 text-[var(--ink-2)] hover:text-[var(--ink)] cursor-pointer"
              >
                Clear stack
              </button>
            </div>
          )}

          {openReceipts.length === 0 ? (
            <div className="border-[1.5px] border-dashed border-[var(--ink)] bg-[var(--paper-2)] p-6 text-left">
              <p className="ds-eyebrow mb-2">Galley Rail</p>
              <p className="ds-receipt-prose text-[14.5px] text-[var(--ink-2)]">
                Click any superscript mark like{' '}
                <span className="ds-mono mx-0.5 border border-[var(--ink)] bg-[var(--paper-3)] px-1 text-[11px] font-bold text-[var(--plate-ink)]">
                  [1]
                </span>{' '}
                to pull out its galley slip without losing your place.
              </p>
              {isCheckingDisagreements && (
                <div className="mt-4">
                  <PressRun caption="Checking other references…" />
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3" ref={topSlipAnchorRef}>
              {openReceipts.map((receipt, idx) => {
                const refs = receipt.refIds
                  .map((id) => referencesById[id])
                  .filter((r): r is ArticleReference => Boolean(r));
                const disagreement = findDisagreementForRefs(
                  receipt.refIds,
                  disagreements,
                  receipt.sentenceText,
                );

                // Compute FLIP entrance offset from clicked mark for top slip
                const isTop = idx === 0;
                const flipInitial =
                  isTop && motionOk && receipt.sourceRect
                    ? {
                        x: Math.max(-240, Math.min(0, receipt.sourceRect.left - 960)),
                        y: Math.max(-120, Math.min(120, receipt.sourceRect.top - 200)),
                        scale: 0.9,
                        opacity: 0.65,
                      }
                    : isTop && motionOk
                      ? { y: -12, opacity: 0 }
                      : false;

                return (
                  <m.div
                    key={receipt.key}
                    initial={flipInitial}
                    animate={{ x: 0, y: 0, scale: 1, opacity: 1 }}
                    transition={
                      motionOk
                        ? MOTION_SPRINGS.settle
                        : { duration: 0 }
                    }
                  >
                    <ReceiptStub
                      articleTitle={articleTitle}
                      receipt={receipt}
                      references={refs}
                      disagreement={disagreement}
                      verificationByRefId={verificationByRefId}
                      verifyingRefIds={verifyingRefIds}
                      onVerifyRef={onVerifyRef}
                      onClose={onCloseReceipt}
                      onFocusSentence={onFocusSentence}
                      isFocused={isTop}
                      isCompressed={!isTop}
                      onExpandCompressed={(k) => onPromoteReceipt?.(k)}
                    />
                  </m.div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Mode 2: All Sources Ledger Directory */}
      {mode === 'sources' && (
        <div className="space-y-4">
          <div
            role="tablist"
            aria-label="Filter sources by tier"
            className="flex flex-wrap gap-1 border-b border-[var(--rule)] pb-2"
          >
            {TIER_FILTERS.map((tf) => {
              const count = tierCounts[tf.id];
              if (tf.id !== 'all' && count === 0) return null;
              const active = tierFilter === tf.id;
              return (
                <button
                  key={tf.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTierFilter(tf.id)}
                  className={`border-x border-t px-2.5 py-1 ds-mono text-[10px] font-bold uppercase tracking-[0.06em] cursor-pointer transition-colors ${
                    active
                      ? 'border-[var(--ink)] bg-[var(--ink)] text-[var(--paper)]'
                      : 'border-[var(--rule)] bg-[var(--paper-2)] text-[var(--ink-2)] hover:text-[var(--ink)]'
                  }`}
                >
                  {tf.label} ({count})
                </button>
              );
            })}
          </div>

          {filteredReferences.length === 0 ? (
            <p className="py-6 text-center ds-body text-[var(--ink-3)]">
              No references extracted for this filter.
            </p>
          ) : (
            <ul className="space-y-3 pb-6">
              {filteredReferences.map((ref) => {
                const meta = inferReferenceMetadata(ref);
                return (
                  <li
                    key={ref.id}
                    className="border border-[var(--rule)] bg-[var(--paper-2)] p-3.5"
                  >
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span className="ds-mono text-[11px] font-bold text-[var(--plate-ink)] break-all">
                        [{ref.label}] {meta.domain || ''}
                      </span>
                      {meta.dateLabel && (
                        <span className="ds-mono text-[10.5px] text-[var(--ink-3)] shrink-0">
                          {meta.dateLabel}
                        </span>
                      )}
                    </div>
                    <SourceTierMeter
                      tier={meta.tier}
                      tierLabel={meta.tierLabel}
                      reliability={meta.reliability}
                      className="mb-2"
                    />
                    <p className="ds-ui text-[12px] leading-[1.5] text-[var(--ink-2)] break-words">
                      {ref.text}
                    </p>
                    {ref.url && (
                      <a
                        href={ref.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-2 inline-flex items-center gap-1 ds-ui text-[11.5px] font-semibold text-[var(--ink)] underline decoration-[var(--plate)] decoration-1 underline-offset-4 hover:text-[var(--plate-ink)]"
                      >
                        <span>Source</span>
                        <ExternalLink className="h-3 w-3" aria-hidden="true" strokeWidth={1.75} />
                      </a>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      {/* Mode 3: Taped Margin Notes */}
      {mode === 'notes' && (
        <div className="flex flex-col items-center gap-4 pb-8">
          {notes.length === 0 ? (
            <div className="w-full border-[1.5px] border-dashed border-[var(--ink)] bg-[var(--paper-2)] p-6 text-left">
              <p className="ds-eyebrow mb-2">Margin Notes</p>
              <p className="ds-body text-[13px] text-[var(--ink-2)]">
                Select any passage in the article and click &ldquo;Pin a note&rdquo; to tape a
                margin slip here.
              </p>
            </div>
          ) : (
            notes.map((note) => (
              <StickyNoteCard
                key={note.id}
                note={note}
                isHighlighted={highlightedNoteId === note.id}
                shouldAutoFocus={autoFocusNoteId === note.id}
                onUpdateBody={onUpdateNoteBody}
                onUpdateType={onUpdateNoteType}
                onDelete={onDeleteNote}
                onScrollToAnchor={(noteId) => {
                  onCloseMobile();
                  onScrollToNoteAnchor(noteId);
                }}
              />
            ))
          )}
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Fixed desktop 1.5px orange SVG thread linking mark -> top slip */}
      {threadVector && (
        <svg
          aria-hidden="true"
          className="no-print pointer-events-none fixed inset-0 z-20 hidden xl:block overflow-visible"
          width="100%"
          height="100%"
        >
          <m.path
            key={topReceipt?.key}
            d={`M ${threadVector.x1} ${threadVector.y1} C ${
              (threadVector.x1 + threadVector.x2) / 2
            } ${threadVector.y1}, ${(threadVector.x1 + threadVector.x2) / 2} ${
              threadVector.y2
            }, ${threadVector.x2} ${threadVector.y2}`}
            fill="none"
            stroke="var(--plate)"
            strokeWidth="1.5"
            strokeDasharray="4 3"
            initial={motionOk ? { pathLength: 0, opacity: 0.9 } : false}
            animate={{ pathLength: 1, opacity: 0.4 }}
            transition={{ duration: 0.24, ease: MOTION_EASE_ARRAY.out }}
          />
        </svg>
      )}

      {/* Desktop persistent right rail (360px sticky column) */}
      <aside
        ref={asideRef}
        data-print-hide="true"
        aria-label="Receipt rail and sources"
        className={`hidden xl:block w-[360px] shrink-0 ${className}`.trim()}
      >
        <div className="sticky top-16 max-h-[calc(100vh-5rem)] overflow-y-auto pr-1">
          {railBody}
        </div>
      </aside>

      {/* Responsive Tablet Drawer (>=768px..1279px) & Phone Bottom Sheet (<768px, 45%/85% snap) */}
      {isMobileOpen && (
        <div className="fixed inset-0 z-[var(--z-sheet)] flex items-end md:items-stretch md:justify-end xl:hidden" role="presentation">
          <div
            aria-hidden="true"
            onClick={onCloseMobile}
            className="fixed inset-0 bg-[var(--ink)]/40"
          />

          <m.aside
            role="dialog"
            aria-label="Galley slip sheet"
            initial={motionOk ? { y: 40, opacity: 0.9 } : false}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.2, ease: MOTION_EASE_ARRAY.out }}
            style={{
              paddingBottom: 'calc(1rem + env(safe-area-inset-bottom, 0px))',
            }}
            className={`relative z-10 flex w-full flex-col border-t-2 md:border-t-0 md:border-l-2 border-[var(--ink)] bg-[var(--paper)] p-4 sm:p-6 overflow-y-auto md:h-full md:w-[min(92vw,390px)] ${
              mobileExpanded ? 'h-[85dvh]' : 'h-[45dvh]'
            }`}
          >
            {/* Mobile bottom-sheet snap toggle handle */}
            <div className="mb-2 flex justify-center md:hidden">
              <button
                type="button"
                onClick={() => setMobileExpanded((v) => !v)}
                aria-label={mobileExpanded ? 'Shrink slip sheet to 45%' : 'Expand slip sheet to 85%'}
                className="flex h-6 w-20 items-center justify-center cursor-pointer"
              >
                <span className="h-1 w-10 bg-[var(--ink)]" />
              </button>
            </div>

            {railBody}
          </m.aside>
        </div>
      )}
    </>
  );
}
