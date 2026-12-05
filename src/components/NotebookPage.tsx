import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowUpRight, Check, Copy, Search, X } from 'lucide-react';
import {
  buildArticleNoteHref,
  filterAndGroupNotes,
  formatNotesAsMarkdown,
  STICKY_NOTE_TYPES,
  type StickyNote,
  type StickyNoteType,
} from '../utils/stickyNotes';
import { Headline } from './ds/Headline';
import { PillButton } from './ds/PillButton';

interface NotebookPageProps {
  notes: readonly StickyNote[];
  onBack: () => void;
  onOpenNoteSpot: (searchTerm: string, noteId: string) => void;
  onDeleteNote: (noteId: string) => void;
}

function copyTextWithFallback(text: string): Promise<boolean> {
  if (navigator.clipboard?.writeText) {
    return navigator.clipboard
      .writeText(text)
      .then(() => true)
      .catch(() => execCommandFallback(text));
  }
  return Promise.resolve(execCommandFallback(text));
}

function execCommandFallback(text: string): boolean {
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function NotebookPage({
  notes,
  onBack,
  onOpenNoteSpot,
  onDeleteNote,
}: NotebookPageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeType, setActiveType] = useState<StickyNoteType | 'all'>('all');
  const [copied, setCopied] = useState(false);

  const groups = useMemo(
    () => filterAndGroupNotes(notes, searchQuery, activeType),
    [notes, searchQuery, activeType],
  );

  const filteredNotes = useMemo(
    () => groups.flatMap((group) => group.notes),
    [groups],
  );

  const handleCopyMarkdown = async () => {
    const exportTarget = filteredNotes.length > 0 ? filteredNotes : notes;
    if (exportTarget.length === 0) {
      return;
    }
    const origin =
      typeof window !== 'undefined' ? window.location.origin : undefined;
    const markdown = formatNotesAsMarkdown(exportTarget, origin);
    const ok = await copyTextWithFallback(markdown);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#EFE4D0] text-[#111111]">
      <header className="mx-auto flex w-full max-w-4xl items-center justify-between gap-4 px-6 pt-7 pb-4 sm:px-10 sm:pt-9">
        <PillButton onClick={onBack}>
          <ArrowLeft aria-hidden="true" className="h-4 w-4" strokeWidth={2} />
          <span>Back</span>
        </PillButton>

        <PillButton
          onClick={() => void handleCopyMarkdown()}
          disabled={notes.length === 0}
          className={notes.length === 0 ? 'opacity-50 cursor-not-allowed' : ''}
        >
          {copied ? (
            <Check aria-hidden="true" className="h-4 w-4" strokeWidth={2.2} />
          ) : (
            <Copy aria-hidden="true" className="h-4 w-4" strokeWidth={2} />
          )}
          <span>{copied ? 'Copied' : 'Copy as Markdown'}</span>
        </PillButton>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-6 pt-6 pb-20 sm:px-10 sm:pt-10">
        <Headline className="mb-8 text-center">Notebook</Headline>

        {notes.length > 0 && (
          <section
            aria-label="Filter notes"
            className="mb-12 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="ds-search-shell w-full px-4 gap-2.5 sm:max-w-xs">
              <Search
                aria-hidden="true"
                className="h-4 w-4 shrink-0 text-[#111111]"
                strokeWidth={1.75}
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search notes..."
                aria-label="Search notes"
                className="w-full min-w-0 bg-transparent font-['Archivo'] text-[13px] font-semibold leading-tight text-[#111111] placeholder:text-[#111111]/60 focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear note search"
                  className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[#111111] transition-colors hover:bg-[#F4A04A] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#111111]"
                >
                  <X aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={1.75} />
                </button>
              )}
            </div>

            <div
              role="group"
              aria-label="Filter by note type"
              className="flex flex-wrap items-center gap-2"
            >
              <button
                type="button"
                aria-pressed={activeType === 'all'}
                onClick={() => setActiveType('all')}
                className={`inline-flex items-center gap-1.5 rounded-full border-2 border-[#111111] px-3.5 py-1.5 font-['Archivo'] text-[12px] font-bold leading-none transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#111111] ${
                  activeType === 'all'
                    ? 'bg-[#111111] text-[#EFE4D0]'
                    : 'bg-[#EFE4D0] text-[#111111] hover:bg-[#D9CBB0]/60'
                }`}
              >
                All
              </button>

              {STICKY_NOTE_TYPES.map((spec) => {
                const isSelected = activeType === spec.id;
                return (
                  <button
                    key={spec.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() =>
                      setActiveType((prev) => (prev === spec.id ? 'all' : spec.id))
                    }
                    className={`inline-flex items-center gap-1.5 rounded-full border-2 border-[#111111] px-3.5 py-1.5 font-['Archivo'] text-[12px] font-bold leading-none transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#111111] ${
                      isSelected
                        ? 'bg-[#111111] text-[#EFE4D0]'
                        : 'bg-[#EFE4D0] text-[#111111] hover:bg-[#D9CBB0]/60'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      style={{ backgroundColor: spec.dotColor }}
                      className="h-2.5 w-2.5 rounded-full border border-[#111111]"
                    />
                    <span>{spec.label}</span>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {notes.length === 0 ? (
          <section className="py-16 text-center">
            <p className="ds-article-prose text-[#111111]/75">
              No notes pinned yet.
            </p>
            <p className="mt-2 font-['Archivo'] text-[14px] font-medium text-[#111111]/60">
              Select any text inside an article to pin a sticky note.
            </p>
          </section>
        ) : groups.length === 0 ? (
          <section className="py-12 text-center">
            <p className="ds-article-prose mb-5 text-[#111111]/75">
              No matching notes.
            </p>
            <PillButton
              onClick={() => {
                setSearchQuery('');
                setActiveType('all');
              }}
            >
              Clear filters
            </PillButton>
          </section>
        ) : (
          <div className="space-y-14">
            {groups.map((group) => (
              <section
                key={group.articleTitle}
                aria-labelledby={`notebook-group-${group.articleTitle}`}
              >
                <div className="mb-5 flex items-baseline justify-between gap-4 border-b border-[#111111]/15 pb-3">
                  <h2
                    id={`notebook-group-${group.articleTitle}`}
                    className="ds-section-heading"
                  >
                    {group.articleTitle}
                  </h2>
                  <span className="font-['Archivo'] text-[12px] font-bold text-[#111111]/60 tabular-nums">
                    {group.notes.length}{' '}
                    {group.notes.length === 1 ? 'note' : 'notes'}
                  </span>
                </div>

                <ul className="space-y-4">
                  {group.notes.map((note) => {
                    const typeSpec =
                      STICKY_NOTE_TYPES.find((t) => t.id === note.type) ??
                      STICKY_NOTE_TYPES[0];
                    const spotHref = buildArticleNoteHref(
                      note.searchTerm || group.searchTerm,
                      note.id,
                    );

                    return (
                      <li
                        key={note.id}
                        className="rounded-2xl border-2 border-[#111111] bg-[#EFE4D0] p-5 shadow-[4px_4px_0px_#F4A04A]"
                      >
                        <div className="mb-3 flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-2 font-['Archivo'] text-[12px] font-bold text-[#111111]/75">
                            <span
                              aria-hidden="true"
                              style={{ backgroundColor: typeSpec.dotColor }}
                              className="h-3 w-3 rounded-full border border-[#111111]"
                            />
                            <span>{typeSpec.label}</span>
                          </span>

                          <button
                            type="button"
                            onClick={() => onDeleteNote(note.id)}
                            aria-label={`Delete note from ${group.articleTitle}`}
                            className="inline-flex h-6 w-6 items-center justify-center rounded-full text-[#111111]/60 transition-colors hover:bg-[#D9CBB0]/70 hover:text-[#111111] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#111111]"
                          >
                            <X aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={2.2} />
                          </button>
                        </div>

                        <blockquote className="mb-3 border-b border-[#111111]/12 pb-3 font-['Archivo'] text-[14px] italic leading-[1.5] text-[#111111]/80">
                          &ldquo;{note.quote}&rdquo;
                        </blockquote>

                        <p className="mb-4 whitespace-pre-wrap font-['Archivo'] text-[15px] font-medium leading-[1.6] text-[#111111]">
                          {note.body.trim() || (
                            <span className="italic text-[#111111]/45">
                              No note text yet.
                            </span>
                          )}
                        </p>

                        <a
                          href={spotHref}
                          onClick={(event) => {
                            event.preventDefault();
                            onOpenNoteSpot(
                              note.searchTerm || group.searchTerm,
                              note.id,
                            );
                          }}
                          className="inline-flex items-center gap-1 font-['Archivo'] text-[12.5px] font-bold text-[#111111] underline decoration-[#F4A04A] decoration-2 underline-offset-4 transition-colors hover:text-[#111111]/75 focus-visible:outline-2 focus-visible:outline-[#111111]"
                        >
                          <span>Go to spot</span>
                          <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={2.2} />
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        )}
      </main>

      <footer className="mx-auto w-full max-w-3xl border-t border-[#111111]/15 px-6 py-7 text-center sm:px-10">
        <p className="font-['Archivo'] text-[12px] font-semibold text-[#111111]/65">
          Notes are saved in this browser. Use Copy as Markdown to keep a backup.
        </p>
      </footer>
    </div>
  );
}
