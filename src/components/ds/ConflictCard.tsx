import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { m } from 'motion/react';
import { MOTION_EASE_ARRAY, useMotionOk } from '../../motion';
import type { ArticleReference, SourceDisagreement } from '../../utils/sourceReceipts';
import { QueryFlag } from './QueryFlag';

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
  const motionOk = useMotionOk();
  const [expanded, setExpanded] = useState(false);

  const leftRefs = conflict.refIds
    .map((rid) => referencesById[rid])
    .filter((r): r is ArticleReference => Boolean(r));
  const rightRefs = (conflict.opposingRefIds ?? [])
    .map((rid) => referencesById[rid])
    .filter((r): r is ArticleReference => Boolean(r));

  const claimA = conflict.claimA || conflict.targetSentence || 'Primary claim';
  const claimB = conflict.claimB || conflict.note;

  return (
    <aside
      id={id}
      data-conflict-card="true"
      aria-label="Verified source disagreement"
      className="ds-conflict-card ds-card-riso my-6 p-4 sm:p-5 scroll-mt-16"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--rule)] pb-2.5">
        <QueryFlag label="AU? Sources disagree" />

        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          className="ds-pill-sm"
        >
          <span>{expanded ? 'Collapse plates' : 'Compare claims'}</span>
          <ChevronDown
            className={`h-3.5 w-3.5 transition-transform ${expanded ? 'rotate-180' : ''}`}
            aria-hidden="true"
            strokeWidth={1.75}
          />
        </button>
      </div>

      {/* Collapsed preview: two out-of-register plates (ink & plate-ink) overlapping by 6px */}
      {!expanded ? (
        <div
          onClick={() => setExpanded(true)}
          className="relative py-2 cursor-pointer select-none"
        >
          <p className="ds-serif text-[15px] leading-snug text-[var(--ink)] mix-blend-multiply dark:mix-blend-normal">
            {claimA}
          </p>
          <p
            aria-hidden="true"
            className="ds-serif text-[15px] leading-snug text-[var(--plate-ink)] translate-x-[6px] -translate-y-[4px] mix-blend-multiply dark:mix-blend-normal"
          >
            {claimB}
          </p>
          <p className="mt-2 ds-mono text-[10.5px] text-[var(--ink-3)]">
            {conflict.note}
          </p>
        </div>
      ) : (
        <m.div
          initial={motionOk ? { opacity: 0, y: 6 } : false}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, ease: MOTION_EASE_ARRAY.out }}
        >
          <p className="ds-receipt-prose mb-4 text-[14.5px] text-[var(--ink-2)]">
            {conflict.note}
          </p>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="border-[1.5px] border-[var(--ink)] bg-[var(--paper-3)] p-4">
              <p className="ds-mono mb-2 text-[10.5px] font-bold uppercase tracking-[0.1em] text-[var(--ink-3)]">
                Claim Plate A · Article
              </p>
              <p className="ds-serif text-[15px] leading-snug text-[var(--ink)]">
                {claimA}
              </p>
              {leftRefs.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    onOpenReceiptIds(
                      claimA,
                      leftRefs.map((r) => r.id),
                    )
                  }
                  className="mt-3 ds-mono text-[11px] font-bold text-[var(--plate-ink)] underline underline-offset-4 cursor-pointer"
                >
                  Inspect {leftRefs.map((r) => `[${r.label}]`).join(' ')} →
                </button>
              )}
            </div>

            <div className="border-[1.5px] border-[var(--clay)] bg-[var(--clay-soft)] p-4">
              <p className="ds-mono mb-2 text-[10.5px] font-bold uppercase tracking-[0.1em] text-[var(--clay)]">
                Query Plate B · Counter-source
              </p>
              <p className="ds-serif text-[15px] leading-snug text-[var(--ink)]">
                {claimB}
              </p>
              {(rightRefs.length > 0 || conflict.opposingSource) && (
                <div className="mt-3">
                  {rightRefs.length > 0 ? (
                    <button
                      type="button"
                      onClick={() =>
                        onOpenReceiptIds(
                          claimB,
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
        </m.div>
      )}
    </aside>
  );
}
