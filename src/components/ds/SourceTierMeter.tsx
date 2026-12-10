import type { CitationStance, SourceTier } from '../../utils/sourceReceipts';

interface SourceTierMeterProps {
  tier: SourceTier;
  tierLabel: string;
  reliability: 1 | 2 | 3;
  stance?: CitationStance;
  matchScore?: number;
  className?: string;
}

export function SourceTierMeter({
  tierLabel,
  reliability,
  stance = 'cites',
  matchScore,
  className = '',
}: SourceTierMeterProps) {
  const stanceClass =
    stance === 'supports'
      ? 'ds-badge-sage'
      : stance === 'contradicts'
        ? 'ds-badge-clay'
        : 'border border-[var(--ink)] bg-[var(--paper-2)] text-[var(--ink)]';

  const stanceLabel =
    stance === 'supports'
      ? 'Supports'
      : stance === 'contradicts'
        ? 'Contradicts'
        : stance === 'partial'
          ? 'Partial'
          : 'Cites';

  // Five-dot proof meter (derived from matchScore if verified, or 3-tier reliability mapped 1..5)
  const dotCount =
    typeof matchScore === 'number'
      ? Math.max(1, Math.min(5, Math.round(matchScore / 20)))
      : reliability === 3
        ? 5
        : reliability === 2
          ? 3
          : 2;

  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`.trim()}>
      <span
        className={`inline-flex items-center px-2 py-0.5 ds-mono text-[10px] font-bold uppercase tracking-[0.08em] ${stanceClass}`}
      >
        {stanceLabel}
      </span>

      <span className="ds-mono text-[10.5px] font-medium uppercase tracking-[0.08em] text-[var(--ink-2)]">
        {tierLabel}
      </span>

      <span
        role="img"
        aria-label={`Source strength ${dotCount} of 5`}
        title={`Strength: ${dotCount} / 5`}
        className="inline-flex items-center gap-1"
      >
        {[1, 2, 3, 4, 5].map((idx) => (
          <span
            key={idx}
            aria-hidden="true"
            className={`h-1.5 w-1.5 rounded-full border border-[var(--ink)] ${
              idx <= dotCount ? 'bg-[var(--ink)]' : 'bg-transparent opacity-30'
            }`}
          />
        ))}
      </span>
    </div>
  );
}
