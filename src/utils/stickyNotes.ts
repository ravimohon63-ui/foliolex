import type { ArticleBlock } from './wikipediaParser.ts';

export type StickyNoteType = 'important' | 'question' | 'idea';

export interface StickyNote {
  id: string;
  articleTitle: string;
  articleUrl: string;
  searchTerm: string;
  quote: string;
  paragraphIndex: number;
  paragraphText: string;
  startOffset: number;
  endOffset: number;
  body: string;
  type: StickyNoteType;
  tiltDeg: number;
  tags?: string[];
  collection?: string;
  createdAt: number;
  updatedAt: number;
}

export interface StickyNoteTypeSpec {
  id: StickyNoteType;
  label: string;
  dotColor: string;
}

export const STICKY_NOTE_TYPES: readonly StickyNoteTypeSpec[] = [
  { id: 'important', label: 'Important', dotColor: '#F4A04A' },
  { id: 'question', label: 'Question', dotColor: '#D9CBB0' },
  { id: 'idea', label: 'Idea', dotColor: '#EFE4D0' },
] as const;

export const STICKY_NOTES_STORAGE_KEY = 'folio:sticky-notes:v1';

export function isValidStickyNoteType(value: unknown): value is StickyNoteType {
  return value === 'important' || value === 'question' || value === 'idea';
}

export function generateNoteTiltDeg(seed?: number): number {
  const randomUnit =
    typeof seed === 'number' && Number.isFinite(seed)
      ? Math.abs(Math.sin(seed * 9301 + 49297) % 1)
      : Math.random();
  const magnitude = 0.5 + randomUnit * 1.5;
  const sign = Math.round(randomUnit * 100) % 2 === 0 ? 1 : -1;
  return Math.round(sign * magnitude * 10) / 10;
}

export function sanitizeStickyNotes(raw: unknown): StickyNote[] {
  if (!Array.isArray(raw)) {
    return [];
  }

  const valid: StickyNote[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') {
      continue;
    }
    const r = item as Partial<StickyNote>;
    if (
      typeof r.id !== 'string' ||
      !r.id.trim() ||
      typeof r.articleTitle !== 'string' ||
      !r.articleTitle.trim() ||
      typeof r.quote !== 'string' ||
      !r.quote.trim()
    ) {
      continue;
    }

    const paragraphIndex =
      typeof r.paragraphIndex === 'number' && Number.isFinite(r.paragraphIndex)
        ? Math.max(0, Math.floor(r.paragraphIndex))
        : 0;
    const startOffset =
      typeof r.startOffset === 'number' && Number.isFinite(r.startOffset)
        ? Math.max(0, Math.floor(r.startOffset))
        : 0;
    const endOffset =
      typeof r.endOffset === 'number' && Number.isFinite(r.endOffset)
        ? Math.max(startOffset, Math.floor(r.endOffset))
        : startOffset + r.quote.length;

    const tiltDeg =
      typeof r.tiltDeg === 'number' && Number.isFinite(r.tiltDeg)
        ? Math.min(Math.max(r.tiltDeg, -2), 2)
        : generateNoteTiltDeg();

    const tags = Array.isArray(r.tags)
      ? r.tags
          .filter((t): t is string => typeof t === 'string' && Boolean(t.trim()))
          .map((t) => t.trim())
      : undefined;

    valid.push({
      id: r.id.trim(),
      articleTitle: r.articleTitle.trim(),
      articleUrl:
        typeof r.articleUrl === 'string' && r.articleUrl.trim()
          ? r.articleUrl.trim()
          : '',
      searchTerm:
        typeof r.searchTerm === 'string' && r.searchTerm.trim()
          ? r.searchTerm.trim()
          : r.articleTitle.trim(),
      quote: r.quote.trim(),
      paragraphIndex,
      paragraphText: typeof r.paragraphText === 'string' ? r.paragraphText : '',
      startOffset,
      endOffset,
      body: typeof r.body === 'string' ? r.body : '',
      type: isValidStickyNoteType(r.type) ? r.type : 'important',
      tiltDeg,
      ...(tags && tags.length > 0 ? { tags } : {}),
      ...(typeof r.collection === 'string' && r.collection.trim()
        ? { collection: r.collection.trim() }
        : {}),
      createdAt:
        typeof r.createdAt === 'number' && Number.isFinite(r.createdAt)
          ? r.createdAt
          : Date.now(),
      updatedAt:
        typeof r.updatedAt === 'number' && Number.isFinite(r.updatedAt)
          ? r.updatedAt
          : Date.now(),
    });
  }

  return valid;
}

