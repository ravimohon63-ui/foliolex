import { GitCompareArrows } from 'lucide-react';
import type { DiffEntry } from '../../utils/diffEngine';
import type { DepthLevel } from '../../utils/depthRewrite';

interface DiffBlockProps {
  level: DepthLevel;
  diffs: readonly DiffEntry[];
  totalSentences?: number;
  showingSourceWording: boolean;
  onToggleSourceWording: () => void;
  onJumpToSentence?: (originalText: string, rewrittenText: string) => void;
}

export function DiffBlock({
  level,
  diffs,
  totalSentences = 0,
  showingSourceWording,
  onToggleSourceWording,
  onJumpToSentence,
}: DiffBlockProps) {
  if (level === 'standard' && !showingSourceWording) {
    return null;
  }

  return (
    <section
      aria-label="Proof corrections"
      className="no-print ds-card-riso mt-12 p-4 sm:p-6"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-4 border-b border-[var(--rule)] pb-4">
        <div>
          <span className="ds-eyebrow flex items-center gap-2">
            <GitCompareArrows className="h-3.5 w-3.5 text-[var(--plate-ink)]" aria-hidden="true" strokeWidth={1.75} />
            <span>Proof corrections · {level.toUpperCase()} Adaptation</span>
          </span>
          <p className="mt-1 ds-mono text-[11px] font-medium text-[var(--ink-2)]">
            {diffs.length}
            {totalSentences > 0 ? ` of ${totalSentences}` : ''} sentence
            {diffs.length === 1 ? '' : 's'} adapted from Wikipedia source text
          </p>
        </div>

        <button
          type="button"
          onClick={onToggleSourceWording}
          aria-pressed={showingSourceWording}
          data-active={showingSourceWording ? 'true' : undefined}
          className="ds-pill-sm"
        >
          {showingSourceWording ? 'Show adapted depth' : 'Source wording (S)'}
        </button>
      </div>

      {diffs.length === 0 ? (
        <p className="ds-body text-[var(--ink-3)]">
          No sentence wording differences recorded.
        </p>
      ) : (
        <>
          <ul className="space-y-3 max-h-[380px] overflow-y-auto pr-2">
            {diffs.map((entry, idx) => (
              <li
                key={entry.id}
                className="border border-[var(--rule)] bg-[var(--paper-3)] p-4 text-[14px]"
              >
                <div className="mb-2 flex items-center justify-between gap-2 ds-mono text-[10.5px] uppercase tracking-[0.1em] text-[var(--ink-3)]">
                  <button
                    type="button"
                    onClick={() => onJumpToSentence?.(entry.originalText, entry.rewrittenText)}
                    className="inline-flex items-center gap-2 font-bold text-[var(--ink)] hover:text-[var(--plate-ink)] cursor-pointer"
                  >
                    <span
                      aria-hidden="true"
                      className="inline-flex h-5 w-5 items-center justify-center border border-[var(--clay)] text-[var(--clay)] font-serif italic text-[12px]"
                    >
                      ₰
                    </span>
                    <span>
                      Correction #{String(idx + 1).padStart(2, '0')}
                      {entry.sectionTitle ? ` · ${entry.sectionTitle}` : ''}
                    </span>
                  </button>
                  {entry.refIds.length > 0 && (
                    <span className="font-bold text-[var(--plate-ink)]">
                      {entry.refIds.length} receipt(s) kept
                    </span>
                  )}
                </div>

                <p className="mb-2 ds-serif text-[15px] leading-relaxed line-through text-[var(--clay)]">
                  {entry.originalText}
                </p>
                <p className="ds-serif text-[15.5px] leading-relaxed text-[var(--sage)]">
                  <span aria-hidden="true" className="mr-1.5 ds-mono text-[11px] font-bold">
                    ^
                  </span>
                  {entry.rewrittenText}
                </p>
              </li>
            ))}
          </ul>

          <div className="mt-4 flex items-center justify-between border-t border-[var(--rule-2)] pt-3 ds-mono text-[10.5px] uppercase tracking-[0.08em] text-[var(--ink-3)]">
            <span>
              {diffs.length} of {totalSentences > 0 ? totalSentences : diffs.length} sentences adapted
            </span>
            <span>Click a correction number to jump</span>
          </div>
        </>
      )}
    </section>
  );
}
