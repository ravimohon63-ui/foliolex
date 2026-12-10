import { useEffect, useRef } from 'react';
import { GripVertical, X } from 'lucide-react';
import { m } from 'motion/react';
import { MOTION_EASE_ARRAY, MOTION_SPRINGS, useMotionOk } from '../../motion';
import {
  STICKY_NOTE_TYPES,
  type StickyNote,
  type StickyNoteType,
} from '../../utils/stickyNotes';

interface StickyNoteCardProps {
  note: StickyNote;
  isHighlighted?: boolean;
  shouldAutoFocus?: boolean;
  onUpdateBody: (id: string, body: string) => void;
  onUpdateType: (id: string, type: StickyNoteType) => void;
  onDelete: (id: string) => void;
  onScrollToAnchor?: (noteId: string) => void;
  showDragHandle?: boolean;
  className?: string;
}

export function StickyNoteCard({
  note,
  isHighlighted = false,
  shouldAutoFocus = false,
  onUpdateBody,
  onUpdateType,
  onDelete,
  onScrollToAnchor,
  showDragHandle = false,
  className = '',
}: StickyNoteCardProps) {
  const motionOk = useMotionOk();
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (shouldAutoFocus) {
      textareaRef.current?.focus();
    }
  }, [shouldAutoFocus]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(el.scrollHeight, 68)}px`;
  }, [note.body]);

  const quotePreview =
    note.quote.length > 110
      ? `${note.quote.slice(0, 107).trimEnd()}…`
      : note.quote;

  const tapeFill =
    note.type === 'question'
      ? 'var(--clay)'
      : note.type === 'idea'
        ? 'var(--sage)'
        : 'var(--plate)';

  return (
    <m.article
      data-sticky-note-id={note.id}
      aria-label={`Margin note on ${quotePreview}`}
      drag={motionOk}
      dragConstraints={{ top: -18, bottom: 18, left: -14, right: 14 }}
      dragElastic={0.22}
      dragSnapToOrigin
      whileDrag={motionOk ? { scale: 1.03, rotate: 0 } : undefined}
      initial={motionOk ? { scaleY: 0.94, opacity: 0.85 } : false}
      animate={{ scaleY: 1, opacity: 1, rotate: isHighlighted ? 0 : note.tiltDeg }}
      transition={
        motionOk
          ? MOTION_SPRINGS.snap
          : { duration: 0, ease: MOTION_EASE_ARRAY.press }
      }
      onClick={(event) => {
        const target = event.target as HTMLElement;
        if (target.closest('button, textarea')) return;
        onScrollToAnchor?.(note.id);
      }}
      style={{ transformOrigin: 'top center' }}
      className={`ds-card-riso pointer-events-auto relative mt-3 w-full max-w-[260px] bg-[var(--paper-3)] p-4 ds-ui text-[13.5px] ${
        motionOk ? 'cursor-grab active:cursor-grabbing' : ''
      } ${isHighlighted ? 'ring-2 ring-[var(--ink)]' : ''} ${className}`.trim()}
    >
      {/* Translucent SVG press tape centered on top edge */}
      <svg
        width="54"
        height="14"
        viewBox="0 0 54 14"
        aria-hidden="true"
        className="pointer-events-none absolute -top-2.5 left-1/2 -translate-x-1/2"
      >
        <path
          d="M2 2 L52 1 L50 13 L0 12 Z"
          fill={tapeFill}
          fillOpacity="0.88"
          stroke="var(--ink)"
          strokeWidth="1"
        />
      </svg>

      <div className="mb-2 flex items-center justify-between gap-2 pt-1">
        <div className="flex items-center gap-2">
          {showDragHandle && (
            <GripVertical
              className="h-3.5 w-3.5 text-[var(--ink-3)] cursor-grab"
              aria-hidden="true"
              strokeWidth={1.75}
            />
          )}
          <div
            role="group"
            aria-label="Note type"
            onPointerDown={(e) => e.stopPropagation()}
            className="flex items-center gap-1.5"
          >
            {STICKY_NOTE_TYPES.map((spec) => {
              const isSelected = note.type === spec.id;
              return (
                <button
                  key={spec.id}
                  type="button"
                  aria-label={`${spec.label} note`}
                  aria-pressed={isSelected}
                  title={spec.label}
                  onClick={() => onUpdateType(note.id, spec.id)}
                  style={{ backgroundColor: spec.dotColor }}
                  className={`flex h-5 w-5 items-center justify-center rounded-full border border-[var(--ink)] ds-mono text-[9px] font-bold text-[var(--paper-3)] transition-transform cursor-pointer ${
                    isSelected
                      ? 'scale-110 ring-1 ring-[var(--ink)] ring-offset-1 ring-offset-[var(--paper-3)]'
                      : 'opacity-70 hover:opacity-100'
                  }`}
                >
                  {spec.id === 'question' ? '?' : spec.id === 'idea' ? '★' : ''}
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => onDelete(note.id)}
          aria-label="Delete note"
          title="Delete note"
          className="inline-flex h-6 w-6 items-center justify-center text-[var(--ink-2)] transition-colors hover:bg-[var(--tan)] hover:text-[var(--ink)] cursor-pointer"
        >
          <X aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={1.75} />
        </button>
      </div>

      <button
        type="button"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={() => onScrollToAnchor?.(note.id)}
        title="Jump to highlighted text"
        className="mb-2 block w-full border-b border-[var(--rule)] pb-2 text-left ds-serif text-[13.5px] italic leading-[1.4] text-[var(--ink-2)] transition-colors hover:text-[var(--ink)] cursor-pointer"
      >
        &ldquo;{quotePreview}&rdquo;
      </button>

      <textarea
        ref={textareaRef}
        value={note.body}
        onPointerDown={(e) => e.stopPropagation()}
        onChange={(event) => onUpdateBody(note.id, event.target.value)}
        placeholder="Write a margin note…"
        aria-label="Note text"
        rows={3}
        className="w-full resize-none overflow-hidden bg-transparent ds-ui text-[13.5px] font-medium leading-[1.48] text-[var(--ink)] placeholder:text-[var(--ink-3)] focus:outline-none"
      />
    </m.article>
  );
}
