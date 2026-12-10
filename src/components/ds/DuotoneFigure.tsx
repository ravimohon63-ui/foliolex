import { useState } from 'react';
import { ExternalLink, Eye } from 'lucide-react';
import { m, useReducedMotion } from 'motion/react';
import { useTheme } from '../../contexts/ThemeContext';
import { isValidFigurePlate, type ArticleFigure } from '../../utils/wikipediaParser';

interface DuotoneFigureProps {
  figure: ArticleFigure;
  priority?: boolean;
  float?: 'left' | 'right' | 'none';
  requireRealCaption?: boolean;
  viewTransitionName?: string;
  className?: string;
}

/**
 * Single shared SVG duotone matrix mapping darks -> --ink and lights -> --paper.
 * Mounted once globally or inside DuotoneFigure container.
 */
export function DuotoneFilterDefs() {
  const { theme } = useTheme();
  // Map luminance [0 -> 1] linearly between ink and paper RGB endpoints
  const rSlope = theme === 'dark' ? '0.949 0.078' : '0.082 0.953';
  const gSlope = theme === 'dark' ? '0.910 0.063' : '0.071 0.925';
  const bSlope = theme === 'dark' ? '0.835 0.043' : '0.055 0.863';

  return (
    <svg aria-hidden="true" className="pointer-events-none fixed h-0 w-0 overflow-hidden">
      <defs>
        <filter id="folio-duotone" colorInterpolationFilters="sRGB">
          <feColorMatrix type="saturate" values="0" />
          <feComponentTransfer>
            <feFuncR type="table" tableValues={rSlope} />
            <feFuncG type="table" tableValues={gSlope} />
            <feFuncB type="table" tableValues={bSlope} />
          </feComponentTransfer>
        </filter>
      </defs>
    </svg>
  );
}

export function DuotoneFigure({
  figure,
  priority = false,
  float = 'none',
  requireRealCaption = true,
  viewTransitionName,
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
  const hoverRotate = float === 'left' ? -0.9 : 0.9;

  const floatClasses =
    float === 'right'
      ? 'my-4 w-full max-w-[336px] md:my-2 md:float-right md:w-[244px] lg:w-[268px] md:ml-7 md:mb-5'
      : float === 'left'
        ? 'my-4 w-full max-w-[336px] md:my-2 md:float-left md:w-[244px] lg:w-[268px] md:mr-7 md:mb-5'
        : 'my-4 w-full';

  return (
    <figure className={`${floatClasses} ${className}`.trim()}>
      <m.div
        whileHover={
          prefersReduced
            ? undefined
            : {
                y: -2,
                rotate: hoverRotate,
              }
        }
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        className="ds-duotone-frame relative w-full"
        style={{
          aspectRatio: `${ratio.toFixed(3)}`,
          viewTransitionName: viewTransitionName || undefined,
        }}
      >
        <div className="relative h-full w-full overflow-hidden">
          <img
            src={figure.src}
            alt={figure.alt}
            width={safeW}
            height={safeH}
            loading={priority ? 'eager' : 'lazy'}
            decoding={priority ? 'sync' : 'async'}
            fetchPriority={priority ? 'high' : 'auto'}
            data-duotone={duotone ? 'true' : 'false'}
            referrerPolicy="no-referrer"
            onLoad={(e) => {
              if (e.currentTarget.naturalWidth < 60 || e.currentTarget.naturalHeight < 60) {
                setFailed(true);
              }
            }}
            onError={() => setFailed(true)}
            className="ds-duotone-img h-full w-full object-cover transition-[filter,opacity] duration-200"
          />

          <div className="no-print absolute right-2.5 bottom-2.5 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setDuotone((prev) => !prev)}
              aria-pressed={!duotone}
              className="ds-pill-sm bg-[var(--paper-3)]"
            >
              <Eye className="h-3 w-3" aria-hidden="true" />
              <span>{duotone ? 'View original' : 'Duotone'}</span>
            </button>

            {figure.originalSrc && (
              <a
                href={figure.originalSrc}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Open original Wikimedia Commons file"
                className="ds-pill-sm !px-2 bg-[var(--paper-3)]"
              >
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            )}
          </div>
        </div>
      </m.div>

      {(figure.caption || figure.attribution) && (
        <figcaption className="mt-3 flex flex-col gap-1 border-t border-[var(--rule)] pt-2">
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
