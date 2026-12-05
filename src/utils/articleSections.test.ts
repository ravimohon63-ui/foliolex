import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeScrollProgress,
  groupArticleIntoSections,
} from './articleSections.ts';
import type { ArticleBlock } from './wikipediaParser.ts';

test('groupArticleIntoSections separates intro blocks from numbered h2 sections and retains nested subheadings', () => {
  const blocks: ArticleBlock[] = [
    { type: 'paragraph', text: 'Lead paragraph.' },
    { type: 'paragraph', text: 'Second intro paragraph.' },
    { type: 'heading', level: 2, text: 'Etymology & Origins' },
    { type: 'paragraph', text: 'First section body.' },
    { type: 'heading', level: 3, text: 'Early references' },
    { type: 'paragraph', text: 'Subsection paragraph.' },
    { type: 'heading', level: 2, text: 'Modern Practice' },
    { type: 'paragraph', text: 'Second section body.' },
  ];

  const sections = groupArticleIntoSections(blocks);
  assert.equal(sections.length, 3);

  assert.equal(sections[0].numberLabel, null);
  assert.equal(sections[0].title, null);
  assert.equal(sections[0].blocks.length, 2);

  assert.equal(sections[1].numberLabel, '01');
  assert.equal(sections[1].title, 'Etymology & Origins');
  assert.equal(sections[1].id, 'section-01-etymology-origins');
  assert.equal(sections[1].blocks.length, 3);
  assert.equal(sections[1].blocks[1].type, 'heading');
  assert.equal(sections[1].blocks[1].level, 3);

  assert.equal(sections[2].numberLabel, '02');
  assert.equal(sections[2].title, 'Modern Practice');
  assert.equal(sections[2].id, 'section-02-modern-practice');
  assert.equal(sections[2].blocks.length, 1);
});

test('groupArticleIntoSections handles articles without headings or starting directly with a heading', () => {
  const introOnly = groupArticleIntoSections([
    { type: 'paragraph', text: 'Only paragraph.' },
  ]);
  assert.equal(introOnly.length, 1);
  assert.equal(introOnly[0].numberLabel, null);

  const startsWithHeading = groupArticleIntoSections([
    { type: 'heading', level: 2, text: 'Overview' },
    { type: 'paragraph', text: 'Body text.' },
  ]);
  assert.equal(startsWithHeading.length, 1);
  assert.equal(startsWithHeading[0].numberLabel, '01');
  assert.equal(startsWithHeading[0].title, 'Overview');
});

test('computeScrollProgress clamps values between 0 and 1 safely', () => {
  assert.equal(computeScrollProgress(0, 2000, 1000), 0);
  assert.equal(computeScrollProgress(500, 2000, 1000), 0.5);
  assert.equal(computeScrollProgress(1200, 2000, 1000), 1);
  assert.equal(computeScrollProgress(-40, 2000, 1000), 0);
  assert.equal(computeScrollProgress(100, 800, 1000), 0);
});
