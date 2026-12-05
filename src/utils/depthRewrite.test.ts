import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ArticleDepthCache,
  DEPTH_LEVELS,
  buildDepthCacheKey,
  buildTitleDepthCacheKey,
  getDepthFillRatio,
  isValidDepthLevel,
  parseCachedDepthEntry,
  sanitizeRewrittenBlocks,
  serializeArticleForPrompt,
  splitBlocksIntoWordChunks,
} from './depthRewrite.ts';
import type { ArticleBlock } from './wikipediaParser.ts';

test('DEPTH_LEVELS lists Expert, Standard, Simple from fullest to shallowest', () => {
  assert.deepEqual(
    DEPTH_LEVELS.map((d) => d.label),
    ['Expert', 'Standard', 'Simple'],
  );
  assert.ok(getDepthFillRatio('expert') > getDepthFillRatio('standard'));
  assert.ok(getDepthFillRatio('standard') > getDepthFillRatio('simple'));
  assert.equal(isValidDepthLevel('simple'), true);
  assert.equal(isValidDepthLevel('standard'), true);
  assert.equal(isValidDepthLevel('expert'), true);
  assert.equal(isValidDepthLevel('advanced'), false);
});

test('serializeArticleForPrompt formats headings and paragraphs and respects maxChars', () => {
  const blocks: ArticleBlock[] = [
    { type: 'paragraph', text: 'Lead paragraph about optics.' },
    { type: 'heading', level: 2, text: 'History' },
    { type: 'paragraph', text: 'Ibn al-Haytham studied refraction in 1021.' },
    { type: 'paragraph', text: 'A much longer paragraph that should be cut off when maxChars is tiny.' },
  ];

  const full = serializeArticleForPrompt('Optics', blocks);
  assert.match(full, /^TITLE: Optics/);
  assert.match(full, /## History/);
  assert.match(full, /Ibn al-Haytham studied refraction in 1021\./);

  const bounded = serializeArticleForPrompt('Optics', blocks, 95);
  assert.match(bounded, /## History/);
  assert.ok(!bounded.includes('should be cut off'));
});

test('sanitizeRewrittenBlocks clamps heading levels, drops empty blocks, and prunes orphan headings', () => {
  const cleaned = sanitizeRewrittenBlocks({
    blocks: [
      { type: 'paragraph', level: 0, text: '  Clear opening sentence.  ' },
      { type: 'heading', level: 3, text: 'Orphan Heading' },
      { type: 'heading', level: 1, text: 'Valid Section' },
      { type: 'heading', level: 5, text: 'Deep Subsection' },
      { type: 'paragraph', level: 0, text: 'Section detail.' },
      { type: 'paragraph', level: 0, text: '   ' },
      { type: 'heading', level: 2, text: 'Trailing Empty' },
    ],
  });

  assert.deepEqual(cleaned, [
    { type: 'paragraph', text: 'Clear opening sentence.' },
    { type: 'heading', level: 2, text: 'Valid Section' },
    { type: 'heading', level: 4, text: 'Deep Subsection' },
    { type: 'paragraph', text: 'Section detail.' },
  ]);
});

test('ArticleDepthCache stores and retrieves versions independently per pageId and depth level', () => {
  const cache = new ArticleDepthCache();
  const simpleBlocks: ArticleBlock[] = [{ type: 'paragraph', text: 'Simple summary.' }];
  const expertBlocks: ArticleBlock[] = [{ type: 'paragraph', text: 'Technical treatise.' }];

  assert.equal(buildDepthCacheKey(42, 'simple'), '42:simple');
  assert.equal(cache.has(42, 'simple'), false);

  cache.set(42, 'simple', simpleBlocks);
  cache.set(42, 'expert', expertBlocks);

  assert.equal(cache.has(42, 'simple'), true);
  assert.equal(cache.has(42, 'standard'), false);
  assert.deepEqual(cache.get(42, 'simple'), simpleBlocks);
  assert.deepEqual(cache.get(42, 'expert'), expertBlocks);
  assert.equal(cache.get(99, 'simple'), undefined);
});

import { sanitizeDisagreements } from './depthRewrite.ts';

test('serializeArticleForPrompt includes inline reference IDs and sanitizeRewrittenBlocks preserves sentence receipts', () => {
  const blocks: ArticleBlock[] = [
    {
      type: 'paragraph',
      text: 'Fact one. Fact two.',
      sentences: [
        { text: 'Fact one.', refIds: ['cite_note-2'] },
        { text: 'Fact two.', refIds: [] },
      ],
    },
  ];
  const serialized = serializeArticleForPrompt('Topic', blocks);
  assert.match(serialized, /Fact one\. \[cite_note-2\]/);

  const sanitized = sanitizeRewrittenBlocks({
    blocks: [
      {
        type: 'paragraph',
        level: 0,
        text: 'Simple fact [cite_note-2].',
        sentences: [
          { text: 'Simple fact [cite_note-2].', refIds: ['cite_note-2', 'cite_note-2'] },
        ],
      },
    ],
  });
  assert.equal(sanitized[0].text, 'Simple fact.');
  assert.deepEqual(sanitized[0].sentences, [
    { text: 'Simple fact.', refIds: ['cite_note-2'] },
  ]);
});

test('sanitizeDisagreements filters malformed items and preserves valid conflict notes', () => {
  const conflicts = sanitizeDisagreements({
    conflicts: [
      { refIds: [], note: 'Missing refIds' },
      { refIds: ['cite_note-4'], note: '' },
      {
        refIds: ['cite_note-9', 'cite_note-12'],
        note: 'BBC program QI reported German origin while Edo-period sources show cranes earlier.',
        opposingSource: '[12]',
      },
    ],
  });

  assert.equal(conflicts.length, 1);
  assert.deepEqual(conflicts[0].refIds, ['cite_note-9', 'cite_note-12']);
  assert.equal(conflicts[0].opposingSource, '[12]');
});

test('splitBlocksIntoWordChunks splits at ~800 words and keeps headings attached to paragraphs', () => {
  const words = (count: number, word = 'paper') => Array.from({ length: count }, () => word).join(' ');
  const blocks: ArticleBlock[] = [
    { type: 'paragraph', text: words(450, 'intro') },
    { type: 'heading', level: 2, text: 'History Section' },
    { type: 'paragraph', text: words(450, 'history') },
    { type: 'paragraph', text: words(200, 'closing') },
  ];

  const chunks = splitBlocksIntoWordChunks(blocks, 800);
  assert.equal(chunks.length, 2);
  // First chunk should contain only intro, NOT trailing orphan History heading
  assert.equal(chunks[0].length, 1);
  assert.equal(chunks[0][0].type, 'paragraph');
  // Second chunk starts with the paired History Section heading
  assert.equal(chunks[1][0].type, 'heading');
  assert.equal(chunks[1][0].text, 'History Section');
});

test('buildTitleDepthCacheKey and parseCachedDepthEntry handle valid and corrupted entries', () => {
  assert.equal(
    buildTitleDepthCacheKey('  Origami ', 'simple'),
    'folio:depth:v1:origami:simple',
  );

  const validRaw = JSON.stringify({
    blocks: [{ type: 'paragraph', text: 'Rewritten opening.' }],
    chunksCompleted: 1,
    totalChunks: 3,
  });
  const parsed = parseCachedDepthEntry(validRaw);
  assert.deepEqual(parsed, {
    blocks: [{ type: 'paragraph', text: 'Rewritten opening.' }],
    chunksCompleted: 1,
    totalChunks: 3,
  });

  assert.equal(parseCachedDepthEntry('not-json'), null);
  assert.equal(parseCachedDepthEntry(JSON.stringify({ blocks: [] })), null);
});
