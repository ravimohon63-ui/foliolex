import type { CitationStance, SourceTier } from '../../utils/sourceReceipts';

interface SourceTierMeterProps {
  tier: SourceTier;
  tierLabel: string;
  reliability: 1 | 2 | 3;
  stance?: CitationStance;
  className?: string;
}

export function SourceTierMeter({
  tierLabel,
  reliability,
  stance = 'cites',
  className = '',
}: SourceTierMeterProps) {
  const stanceClass =
    stance === 'supports'
      ? 'ds-badge-sage'
      : stance === 'contradicts'
        ? 'ds-badge-clay'
        : 'border border-[var(--rule-strong)] bg-[var(--cream-2)] text-[var(--ink)]';

  const stanceLabel =
    stance === 'supports'
      ? 'Supports'
      : stance === 'contradicts'
        ? 'Contradicts'
        : stance === 'partial'
          ? 'Partial'
          : 'Cites';

  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`.trim()}>
      <span
        className={`inline-flex items-center rounded-full px-2 py-0.5 ds-mono text-[10px] font-semibold uppercase tracking-[0.08em] ${stanceClass}`}
      >
        {stanceLabel}
      </span>

      <span className="ds-mono text-[10.5px] font-medium uppercase tracking-[0.08em] text-[var(--ink-2)]">
        {tierLabel}
      </span>

      <span
        role="img"
        aria-label={`Source strength ${reliability} of 3`}
        title={`Source strength: ${reliability} / 3`}
        className="inline-flex items-center gap-1"
      >
        {[1, 2, 3].map((idx) => (
          <span
            key={idx}
            aria-hidden="true"
            className={`h-2 w-2 rounded-full border border-[var(--rule-strong)] ${
              idx <= reliability ? 'bg-[var(--orange)]' : 'bg-transparent opacity-35'
            }`}
          />
        ))}
      </span>
    </div>
  );
}
