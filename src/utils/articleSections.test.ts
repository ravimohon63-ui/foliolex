import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assignFiguresToSections,
  computeScrollProgress,
  groupArticleIntoSections,
  mergeShortParagraphsInSections,
} from './articleSections.ts';
import type { ArticleBlock, ArticleFigure } from './wikipediaParser.ts';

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

test('mergeShortParagraphsInSections merges consecutive short paragraphs under 420 chars (capped at 900) and combines sentences', () => {
  const s1 = 'First short sentence in the biography section detailing early life.';
  const s2 = 'Second short paragraph with a distinct source reference.';
  const s3 = 'A'.repeat(280);
  const longNext = 'B'.repeat(580);

  const blocks: ArticleBlock[] = [
    {
      type: 'heading',
      level: 2,
      text: 'Early life',
    },
    {
      type: 'paragraph',
      text: s1,
      sentences: [{ text: s1, refIds: ['cite_note-1'] }],
    },
    {
      type: 'paragraph',
      text: s2,
      sentences: [{ text: s2, refIds: ['cite_note-2'] }],
    },
    {
      type: 'paragraph',
      text: s3,
      sentences: [{ text: s3, refIds: ['cite_note-3'] }],
    },
    {
      type: 'paragraph',
      text: longNext,
      sentences: [{ text: longNext, refIds: ['cite_note-4'] }],
    },
    {
      type: 'heading',
      level: 2,
      text: 'Next section',
    },
    {
      type: 'paragraph',
      text: 'Short para in next section must not merge across headings.',
      sentences: [{ text: 'Short para in next section must not merge across headings.', refIds: [] }],
    },
  ];

  const merged = mergeShortParagraphsInSections(blocks, 420, 900);
  // Expect: Heading(Early life), Merged(s1 + s2 + s3 = ~404 chars -> wait: 65+56+280+2 = 403 < 420, next is 580 -> 403+1+580=984 > 900 so stops!), Para(longNext), Heading(Next), Para(s5)
  assert.equal(merged.length, 5);
  assert.equal(merged[0].type, 'heading');
  assert.equal(merged[1].type, 'paragraph');
  assert.equal(merged[1].sentences?.length, 3);
  assert.deepEqual(
    merged[1].sentences?.map((s) => s.refIds[0]),
    ['cite_note-1', 'cite_note-2', 'cite_note-3'],
  );
  assert.equal(merged[2].text, longNext);
  assert.equal(merged[3].text, 'Next section');
  assert.equal(merged[4].sentences?.length, 1);
});

test('assignFiguresToSections only places valid captioned plates in sections >700 chars and alternates left/right', () => {
  const sections = groupArticleIntoSections([
    { type: 'paragraph', text: 'I'.repeat(800) },
    { type: 'heading', level: 2, text: 'Tiny Stub' },
    { type: 'paragraph', text: 'Too short for an image.' },
    { type: 'heading', level: 2, text: 'Major Work' },
    { type: 'paragraph', text: 'W'.repeat(750) },
    { type: 'heading', level: 2, text: 'Legacy' },
    { type: 'paragraph', text: 'L'.repeat(900) },
  ]);

  const leadImage: ArticleFigure = {
    src: 'https://upload.wikimedia.org/commons/thumb/1/1a/800px-Ada.png',
    originalSrc: 'https://upload.wikimedia.org/commons/1/1a/Ada.png',
    alt: 'English mathematician and writer (1815–1852)',
    caption: 'English mathematician and writer (1815–1852)',
    width: 400,
    height: 500,
  };

  const inlineFigures: ArticleFigure[] = [
    // Duplicate of lead image should be skipped
    {
      src: 'https://upload.wikimedia.org/commons/thumb/1/1a/440px-Ada.png',
      originalSrc: 'https://upload.wikimedia.org/commons/1/1a/Ada.png',
      alt: 'Portrait of Ada Lovelace',
      caption: 'Portrait of Ada Lovelace from her youth',
      width: 440,
      height: 500,
    },
    // Fallback / short caption should be skipped
    {
      src: 'https://upload.wikimedia.org/commons/bad.png',
      originalSrc: 'https://upload.wikimedia.org/commons/bad.png',
      alt: 'Q1 pic',
      caption: 'Q1 pic',
      width: 400,
      height: 300,
    },
    {
      src: 'https://upload.wikimedia.org/commons/engine.png',
      originalSrc: 'https://upload.wikimedia.org/commons/engine.png',
      alt: 'Diagram of the Analytical Engine mechanism',
      caption: 'Diagram of the Analytical Engine mechanism',
      width: 440,
      height: 300,
      sectionTitle: 'Major Work',
    },
    {
      src: 'https://upload.wikimedia.org/commons/plaque.png',
      originalSrc: 'https://upload.wikimedia.org/commons/plaque.png',
      alt: 'Commemorative blue plaque mounted in London',
      caption: 'Commemorative blue plaque mounted in London',
      width: 440,
      height: 300,
      sectionTitle: 'Legacy',
    },
  ];

  const assigned = assignFiguresToSections(sections, leadImage, inlineFigures, 700);
  assert.equal(assigned.length, 4);
  // Section 0 (Intro > 700): gets leadImage, float right
  assert.equal(assigned[0]?.figure.src, leadImage.src);
  assert.equal(assigned[0]?.float, 'right');
  assert.equal(assigned[0]?.isLead, true);
  // Section 1 (Tiny Stub <= 700): gets NO image
  assert.equal(assigned[1], null);
  // Section 2 (Major Work > 700): gets engine.png, alternates to float left
  assert.equal(assigned[2]?.figure.src, 'https://upload.wikimedia.org/commons/engine.png');
  assert.equal(assigned[2]?.float, 'left');
  // Section 3 (Legacy > 700): gets plaque.png, alternates back to float right
  assert.equal(assigned[3]?.figure.src, 'https://upload.wikimedia.org/commons/plaque.png');
  assert.equal(assigned[3]?.float, 'right');
});
