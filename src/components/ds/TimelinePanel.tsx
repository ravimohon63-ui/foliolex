import { Clock, CornerDownRight } from 'lucide-react';
import type { TimelineEvent } from '../../utils/wikipediaParser';

interface TimelinePanelProps {
  events: readonly TimelineEvent[];
  onJumpToParagraph: (paragraphIndex: number) => void;
  className?: string;
}

export function TimelinePanel({
  events,
  onJumpToParagraph,
  className = '',
}: TimelinePanelProps) {
  if (events.length < 2) {
    return null;
  }

  return (
    <section
      aria-label="Chronological timeline"
      className={`ds-card-riso p-5 sm:p-6 ${className}`.trim()}
    >
      <div className="mb-5 flex items-center justify-between gap-2 border-b border-[var(--rule)] pb-3">
        <span className="ds-eyebrow flex items-center gap-2">
          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Timeline · Dated Events</span>
        </span>
        <span className="ds-mono text-[10.5px] text-[var(--ink-3)]">
          {events.length} anchor{events.length === 1 ? '' : 's'}
        </span>
      </div>

      <ol className="relative space-y-5 border-l border-[var(--rule-strong)] pl-6">
        {events.map((ev) => (
          <li key={ev.id} className="relative">
            <span
              aria-hidden="true"
              className="absolute -left-[29px] top-1.5 h-2.5 w-2.5 rounded-full border border-[var(--cream-2)] bg-[var(--orange)]"
            />
            <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:gap-5">
              <span className="ds-headline-sm text-[22px] leading-none text-[var(--orange-ink)] tabular-nums shrink-0 min-w-[60px]">
                {ev.dateLabel}
              </span>
              <div className="min-w-0 flex-1">
                <p className="ds-serif text-[15.5px] leading-snug text-[var(--ink)]">
                  {ev.text}
                </p>
                <button
                  type="button"
                  onClick={() => onJumpToParagraph(ev.paragraphIndex)}
                  className="no-print mt-1.5 inline-flex items-center gap-1 ds-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[var(--ink-3)] hover:text-[var(--orange-ink)] cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--orange)]"
                >
                  <CornerDownRight className="h-3 w-3" aria-hidden="true" />
                  <span>Jump to passage</span>
                </button>
              </div>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