export function readStickyNotesFromStorage(storage?: Pick<Storage, 'getItem'>): StickyNote[] {
  const target =
    storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!target) {
    return [];
  }
  try {
    const raw = target.getItem(STICKY_NOTES_STORAGE_KEY);
    if (!raw) {
      return [];
    }
    return sanitizeStickyNotes(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function writeStickyNotesToStorage(
  notes: readonly StickyNote[],
  storage?: Pick<Storage, 'setItem'>,
): void {
  const target =
    storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!target) {
    return;
  }
  try {
    target.setItem(STICKY_NOTES_STORAGE_KEY, JSON.stringify(notes));
  } catch {
    // Ignore storage quota restrictions
  }
}

export function getParagraphPlainText(block: ArticleBlock): string {
  if (block.sentences && block.sentences.length > 0) {
    return block.sentences.map((s) => s.text).join(' ');
  }
  return block.text;
}

export interface ParagraphHighlightRange {
  noteId: string;
  start: number;
  end: number;
}

export function resolveParagraphHighlightRanges(
  paragraphText: string,
  paragraphIndex: number,
  articleNotes: readonly StickyNote[],
): ParagraphHighlightRange[] {
  if (!paragraphText || articleNotes.length === 0) {
    return [];
  }

  const ranges: ParagraphHighlightRange[] = [];

  for (const note of articleNotes) {
    const quote = note.quote.trim();
    if (!quote) {
      continue;
    }

    if (
      note.paragraphIndex === paragraphIndex &&
      note.startOffset >= 0 &&
      note.endOffset <= paragraphText.length &&
      paragraphText.slice(note.startOffset, note.endOffset) === quote
    ) {
      ranges.push({
        noteId: note.id,
        start: note.startOffset,
        end: note.endOffset,
      });
      continue;
    }

    const sameParagraphText =
      note.paragraphText &&
      (paragraphText === note.paragraphText ||
        paragraphText.startsWith(note.paragraphText.slice(0, 60)) ||
        note.paragraphText.startsWith(paragraphText.slice(0, 60)));

    if (note.paragraphIndex === paragraphIndex || sameParagraphText) {
      const idx = paragraphText.indexOf(quote);
      if (idx !== -1) {
        ranges.push({
          noteId: note.id,
          start: idx,
          end: idx + quote.length,
        });
      }
    }
  }

  return ranges.sort((a, b) => a.start - b.start || a.end - b.end);
}

export interface TextHighlightSegment {
  text: string;
  noteId?: string;
}

export function splitSentenceWithNoteHighlights(
  sentenceText: string,
  sentenceStartOffset: number,
  paragraphRanges: readonly ParagraphHighlightRange[],
): TextHighlightSegment[] {
  if (!sentenceText || paragraphRanges.length === 0) {
    return [{ text: sentenceText }];
  }

  const sentenceEndOffset = sentenceStartOffset + sentenceText.length;
  const relevant: Array<{ start: number; end: number; noteId: string }> = [];

  for (const range of paragraphRanges) {
    const overlapStart = Math.max(sentenceStartOffset, range.start);
    const overlapEnd = Math.min(sentenceEndOffset, range.end);
    if (overlapEnd > overlapStart) {
      relevant.push({
        start: overlapStart - sentenceStartOffset,
        end: overlapEnd - sentenceStartOffset,
        noteId: range.noteId,
      });
    }
  }

  if (relevant.length === 0) {
    return [{ text: sentenceText }];
  }

  relevant.sort((a, b) => a.start - b.start || a.end - b.end);

  const segments: TextHighlightSegment[] = [];
  let cursor = 0;

  for (const span of relevant) {
    const clampedStart = Math.max(span.start, cursor);
    if (clampedStart > cursor) {
      segments.push({ text: sentenceText.slice(cursor, clampedStart) });
    }
    if (span.end > clampedStart) {
      segments.push({
        text: sentenceText.slice(clampedStart, span.end),
        noteId: span.noteId,
      });
      cursor = span.end;
    }
  }

  if (cursor < sentenceText.length) {
    segments.push({ text: sentenceText.slice(cursor) });
  }

  return segments;
}

export interface MarginNoteInput {
  id: string;
  targetTop: number;
  height: number;
}

export function computeNonOverlappingNotePositions(
  items: readonly MarginNoteInput[],
  minGap = 14,
): Record<string, number> {
  if (items.length === 0) {
    return {};
  }

  const sorted = [...items].sort((a, b) => a.targetTop - b.targetTop);
  const positions: Record<string, number> = {};
  let nextMinTop = 0;

  for (const item of sorted) {
    const top = Math.max(0, Math.round(Math.max(item.targetTop, nextMinTop)));
    positions[item.id] = top;
    nextMinTop = top + Math.max(item.height, 120) + minGap;
  }

  return positions;
}

export interface NotebookGroup {
  articleTitle: string;
  searchTerm: string;
  notes: StickyNote[];
}

export function filterAndGroupNotes(
  notes: readonly StickyNote[],
  searchQuery: string,
  activeType: StickyNoteType | 'all',
  activeCollection = 'all',
): NotebookGroup[] {
  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filtered = notes.filter((note) => {
    if (activeType !== 'all' && note.type !== activeType) {
      return false;
    }
    if (activeCollection !== 'all') {
      if ((note.collection || 'General') !== activeCollection) {
        return false;
      }
    }
    if (!normalizedQuery) {
      return true;
    }
    return (
      note.articleTitle.toLowerCase().includes(normalizedQuery) ||
      note.quote.toLowerCase().includes(normalizedQuery) ||
      note.body.toLowerCase().includes(normalizedQuery) ||
      (note.tags ?? []).some((t) => t.toLowerCase().includes(normalizedQuery)) ||
      (note.collection ?? '').toLowerCase().includes(normalizedQuery)
    );
  });

  const groupsByKey = new Map<string, NotebookGroup>();
  for (const note of [...filtered].sort((a, b) => b.updatedAt - a.updatedAt)) {
    const key = note.articleTitle.toLowerCase();
    let group = groupsByKey.get(key);
    if (!group) {
      group = {
        articleTitle: note.articleTitle,
        searchTerm: note.searchTerm || note.articleTitle,
        notes: [],
      };
      groupsByKey.set(key, group);
    }
    group.notes.push(note);
  }

  return Array.from(groupsByKey.values());
}

export function buildArticleNoteHref(
  searchTerm: string,
  noteId?: string,
  origin?: string,
): string {
  const params = new URLSearchParams({ q: searchTerm.trim() });
  if (noteId) {
    params.set('note', noteId);
  }
  const path = `/?${params.toString()}`;
  return origin ? `${origin.replace(/\/$/, '')}${path}` : path;
}

export function formatNotesAsMarkdown(
  notes: readonly StickyNote[],
  origin?: string,
): string {
  if (notes.length === 0) {
    return '';
  }

  const blocks: string[] = [];
  for (const note of notes) {
    const articleLink =
      note.articleUrl ||
      buildArticleNoteHref(note.searchTerm || note.articleTitle, note.id, origin);
    const quoteLines = note.quote
      .split('\n')
      .map((line) => `> ${line.trim()}`)
      .join('\n');
    const noteText = note.body.trim() || '*(No note text)*';
    const metaLine =
      note.collection || (note.tags && note.tags.length > 0)
        ? `\n\n_Collection: ${note.collection || 'General'}${
            note.tags && note.tags.length > 0 ? ` · Tags: ${note.tags.join(', ')}` : ''
          }_`
        : '';

    blocks.push(
      `## ${note.articleTitle}\n\n${quoteLines}\n\n${noteText}${metaLine}\n\n[Read article](${articleLink})`,
    );
  }

  return blocks.join('\n\n---\n\n');
}

export function formatNotesAsJson(notes: readonly StickyNote[]): string {
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      product: 'Folio Notebook 2.0',
      count: notes.length,
      notes,
    },
    null,
    2,
  );
}

export interface ParsedAppRoute {
  view: 'home' | 'article' | 'notebook';
  searchTerm: string;
  focusedNoteId: string;
}

export function parseAppRoute(search: string): ParsedAppRoute {
  const params = new URLSearchParams(search);
  const viewParam = params.get('view');
  const q = (params.get('q') ?? '').trim();
  const note = (params.get('note') ?? '').trim();

  if (viewParam === 'notebook') {
    return { view: 'notebook', searchTerm: '', focusedNoteId: '' };
  }
  if (q) {
    return { view: 'article', searchTerm: q, focusedNoteId: note };
  }
  return { view: 'home', searchTerm: '', focusedNoteId: '' };
}
