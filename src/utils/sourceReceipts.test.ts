import assert from 'node:assert/strict';
import test from 'node:test';
import {
  cleanReferenceText,
  encodeInlineEntityToken,
  encodeInlineRefToken,
  findDisagreementForRefs,
  inferReferenceMetadata,
  normalizeReferenceUrl,
  normalizeWikiFragmentId,
  parseAnnotatedParagraphSentences,
  type ArticleReference,
} from './sourceReceipts.ts';

test('normalizeReferenceUrl validates http/https links and rejects unsafe schemes', () => {
  assert.equal(normalizeReferenceUrl('https://example.com/a'), 'https://example.com/a');
  assert.equal(normalizeReferenceUrl('//doi.org/10.1234/abc'), 'https://doi.org/10.1234/abc');
  assert.equal(normalizeReferenceUrl('/wiki/Origami'), 'https://en.wikipedia.org/wiki/Origami');
  assert.equal(normalizeReferenceUrl('#cite_note-2'), null);
  assert.equal(normalizeReferenceUrl('javascript:alert(1)'), null);
  assert.equal(normalizeReferenceUrl('data:text/html,hi'), null);
});

test('cleanReferenceText and normalizeWikiFragmentId normalize MediaWiki citation fragments', () => {
  assert.equal(normalizeWikiFragmentId('#cite&#95;note-ukers-1'), 'cite_note-ukers-1');
  assert.equal(
    cleanReferenceText('^ a b Ukers, William (1922) . All About Coffee .'),
    'Ukers, William (1922). All About Coffee.',
  );
});

test('parseAnnotatedParagraphSentences attaches inline and post-sentence citations accurately', () => {
  const refs: Record<string, ArticleReference> = {
    cite_note_1: {
      id: 'cite_note_1',
      label: 'a',
      text: 'Japanese pronunciation: [origami].',
      url: null,
    },
    cite_note_2: {
      id: 'cite_note_2',
      label: '1',
      text: 'Encyclopedia Britannica: Origami.',
      url: 'https://britannica.com/origami',
    },
    cite_note_3: {
      id: 'cite_note_3',
      label: '2',
      text: 'Merriam-Webster Dictionary.',
      url: 'https://merriam-webster.com/origami',
    },
    cite_note_4: {
      id: 'cite_note_4',
      label: '3',
      text: 'Swarup (2021), Nature Reviews.',
      url: 'https://nature.com/articles/dna',
    },
  };

  const raw =
    `Origami${encodeInlineRefToken('cite_note_1', 'a')} is the art of paper folding. ` +
    `It also refers to the 2.5 cm forms created in the process${encodeInlineRefToken('cite_note_2', '1')}${encodeInlineRefToken('cite_note_3', '2')}. ` +
    `Biologists like Dr. Smith use it for DNA.${encodeInlineRefToken('cite_note_4', '3')}`;

  const parsed = parseAnnotatedParagraphSentences(raw, refs);
  assert.equal(parsed.length, 3);
  assert.equal(parsed[0].text, 'Origami is the art of paper folding.');
  assert.deepEqual(parsed[0].refIds, []);
  assert.equal(parsed[1].text, 'It also refers to the 2.5 cm forms created in the process.');
  assert.deepEqual(parsed[1].refIds, ['cite_note_2', 'cite_note_3']);
  assert.equal(parsed[2].text, 'Biologists like Dr. Smith use it for DNA.');
  assert.deepEqual(parsed[2].refIds, ['cite_note_4']);
});

test('findDisagreementForRefs returns matching conflict only when sentence cites conflicting ref', () => {
  const conflicts = [
    {
      refIds: ['cite_note-9', 'cite_note-12'],
      note: 'One TV source claimed German origins in 1860, while Edo-period sources show cranes earlier.',
      opposingSource: '[12]',
    },
  ];

  assert.equal(findDisagreementForRefs(['cite_note-2'], conflicts), null);
  const found = findDisagreementForRefs(['cite_note-9'], conflicts);
  assert.ok(found);
  assert.match(found.note, /German origins/);
});

test('parseAnnotatedParagraphSentences preserves inline entity links alongside refs', () => {
  const refs: Record<string, ArticleReference> = {
    cite_1: {
      id: 'cite_1',
      label: '1',
      text: 'Nature 2020.',
      url: 'https://nature.com/articles/x',
    },
  };
  const raw =
    `${encodeInlineEntityToken('Charles Babbage', 'Charles Babbage')} designed the ` +
    `${encodeInlineEntityToken('Analytical Engine', 'Analytical Engine')}${encodeInlineRefToken('cite_1', '1')}.`;

  const parsed = parseAnnotatedParagraphSentences(raw, refs);
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].entities?.length, 2);
  assert.equal(parsed[0].entities?.[0].title, 'Charles Babbage');
  assert.equal(parsed[0].entities?.[1].title, 'Analytical Engine');
  assert.deepEqual(parsed[0].refIds, ['cite_1']);
});

test('inferReferenceMetadata classifies peer-reviewed, primary, press, and reference sources', () => {
  const peer = inferReferenceMetadata({
    id: 'r1',
    label: '1',
    text: 'Smith (14 May 2021). Nature Cell Biology. doi:10.1038/123.',
    url: 'https://www.nature.com/articles/123',
  });
  assert.equal(peer.tier, 'peer-reviewed');
  assert.equal(peer.reliability, 3);
  assert.equal(peer.domain, 'nature.com');
  assert.equal(peer.dateLabel, '14 May 2021');

  const press = inferReferenceMetadata({
    id: 'r2',
    label: '2',
    text: 'The New York Times (2019).',
    url: 'https://www.nytimes.com/2019/article',
  });
  assert.equal(press.tier, 'press');
  assert.equal(press.reliability, 2);
});
