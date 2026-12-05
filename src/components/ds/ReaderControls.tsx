import { useEffect, useState } from 'react';
import { Keyboard, Maximize2, Printer, SlidersHorizontal, X } from 'lucide-react';
import { ThemeToggle } from './ThemeToggle';

export interface ReaderPreferences {
  font: 'serif' | 'sans';
  size: 'sm' | 'md' | 'lg';
  leading: 'compact' | 'normal' | 'relaxed';
}

const PREFS_STORAGE_KEY = 'folio:reader-prefs:v1';

const DEFAULT_PREFS: ReaderPreferences = {
  font: 'serif',
  size: 'md',
  leading: 'normal',
};

export function readReaderPreferences(): ReaderPreferences {
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<ReaderPreferences>;
    return {
      font: parsed.font === 'sans' ? 'sans' : 'serif',
      size: parsed.size === 'sm' || parsed.size === 'lg' ? parsed.size : 'md',
      leading:
        parsed.leading === 'compact' || parsed.leading === 'relaxed'
          ? parsed.leading
          : 'normal',
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function writeReaderPreferences(prefs: ReaderPreferences): void {
  try {
    window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage errors
  }
}

interface ReaderControlsProps {
  prefs: ReaderPreferences;
  onChangePrefs: (next: ReaderPreferences) => void;
  focusMode: boolean;
  onToggleFocus: () => void;
  onPrint: () => void;
  onOpenShortcuts: () => void;
}

export function ReaderControls({
  prefs,
  onChangePrefs,
  focusMode,
  onToggleFocus,
  onPrint,
  onOpenShortcuts,
}: ReaderControlsProps) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <div className="no-print relative inline-flex items-center gap-2">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label="Typography and reader settings"
        className="ds-pill-button min-h-[38px] px-3 py-1.5 text-[12px]"
      >
        <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="hidden sm:inline">Type</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Reading typography preferences"
          className="absolute right-0 top-full z-40 mt-2 w-[272px] rounded-2xl border-2 border-[var(--ink)] bg-[var(--cream-3)] p-4 text-[var(--ink)] shadow-[4px_4px_0_var(--orange)]"
        >
          <div className="mb-3 flex items-center justify-between border-b border-[var(--rule)] pb-2">
            <span className="ds-eyebrow">Reader Craft</span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close typography settings"
              className="rounded-full p-1 text-[var(--ink-2)] hover:bg-[var(--tan)] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="space-y-3.5">
            <div>
              <p className="ds-mono mb-1.5 text-[10px] uppercase tracking-[0.1em] text-[var(--ink-3)]">
                Typeface
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                {(['serif', 'sans'] as const).map((font) => (
                  <button
                    key={font}
                    type="button"
                    aria-pressed={prefs.font === font}
                    onClick={() => onChangePrefs({ ...prefs, font })}
                    className={`rounded-lg border px-2.5 py-1.5 text-[12px] font-bold cursor-pointer ${
                      prefs.font === font
                        ? 'border-[var(--ink)] bg-[var(--ink)] text-[var(--cream)]'
                        : 'border-[var(--rule)] bg-[var(--cream-2)] text-[var(--ink)]'
                    }`}
                  >
                    {font === 'serif' ? 'Newsreader' : 'Archivo'}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="ds-mono mb-1.5 text-[10px] uppercase tracking-[0.1em] text-[var(--ink-3)]">
                Size
              </p>
              <div className="grid grid-cols-3 gap-1.5">
                {(['sm', 'md', 'lg'] as const).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    aria-pressed={prefs.size === sz}
                    onClick={() => onChangePrefs({ ...prefs, size: sz })}
                    className={`rounded-lg border px-2 py-1 ds-mono text-[11px] font-bold uppercase cursor-pointer ${
                      prefs.size === sz
                        ? 'border-[var(--ink)] bg-[var(--orange)] text-[#111111]'
                        : 'border-[var(--rule)] bg-[var(--cream-2)] text-[var(--ink)]'
                    }`}
                  >
                    {sz}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="ds-mono mb-1.5 text-[10px] uppercase tracking-[0.1em] text-[var(--ink-3)]">
                Line Height
              </p>
              <div className="grid grid-cols-3 gap-1.5">
                {(['compact', 'normal', 'relaxed'] as const).map((ld) => (
                  <button
                    key={ld}
                    type="button"
                    aria-pressed={prefs.leading === ld}
                    onClick={() => onChangePrefs({ ...prefs, leading: ld })}
                    className={`rounded-lg border px-2 py-1 ds-mono text-[10px] font-bold uppercase cursor-pointer ${
                      prefs.leading === ld
                        ? 'border-[var(--ink)] bg-[var(--orange)] text-[#111111]'
                        : 'border-[var(--rule)] bg-[var(--cream-2)] text-[var(--ink)]'
                    }`}
                  >
                    {ld}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-[var(--rule)] pt-3">
              <ThemeToggle />
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onOpenShortcuts();
                }}
                aria-label="Keyboard shortcuts"
                className="ds-pill-button min-h-[38px] px-3 py-1 text-[11px]"
              >
                <Keyboard className="h-3.5 w-3.5" aria-hidden="true" />
                <span>?</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onToggleFocus();
                }}
                aria-pressed={focusMode}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--ink)] bg-[var(--cream-2)] px-2.5 py-2 text-[11.5px] font-bold cursor-pointer hover:bg-[var(--tan)]"
              >
                <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Focus (F)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onPrint();
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--ink)] bg-[var(--cream-2)] px-2.5 py-2 text-[11.5px] font-bold cursor-pointer hover:bg-[var(--tan)]"
              >
                <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Print PDF</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

interface ShortcutsSheetProps {
  open: boolean;
  onClose: () => void;
}

const SHORTCUTS: ReadonlyArray<{ key: string; desc: string }> = [
  { key: '/', desc: 'Focus search input' },
  { key: '⌘K / Ctrl+K', desc: 'Open command palette' },
  { key: 'F', desc: 'Toggle Focus reading mode' },
  { key: 'D', desc: 'Cycle Simple · Standard · Expert depth' },
  { key: 'E', desc: 'Peek last hovered inline entity' },
  { key: 'Esc', desc: 'Close top receipt stub, drawer, or peek' },
  { key: '?', desc: 'Show keyboard map' },
];

export function ShortcutsSheet({ open, onClose }: ShortcutsSheetProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center p-4"
      role="presentation"
    >
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 bg-black/45"
      />
      <section
        role="dialog"
        aria-modal="true"
        aria-label="Keyboard shortcuts"
        className="relative z-10 w-full max-w-md rounded-2xl border-2 border-[var(--ink)] bg-[var(--cream)] p-6 text-[var(--ink)] shadow-[4px_4px_0_var(--orange)]"
      >
        <div className="mb-4 flex items-center justify-between border-b border-[var(--rule)] pb-3">
          <span className="ds-eyebrow flex items-center gap-1.5">
            <Keyboard className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Keyboard Map</span>
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shortcuts dialog"
            className="rounded-full p-1 text-[var(--ink-2)] hover:bg-[var(--tan)] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <ul className="space-y-2.5">
          {SHORTCUTS.map((item) => (
            <li
              key={item.key}
              className="flex items-center justify-between gap-4 border-b border-[var(--rule-2)] pb-2 last:border-none"
            >
              <span className="font-['Archivo'] text-[13px] font-medium text-[var(--ink-2)]">
                {item.desc}
              </span>
              <kbd className="rounded-md border border-[var(--ink)] bg-[var(--cream-3)] px-2 py-0.5 ds-mono text-[11px] font-bold text-[var(--ink)] shadow-[1px_1px_0_var(--orange)]">
                {item.key}
              </kbd>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
