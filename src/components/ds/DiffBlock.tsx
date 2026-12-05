import { GitCompareArrows } from 'lucide-react';
import type { DiffEntry } from '../../utils/diffEngine';
import type { DepthLevel } from '../../utils/depthRewrite';

interface DiffBlockProps {
  level: DepthLevel;
  diffs: readonly DiffEntry[];
  showingSourceWording: boolean;
  onToggleSourceWording: () => void;
}

export function DiffBlock({
  level,
  diffs,
  showingSourceWording,
  onToggleSourceWording,
}: DiffBlockProps) {
  if (level === 'standard' && !showingSourceWording) {
    return null;
  }

  return (
    <section
      aria-label="Depth rewrite changelog"
      className="no-print mt-12 rounded-2xl border-2 border-[var(--ink)] bg-[var(--cream-2)] p-5 sm:p-6 shadow-[3px_3px_0px_var(--orange)]"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--rule)] pb-3">
        <div>
          <span className="ds-eyebrow flex items-center gap-1.5">
            <GitCompareArrows className="h-3.5 w-3.5" aria-hidden="true" />
            <span>ChangeLog · {level.toUpperCase()} Edition</span>
          </span>
          <p className="mt-1 font-['Archivo'] text-[13px] font-semibold text-[var(--ink-2)]">
            {diffs.length} sentence{diffs.length === 1 ? '' : 's'} adapted from Wikipedia source text
          </p>
        </div>

        <button
          type="button"
          onClick={onToggleSourceWording}
          aria-pressed={showingSourceWording}
          className="ds-pill-button min-h-[34px] px-3.5 py-1 text-[12px]"
        >
          {showingSourceWording ? 'Show adapted depth' : 'Source wording'}
        </button>
      </div>

      {diffs.length === 0 ? (
        <p className="ds-body text-[var(--ink-3)]">
          No sentence wording differences recorded.
        </p>
      ) : (
        <ul className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
          {diffs.map((entry, idx) => (
            <li
              key={entry.id}
              className="rounded-xl border border-[var(--rule)] bg-[var(--cream-3)] p-3.5 text-[14px]"
            >
              <div className="mb-1.5 flex items-center justify-between gap-2 ds-mono text-[10px] uppercase tracking-[0.1em] text-[var(--ink-3)]">
                <span>
                  Change #{idx + 1}
                  {entry.sectionTitle ? ` · ${entry.sectionTitle}` : ''}
                </span>
                {entry.refIds.length > 0 && (
                  <span className="text-[var(--orange)]">{entry.refIds.length} receipt(s) kept</span>
                )}
              </div>

              <p className="mb-1.5 font-['Newsreader'] text-[14.5px] leading-relaxed line-through text-[var(--clay)]">
                {entry.originalText}
              </p>
              <p className="font-['Newsreader'] text-[15px] leading-relaxed text-[var(--sage)]">
                {entry.rewrittenText}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
