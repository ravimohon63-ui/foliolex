import { useState } from 'react';
import { ExternalLink, Eye } from 'lucide-react';
import { m, useReducedMotion } from 'motion/react';
import { isValidFigurePlate, type ArticleFigure } from '../../utils/wikipediaParser';

interface DuotoneFigureProps {
  figure: ArticleFigure;
  priority?: boolean;
  float?: 'left' | 'right' | 'none';
  requireRealCaption?: boolean;
  className?: string;
}

export function DuotoneFigure({
  figure,
  priority = false,
  float = 'none',
  requireRealCaption = true,
  className = '',
}: DuotoneFigureProps) {
  const [duotone, setDuotone] = useState(true);
  const [failed, setFailed] = useState(false);
  const prefersReduced = useReducedMotion();

  if (failed || !isValidFigurePlate(figure, requireRealCaption)) {
    return null;
  }

  const safeW = figure.width > 0 ? figure.width : 800;
  const safeH = figure.height > 0 ? figure.height : 540;
  const ratio = Math.max(0.72, Math.min(2.0, safeW / safeH));
  const hoverRotate = float === 'left' ? -1.1 : 1.1;

  const floatClasses =
    float === 'right'
      ? 'my-4 w-full max-w-[336px] md:my-2 md:float-right md:w-[244px] lg:w-[268px] md:ml-7 md:mb-5'
      : float === 'left'
        ? 'my-4 w-full max-w-[336px] md:my-2 md:float-left md:w-[244px] lg:w-[268px] md:mr-7 md:mb-5'
        : 'my-4 w-full max-w-[336px]';

  return (
    <figure className={`${floatClasses} ${className}`.trim()}>
      <m.div
        whileHover={
          prefersReduced
            ? undefined
            : {
                y: -3,
                rotate: hoverRotate,
                boxShadow: 'var(--surface-shadow-hover)',
              }
        }
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        className="ds-duotone-frame relative w-full rounded-2xl hover:border-[var(--orange)]"
        style={{
          aspectRatio: `${ratio.toFixed(3)}`,
        }}
      >
        <img
          src={figure.src}
          alt={figure.alt}
          width={safeW}
          height={safeH}
          loading={priority ? 'eager' : 'lazy'}
          decoding={priority ? 'sync' : 'async'}
          data-duotone={duotone ? 'true' : 'false'}
          onLoad={(e) => {
            if (e.currentTarget.naturalWidth < 60 || e.currentTarget.naturalHeight < 60) {
              setFailed(true);
            }
          }}
          onError={() => setFailed(true)}
          className="ds-duotone-img h-full w-full object-cover transition-[filter] duration-200"
        />

        {duotone && <div aria-hidden="true" className="ds-duotone-tint" />}

        <div className="no-print absolute right-2.5 bottom-2.5 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setDuotone((prev) => !prev)}
            aria-pressed={!duotone}
            className="inline-flex items-center gap-1 rounded-full border border-[var(--rule-strong)] bg-[var(--cream-3)]/92 backdrop-blur-xs px-2.5 py-1 ds-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--ink)] shadow-[var(--pill-shadow)] hover:border-[var(--orange)] cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--orange)]"
          >
            <Eye className="h-3 w-3" aria-hidden="true" />
            <span>{duotone ? 'Original' : 'Duotone'}</span>
          </button>

          {figure.originalSrc && (
            <a
              href={figure.originalSrc}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Open original Wikimedia Commons file"
              className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-[var(--rule-strong)] bg-[var(--cream-3)]/92 backdrop-blur-xs text-[var(--ink)] shadow-[var(--pill-shadow)] hover:border-[var(--orange)] hover:text-[var(--orange-ink)] focus-visible:outline-2 focus-visible:outline-[var(--orange)]"
            >
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          )}
        </div>
      </m.div>

      {(figure.caption || figure.attribution) && (
        <figcaption className="mt-2.5 flex flex-col gap-1 border-t border-[var(--rule)] pt-2">
          {figure.caption && (
            <span className="ds-serif text-[13.5px] italic leading-snug text-[var(--ink-2)]">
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
