import { useRef } from 'react';
import { useMotionOk, useInViewOnce } from '../../motion';
import { PlateMark } from './PlateMark';
import { ThemeToggle } from './ThemeToggle';

interface ColophonProps {
  className?: string;
  onNavigate?: (path: string) => void;
  showWordmarkBanner?: boolean;
}

export function computeEditionMetadata(now: Date = new Date()): {
  dayOfYear: number;
  weekday: string;
  formattedDate: string;
} {
  const startOfYear = new Date(now.getFullYear(), 0, 0);
  const diffMs = now.getTime() - startOfYear.getTime();
  const oneDayMs = 1000 * 60 * 60 * 24;
  const dayOfYear = Math.max(1, Math.floor(diffMs / oneDayMs));

  const weekday = now.toLocaleDateString('en-US', { weekday: 'long' });
  const formattedDate = now.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  return { dayOfYear, weekday, formattedDate };
}

export function Colophon({
  className = '',
  onNavigate,
  showWordmarkBanner = true,
}: ColophonProps) {
  const edition = computeEditionMetadata();
  const wordmarkRef = useRef<HTMLDivElement | null>(null);
  const inView = useInViewOnce(wordmarkRef, '-40px');
  const motionOk = useMotionOk();

  const handleLink = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (onNavigate) {
      e.preventDefault();
      onNavigate(path);
    }
  };

  return (
    <footer
      className={`w-full overflow-hidden border-t-2 border-[var(--ink)] bg-[var(--paper-2)] text-[var(--ink-2)] ${className}`.trim()}
    >
      <div className="mx-auto w-full max-w-[1280px] px-4 pt-8 pb-6 sm:px-8">
        <div className="flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
          <div className="flex flex-wrap items-center gap-4">
            <PlateMark />
            <p className="ds-mono text-[11px] tracking-[0.08em] uppercase text-[var(--ink-2)]">
              Printed from the open web · Wikipedia + Wikidata · Edition No. {edition.dayOfYear},{' '}
              {edition.weekday} {edition.formattedDate}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-5 sm:gap-6">
            <nav aria-label="Colophon navigation" className="flex flex-wrap items-center gap-5">
              <a
                href="/ask"
                onClick={(e) => handleLink(e, '/ask')}
                className="ds-nav-link"
              >
                Ask
              </a>
              <a
                href="/compare"
                onClick={(e) => handleLink(e, '/compare')}
                className="ds-nav-link"
              >
                Compare
              </a>
              <a
                href="/notebook"
                onClick={(e) => handleLink(e, '/notebook')}
                className="ds-nav-link"
              >
                Notebook
              </a>
              <a
                href="/specimens"
                onClick={(e) => handleLink(e, '/specimens')}
                className="ds-nav-link"
              >
                Specimens
              </a>
              <a
                href="/colophon"
                onClick={(e) => handleLink(e, '/colophon')}
                className="ds-nav-link"
              >
                Colophon
              </a>
            </nav>

            <ThemeToggle />
          </div>
        </div>
      </div>

      {showWordmarkBanner && (
        <div
          ref={wordmarkRef}
          aria-hidden="true"
          className="mx-auto w-full max-w-[1280px] select-none overflow-hidden px-2 sm:px-6 pt-2"
        >
          <p
            className="ds-headline text-center uppercase tracking-[-0.04em] text-[var(--ink)] leading-[0.74] translate-y-[14%] transition-[font-variation-settings] duration-700 ease-out"
            style={{
              fontSize: 'clamp(78px, 24vw, 310px)',
              fontVariationSettings:
                !motionOk || inView ? '"wdth" 82, "wght" 800' : '"wdth" 82, "wght" 500',
            }}
          >
            FOLIO
          </p>
        </div>
      )}
    </footer>
  );
}
