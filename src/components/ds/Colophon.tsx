import { useRef, useState } from 'react';
import { Keyboard } from 'lucide-react';
import { m } from 'motion/react';
import { MOTION_SPRINGS, useMotionOk, useInViewOnce } from '../../motion';
import { playStampClick } from '../../utils/sound';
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
  const [imprimaturPressed, setImprimaturPressed] = useState(false);

  const handleLink = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (onNavigate) {
      e.preventDefault();
      onNavigate(path);
    }
  };

  const triggerEasterEgg = () => {
    playStampClick();
    setImprimaturPressed((v) => !v);
    if (typeof window !== 'undefined') {
      document.documentElement.dataset.stetFlash = 'true';
      window.setTimeout(() => {
        delete document.documentElement.dataset.stetFlash;
      }, 1200);
    }
  };

  return (
    <footer
      className={`w-full overflow-hidden border-t-2 border-[var(--ink)] bg-[var(--paper-2)] text-[var(--ink-2)] ${className}`.trim()}
    >
      <div className="mx-auto w-full max-w-[1320px] px-4 pt-8 pb-6 sm:px-8">
        <div className="flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={triggerEasterEgg}
              aria-label="ED. 001 — Inspect printer brass plate mark"
              title="Press plate proof mark"
              className="inline-flex items-center gap-2 cursor-pointer group"
            >
              <PlateMark />
            </button>
            {imprimaturPressed && (
              <m.span
                initial={motionOk ? { scale: 1.3, rotate: -6 } : false}
                animate={{ scale: 1, rotate: -2 }}
                transition={MOTION_SPRINGS.stamp}
                className="ds-mono border-[1.5px] border-[var(--clay)] bg-[var(--paper-3)] px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--clay)]"
              >
                IMPRIMATUR · PROOFED
              </m.span>
            )}

            <p className="ds-mono text-[11px] tracking-[0.08em] uppercase text-[var(--ink-2)]">
              Printed from the open web · Wikipedia + Wikidata · Edition No. {edition.dayOfYear},{' '}
              {edition.weekday} {edition.formattedDate}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 sm:gap-6">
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

            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent('folio:open-shortcuts'))}
              aria-label="Open keyboard shortcuts"
              title="Keyboard shortcuts (?)"
              className="ds-pill-sm ds-mono text-[11px]"
            >
              <Keyboard className="h-3.5 w-3.5" aria-hidden="true" strokeWidth={1.75} />
              <span aria-hidden="true">?</span>
            </button>

            <ThemeToggle />
          </div>
        </div>
      </div>

      {showWordmarkBanner && (
        <div
          ref={wordmarkRef}
          aria-hidden="true"
          className="relative mx-auto w-full max-w-[1320px] select-none overflow-hidden px-2 sm:px-6 pt-3"
        >
          {/* Misregistration Plate Amber impression behind pressed FOLIO wordmark */}
          <m.p
            initial={false}
            animate={
              !motionOk || inView
                ? { scaleY: 1, y: '14%', opacity: 0.72 }
                : { scaleY: 1.08, y: '8%', opacity: 0 }
            }
            transition={MOTION_SPRINGS.press}
            className="pointer-events-none ds-overprint-plate ds-headline text-center uppercase tracking-[-0.04em] leading-[0.74] translate-x-[5px]"
            style={{
              fontSize: 'clamp(82px, 24.5vw, 320px)',
              fontVariationSettings: '"wdth" 82, "wght" 800',
            }}
          >
            FOLIO
          </m.p>

          <m.p
            initial={false}
            animate={
              !motionOk || inView
                ? { scaleY: 1, y: '14%', opacity: 1 }
                : { scaleY: 1.12, y: '2%', opacity: 0.85 }
            }
            transition={MOTION_SPRINGS.press}
            className="relative -mt-[0.74em] ds-headline text-center uppercase tracking-[-0.04em] text-[var(--ink)] leading-[0.74]"
            style={{
              fontSize: 'clamp(82px, 24.5vw, 320px)',
              fontVariationSettings:
                !motionOk || inView ? '"wdth" 82, "wght" 800' : '"wdth" 82, "wght" 450',
            }}
          >
            FOLIO
          </m.p>
        </div>
      )}
    </footer>
  );
}
