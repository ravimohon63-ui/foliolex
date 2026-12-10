import { useEffect, useRef, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { m, useMotionValueEvent, useScroll } from 'motion/react';
import { MOTION_DURATIONS_S, MOTION_EASE_ARRAY, useMotionOk } from '../../motion';
import { buildCompareHref } from '../../utils/routing';
import { FolioLogoMark } from '../ds/FolioLogoMark';
import { PWAInstallButton } from '../ds/PWAStatus';
import { ThemeToggle } from '../ds/ThemeToggle';

interface MastheadProps {
  onNavigate: (href: string) => void;
  onOpenCommandPalette: () => void;
  notesCount: number;
}

export function Masthead({
  onNavigate,
  onOpenCommandPalette,
  notesCount,
}: MastheadProps) {
  const motionOk = useMotionOk();
  const { scrollY } = useScroll();
  const [hidden, setHidden] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const lastYRef = useRef(0);

  useMotionValueEvent(scrollY, 'change', (latest) => {
    const delta = latest - lastYRef.current;
    setScrolled(latest > 24);
    if (!motionOk || mobileMenuOpen) {
      setHidden(false);
      lastYRef.current = latest;
      return;
    }
    if (latest > 110 && delta > 6) {
      setHidden(true);
    } else if (delta < -6 || latest <= 48) {
      setHidden(false);
    }
    lastYRef.current = latest;
  });

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  return (
    <>
      <a
        href="#hero-search-section"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[60] ds-pill-sm"
      >
        Skip to search
      </a>

      <m.header
        animate={{ y: hidden ? '-100%' : '0%' }}
        transition={
          motionOk
            ? { duration: MOTION_DURATIONS_S.d200, ease: MOTION_EASE_ARRAY.out }
            : { duration: 0 }
        }
        className={`fixed top-0 left-0 right-0 z-[var(--z-header)] h-14 transition-colors duration-200 ${
          scrolled
            ? 'border-b border-[var(--rule)] bg-[var(--paper)]'
            : 'bg-transparent'
        }`}
        style={{
          paddingTop: 'env(safe-area-inset-top, 0px)',
        }}
      >
        {/* Single paper detail for Home masthead: subtle corner registration ticks */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-3 top-2 bottom-2 hidden sm:block"
        >
          <span className="absolute top-0 left-0 h-2 w-2 border-t border-l border-[var(--ink-3)]" />
          <span className="absolute top-0 right-0 h-2 w-2 border-t border-r border-[var(--ink-3)]" />
        </div>

        <div className="mx-auto flex h-full w-full max-w-[1280px] items-center justify-between gap-4 px-4 sm:px-8">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: motionOk ? 'smooth' : 'auto' });
            }}
            style={{ viewTransitionName: 'folio-mark' }}
            className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0"
          >
            <FolioLogoMark size={22} />
            <span className="ds-headline-sm text-[22px] leading-none">Folio</span>
          </a>

          {/* Center nav links on tablet+ */}
          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-7">
            <button
              type="button"
              onClick={() => onNavigate('/ask')}
              className="ds-nav-link"
            >
              Ask
            </button>

            <button
              type="button"
              onClick={() =>
                onNavigate(buildCompareHref('Quantum computing', 'Artificial intelligence'))
              }
              className="ds-nav-link"
            >
              Compare
            </button>

            <button
              type="button"
              onClick={() => onNavigate('/notebook')}
              className="ds-nav-link"
            >
              <span>Notebook</span>
              {notesCount > 0 && (
                <span className="ds-mono text-[11px] font-semibold text-[var(--plate-ink)]">
                  ({notesCount})
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => onNavigate('/specimens')}
              className="ds-nav-link"
            >
              Specimens
            </button>
          </nav>

          {/* Right tools */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenCommandPalette}
              aria-label="⌘K Open command palette"
              className="hidden sm:inline-flex ds-pill-sm ds-mono text-[11px] text-[var(--ink-2)]"
            >
              ⌘K
            </button>
            <PWAInstallButton className="hidden sm:inline-flex" />
            <ThemeToggle compact />

            {/* Mobile sheet trigger */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={mobileMenuOpen}
              className="md:hidden ds-pill-sm !px-2.5"
            >
              <Menu className="h-4 w-4" aria-hidden="true" strokeWidth={1.75} />
            </button>
          </div>
        </div>
      </m.header>

      {/* Mobile slide-in menu sheet */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-[var(--z-sheet)] bg-[var(--paper)] p-5 md:hidden flex flex-col justify-between"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div>
            <div className="flex items-center justify-between border-b-2 border-[var(--ink)] pb-4">
              <div className="inline-flex items-center gap-2.5">
                <FolioLogoMark size={22} />
                <span className="ds-headline-sm text-[22px] leading-none">Folio</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="ds-pill-sm !px-2.5"
              >
                <X className="h-4 w-4" aria-hidden="true" strokeWidth={1.75} />
              </button>
            </div>

            <nav aria-label="Mobile navigation" className="mt-6 flex flex-col gap-3">
              {[
                { label: 'Ask a question', href: '/ask' },
                {
                  label: 'Compare articles',
                  href: buildCompareHref('Quantum computing', 'Artificial intelligence'),
                },
                {
                  label: notesCount > 0 ? `Notebook (${notesCount})` : 'Notebook',
                  href: '/notebook',
                },
                { label: 'Design Specimens', href: '/specimens' },
                { label: 'Colophon', href: '/colophon' },
              ].map((item, idx) => (
                <button
                  key={item.href}
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onNavigate(item.href);
                  }}
                  className="ds-card-riso flex items-center justify-between px-4 py-4 text-left"
                >
                  <span className="ds-headline-sm text-[22px]">{item.label}</span>
                  <span className="ds-mono text-[11px] text-[var(--plate-ink)]">
                    0{idx + 1}
                  </span>
                </button>
              ))}
            </nav>
          </div>

          <div className="flex items-center justify-between border-t border-[var(--rule)] pt-4">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenCommandPalette();
              }}
              className="ds-pill-sm ds-mono"
            >
              Search ⌘K
            </button>
            <ThemeToggle />
          </div>
        </div>
      )}
    </>
  );
}
