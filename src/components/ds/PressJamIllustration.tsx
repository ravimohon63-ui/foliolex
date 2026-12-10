interface PressJamIllustrationProps {
  kind: 'crumpled' | 'spill' | 'tray';
  className?: string;
}

/**
 * Small crisp line illustrations in --ink and --plate only for press jam / empty archive states.
 */
export function PressJamIllustration({
  kind,
  className = '',
}: PressJamIllustrationProps) {
  if (kind === 'tray') {
    return (
      <svg
        width="120"
        height="72"
        viewBox="0 0 120 72"
        fill="none"
        aria-hidden="true"
        className={`mx-auto ${className}`.trim()}
      >
        <rect
          x="14"
          y="22"
          width="92"
          height="36"
          fill="var(--paper-2)"
          stroke="var(--ink)"
          strokeWidth="2"
        />
        <path
          d="M14 22 L28 12 H92 L106 22"
          fill="var(--paper-3)"
          stroke="var(--ink)"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <rect x="26" y="34" width="68" height="12" fill="var(--plate)" opacity="0.28" />
        <line x1="26" y1="34" x2="94" y2="34" stroke="var(--ink)" strokeWidth="1.5" strokeDasharray="3 3" />
        <line x1="56" y1="12" x2="56" y2="58" stroke="var(--plate)" strokeWidth="1.5" />
      </svg>
    );
  }

  if (kind === 'spill') {
    return (
      <svg
        width="120"
        height="72"
        viewBox="0 0 120 72"
        fill="none"
        aria-hidden="true"
        className={`mx-auto ${className}`.trim()}
      >
        <path
          d="M24 52 C28 38 42 40 50 44 C64 50 76 34 88 42 C96 47 98 56 84 58 C68 60 32 60 24 52 Z"
          fill="var(--plate)"
          opacity="0.72"
          stroke="var(--ink)"
          strokeWidth="1.5"
        />
        <path
          d="M36 22 L52 10 L62 24 L46 36 Z"
          fill="var(--paper-3)"
          stroke="var(--ink)"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <line x1="20" y1="62" x2="100" y2="62" stroke="var(--ink)" strokeWidth="2" />
      </svg>
    );
  }

  return (
    <svg
      width="120"
      height="72"
      viewBox="0 0 120 72"
      fill="none"
      aria-hidden="true"
      className={`mx-auto ${className}`.trim()}
    >
      <path
        d="M32 14 L78 12 L88 30 L74 42 L86 58 L38 56 L26 38 Z"
        fill="var(--plate)"
        transform="translate(4 4)"
      />
      <path
        d="M32 14 L78 12 L88 30 L74 42 L86 58 L38 56 L26 38 Z"
        fill="var(--paper-3)"
        stroke="var(--ink)"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M36 24 L66 22 M40 34 L72 34 M42 46 L68 44"
        stroke="var(--ink)"
        strokeWidth="1.5"
      />
      <line x1="78" y1="12" x2="54" y2="38" stroke="var(--ink)" strokeWidth="1.5" />
    </svg>
  );
}
