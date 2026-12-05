import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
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
  className = '',
}: StickyNoteCardProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (shouldAutoFocus) {
      textareaRef.current?.focus();
    }
  }, [shouldAutoFocus]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) {
      return;
    }
    el.style.height = 'auto';
    el.style.height = `${Math.max(el.scrollHeight, 68)}px`;
  }, [note.body]);

  const quotePreview =
    note.quote.length > 110
      ? `${note.quote.slice(0, 107).trimEnd()}…`
      : note.quote;

  return (
    <article
      data-sticky-note-id={note.id}
      aria-label={`Sticky note on ${quotePreview}`}
      onClick={(event) => {
        const target = event.target as HTMLElement;
        if (target.closest('button, textarea')) {
          return;
        }
        onScrollToAnchor?.(note.id);
      }}
      style={{
        transform: `rotate(${isHighlighted ? 0 : note.tiltDeg}deg)`,
      }}
      className={`pointer-events-auto w-full max-w-[240px] rounded-xl border-2 border-[var(--ink)] bg-[var(--cream-3)] p-3 font-['Archivo'] text-[13.5px] text-[var(--ink)] shadow-[4px_4px_0px_var(--orange)] transition-[transform,box-shadow] duration-150 motion-reduce:transition-none ${
        isHighlighted
          ? 'ring-2 ring-[var(--orange)] ring-offset-2 ring-offset-[var(--cream)]'
          : ''
      } ${className}`.trim()}
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <div
          role="group"
          aria-label="Note type"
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
                className={`h-3 w-3 rounded-full border border-[var(--ink)] transition-transform cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--orange)] ${
                  isSelected
                    ? 'scale-115 ring-1 ring-[var(--ink)] ring-offset-1 ring-offset-[var(--cream-3)]'
                    : 'opacity-75 hover:opacity-100'
                }`}
              />
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => onDelete(note.id)}
          aria-label="Delete note"
          title="Delete note"
          className="inline-flex h-5 w-5 items-center justify-center rounded-full text-[var(--ink-2)] transition-colors hover:bg-[var(--tan)] hover:text-[var(--ink)] cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--orange)]"
        >
          <X aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={2.2} />
        </button>
      </div>

      <button
        type="button"
        onClick={() => onScrollToAnchor?.(note.id)}
        title="Jump to highlighted text"
        className="mb-2 block w-full border-b border-[var(--rule)] pb-2 text-left font-['Newsreader'] text-[13.5px] italic leading-[1.38] text-[var(--ink-2)] transition-colors hover:text-[var(--ink)] cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--orange)]"
      >
        &ldquo;{quotePreview}&rdquo;
      </button>

      <textarea
        ref={textareaRef}
        value={note.body}
        onChange={(event) => onUpdateBody(note.id, event.target.value)}
        placeholder="Write a note…"
        aria-label="Note text"
        rows={3}
        className="w-full resize-none overflow-hidden bg-transparent font-['Archivo'] text-[13.5px] font-medium leading-[1.45] text-[var(--ink)] placeholder:text-[var(--ink-3)] focus:outline-none"
      />
    </article>
  );
}
