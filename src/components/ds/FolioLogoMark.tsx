interface FolioLogoMarkProps {
  size?: number;
  className?: string;
}

export function FolioLogoMark({ size = 26, className = '' }: FolioLogoMarkProps) {
  return (
    <svg
      role="img"
      aria-label="Folio F mark"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={`shrink-0 select-none ${className}`.trim()}
    >
      <rect
        x="3"
        y="10.5"
        width="5.5"
        height="11"
        rx="1.5"
        fill="var(--tan)"
        stroke="var(--ink)"
        strokeWidth="1.5"
      />
      <rect
        x="10.5"
        y="10.5"
        width="7.5"
        height="5"
        rx="1.5"
        fill="var(--cream-3)"
        stroke="var(--ink)"
        strokeWidth="1.5"
      />
      <rect
        x="3"
        y="2.5"
        width="18"
        height="6"
        rx="1.5"
        fill="var(--cream-3)"
        stroke="var(--ink)"
        strokeWidth="1.5"
      />
      <circle cx="17.5" cy="5.5" r="1.5" fill="var(--orange)" />
    </svg>
  );
}
