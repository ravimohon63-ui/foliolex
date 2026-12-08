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
      className="no-print ds-card-riso mt-12 p-4 sm:p-6"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-4 border-b border-[var(--rule)] pb-4">
        <div>
          <span className="ds-eyebrow flex items-center gap-2">
            <GitCompareArrows className="h-3.5 w-3.5" aria-hidden="true" />
            <span>ChangeLog · {level.toUpperCase()} Edition</span>
          </span>
          <p className="mt-1 ds-ui text-[13px] font-medium text-[var(--ink-2)]">
            {diffs.length} sentence{diffs.length === 1 ? '' : 's'} adapted from Wikipedia source text
          </p>
        </div>

        <button
          type="button"
          onClick={onToggleSourceWording}
          aria-pressed={showingSourceWording}
          data-active={showingSourceWording}
          className="ds-pill-sm"
        >
          {showingSourceWording ? 'Show adapted depth' : 'Source wording'}
        </button>
      </div>

      {diffs.length === 0 ? (
        <p className="ds-body text-[var(--ink-3)]">
          No sentence wording differences recorded.
        </p>
      ) : (
        <ul className="space-y-4 max-h-[380px] overflow-y-auto pr-2">
          {diffs.map((entry, idx) => (
            <li
              key={entry.id}
              className="rounded-xl border border-[var(--rule)] bg-[var(--cream-3)] p-4 text-[14px]"
            >
              <div className="mb-2 flex items-center justify-between gap-2 ds-mono text-[10.5px] uppercase tracking-[0.1em] text-[var(--ink-3)]">
                <span>
                  Change #{idx + 1}
                  {entry.sectionTitle ? ` · ${entry.sectionTitle}` : ''}
                </span>
                {entry.refIds.length > 0 && (
                  <span className="font-bold text-[var(--orange-ink)]">
                    {entry.refIds.length} receipt(s) kept
                  </span>
                )}
              </div>

              <p className="mb-2 ds-serif text-[15px] leading-relaxed line-through text-[var(--clay)]">
                {entry.originalText}
              </p>
              <p className="ds-serif text-[15.5px] leading-relaxed text-[var(--sage)]">
                {entry.rewrittenText}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
