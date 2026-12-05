import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  Copy,
  Download,
  FileJson,
  Folder,
  Search,
  X,
} from 'lucide-react';
import {
  formatNotesAsJson,
  filterAndGroupNotes,
  formatNotesAsMarkdown,
  STICKY_NOTE_TYPES,
  type StickyNote,
  type StickyNoteType,
} from '../utils/stickyNotes';
import { buildArticleHref } from '../utils/routing';
import { Colophon } from './ds/Colophon';
import { FolioLogoMark } from './ds/FolioLogoMark';
import { Headline } from './ds/Headline';
import { PillButton } from './ds/PillButton';
import { ThemeToggle } from './ds/ThemeToggle';

interface NotebookPageProps {
  notes: readonly StickyNote[];
  onBack: () => void;
  onOpenNoteSpot: (searchTerm: string, noteId: string) => void;
  onDeleteNote: (noteId: string) => void;
  onUpdateNoteMeta?: (noteId: string, patch: { collection?: string; tags?: string[] }) => void;
  onNavigate: (href: string) => void;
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

function downloadBlob(filename: string, mime: string, content: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function NotebookPage({
  notes,
  onBack,
  onOpenNoteSpot,
  onDeleteNote,
  onUpdateNoteMeta,
  onNavigate,
}: NotebookPageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeType, setActiveType] = useState<StickyNoteType | 'all'>('all');
  const [activeCollection, setActiveCollection] = useState<string>('all');
  const [copied, setCopied] = useState(false);

  const collections = useMemo(() => {
    const set = new Set<string>();
    for (const note of notes) {
      if (note.collection?.trim()) {
        set.add(note.collection.trim());
      }
    }
    return [...set].sort();
  }, [notes]);

  const groups = useMemo(
    () =>
      filterAndGroupNotes(
        notes,
        searchQuery,
        activeType,
        activeCollection === 'all' ? 'all' : activeCollection,
      ),
    [notes, searchQuery, activeType, activeCollection],
  );

  const filteredNotes = useMemo(
    () => groups.flatMap((group) => group.notes),
    [groups],
  );

  const handleCopyMarkdown = async () => {
    const exportTarget = filteredNotes.length > 0 ? filteredNotes : notes;
    if (exportTarget.length === 0) return;
    const origin = typeof window !== 'undefined' ? window.location.origin : undefined;
    const markdown = formatNotesAsMarkdown(exportTarget, origin);
    const ok = await copyTextWithFallback(markdown);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleDownloadJson = () => {
    const exportTarget = filteredNotes.length > 0 ? filteredNotes : notes;
    if (exportTarget.length === 0) return;
    downloadBlob('folio-notebook.json', 'application/json', formatNotesAsJson(exportTarget));
  };

  const handleDownloadMarkdown = () => {
    const exportTarget = filteredNotes.length > 0 ? filteredNotes : notes;
    if (exportTarget.length === 0) return;
    const origin = typeof window !== 'undefined' ? window.location.origin : undefined;
    downloadBlob(
      'folio-notebook.md',
      'text/markdown',
      formatNotesAsMarkdown(exportTarget, origin),
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--cream)] text-[var(--ink)]">
      <header className="mx-auto flex w-full max-w-4xl flex-wrap items-center justify-between gap-3 px-6 pt-7 pb-4 sm:px-10 sm:pt-9">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 rounded-md focus-visible:outline-2 focus-visible:outline-[var(--orange)] cursor-pointer"
          >
            <FolioLogoMark size={22} />
            <span className="ds-headline-sm text-[22px]">Folio</span>
          </button>
          <PillButton onClick={onBack} className="min-h-[36px] px-3 text-[12px]">
            <ArrowLeft aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={2} />
            <span>Back</span>
          </PillButton>
        </div>

        <div className="flex flex-wrap items-center gap-2">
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

          <PillButton
            onClick={handleDownloadMarkdown}
            disabled={notes.length === 0}
            className={notes.length === 0 ? 'opacity-50 cursor-not-allowed' : ''}
          >
            <Download aria-hidden="true" className="h-4 w-4" strokeWidth={2} />
            <span>.md</span>
          </PillButton>

          <PillButton
            onClick={handleDownloadJson}
            disabled={notes.length === 0}
            className={notes.length === 0 ? 'opacity-50 cursor-not-allowed' : ''}
          >
            <FileJson aria-hidden="true" className="h-4 w-4" strokeWidth={2} />
            <span>Export JSON</span>
          </PillButton>

          <ThemeToggle compact />
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-6 pt-6 pb-20 sm:px-10 sm:pt-10">
        <div className="mb-8 text-center">
          <span className="ds-eyebrow">Notebook 2.0 · Collections &amp; Exports</span>
          <Headline className="mt-2 text-center">Notebook</Headline>
        </div>

        {notes.length > 0 && (
          <section
            aria-label="Filter notes"
            className="mb-10 flex flex-col gap-4"
          >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="ds-search-shell w-full px-4 gap-2.5 sm:max-w-xs">
                <Search
                  aria-hidden="true"
                  className="h-4 w-4 shrink-0 text-[var(--ink)]"
                  strokeWidth={1.75}
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search notes, quotes, tags…"
                  aria-label="Search notes"
                  className="w-full min-w-0 bg-transparent font-['Archivo'] text-[13px] font-semibold leading-tight text-[var(--ink)] placeholder:text-[var(--ink-3)] focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear note search"
                    className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[var(--ink)] transition-colors hover:bg-[var(--orange)] hover:text-[#111111] cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--orange)]"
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
                  className={`inline-flex items-center gap-1.5 rounded-full border-2 border-[var(--ink)] px-3.5 py-1.5 font-['Archivo'] text-[12px] font-bold leading-none transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--orange)] ${
                    activeType === 'all'
                      ? 'bg-[var(--ink)] text-[var(--cream)]'
                      : 'bg-[var(--cream-2)] text-[var(--ink)] hover:bg-[var(--tan)]'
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
                      className={`inline-flex items-center gap-1.5 rounded-full border-2 border-[var(--ink)] px-3.5 py-1.5 font-['Archivo'] text-[12px] font-bold leading-none transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--orange)] ${
                        isSelected
                          ? 'bg-[var(--ink)] text-[var(--cream)]'
                          : 'bg-[var(--cream-2)] text-[var(--ink)] hover:bg-[var(--tan)]'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        style={{ backgroundColor: spec.dotColor }}
                        className="h-2.5 w-2.5 rounded-full border border-[var(--ink)]"
                      />
                      <span>{spec.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {collections.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="ds-mono flex items-center gap-1 text-[10px] uppercase tracking-[0.1em] text-[var(--ink-3)]">
                  <Folder className="h-3 w-3" aria-hidden="true" />
                  <span>Collections:</span>
                </span>
                <button
                  type="button"
                  onClick={() => setActiveCollection('all')}
                  className={`rounded-full border px-2.5 py-0.5 ds-mono text-[10.5px] font-semibold cursor-pointer ${
                    activeCollection === 'all'
                      ? 'border-[var(--ink)] bg-[var(--orange)] text-[#111111]'
                      : 'border-[var(--rule)] bg-[var(--cream-2)] text-[var(--ink-2)]'
                  }`}
                >
                  All
                </button>
                {collections.map((col) => (
                  <button
                    key={col}
                    type="button"
                    onClick={() => setActiveCollection(col)}
                    className={`rounded-full border px-2.5 py-0.5 ds-mono text-[10.5px] font-semibold cursor-pointer ${
                      activeCollection === col
                        ? 'border-[var(--ink)] bg-[var(--orange)] text-[#111111]'
                        : 'border-[var(--rule)] bg-[var(--cream-2)] text-[var(--ink-2)]'
                    }`}
                  >
                    {col}
                  </button>
                ))}
              </div>
            )}
          </section>
        )}

        {notes.length === 0 ? (
          <section className="py-16 text-center">
            <p className="ds-article-prose mx-auto text-[var(--ink-2)]">
              No notes pinned yet.
            </p>
            <p className="mt-2 font-['Archivo'] text-[14px] font-medium text-[var(--ink-3)]">
              Select any text inside an article to pin a sticky note.
            </p>
          </section>
        ) : groups.length === 0 ? (
          <section className="py-12 text-center">
            <p className="ds-article-prose mx-auto mb-5 text-[var(--ink-2)]">
              No matching notes.
            </p>
            <PillButton
              onClick={() => {
                setSearchQuery('');
                setActiveType('all');
                setActiveCollection('all');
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
                <div className="mb-5 flex items-baseline justify-between gap-4 border-b border-[var(--rule)] pb-3">
                  <h2
                    id={`notebook-group-${group.articleTitle}`}
                    className="ds-section-heading"
                  >
                    {group.articleTitle}
                  </h2>
                  <span className="ds-mono text-[11px] font-bold text-[var(--ink-3)] tabular-nums">
                    {group.notes.length} {group.notes.length === 1 ? 'note' : 'notes'}
                  </span>
                </div>

                <ul className="space-y-4">
                  {group.notes.map((note) => {
                    const typeSpec =
                      STICKY_NOTE_TYPES.find((t) => t.id === note.type) ??
                      STICKY_NOTE_TYPES[0];
                    const spotHref = buildArticleHref(note.searchTerm || group.searchTerm, {
                      noteId: note.id,
                    });

                    return (
                      <li
                        key={note.id}
                        className="rounded-2xl border-2 border-[var(--ink)] bg-[var(--cream-2)] p-5 shadow-[4px_4px_0_var(--orange)]"
                      >
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-2 font-['Archivo'] text-[12px] font-bold text-[var(--ink-2)]">
                              <span
                                aria-hidden="true"
                                style={{ backgroundColor: typeSpec.dotColor }}
                                className="h-3 w-3 rounded-full border border-[var(--ink)]"
                              />
                              <span>{typeSpec.label}</span>
                            </span>

                            {note.collection && (
                              <span className="rounded-full border border-[var(--rule)] bg-[var(--cream-3)] px-2 py-0.5 ds-mono text-[10px] font-semibold text-[var(--ink-2)]">
                                {note.collection}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-2">
                            {onUpdateNoteMeta && (
                              <input
                                type="text"
                                defaultValue={note.collection ?? ''}
                                placeholder="Add collection…"
                                aria-label={`Collection for note on ${group.articleTitle}`}
                                onBlur={(e) =>
                                  onUpdateNoteMeta(note.id, {
                                    collection: e.target.value.trim() || undefined,
                                  })
                                }
                                className="w-28 rounded-full border border-[var(--rule)] bg-[var(--cream-3)] px-2.5 py-0.5 ds-mono text-[10px] text-[var(--ink)] placeholder:text-[var(--ink-3)] focus:outline-none focus:border-[var(--ink)]"
                              />
                            )}
                            <button
                              type="button"
                              onClick={() => onDeleteNote(note.id)}
                              aria-label={`Delete note from ${group.articleTitle}`}
                              className="inline-flex h-6 w-6 items-center justify-center rounded-full text-[var(--ink-2)] transition-colors hover:bg-[var(--tan)] hover:text-[var(--ink)] cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--orange)]"
                            >
                              <X aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={2.2} />
                            </button>
                          </div>
                        </div>

                        <blockquote className="mb-3 border-b border-[var(--rule-2)] pb-3 font-['Newsreader'] text-[16px] italic leading-[1.5] text-[var(--ink-2)]">
                          &ldquo;{note.quote}&rdquo;
                        </blockquote>

                        <p className="mb-4 whitespace-pre-wrap font-['Newsreader'] text-[16px] leading-[1.6] text-[var(--ink)]">
                          {note.body.trim() || (
                            <span className="italic text-[var(--ink-3)]">No note text yet.</span>
                          )}
                        </p>

                        <a
                          href={spotHref}
                          onClick={(event) => {
                            event.preventDefault();
                            onOpenNoteSpot(note.searchTerm || group.searchTerm, note.id);
                          }}
                          className="inline-flex items-center gap-1 font-['Archivo'] text-[12.5px] font-bold text-[var(--ink)] underline decoration-[var(--orange)] decoration-2 underline-offset-4 transition-colors hover:text-[var(--orange)] focus-visible:outline-2 focus-visible:outline-[var(--orange)]"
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

        <p className="mt-14 text-center font-['Archivo'] text-[12px] font-semibold text-[var(--ink-3)]">
          Notes are saved in this browser. Use Copy as Markdown or Export JSON to keep a backup.
        </p>
      </main>

      <Colophon onNavigate={onNavigate} />
    </div>
  );
}
