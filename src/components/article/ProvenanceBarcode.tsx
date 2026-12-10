import { useMemo, useState } from 'react';
import type { ArticleSection } from '../../utils/articleSections';
import type { DepthLevel } from '../../utils/depthRewrite';
import {
  findDisagreementForRefs,
  type ArticleReference,
  type SourceDisagreement,
  type SourceVerificationResult,
} from '../../utils/sourceReceipts';

type BarcodeStatus = 'sourced' | 'unsourced' | 'conflict' | 'verified';

interface BarcodeTick {
  sentenceKey: string;
  preview: string;
  status: BarcodeStatus;
  refCount: number;
}

interface ProvenanceBarcodeProps {
  sections: readonly ArticleSection[];
  committedDepth: DepthLevel;
  referencesById: Record<string, ArticleReference>;
  verifiedConflicts: readonly SourceDisagreement[];
  verificationByRefId: Record<string, SourceVerificationResult | undefined>;
  sourcedSentences: number;
  totalSentences: number;
  onSelectSentence: (sentenceKey: string) => void;
  className?: string;
}

export function ProvenanceBarcode({
  sections,
  committedDepth,
  referencesById,
  verifiedConflicts,
  verificationByRefId,
  sourcedSentences,
  totalSentences,
  onSelectSentence,
  className = '',
}: ProvenanceBarcodeProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const ticks = useMemo<BarcodeTick[]>(() => {
    const out: BarcodeTick[] = [];
    sections.forEach((section, sectionIdx) => {
      section.blocks.forEach((block, blockIdx) => {
        if (block.type !== 'paragraph' || !block.sentences) return;
        const keyPrefix = `${committedDepth}-${sectionIdx}-p-${blockIdx}`;
        block.sentences.forEach((sentence, sIdx) => {
          const validRefIds = sentence.refIds.filter((id) => Boolean(referencesById[id]));
          const conflict = findDisagreementForRefs(
            validRefIds,
            verifiedConflicts,
            sentence.text,
          );
          const isVerified = validRefIds.some(
            (id) => verificationByRefId[id]?.verdict === 'supports',
          );

          const status: BarcodeStatus = conflict
            ? 'conflict'
            : isVerified
              ? 'verified'
              : validRefIds.length > 0
                ? 'sourced'
                : 'unsourced';

          out.push({
            sentenceKey: `${keyPrefix}-${sIdx}`,
            preview:
              sentence.text.length > 76
                ? `${sentence.text.slice(0, 73).trimEnd()}…`
                : sentence.text,
            status,
            refCount: validRefIds.length,
          });
        });
      });
    });
    return out;
  }, [sections, committedDepth, referencesById, verifiedConflicts, verificationByRefId]);

  if (ticks.length === 0) {
    return null;
  }

  const activeTick = hoveredIdx !== null ? ticks[hoveredIdx] : null;

  return (
    <section
      aria-label="Sentence provenance barcode"
      className={`no-print relative border-y border-[var(--rule)] py-3 ${className}`.trim()}
    >
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <span className="ds-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--ink)] tabular-nums">
          {sourcedSentences} of {totalSentences} sentences sourced
        </span>

        <div className="flex flex-wrap items-center gap-3 ds-mono text-[10px] uppercase tracking-[0.08em] text-[var(--ink-3)]">
          <span className="inline-flex items-center gap-1">
            <span aria-hidden="true" className="inline-block h-2.5 w-1 bg-[var(--ink)]" />
            Cited
          </span>
          <span className="inline-flex items-center gap-1">
            <span aria-hidden="true" className="inline-block h-2.5 w-1 border border-[var(--rule)]" />
            Uncited
          </span>
          <span className="inline-flex items-center gap-1">
            <span aria-hidden="true" className="inline-block h-2.5 w-1 bg-[var(--sage)]" />
            Verified
          </span>
          <span className="inline-flex items-center gap-1">
            <span aria-hidden="true" className="inline-block h-2.5 w-1 bg-[var(--clay)]" />
            Conflict
          </span>
        </div>
      </div>

      {/* Exact 1:1 sentence barcode strip — single >=24px slider target with delegated tick hit-testing */}
      <div
        role="slider"
        tabIndex={0}
        aria-label="Inspect and jump to any sentence by citation status"
        aria-valuemin={1}
        aria-valuemax={ticks.length}
        aria-valuenow={(hoveredIdx ?? 0) + 1}
        aria-valuetext={
          activeTick
            ? `Sentence ${(hoveredIdx ?? 0) + 1} of ${ticks.length} (${activeTick.status}): ${activeTick.preview}`
            : `Sentence 1 of ${ticks.length}`
        }
        className="flex min-h-[28px] flex-wrap items-end gap-[3px] py-0.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--plate)]"
        onMouseMove={(e) => {
          const tickEl = (e.target as HTMLElement).closest<HTMLElement>('[data-barcode-idx]');
          if (!tickEl) return;
          const idx = Number(tickEl.dataset.barcodeIdx);
          if (!Number.isNaN(idx) && idx !== hoveredIdx) {
            setHoveredIdx(idx);
          }
        }}
        onMouseLeave={() => setHoveredIdx(null)}
        onFocus={() => {
          if (hoveredIdx === null) setHoveredIdx(0);
        }}
        onBlur={() => setHoveredIdx(null)}
        onClick={(e) => {
          const tickEl = (e.target as HTMLElement).closest<HTMLElement>('[data-barcode-idx]');
          const idx = tickEl ? Number(tickEl.dataset.barcodeIdx) : hoveredIdx;
          if (idx !== null && !Number.isNaN(idx) && ticks[idx]) {
            onSelectSentence(ticks[idx].sentenceKey);
          }
        }}
        onKeyDown={(e) => {
          const current = hoveredIdx ?? 0;
          if (e.key === 'ArrowRight') {
            e.preventDefault();
            setHoveredIdx(Math.min(ticks.length - 1, current + 1));
          } else if (e.key === 'ArrowLeft') {
            e.preventDefault();
            setHoveredIdx(Math.max(0, current - 1));
          } else if (e.key === 'Home') {
            e.preventDefault();
            setHoveredIdx(0);
          } else if (e.key === 'End') {
            e.preventDefault();
            setHoveredIdx(ticks.length - 1);
          } else if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            if (ticks[current]) {
              onSelectSentence(ticks[current].sentenceKey);
            }
          }
        }}
      >
        {ticks.map((tick, idx) => {
          const isHovered = hoveredIdx === idx;
          const colorClass =
            tick.status === 'conflict'
              ? 'bg-[var(--clay)] border-[var(--clay)]'
              : tick.status === 'verified'
                ? 'bg-[var(--sage)] border-[var(--sage)]'
                : tick.status === 'sourced'
                  ? 'bg-[var(--ink)] border-[var(--ink)]'
                  : 'bg-transparent border-[var(--rule)]';

          return (
            <span
              key={tick.sentenceKey}
              data-barcode-idx={idx}
              aria-hidden="true"
              className={`relative flex h-6 w-[5px] items-end justify-center transition-transform ${
                isHovered ? 'scale-y-125' : ''
              }`}
            >
              <span
                className={`block w-full border ${
                  tick.status === 'sourced' || tick.status === 'conflict' || tick.status === 'verified'
                    ? 'h-5'
                    : 'h-3.5'
                } ${colorClass}`}
              />
            </span>
          );
        })}
      </div>

      {/* Deterministic tooltip caption on hover or keyboard focus */}
      <div className="mt-2 min-h-[18px]">
        {activeTick ? (
          <p className="ds-mono text-[11px] text-[var(--ink-2)] truncate">
            <span className="font-bold uppercase text-[var(--plate-ink)] mr-2">
              {activeTick.status}
              {activeTick.refCount > 0 ? ` (${activeTick.refCount})` : ''}:
            </span>
            {activeTick.preview}
          </p>
        ) : (
          <p className="ds-mono text-[10.5px] text-[var(--ink-3)]">
            Hover or arrow across ticks to inspect sentence provenance · Click or press Enter to jump
          </p>
        )}
      </div>
    </section>
  );
}
