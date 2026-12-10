import { useRef, useState, type RefObject } from 'react';
import { ArrowLeft, Minimize2 } from 'lucide-react';
import { m, useMotionValueEvent, useScroll } from 'motion/react';
import {
  MOTION_DURATIONS_S,
  MOTION_EASE_ARRAY,
  useMotionOk,
  viewTransitionNameFor,
} from '../../motion';
import { FolioLogoMark } from '../ds/FolioLogoMark';
import { PillButton } from '../ds/PillButton';
import {
  ReaderControls,
  type ReaderPreferences,
} from '../ds/ReaderControls';
import { SearchBar } from '../ds/SearchBar';
import { ThemeToggle } from '../ds/ThemeToggle';

interface ReaderChromeProps {
  draftQuery: string;
  onDraftQueryChange: (val: string) => void;
  onSearch: (term: string) => void;
  searchInputRef: RefObject<HTMLInputElement | null>;
  notesCount: number;
  readerPrefs: ReaderPreferences;
  onChangePrefs: (next: ReaderPreferences) => void;
  focusMode: boolean;
  onToggleFocus: () => void;
  onOpenShortcuts: () => void;
  onOpenCommandPalette: () => void;
  onBack: () => void;
  onNavigate: (href: string) => void;
}

export function ReaderChrome({
  draftQuery,
  onDraftQueryChange,
  onSearch,
  searchInputRef,
  notesCount,
  readerPrefs,
  onChangePrefs,
  focusMode,
  onToggleFocus,
  onOpenShortcuts,
  onOpenCommandPalette,
  onBack,
  onNavigate,
}: ReaderChromeProps) {
  const motionOk = useMotionOk();
  const { scrollY } = useScroll();
  const [hidden, setHidden] = useState(false);
  const lastYRef = useRef(0);

  useMotionValueEvent(scrollY, 'change', (latest) => {
    const delta = latest - lastYRef.current;
    if (!motionOk || focusMode) {
      setHidden(false);
      lastYRef.current = latest;
      return;
    }
    if (latest > 120 && delta > 8) {
      setHidden(true);
    } else if (delta < -6 || latest <= 48) {
      setHidden(false);
    }
    lastYRef.current = latest;
  });

  if (focusMode) {
    return (
      <div
        className="no-print fixed top-4 right-4 z-[var(--z-header)]"
        style={{ top: 'calc(1rem + env(safe-area-inset-top, 0px))' }}
      >
        <PillButton onClick={onToggleFocus}>
          <Minimize2 className="h-4 w-4" aria-hidden="true" strokeWidth={1.75} />
          <span>Exit Focus (F)</span>
        </PillButton>
      </div>
    );
  }

  return (
    <>
      <a
        href="#article-headline"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[60] ds-pill-sm"
      >
        Skip to article
      </a>

      <m.header
        animate={{ y: hidden ? '-100%' : '0%' }}
        transition={
          motionOk
            ? { duration: MOTION_DURATIONS_S.d200, ease: MOTION_EASE_ARRAY.out }
            : { duration: 0 }
        }
        className="no-print sticky top-0 z-[var(--z-header)] border-b border-[var(--rule)] bg-[var(--paper)]"
      >
        <div className="mx-auto flex h-11 w-full max-w-[1440px] items-center justify-between gap-2 sm:gap-4 px-4 sm:px-8">
          <div className="flex items-center gap-3 sm:gap-5">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                onBack();
              }}
              style={{ viewTransitionName: viewTransitionNameFor('mark') }}
              className="inline-flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <FolioLogoMark size={20} />
              <span className="ds-headline-sm text-[20px] leading-none">Folio</span>
            </a>

            <nav aria-label="Article navigation" className="flex items-center gap-4">
              <button
                type="button"
                onClick={onBack}
                className="ds-nav-link hidden md:inline-flex text-[12.5px]"
              >
                <ArrowLeft aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Home</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('/notebook')}
                className="ds-nav-link text-[12.5px]"
              >
                <span>Notebook</span>
                {notesCount > 0 && (
                  <span className="ds-mono text-[10.5px] font-semibold text-[var(--plate-ink)]">
                    ({notesCount})
                  </span>
                )}
              </button>
            </nav>
          </div>

          <SearchBar
            inputRef={searchInputRef}
            value={draftQuery}
            onChange={onDraftQueryChange}
            onSubmit={(next) => next.trim() && onSearch(next.trim())}
            placeholder="Search articles… (/)"
            className="hidden sm:block sm:ml-auto sm:w-[220px] md:w-[270px] [&_form]:min-h-[32px] [&_form]:py-0 [&_input]:text-[12.5px]"
          />

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenCommandPalette}
              aria-label="⌘K Open command palette"
              className="hidden lg:inline-flex ds-pill-sm !min-h-[28px] !py-1 ds-mono text-[11px] text-[var(--ink-2)]"
            >
              ⌘K
            </button>

            <ReaderControls
              prefs={readerPrefs}
              onChangePrefs={onChangePrefs}
              focusMode={focusMode}
              onToggleFocus={onToggleFocus}
              onPrint={() => window.print()}
              onOpenShortcuts={onOpenShortcuts}
            />

            <ThemeToggle compact />
          </div>
        </div>

        {/* Mobile sub-search strip when screen <640px */}
        <div className="border-t border-[var(--rule-2)] px-4 py-1.5 sm:hidden">
          <SearchBar
            value={draftQuery}
            onChange={onDraftQueryChange}
            onSubmit={(next) => next.trim() && onSearch(next.trim())}
            placeholder="Search articles… (/)"
            className="w-full [&_form]:min-h-[34px] [&_input]:text-[12.5px]"
          />
        </div>
      </m.header>
    </>
  );
}
