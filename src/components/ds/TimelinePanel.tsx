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
      className={`ds-card-riso rounded-2xl p-5 sm:p-6 ${className}`.trim()}
    >
      <div className="mb-4 flex items-center justify-between gap-2 border-b border-[var(--rule)] pb-2.5">
        <span className="ds-eyebrow flex items-center gap-1.5">
          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Timeline · Dated Events</span>
        </span>
        <span className="ds-mono text-[10px] text-[var(--ink-3)]">
          {events.length} anchor{events.length === 1 ? '' : 's'}
        </span>
      </div>

      <ol className="relative space-y-4 border-l-2 border-[var(--ink)] pl-5">
        {events.map((ev) => (
          <li key={ev.id} className="relative">
            <span
              aria-hidden="true"
              className="absolute -left-[27px] top-1.5 h-3 w-3 rounded-full border-2 border-[var(--ink)] bg-[var(--orange)]"
            />
            <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:gap-3.5">
              <span className="font-['Anton'] text-[22px] leading-none tracking-[0.02em] text-[var(--orange)] tabular-nums shrink-0">
                {ev.dateLabel}
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-['Newsreader'] text-[15px] leading-snug text-[var(--ink)]">
                  {ev.text}
                </p>
                <button
                  type="button"
                  onClick={() => onJumpToParagraph(ev.paragraphIndex)}
                  className="no-print mt-1 inline-flex items-center gap-1 ds-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--ink-2)] underline decoration-[var(--orange)] underline-offset-4 hover:text-[var(--ink)] cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--orange)]"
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
