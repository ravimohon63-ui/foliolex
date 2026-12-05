import { useState } from 'react';
import { ExternalLink, Eye } from 'lucide-react';
import type { ArticleFigure } from '../../utils/wikipediaParser';

interface DuotoneFigureProps {
  figure: ArticleFigure;
  priority?: boolean;
  className?: string;
}

export function DuotoneFigure({
  figure,
  priority = false,
  className = '',
}: DuotoneFigureProps) {
  const [duotone, setDuotone] = useState(true);
  const [failed, setFailed] = useState(false);

  if (failed || !figure.src) {
    return null;
  }

  const safeW = figure.width > 0 ? figure.width : 800;
  const safeH = figure.height > 0 ? figure.height : 540;
  // Clamp ultra-tall portrait aspect ratios so figures stay composed
  const ratio = Math.max(0.68, Math.min(2.2, safeW / safeH));

  return (
    <figure className={`my-6 ${className}`.trim()}>
      <div
        className="ds-duotone-frame relative w-full rounded-2xl"
        style={{ aspectRatio: `${ratio.toFixed(3)}` }}
      >
        <img
          src={figure.src}
          alt={figure.alt}
          width={safeW}
          height={safeH}
          loading={priority ? 'eager' : 'lazy'}
          decoding={priority ? 'sync' : 'async'}
          data-duotone={duotone ? 'true' : 'false'}
          onError={() => setFailed(true)}
          className="ds-duotone-img h-full w-full object-cover transition-[filter] duration-200"
        />

        {duotone && <div aria-hidden="true" className="ds-duotone-tint" />}

        <div className="no-print absolute right-2.5 bottom-2.5 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setDuotone((prev) => !prev)}
            aria-pressed={!duotone}
            className="inline-flex items-center gap-1 rounded-full border border-[var(--ink)] bg-[var(--cream-3)]/95 px-2.5 py-1 ds-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--ink)] shadow-[2px_2px_0_var(--orange)] hover:bg-[var(--tan)] cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--orange)]"
          >
            <Eye className="h-3 w-3" aria-hidden="true" />
            <span>{duotone ? 'View original' : 'Riso duotone'}</span>
          </button>

          {figure.originalSrc && (
            <a
              href={figure.originalSrc}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Open original Wikimedia Commons file"
              className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-[var(--ink)] bg-[var(--cream-3)]/95 text-[var(--ink)] shadow-[2px_2px_0_var(--orange)] hover:bg-[var(--orange)] hover:text-[#111111] focus-visible:outline-2 focus-visible:outline-[var(--orange)]"
            >
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          )}
        </div>
      </div>

      {(figure.caption || figure.attribution) && (
        <figcaption className="mt-2.5 flex flex-wrap items-baseline justify-between gap-2 px-1">
          {figure.caption && (
            <span className="font-['Newsreader'] text-[14px] italic leading-snug text-[var(--ink-2)]">
              {figure.caption}
            </span>
          )}
          {figure.attribution && (
            <span className="ds-mono text-[10px] uppercase tracking-[0.08em] text-[var(--ink-3)]">
              {figure.attribution}
            </span>
          )}
        </figcaption>
      )}
    </figure>
  );
}
