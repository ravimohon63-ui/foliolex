import { useId } from 'react';
import { m, useReducedMotion } from 'motion/react';

export type StampKind = 'stet' | 'verified' | 'query';

interface StampProps {
  kind: StampKind;
  label?: string;
  animate?: boolean;
  seed?: string;
  className?: string;
}

const STAMP_LABELS: Record<StampKind, string> = {
  stet: 'STET',
  verified: 'VERIFIED',
  query: 'CONTESTED',
};

function computeStampRotation(seed: string): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  const unit = (Math.abs(hash) % 200) / 100; // 0 .. 2
  return Number((-4 + unit).toFixed(2)); // -4deg .. -2deg
}

export function Stamp({
  kind,
  label,
  animate = false,
  seed = kind,
  className = '',
}: StampProps) {
  const filterId = `folio-stamp-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const prefersReduced = useReducedMotion();
  const text = (label || STAMP_LABELS[kind]).toUpperCase();
  const colorVar = kind === 'query' ? 'var(--clay)' : 'var(--sage)';
  const rotateDeg = computeStampRotation(`${kind}-${seed}`);
  const width = Math.max(76, text.length * 10 + 28);

  return (
    <m.span
      initial={
        animate && !prefersReduced
          ? { scale: 1.5, opacity: 0, rotate: rotateDeg - 4 }
          : false
      }
      animate={{ scale: 1, opacity: 1, rotate: rotateDeg }}
      transition={
        prefersReduced
          ? { duration: 0.12 }
          : { duration: 0.14, ease: [0.7, 0, 0.2, 1] }
      }
      className={`relative inline-flex items-center justify-center select-none ${className}`.trim()}
      style={{ color: colorVar, transformOrigin: 'center' }}
    >
      {animate && !prefersReduced && (
        <m.span
          aria-hidden="true"
          initial={{ scale: 0.9, opacity: 0.55 }}
          animate={{ scale: 1.35, opacity: 0 }}
          transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1] }}
          className="pointer-events-none absolute inset-0 rounded-[2px] border"
          style={{ borderColor: colorVar }}
        />
      )}

      <svg
        width={width}
        height="26"
        viewBox={`0 0 ${width} 26`}
        aria-hidden="true"
        className="overflow-visible"
      >
        <defs>
          <filter id={filterId} x="-8%" y="-12%" width="116%" height="124%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.18"
              numOctaves="2"
              seed="9"
              result="noise"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="noise"
              scale="1.6"
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
        </defs>
        <g filter={prefersReduced ? undefined : `url(#${filterId})`}>
          <rect
            x="1.5"
            y="1.5"
            width={width - 3}
            height="23"
            rx="3"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
          />
          <rect
            x="4"
            y="4"
            width={width - 8}
            height="18"
            rx="1.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="0.9"
          />
          <text
            x={width / 2}
            y="16.5"
            textAnchor="middle"
            fill="currentColor"
            style={{
              fontFamily: 'var(--font-display)',
              fontWeight: 800,
              fontSize: '10.5px',
              letterSpacing: '0.12em',
            }}
          >
            {text}
          </text>
        </g>
      </svg>
      <span className="sr-only">{text}</span>
    </m.span>
  );
}
