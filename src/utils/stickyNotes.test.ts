import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildArticleNoteHref,
  computeNonOverlappingNotePositions,
  filterAndGroupNotes,
  formatNotesAsMarkdown,
  parseAppRoute,
  readStickyNotesFromStorage,
  resolveParagraphHighlightRanges,
  splitSentenceWithNoteHighlights,
  writeStickyNotesToStorage,
  type StickyNote,
} from './stickyNotes.ts';

function makeSampleNote(overrides: Partial<StickyNote> = {}): StickyNote {
  return {
    id: 'note-1',
    articleTitle: 'Origami',
    articleUrl: 'https://en.wikipedia.org/wiki/Origami',
    searchTerm: 'Origami',
    quote: 'art and technique of folding paper',
    paragraphIndex: 0,
    paragraphText: 'Origami is the art and technique of folding paper.',
    startOffset: 15,
    endOffset: 49,
    body: 'Key definition',
    type: 'important',
    tiltDeg: -1.2,
    createdAt: 1000,
    updatedAt: 2000,
    ...overrides,
  };
}

test('readStickyNotesFromStorage and writeStickyNotesToStorage roundtrip cleanly and handle corrupt data', () => {
  const mem = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => {
      mem.set(k, v);
    },
  };

  const note = makeSampleNote();
  writeStickyNotesToStorage([note], mockStorage);
  const loaded = readStickyNotesFromStorage(mockStorage);
  assert.equal(loaded.length, 1);
  assert.equal(loaded[0].quote, note.quote);
  assert.equal(loaded[0].type, 'important');

  mem.set('folio:sticky-notes:v1', '{invalid-json');
  assert.deepEqual(readStickyNotesFromStorage(mockStorage), []);
});

test('resolveParagraphHighlightRanges and splitSentenceWithNoteHighlights slice inline highlights cleanly', () => {
  const paragraph = 'Origami is the art and technique of folding paper. It refers to folded forms.';
  const note = makeSampleNote({
    paragraphIndex: 0,
    paragraphText: paragraph,
    quote: 'technique of folding paper',
    startOffset: 23,
    endOffset: 49,
  });

  const ranges = resolveParagraphHighlightRanges(paragraph, 0, [note]);
  assert.equal(ranges.length, 1);
  assert.deepEqual(ranges[0], { noteId: 'note-1', start: 23, end: 49 });

  const s1 = 'Origami is the art and technique of folding paper.';
  const segments = splitSentenceWithNoteHighlights(s1, 0, ranges);
  assert.deepEqual(segments, [
    { text: 'Origami is the art and ' },
    { text: 'technique of folding paper', noteId: 'note-1' },
    { text: '.' },
  ]);
});

test('computeNonOverlappingNotePositions pushes overlapping notes downward while keeping vertical alignment', () => {
  const positions = computeNonOverlappingNotePositions(
    [
      { id: 'n1', targetTop: 100, height: 150 },
      { id: 'n2', targetTop: 120, height: 150 },
      { id: 'n3', targetTop: 600, height: 140 },
    ],
    14,
  );

  assert.equal(positions.n1, 100);
  assert.equal(positions.n2, 264);
  assert.equal(positions.n3, 600);
});

test('filterAndGroupNotes filters by type and query and groups by article', () => {
  const notes: StickyNote[] = [
    makeSampleNote({ id: 'n1', articleTitle: 'Origami', type: 'important', body: 'Fold rule', updatedAt: 100 }),
    makeSampleNote({ id: 'n2', articleTitle: 'Origami', type: 'question', quote: 'washi paper', body: 'How old?', updatedAt: 300 }),
    makeSampleNote({ id: 'n3', articleTitle: 'Paper', type: 'idea', quote: 'cellulose fibers', body: 'Compare with cotton', updatedAt: 200 }),
  ];

  const allGroups = filterAndGroupNotes(notes, '', 'all');
  assert.equal(allGroups.length, 2);
  assert.equal(allGroups[0].articleTitle, 'Origami');
  assert.equal(allGroups[0].notes.length, 2);

  const questionsOnly = filterAndGroupNotes(notes, '', 'question');
  assert.equal(questionsOnly.length, 1);
  assert.equal(questionsOnly[0].notes[0].id, 'n2');

  const queryMatched = filterAndGroupNotes(notes, 'cotton', 'all');
  assert.equal(queryMatched.length, 1);
  assert.equal(queryMatched[0].articleTitle, 'Paper');
});

test('formatNotesAsMarkdown includes article title, blockquote, note text, and link', () => {
  const note = makeSampleNote({
    articleTitle: 'Origami',
    articleUrl: 'https://en.wikipedia.org/wiki/Origami',
    quote: 'art and technique of folding paper',
    body: 'Remember this distinction.',
  });

  const md = formatNotesAsMarkdown([note]);
  assert.ok(md.includes('## Origami'));
  assert.ok(md.includes('> art and technique of folding paper'));
  assert.ok(md.includes('Remember this distinction.'));
  assert.ok(md.includes('[Read article](https://en.wikipedia.org/wiki/Origami)'));
});

test('parseAppRoute and buildArticleNoteHref parse and encode notebook and note query states', () => {
  assert.deepEqual(parseAppRoute('?view=notebook'), {
    view: 'notebook',
    searchTerm: '',
    focusedNoteId: '',
  });
  assert.deepEqual(parseAppRoute('?q=Origami&note=note-9'), {
    view: 'article',
    searchTerm: 'Origami',
    focusedNoteId: 'note-9',
  });
  assert.equal(buildArticleNoteHref('Origami', 'note-9'), '/?q=Origami&note=note-9');
});
