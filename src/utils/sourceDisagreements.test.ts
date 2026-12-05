import assert from 'node:assert/strict';
import test from 'node:test';
import { extractSourceDisagreements } from './sourceDisagreements.ts';
import type { ArticleReference } from './sourceReceipts.ts';
import type { ArticleBlock } from './wikipediaParser.ts';

const SAMPLE_REFS: ArticleReference[] = [
  {
    id: 'cite_note-1',
    label: '1',
    text: '"Traditional account of the cup of Joe". Naval History.',
    url: 'https://example.com/1',
  },
  {
    id: 'cite_note-2',
    label: '2',
    text: '"Origins of Cup of Joe". Wordorigins.org.',
    url: 'https://example.com/2',
  },
  {
    id: 'cite_note-3',
    label: '3',
    text: '"Origami Definition". Britannica.',
    url: 'https://example.com/3',
  },
  {
    id: 'cite_note-4',
    label: '4',
    text: '"Scholars Debate Early Paper Folding". Journal of Craft History.',
    url: 'https://example.com/4',
  },
];

test('detects adjacent contrasting sentence with opposing source', () => {
  const blocks: ArticleBlock[] = [
    {
      type: 'paragraph',
      text: 'Sailors began referring to coffee as a cup of Joe in reference to Daniels. However, this story may be apocryphal since the first written account of it was in 1930, 15 years later.',
      sentences: [
        {
          text: 'Sailors began referring to coffee as a cup of Joe in reference to Daniels.',
          refIds: ['cite_note-1'],
        },
        {
          text: 'However, this story may be apocryphal since the first written account of it was in 1930, 15 years later.',
          refIds: ['cite_note-2'],
        },
      ],
    },
  ];

  const conflicts = extractSourceDisagreements(blocks, SAMPLE_REFS);
  assert.equal(conflicts.length, 1);
  assert.deepEqual(conflicts[0].refIds, ['cite_note-1']);
  assert.match(conflicts[0].note, /apocryphal/i);
  assert.equal(conflicts[0].opposingSource, '[2] Origins of Cup of Joe');
});

test('detects explicit dispute within multi-reference sentence', () => {
  const blocks: ArticleBlock[] = [
    {
      type: 'paragraph',
      text: 'Historians differ on whether early ceremonial paper folding was secular or religious.',
      sentences: [
        {
          text: 'Historians differ on whether early ceremonial paper folding was secular or religious.',
          refIds: ['cite_note-3', 'cite_note-4'],
        },
      ],
    },
  ];

  const conflicts = extractSourceDisagreements(blocks, SAMPLE_REFS);
  assert.equal(conflicts.length, 1);
  assert.deepEqual(conflicts[0].refIds, ['cite_note-3', 'cite_note-4']);
  assert.equal(conflicts[0].opposingSource, '[4] Scholars Debate Early Paper Folding');
});

test('does not invent disagreements for non-conflicting prose', () => {
  const blocks: ArticleBlock[] = [
    {
      type: 'paragraph',
      text: 'Origami is the art of paper folding. Modern folders also create curved designs using wet-folding.',
      sentences: [
        {
          text: 'Origami is the art of paper folding.',
          refIds: ['cite_note-3'],
        },
        {
          text: 'Modern folders also create curved designs using wet-folding.',
          refIds: ['cite_note-4'],
        },
      ],
    },
  ];

  const conflicts = extractSourceDisagreements(blocks, SAMPLE_REFS);
  assert.deepEqual(conflicts, []);
});

test('scopes targetSentence conflicts so shared citations in other paragraphs do not bleed', async () => {
  const { findDisagreementForRefs } = await import('./sourceReceipts.ts');
  const blocks: ArticleBlock[] = [
    {
      type: 'paragraph',
      text: 'Coffee grew in Yemen. Another legend claims goats danced, which later historians note is likely apocryphal.',
      sentences: [
        {
          text: 'Coffee grew in Yemen.',
          refIds: ['cite_note-1'],
        },
        {
          text: 'Another legend claims goats danced, which later historians note is likely apocryphal.',
          refIds: ['cite_note-1', 'cite_note-2'],
        },
      ],
    },
  ];

  const conflicts = extractSourceDisagreements(blocks, SAMPLE_REFS);
  assert.equal(conflicts.length, 1);
  assert.equal(
    findDisagreementForRefs(['cite_note-1'], conflicts, 'Coffee grew in Yemen.'),
    null,
  );
  assert.ok(
    findDisagreementForRefs(
      ['cite_note-1', 'cite_note-2'],
      conflicts,
      'Another legend claims goats danced, which later historians note is likely apocryphal.',
    ),
  );
});
