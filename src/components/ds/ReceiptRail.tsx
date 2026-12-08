import { useMemo, useState } from 'react';
import { BookOpen, ExternalLink, FileText, StickyNote as NoteIcon, X } from 'lucide-react';
import {
  findDisagreementForRefs,
  inferReferenceMetadata,
  type ArticleReference,
  type SourceDisagreement,
  type SourceTier,
  type SourceVerificationResult,
} from '../../utils/sourceReceipts';
import type { StickyNote, StickyNoteType } from '../../utils/stickyNotes';
import { ReceiptStub, type OpenReceiptItem } from './ReceiptStub';
import { SourceTierMeter } from './SourceTierMeter';
import { StickyNoteCard } from './StickyNoteCard';

export type RailTabMode = 'receipts' | 'sources' | 'notes';

interface ReceiptRailProps {
  mode: RailTabMode;
  onModeChange: (mode: RailTabMode) => void;
  openReceipts: readonly OpenReceiptItem[];
  referencesById: Record<string, ArticleReference>;
  disagreements: readonly SourceDisagreement[];
  verificationByRefId: Record<string, SourceVerificationResult | undefined>;
  verifyingRefIds: Record<string, boolean>;
  onVerifyRef: (sentenceText: string, ref: ArticleReference) => void;
  onCloseReceipt: (key: string) => void;
  onCloseAllReceipts: () => void;
  onFocusSentence: (key: string) => void;
  // Margin Sticky Notes inside the rail (zero overlap!)
  notes: readonly StickyNote[];
  highlightedNoteId: string | null;
  autoFocusNoteId: string | null;
  onUpdateNoteBody: (id: string, body: string) => void;
  onUpdateNoteType: (id: string, type: StickyNoteType) => void;
  onDeleteNote: (id: string) => void;
  onScrollToNoteAnchor: (noteId: string) => void;
  // Mobile drawer visibility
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
  mode,
  onModeChange,
  openReceipts,
  referencesById,
  disagreements,
  verificationByRefId,
  verifyingRefIds,
  onVerifyRef,
  onCloseReceipt,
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
  const [tierFilter, setTierFilter] = useState<'all' | SourceTier>('all');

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
      {/* Mode selector header */}
      <div className="mb-4 flex items-start justify-between gap-2 border-b border-[var(--rule)] pb-4">
        <div role="tablist" aria-label="Margin rail views" className="flex flex-1 flex-wrap xl:flex-nowrap items-center gap-2">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'receipts'}
            data-active={mode === 'receipts'}
            onClick={() => onModeChange('receipts')}
            className="ds-pill-sm px-2.5 text-[11px] whitespace-nowrap gap-1.5"
          >
            <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Receipts ({openReceipts.length})</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={mode === 'sources'}
            data-active={mode === 'sources'}
            onClick={() => onModeChange('sources')}
            className="ds-pill-sm px-2.5 text-[11px] whitespace-nowrap gap-1.5"
          >
            <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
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
            <NoteIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Notes ({notes.length})</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close mobile rail"
          className="xl:hidden inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--ink-2)] hover:bg-[var(--tan)] hover:text-[var(--ink)] cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Mode 1: Open Torn Receipt Stubs */}
      {mode === 'receipts' && (
        <div aria-live="polite" className="space-y-4">
          {openReceipts.length > 0 && (
            <div className="flex items-center justify-between gap-2">
              <span className="ds-mono text-[10.5px] uppercase tracking-[0.12em] text-[var(--ink-3)]">
                Press Esc to close top stub
              </span>
              <button
                type="button"
                onClick={onCloseAllReceipts}
                className="ds-mono text-[11px] font-semibold underline decoration-[var(--orange)] decoration-2 underline-offset-4 text-[var(--ink-2)] hover:text-[var(--ink)] cursor-pointer"
              >
                Clear all
              </button>
            </div>
          )}

          {openReceipts.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--rule-strong)] bg-[var(--cream-2)] p-6 text-left">
              <p className="ds-eyebrow mb-2">Receipt Rail</p>
              <p className="ds-receipt-prose text-[14.5px] text-[var(--ink-2)]">
                Click any superscript mark like{' '}
                <span className="ds-mono mx-0.5 rounded border border-[var(--rule-strong)] bg-[var(--cream-3)] px-1 text-[11px] font-bold text-[var(--ink)]">
                  [1]
                </span>{' '}
                in the text to tear open its source receipt here without losing your place.
              </p>
              {isCheckingDisagreements && (
                <p className="mt-4 ds-mono text-[10.5px] text-[var(--ink-3)]">
                  Checking other references…
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {openReceipts.map((receipt, idx) => {
                const refs = receipt.refIds
                  .map((id) => referencesById[id])
                  .filter((r): r is ArticleReference => Boolean(r));
                const disagreement = findDisagreementForRefs(
                  receipt.refIds,
                  disagreements,
                  receipt.sentenceText,
                );
                return (
                  <ReceiptStub
                    key={receipt.key}
                    receipt={receipt}
                    references={refs}
                    disagreement={disagreement}
                    verificationByRefId={verificationByRefId}
                    verifyingRefIds={verifyingRefIds}
                    onVerifyRef={onVerifyRef}
                    onClose={onCloseReceipt}
                    onFocusSentence={onFocusSentence}
                    isFocused={idx === 0}
                  />
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Mode 2: All Sources Filterable Directory */}
      {mode === 'sources' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {TIER_FILTERS.map((tf) => {
              const count = tierCounts[tf.id];
              if (tf.id !== 'all' && count === 0) return null;
              const active = tierFilter === tf.id;
              return (
                <button
                  key={tf.id}
                  type="button"
                  data-active={active}
                  onClick={() => setTierFilter(tf.id)}
                  className="ds-pill-sm"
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
            <ul className="space-y-4 pb-6">
              {filteredReferences.map((ref) => {
                const meta = inferReferenceMetadata(ref);
                return (
                  <li
                    key={ref.id}
                    className="rounded-2xl border border-[var(--rule)] bg-[var(--cream-2)] p-4"
                  >
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span className="ds-mono text-[11px] font-bold text-[var(--orange-ink)] break-all">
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
                        className="mt-2 inline-flex items-center gap-1 ds-ui text-[11.5px] font-semibold text-[var(--ink)] underline decoration-[var(--orange)] decoration-1 underline-offset-4 hover:text-[var(--orange-ink)]"
                      >
                        <span>Source</span>
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      {/* Mode 3: Pinned Margin Notes (Coexists seamlessly in rail!) */}
      {mode === 'notes' && (
        <div className="flex flex-col items-center gap-4 pb-8">
          {notes.length === 0 ? (
            <div className="w-full rounded-2xl border border-dashed border-[var(--rule-strong)] bg-[var(--cream-2)] p-6 text-left">
              <p className="ds-eyebrow mb-2">Sticky Notes</p>
              <p className="ds-body text-[13px] text-[var(--ink-2)]">
                Highlight any passage in the article and choose &ldquo;Pin a note&rdquo; to attach
                a sticky note saved in your browser.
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
      {/* Desktop persistent right rail column (356px sticky scrollable column) */}
      <aside
        data-print-hide="true"
        aria-label="Receipt rail and sources"
        className={`hidden xl:block w-[356px] shrink-0 ${className}`.trim()}
      >
        <div className="sticky top-6 max-h-[calc(100vh-3rem)] overflow-y-auto pr-1">
          {railBody}
        </div>
      </aside>

      {/* Tablet / Mobile slide-in sheet drawer */}
      {isMobileOpen && (
        <div className="fixed inset-0 z-50 flex justify-end xl:hidden" role="presentation">
          <div
            aria-hidden="true"
            onClick={onCloseMobile}
            className="fixed inset-0 bg-black/40"
          />
          <aside
            role="dialog"
            aria-label="Receipt rail drawer"
            className="ds-drawer-slide-in relative z-10 flex h-full w-[min(92vw,384px)] flex-col border-l border-[var(--rule-strong)] bg-[var(--cream)] p-4 sm:p-6 shadow-[var(--surface-shadow-hover)] overflow-y-auto"
          >
            {railBody}
          </aside>
        </div>
      )}
    </>
  );
}
