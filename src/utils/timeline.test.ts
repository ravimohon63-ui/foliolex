import assert from 'node:assert/strict';
import test from 'node:test';
import { extractArticleTimeline } from './timeline.ts';
import type { ArticleBlock } from './wikipediaParser.ts';

test('extractArticleTimeline extracts chronologically sorted events linked to paragraph indexes', () => {
  const blocks: ArticleBlock[] = [
    {
      type: 'paragraph',
      text: 'In 1843, Ada Lovelace published notes describing an algorithm for the Analytical Engine.',
      sentences: [
        {
          text: 'In 1843, Ada Lovelace published notes describing an algorithm for the Analytical Engine.',
          refIds: ['1'],
        },
      ],
    },
    {
      type: 'heading',
      level: 2,
      text: 'Early life',
    },
    {
      type: 'paragraph',
      text: 'Born on 10 December 1815, she showed mathematical aptitude from childhood.',
      sentences: [
        {
          text: 'Born on 10 December 1815, she showed mathematical aptitude from childhood.',
          refIds: [],
        },
      ],
    },
  ];

  const events = extractArticleTimeline(blocks);
  assert.equal(events.length, 2);
  assert.equal(events[0].year, 1815);
  assert.equal(events[0].paragraphIndex, 1);
  assert.equal(events[1].year, 1843);
  assert.equal(events[1].paragraphIndex, 0);
});
