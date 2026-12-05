import { useId } from 'react';

export function PaperGrain() {
  const rawId = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const filterId = `folio-paper-grain-${rawId}`;

  return (
    <svg
      aria-hidden="true"
      className="ds-paper-grain pointer-events-none fixed inset-0 z-[60] h-full w-full select-none"
      style={{
        opacity: 'var(--grain-opacity, 0.055)',
        mixBlendMode: 'var(--grain-blend, multiply)' as never,
      }}
    >
      <defs>
        <filter id={filterId} x="0%" y="0%" width="100%" height="100%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.85"
            numOctaves="3"
            stitchTiles="stitch"
            seed="17"
          />
          <feColorMatrix type="saturate" values="0" />
        </filter>
      </defs>
      <rect width="100%" height="100%" filter={`url(#${filterId})`} />
    </svg>
  );
}
