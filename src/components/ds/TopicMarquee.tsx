interface TopicMarqueeProps {
  topics: readonly string[];
  onSelect: (topic: string) => void;
  className?: string;
}

/**
 * Slow looping marquee of unboxed archival topic links separated by subtle middots.
 * Pauses cleanly on hover or keyboard focus, and falls back to a static wrapped
 * row under `prefers-reduced-motion: reduce`.
 */
export function TopicMarquee({
  topics,
  onSelect,
  className = '',
}: TopicMarqueeProps) {
  const renderItems = (prefix: string, clone = false) =>
    topics.map((topic, idx) => (
      <span key={`${prefix}-${topic}`} className="inline-flex items-center gap-3 shrink-0">
        {idx > 0 && (
          <span aria-hidden="true" className="text-[var(--ink-3)] select-none">
            ·
          </span>
        )}
        <button
          type="button"
          tabIndex={clone ? -1 : undefined}
          onClick={() => onSelect(topic)}
          className="ds-ui whitespace-nowrap text-[13px] font-medium text-[var(--ink-2)] transition-colors hover:text-[var(--orange-ink)] underline decoration-transparent hover:decoration-[var(--orange)] underline-offset-4 cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--orange)]"
        >
          {topic}
        </button>
      </span>
    ));

  return (
    <div
      aria-label="Suggested topics"
      className={`folio-marquee-shell w-full overflow-hidden py-1.5 ${className}`.trim()}
    >
      <div className="folio-marquee-track flex w-max items-center gap-3">
        {renderItems('primary', false)}

        {/* Cloned track for seamless infinite loop; hidden under reduced motion */}
        <div className="folio-marquee-clone flex shrink-0 items-center gap-3" aria-hidden="true">
          <span className="text-[var(--ink-3)] select-none">·</span>
          {renderItems('clone', true)}
        </div>
      </div>
    </div>
  );
}
