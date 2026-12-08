import { Scale } from 'lucide-react';
import type { ArticleReference, SourceDisagreement } from '../../utils/sourceReceipts';

interface ConflictCardProps {
  id: string;
  conflict: SourceDisagreement;
  referencesById: Record<string, ArticleReference>;
  onOpenReceiptIds: (label: string, refIds: string[]) => void;
}

export function ConflictCard({
  id,
  conflict,
  referencesById,
  onOpenReceiptIds,
}: ConflictCardProps) {
  const leftRefs = conflict.refIds
    .map((rid) => referencesById[rid])
    .filter((r): r is ArticleReference => Boolean(r));
  const rightRefs = (conflict.opposingRefIds ?? [])
    .map((rid) => referencesById[rid])
    .filter((r): r is ArticleReference => Boolean(r));

  return (
    <aside
      id={id}
      data-conflict-card="true"
      aria-label="Verified source disagreement"
      className="ds-conflict-card ds-card-riso my-6 p-4 sm:p-6 scroll-mt-10"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--rule)] pb-2">
        <div className="flex items-center gap-2">
          <Scale className="h-4 w-4 text-[var(--clay)]" aria-hidden="true" strokeWidth={2.2} />
          <span className="ds-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--clay)]">
            Sources Disagree
          </span>
        </div>
        <span className="ds-mono ds-badge-clay rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold uppercase tracking-[0.06em]">
          Verified contrast
        </span>
      </div>

      <p className="ds-receipt-prose mb-4 text-[15px] text-[var(--ink)]">
        {conflict.note}
      </p>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-[var(--rule)] bg-[var(--cream-3)] p-4">
          <p className="ds-mono mb-2 text-[10.5px] font-bold uppercase tracking-[0.1em] text-[var(--ink-3)]">
            What this claim states
          </p>
          <p className="ds-serif text-[14.5px] leading-snug text-[var(--ink)]">
            {conflict.claimA || conflict.targetSentence || 'Article statement'}
          </p>
          {leftRefs.length > 0 && (
            <button
              type="button"
              onClick={() =>
                onOpenReceiptIds(
                  conflict.claimA || conflict.targetSentence || 'Primary claim',
                  leftRefs.map((r) => r.id),
                )
              }
              className="mt-2 ds-mono text-[11px] font-bold text-[var(--orange-ink)] underline underline-offset-4 cursor-pointer"
            >
              Inspect {leftRefs.map((r) => `[${r.label}]`).join(' ')} →
            </button>
          )}
        </div>

        <div className="rounded-xl border border-[var(--clay)]/40 bg-[var(--clay-soft)] p-4">
          <p className="ds-mono mb-2 text-[10.5px] font-bold uppercase tracking-[0.1em] text-[var(--clay)]">
            What the other source notes
          </p>
          <p className="ds-serif text-[14.5px] leading-snug text-[var(--ink)]">
            {conflict.claimB || conflict.note}
          </p>
          {(rightRefs.length > 0 || conflict.opposingSource) && (
            <div className="mt-2">
              {rightRefs.length > 0 ? (
                <button
                  type="button"
                  onClick={() =>
                    onOpenReceiptIds(
                      conflict.claimB || conflict.note,
                      rightRefs.map((r) => r.id),
                    )
                  }
                  className="ds-mono text-[11px] font-bold text-[var(--clay)] underline underline-offset-4 cursor-pointer"
                >
                  Inspect {rightRefs.map((r) => `[${r.label}]`).join(' ')} →
                </button>
              ) : (
                <span className="ds-mono text-[11px] text-[var(--ink-2)]">
                  {conflict.opposingSource}
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
