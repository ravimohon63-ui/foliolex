import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import type { StickyNote, StickyNoteType } from '../../utils/stickyNotes';
import { StickyNoteCard } from './StickyNoteCard';

interface StickyNotesDrawerProps {
  isOpen: boolean;
  notes: readonly StickyNote[];
  highlightedNoteId: string | null;
  autoFocusNoteId: string | null;
  onClose: () => void;
  onUpdateBody: (id: string, body: string) => void;
  onUpdateType: (id: string, type: StickyNoteType) => void;
  onDelete: (id: string) => void;
  onScrollToAnchor: (noteId: string) => void;
}

export function StickyNotesDrawer({
  isOpen,
  notes,
  highlightedNoteId,
  autoFocusNoteId,
  onClose,
  onUpdateBody,
  onUpdateType,
  onDelete,
  onScrollToAnchor,
}: StickyNotesDrawerProps) {
  const drawerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen || !highlightedNoteId) {
      return;
    }
    const el = drawerRef.current?.querySelector(
      `[data-sticky-note-id="${highlightedNoteId}"]`,
    );
    if (el instanceof HTMLElement) {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [isOpen, highlightedNoteId]);

  if (!isOpen) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end lg:hidden"
      role="presentation"
    >
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 bg-black/35 transition-opacity"
      />

      <aside
        ref={drawerRef}
        role="dialog"
        aria-label="Article sticky notes"
        className="ds-drawer-slide-in relative z-10 flex h-full w-[min(86vw,310px)] flex-col border-l-2 border-[var(--ink)] bg-[var(--cream)] p-5 shadow-[-4px_0px_0px_var(--orange)]"
      >
        <div className="mb-5 flex items-center justify-between gap-2 border-b border-[var(--rule)] pb-3">
          <span className="font-['Archivo'] text-[13px] font-bold tracking-[-0.01em] text-[var(--ink)]">
            Notes ({notes.length})
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close notes drawer"
            className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[var(--ink-2)] transition-colors hover:bg-[var(--tan)] hover:text-[var(--ink)] cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--orange)]"
          >
            <X aria-hidden="true" className="h-4 w-4" strokeWidth={2} />
          </button>
        </div>

        <div className="flex flex-1 flex-col items-center gap-5 overflow-y-auto py-2 pb-8">
          {notes.length === 0 ? (
            <p className="mt-8 text-center font-['Archivo'] text-[13px] font-medium text-[var(--ink-3)]">
              Select text in the article to pin a note.
            </p>
          ) : (
            notes.map((note) => (
              <StickyNoteCard
                key={note.id}
                note={note}
                isHighlighted={highlightedNoteId === note.id}
                shouldAutoFocus={autoFocusNoteId === note.id}
                onUpdateBody={onUpdateBody}
                onUpdateType={onUpdateType}
                onDelete={onDelete}
                onScrollToAnchor={(noteId) => {
                  onClose();
                  onScrollToAnchor(noteId);
                }}
              />
            ))
          )}
        </div>
      </aside>
    </div>
  );
}
