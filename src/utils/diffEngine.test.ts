import assert from 'node:assert/strict';
import test from 'node:test';
import { computeRewriteDiff } from './diffEngine.ts';
import type { ArticleBlock } from './wikipediaParser.ts';

test('computeRewriteDiff matches altered sentences and records refIds', () => {
  const original: ArticleBlock[] = [
    { type: 'heading', level: 2, text: 'Process' },
    {
      type: 'paragraph',
      text: 'Photosynthesis converts light energy into glucose molecules in chloroplasts.',
      sentences: [
        {
          text: 'Photosynthesis converts light energy into glucose molecules in chloroplasts.',
          refIds: ['ref-1'],
        },
      ],
    },
  ];

  const rewritten: ArticleBlock[] = [
    { type: 'heading', level: 2, text: 'Process' },
    {
      type: 'paragraph',
      text: 'Photosynthesis turns sunlight into sugar inside chloroplasts.',
      sentences: [
        {
          text: 'Photosynthesis turns sunlight into sugar inside chloroplasts.',
          refIds: ['ref-1'],
        },
      ],
    },
  ];

  const diffs = computeRewriteDiff(original, rewritten);
  assert.equal(diffs.length, 1);
  assert.equal(diffs[0].kind, 'modified');
  assert.equal(diffs[0].sectionTitle, 'Process');
  assert.deepEqual(diffs[0].refIds, ['ref-1']);
  assert.match(diffs[0].originalText, /light energy/);
  assert.match(diffs[0].rewrittenText, /sunlight/);
});

test('computeRewriteDiff returns zero entries when rewritten sentences match source verbatim', () => {
  const blocks: ArticleBlock[] = [
    {
      type: 'paragraph',
      text: 'Water splits into oxygen gas.',
      sentences: [{ text: 'Water splits into oxygen gas.', refIds: ['ref-2'] }],
    },
  ];

  assert.equal(computeRewriteDiff(blocks, blocks).length, 0);
});
