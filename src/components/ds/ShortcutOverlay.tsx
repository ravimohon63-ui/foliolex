import { useEffect } from 'react';
import { Keyboard, X } from 'lucide-react';
import { m } from 'motion/react';
import { MOTION_SPRINGS, useMotionOk } from '../../motion';

interface ShortcutOverlayProps {
  open: boolean;
  onClose: () => void;
}

const GLOBAL_SHORTCUTS: ReadonlyArray<{ key: string; desc: string; group?: string }> = [
  { key: '/', desc: 'Focus search input', group: 'Global' },
  { key: '⌘K / Ctrl+K', desc: 'Open command palette', group: 'Global' },
  { key: '?', desc: 'Toggle this pressroom map', group: 'Global' },
  { key: 'F', desc: 'Toggle Focus reading mode', group: 'Article' },
  { key: 'D', desc: 'Cycle Simple · Standard · Expert depth', group: 'Article' },
  { key: 'S', desc: 'Hold to peek at original Wikipedia wording', group: 'Article' },
  { key: 'E', desc: 'Peek last hovered inline entity', group: 'Article' },
  { key: 'Esc', desc: 'Close top slip, drawer, peek, or sheet', group: 'Article' },
  { key: 'stet', desc: 'Type anywhere to flash STET proof stamps', group: 'Pressroom' },
];

export function ShortcutOverlay({ open, onClose }: ShortcutOverlayProps) {
  const motionOk = useMotionOk();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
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
        className="fixed inset-0 bg-[var(--ink)]/50"
      />
      <m.section
        role="dialog"
        aria-modal="true"
        aria-label="Keyboard shortcuts"
        initial={motionOk ? { y: 18, scale: 0.96, opacity: 0 } : false}
        animate={{ y: 0, scale: 1, opacity: 1 }}
        transition={motionOk ? MOTION_SPRINGS.press : { duration: 0 }}
        className="ds-card-riso relative z-10 w-full max-w-md bg-[var(--paper-2)] p-6 text-[var(--ink)]"
      >
        <div className="mb-4 flex items-center justify-between border-b border-[var(--rule)] pb-4">
          <span className="ds-eyebrow flex items-center gap-2">
            <Keyboard className="h-3.5 w-3.5 text-[var(--plate-ink)]" aria-hidden="true" strokeWidth={1.75} />
            <span>Pressroom Keyboard Map</span>
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shortcuts dialog"
            className="p-1 text-[var(--ink-2)] hover:bg-[var(--tan)] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" strokeWidth={1.75} />
          </button>
        </div>

        <ul className="space-y-2.5">
          {GLOBAL_SHORTCUTS.map((item) => (
            <li
              key={item.key}
              className="flex items-center justify-between gap-4 border-b border-[var(--rule-2)] pb-2 last:border-none"
            >
              <span className="ds-ui text-[13px] font-medium text-[var(--ink-2)]">
                {item.desc}
              </span>
              <kbd className="shrink-0 border border-[var(--ink)] bg-[var(--paper-3)] px-2 py-0.5 ds-mono text-[11px] font-semibold text-[var(--ink)]">
                {item.key}
              </kbd>
            </li>
          ))}
        </ul>
      </m.section>
    </div>
  );
}
