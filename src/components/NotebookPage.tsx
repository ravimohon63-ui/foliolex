import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ArrowUpRight,
  Check,
  Copy,
  Download,
  FileJson,
  Folder,
  GripVertical,
  Printer,
  Search,
  X,
} from 'lucide-react';
import { m } from 'motion/react';
import { MOTION_SPRINGS, useMotionOk } from '../motion';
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
import { PillButton } from './ds/PillButton';
import { PressJamIllustration } from './ds/PressJamIllustration';
import { RevealSection } from './ds/RevealSection';
import { ThemeToggle } from './ds/ThemeToggle';

interface NotebookPageProps {
  notes: readonly StickyNote[];
  onBack: () => void;
  onOpenNoteSpot: (searchTerm: string, noteId: string) => void;
  onDeleteNote: (noteId: string) => void;
  onUpdateNoteMeta?: (noteId: string, patch: { collection?: string; tags?: string[] }) => void;
  onNavigate: (href: string) => void;
}

const NOTE_ORDER_STORAGE_KEY = 'folio:note-order:v1';

function readSavedNoteOrder(): string[] {
  try {
    const raw = window.localStorage.getItem(NOTE_ORDER_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function writeSavedNoteOrder(order: string[]): void {
  try {
    window.localStorage.setItem(NOTE_ORDER_STORAGE_KEY, JSON.stringify(order));
  } catch {
    // Ignore storage error
  }
}

function highlightMatch(text: string, query: string): React.ReactNode {
  const clean = query.trim();
  if (!clean) return text;
  const escaped = clean.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const parts = text.split(new RegExp(`(${escaped})`, 'gi'));
  if (parts.length <= 1) return text;
  const lowerClean = clean.toLowerCase();
  return parts.map((part, idx) =>
    part.toLowerCase() === lowerClean ? (
      <mark key={idx} className="bg-[var(--plate)] text-[var(--on-plate)] px-0.5 font-semibold">
        {part}
      </mark>
    ) : (
      part
    ),
  );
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
  const motionOk = useMotionOk();
  const [searchQuery, setSearchQuery] = useState('');
  const [activeType, setActiveType] = useState<StickyNoteType | 'all'>('all');
  const [activeCollection, setActiveCollection] = useState<string>('all');
  const [copied, setCopied] = useState(false);
  const [noteOrder, setNoteOrder] = useState<string[]>(() => readSavedNoteOrder());
  const [draggedId, setDraggedId] = useState<string | null>(null);

  const collections = useMemo(() => {
    const set = new Set<string>();
    for (const note of notes) {
      if (note.collection?.trim()) {
        set.add(note.collection.trim());
      }
    }
    return [...set].sort();
  }, [notes]);

  const rawGroups = useMemo(
    () =>
      filterAndGroupNotes(
        notes,
        searchQuery,
        activeType,
        activeCollection === 'all' ? 'all' : activeCollection,
      ),
    [notes, searchQuery, activeType, activeCollection],
  );

  // Apply custom per-note visual order from folio:note-order:v1 without modifying note objects
  const groups = useMemo(() => {
    const rank = new Map(noteOrder.map((id, idx) => [id, idx]));
    return rawGroups.map((group) => {
      const sortedNotes = [...group.notes].sort((a, b) => {
        const ra = rank.get(a.id);
        const rb = rank.get(b.id);
        if (ra !== undefined && rb !== undefined) return ra - rb;
        if (ra !== undefined) return -1;
        if (rb !== undefined) return 1;
        return 0;
      });
      return { ...group, notes: sortedNotes };
    });
  }, [rawGroups, noteOrder]);

  const moveNoteRelative = (sourceId: string, targetId: string) => {
    if (sourceId === targetId) return;
    const allIds = groups.flatMap((g) => g.notes.map((n) => n.id));
    const merged = Array.from(new Set([...noteOrder.filter((id) => allIds.includes(id)), ...allIds]));
    const fromIdx = merged.indexOf(sourceId);
    const toIdx = merged.indexOf(targetId);
    if (fromIdx === -1 || toIdx === -1) return;
    const next = [...merged];
    const [item] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, item);
    setNoteOrder(next);
    writeSavedNoteOrder(next);
  };

  const stepNoteOrder = (groupNotes: readonly StickyNote[], id: string, dir: -1 | 1) => {
    const idx = groupNotes.findIndex((n) => n.id === id);
    const target = groupNotes[idx + dir];
    if (target) {
      moveNoteRelative(id, target.id);
    }
  };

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
    <div className="min-h-screen flex flex-col bg-[var(--paper)] text-[var(--ink)]">
      <header className="no-print mx-auto flex w-full max-w-[1280px] flex-wrap items-center justify-between gap-4 border-b border-[var(--rule)] px-4 py-4 sm:px-8">
        <div className="flex items-center gap-6">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2.5 cursor-pointer"
          >
            <FolioLogoMark size={20} />
            <span className="ds-headline-sm text-[20px]">Folio</span>
          </button>
          <button type="button" onClick={onBack} className="ds-nav-link">
            <ArrowLeft aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>Home</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <PillButton
            size="sm"
            onClick={() => void handleCopyMarkdown()}
            disabled={notes.length === 0}
          >
            {copied ? (
              <Check aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={2} />
            ) : (
              <Copy aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={1.75} />
            )}
            <span>{copied ? 'Copied' : 'Copy as Markdown'}</span>
          </PillButton>

          <PillButton
            size="sm"
            onClick={handleDownloadMarkdown}
            disabled={notes.length === 0}
          >
            <Download aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>.md</span>
          </PillButton>

          <PillButton
            size="sm"
            onClick={handleDownloadJson}
            disabled={notes.length === 0}
          >
            <FileJson aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>Export JSON</span>
          </PillButton>

          <PillButton
            size="sm"
            onClick={() => window.print()}
            disabled={notes.length === 0}
          >
            <Printer aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>Print</span>
          </PillButton>

          <ThemeToggle compact />
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1160px] flex-1 px-4 pt-8 pb-16 sm:px-8 sm:pt-10 sm:pb-20">
        <div className="mb-8 border-b-2 border-[var(--ink)] pb-6">
          <span className="ds-eyebrow">Proofreader’s Desk · Collections &amp; Exports</span>
          <div className="relative mt-2 select-none">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-0 left-0 ds-headline ds-overprint-plate text-[clamp(48px,9vw,118px)] leading-[0.88] tracking-[-0.03em]"
              style={{ transform: 'translate3d(4px, 4px, 0)' }}
            >
              Notebook
            </span>
            <h1 className="relative z-[1] ds-headline text-[clamp(48px,9vw,118px)] leading-[0.88] tracking-[-0.03em]">
              Notebook
            </h1>
          </div>
        </div>

        {notes.length > 0 && (
          <section aria-label="Filter notes" className="no-print mb-10 flex flex-col gap-4">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="ds-search-shell w-full px-4 gap-2 sm:max-w-xs">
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
                  className="w-full min-w-0 bg-transparent ds-ui text-[13px] font-medium leading-tight text-[var(--ink)] placeholder:text-[var(--ink-3)] focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear note search"
                    className="inline-flex h-6 w-6 shrink-0 items-center justify-center text-[var(--ink)] hover:bg-[var(--plate)] hover:text-[var(--on-plate)] cursor-pointer"
                  >
                    <X aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={1.75} />
                  </button>
                )}
              </div>

              {/* Ledger-style type tabs */}
              <div
                role="tablist"
                aria-label="Filter by note type"
                className="flex flex-wrap items-end gap-1 border-b border-[var(--rule)] pb-0"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeType === 'all'}
                  onClick={() => setActiveType('all')}
                  className={`border-x border-t px-3 py-1.5 ds-mono text-[10.5px] font-bold uppercase tracking-[0.08em] cursor-pointer ${
                    activeType === 'all'
                      ? 'border-[var(--ink)] bg-[var(--ink)] text-[var(--paper)]'
                      : 'border-[var(--rule)] bg-[var(--paper-2)] text-[var(--ink-2)] hover:text-[var(--ink)]'
                  }`}
                >
                  All ({notes.length})
                </button>

                {STICKY_NOTE_TYPES.map((spec) => {
                  const isSelected = activeType === spec.id;
                  return (
                    <button
                      key={spec.id}
                      type="button"
                      role="tab"
                      aria-selected={isSelected}
                      onClick={() =>
                        setActiveType((prev) => (prev === spec.id ? 'all' : spec.id))
                      }
                      className={`inline-flex items-center gap-2 border-x border-t px-3 py-1.5 ds-mono text-[10.5px] font-bold uppercase tracking-[0.08em] cursor-pointer ${
                        isSelected
                          ? 'border-[var(--ink)] bg-[var(--ink)] text-[var(--paper)]'
                          : 'border-[var(--rule)] bg-[var(--paper-2)] text-[var(--ink-2)] hover:text-[var(--ink)]'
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
                <span className="ds-mono flex items-center gap-2 text-[11px] uppercase tracking-[0.1em] text-[var(--ink-3)]">
                  <Folder className="h-3.5 w-3.5" aria-hidden="true" strokeWidth={1.75} />
                  <span>Collections:</span>
                </span>
                <button
                  type="button"
                  data-active={activeCollection === 'all'}
                  onClick={() => setActiveCollection('all')}
                  className="ds-pill-sm"
                >
                  All
                </button>
                {collections.map((col) => (
                  <button
                    key={col}
                    type="button"
                    data-active={activeCollection === col}
                    onClick={() => setActiveCollection(col)}
                    className="ds-pill-sm"
                  >
                    {col}
                  </button>
                ))}
              </div>
            )}
          </section>
        )}

        {notes.length === 0 ? (
          <section className="mx-auto max-w-md border-[1.5px] border-dashed border-[var(--ink)] bg-[var(--paper-2)] p-8 text-center">
            <PressJamIllustration kind="tray" className="mb-4" />
            <p className="ds-eyebrow mb-2">Empty composing tray</p>
            <p className="ds-serif text-[18px] text-[var(--ink)]">
              No notes pinned yet.
            </p>
            <p className="mt-2 ds-ui text-[13.5px] text-[var(--ink-3)]">
              Select any text inside an article and tap &ldquo;Pin a note&rdquo; to save it to your local proof desk.
            </p>
          </section>
        ) : groups.length === 0 ? (
          <section className="py-12 text-center">
            <p className="ds-article-prose mx-auto mb-6 text-[var(--ink-2)]">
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
          <div className="space-y-12 border-[1.5px] border-[var(--plate)] bg-[var(--paper-2)]/40 p-4 sm:p-8">
            {groups.map((group) => (
              <RevealSection
                key={group.articleTitle}
                aria-labelledby={`notebook-group-${group.articleTitle}`}
              >
                <div className="mb-6 flex items-baseline justify-between gap-4 border-b border-[var(--rule)] pb-3">
                  <h2
                    id={`notebook-group-${group.articleTitle}`}
                    className="ds-section-heading"
                  >
                    {group.articleTitle}
                  </h2>
                  <span className="ds-mono text-[11px] font-bold text-[var(--ink-3)] tabular-nums shrink-0">
                    {group.notes.length} {group.notes.length === 1 ? 'slip' : 'slips'}
                  </span>
                </div>

                <ul className="space-y-4">
                  {group.notes.map((note, nIdx) => {
                    const typeSpec =
                      STICKY_NOTE_TYPES.find((t) => t.id === note.type) ??
                      STICKY_NOTE_TYPES[0];
                    const spotHref = buildArticleHref(note.searchTerm || group.searchTerm, {
                      noteId: note.id,
                    });

                    const tilt = motionOk ? (nIdx % 2 === 0 ? -0.55 : 0.55) : 0;
                    return (
                      <m.li
                        key={note.id}
                        draggable
                        onDragStart={() => setDraggedId(note.id)}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={() => {
                          if (draggedId) moveNoteRelative(draggedId, note.id);
                          setDraggedId(null);
                        }}
                        onDragEnd={() => setDraggedId(null)}
                        animate={{ rotate: draggedId === note.id ? 0 : tilt }}
                        whileHover={motionOk ? { rotate: 0, y: -3 } : undefined}
                        transition={motionOk ? MOTION_SPRINGS.snap : { duration: 0 }}
                        className={`ds-card-riso p-5 sm:p-6 transition-opacity ${
                          draggedId === note.id ? 'opacity-60' : ''
                        }`}
                      >
                        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-2 ds-mono text-[11px] font-bold uppercase tracking-[0.06em] text-[var(--ink-2)]">
                              <GripVertical
                                className="no-print h-3.5 w-3.5 text-[var(--ink-3)] cursor-grab"
                                aria-hidden="true"
                              />
                              <span
                                aria-hidden="true"
                                style={{ backgroundColor: typeSpec.dotColor }}
                                className="h-3 w-3 rounded-full border border-[var(--ink)]"
                              />
                              <span>{typeSpec.label}</span>
                            </span>

                            {note.collection && (
                              <span className="border border-[var(--ink)] bg-[var(--paper-3)] px-2 py-0.5 ds-mono text-[10.5px] font-semibold text-[var(--ink-2)]">
                                {note.collection}
                              </span>
                            )}
                          </div>

                          <div className="no-print flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={nIdx === 0}
                              onClick={() => stepNoteOrder(group.notes, note.id, -1)}
                              aria-label="Move note up"
                              className="inline-flex h-7 w-7 items-center justify-center border border-[var(--rule)] text-[var(--ink-2)] hover:border-[var(--ink)] disabled:opacity-35 cursor-pointer"
                            >
                              <ArrowUp className="h-3 w-3" aria-hidden="true" strokeWidth={1.75} />
                            </button>
                            <button
                              type="button"
                              disabled={nIdx === group.notes.length - 1}
                              onClick={() => stepNoteOrder(group.notes, note.id, 1)}
                              aria-label="Move note down"
                              className="inline-flex h-7 w-7 items-center justify-center border border-[var(--rule)] text-[var(--ink-2)] hover:border-[var(--ink)] disabled:opacity-35 cursor-pointer"
                            >
                              <ArrowDown className="h-3 w-3" aria-hidden="true" strokeWidth={1.75} />
                            </button>

                            {onUpdateNoteMeta && (
                              <input
                                type="text"
                                defaultValue={note.collection ?? ''}
                                placeholder="Collection…"
                                aria-label={`Collection for note on ${group.articleTitle}`}
                                onBlur={(e) =>
                                  onUpdateNoteMeta(note.id, {
                                    collection: e.target.value.trim() || undefined,
                                  })
                                }
                                className="w-28 border border-[var(--rule)] bg-[var(--paper-3)] px-2.5 py-1 ds-mono text-[11px] text-[var(--ink)] placeholder:text-[var(--ink-3)]"
                              />
                            )}
                            <button
                              type="button"
                              onClick={() => onDeleteNote(note.id)}
                              aria-label={`Delete note from ${group.articleTitle}`}
                              className="inline-flex h-7 w-7 items-center justify-center border border-[var(--rule)] text-[var(--ink-2)] hover:border-[var(--ink)] hover:bg-[var(--tan)] cursor-pointer"
                            >
                              <X aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={1.75} />
                            </button>
                          </div>
                        </div>

                        <blockquote className="mb-4 border-b border-[var(--rule-2)] pb-4 ds-serif text-[16px] italic leading-[1.5] text-[var(--ink-2)]">
                          &ldquo;{highlightMatch(note.quote, searchQuery)}&rdquo;
                        </blockquote>

                        <p className="mb-4 whitespace-pre-wrap ds-serif text-[16px] leading-[1.6] text-[var(--ink)]">
                          {note.body.trim() ? (
                            highlightMatch(note.body, searchQuery)
                          ) : (
                            <span className="italic text-[var(--ink-3)]">No note text yet.</span>
                          )}
                        </p>

                        <a
                          href={spotHref}
                          onClick={(event) => {
                            event.preventDefault();
                            onOpenNoteSpot(note.searchTerm || group.searchTerm, note.id);
                          }}
                          className="no-print inline-flex items-center gap-2 ds-ui text-[13px] font-semibold text-[var(--ink)] underline decoration-[var(--plate)] decoration-1.5 underline-offset-4 hover:text-[var(--plate-ink)]"
                        >
                          <span>Go to spot</span>
                          <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={1.75} />
                        </a>
                      </m.li>
                    );
                  })}
                </ul>
              </RevealSection>
            ))}
          </div>
        )}

        <p className="no-print mt-12 text-center ds-ui text-[12px] font-medium text-[var(--ink-3)]">
          Notes are saved in this browser. Use Copy as Markdown to keep a backup.
        </p>
      </main>

      <Colophon onNavigate={onNavigate} />
    </div>
  );
}
