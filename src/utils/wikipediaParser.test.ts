import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFallbackWikipediaUrl,
  buildSearchQueryString,
  buildWikipediaOpensearchUrl,
  buildWikipediaSearchUrl,
  buildWikipediaSummaryUrl,
  buildWikipediaTitleUrl,
  extractFirstSearchTitle,
  extractPageFromQueryResponse,
  extractQueryOutcome,
  extractSearchTitlesAndSuggestion,
  extractSummaryFromRestResponse,
  extractSummaryOutcome,
  isFallbackImageText,
  isValidFigurePlate,
  parseQueryFromSearchParams,
  parseWikipediaExtract,
  parseWikipediaOpensearchResponse,
} from './wikipediaParser.ts';

test('parseWikipediaExtract parses paragraphs and headings cleanly', () => {
  const raw = [
    'Ada Lovelace was an English mathematician.',
    '',
    'She worked on the Analytical Engine.',
    '== Early life ==',
    'Born in London in 1815.',
    '=== Education ===',
    'Tutored in mathematics and logic.',
  ].join('\n');

  const blocks = parseWikipediaExtract(raw);
  assert.deepEqual(blocks, [
    { type: 'paragraph', text: 'Ada Lovelace was an English mathematician.' },
    { type: 'paragraph', text: 'She worked on the Analytical Engine.' },
    { type: 'heading', level: 2, text: 'Early life' },
    { type: 'paragraph', text: 'Born in London in 1815.' },
    { type: 'heading', level: 3, text: 'Education' },
    { type: 'paragraph', text: 'Tutored in mathematics and logic.' },
  ]);
});

test('parseWikipediaExtract strips back-matter sections and empty headings', () => {
  const raw = [
    'Bauhaus was a German art school.',
    '== History ==',
    '=== Empty Subheading ===',
    '== Impact ==',
    'Influenced modern architecture.',
    '== See also ==',
    'Modernism',
    '== References ==',
    'Gropius, Walter (1935).',
    '== External links ==',
    'Official archive',
  ].join('\n');

  const blocks = parseWikipediaExtract(raw);
  assert.deepEqual(blocks, [
    { type: 'paragraph', text: 'Bauhaus was a German art school.' },
    { type: 'heading', level: 2, text: 'Impact' },
    { type: 'paragraph', text: 'Influenced modern architecture.' },
  ]);
});

test('parseWikipediaExtract cleans inline footnote markers and orphan punctuation lines', () => {
  const raw = [
    'The school (German: [ˈbaʊˌhaʊs] ) closed in 1933.[a]',
    '.',
    'Mies van der Rohe was appointed successor',
    '.',
    'Later scholars studied its legacy.[12]',
  ].join('\n');

  const blocks = parseWikipediaExtract(raw);
  assert.deepEqual(blocks, [
    { type: 'paragraph', text: 'The school (German: [ˈbaʊˌhaʊs]) closed in 1933.' },
    { type: 'paragraph', text: 'Mies van der Rohe was appointed successor.' },
    { type: 'paragraph', text: 'Later scholars studied its legacy.' },
  ]);
});

test('extractPageFromQueryResponse handles valid, missing, and empty pages', () => {
  const validPayload = {
    query: {
      pages: {
        '3832': {
          pageid: 3832,
          title: 'Bauhaus',
          fullurl: 'https://en.wikipedia.org/wiki/Bauhaus',
          extract: 'Bauhaus was an art school.\n== Legacy ==\nStill studied today.',
        },
      },
    },
  };

  const article = extractPageFromQueryResponse(validPayload);
  assert.equal(article?.pageId, 3832);
  assert.equal(article?.title, 'Bauhaus');
  assert.equal(article?.url, 'https://en.wikipedia.org/wiki/Bauhaus');
  assert.equal(article?.blocks.length, 3);

  const missingPayload = {
    query: {
      pages: {
        '-1': {
          ns: 0,
          title: 'Zzznotreal',
          missing: '',
        },
      },
    },
  };
  assert.equal(extractPageFromQueryResponse(missingPayload), null);
});

test('extractFirstSearchTitle returns top hit title or null', () => {
  assert.equal(
    extractFirstSearchTitle({
      query: { search: [{ title: 'Voyager 1' }, { title: 'Voyager program' }] },
    }),
    'Voyager 1',
  );
  assert.equal(extractFirstSearchTitle({ query: { search: [] } }), null);
  assert.equal(extractFirstSearchTitle(null), null);
});

test('URL builders and query param helpers encode cleanly', () => {
  const titleUrl = buildWikipediaTitleUrl('  Ada Lovelace ');
  assert.ok(titleUrl.includes('titles=Ada+Lovelace'));
  assert.ok(titleUrl.includes('origin=*'));
  assert.ok(titleUrl.includes('explaintext=1'));

  const searchUrl = buildWikipediaSearchUrl('quantum mechanics');
  assert.ok(searchUrl.includes('list=search'));
  assert.ok(searchUrl.includes('srsearch=quantum+mechanics'));

  assert.equal(buildFallbackWikipediaUrl('Voyager 1'), 'https://en.wikipedia.org/wiki/Voyager_1');
  assert.equal(
    buildWikipediaSummaryUrl('Ada Lovelace'),
    'https://en.wikipedia.org/api/rest_v1/page/summary/Ada_Lovelace',
  );
  assert.equal(buildSearchQueryString('Ada Lovelace'), '?q=Ada+Lovelace');
  assert.equal(buildSearchQueryString('   '), '');
  assert.equal(parseQueryFromSearchParams('?q=Ada+Lovelace'), 'Ada Lovelace');
  assert.equal(parseQueryFromSearchParams(''), '');
});

test('extractSummaryFromRestResponse parses standard summary and ignores disambiguation pages', () => {
  const article = extractSummaryFromRestResponse({
    type: 'standard',
    pageid: 52293,
    title: 'Origami',
    extract: 'Origami is the art of paper folding.',
    content_urls: {
      desktop: {
        page: 'https://en.wikipedia.org/wiki/Origami',
      },
    },
  });
  assert.equal(article?.pageId, 52293);
  assert.equal(article?.title, 'Origami');
  assert.deepEqual(article?.blocks, [
    { type: 'paragraph', text: 'Origami is the art of paper folding.' },
  ]);

  assert.equal(
    extractSummaryFromRestResponse({
      type: 'disambiguation',
      pageid: 100,
      title: 'Mercury',
      extract: 'Mercury may refer to:',
    }),
    null,
  );

  const disambigOutcome = extractSummaryOutcome({
    type: 'disambiguation',
    pageid: 19007,
    title: 'Mercury',
    content_urls: {
      desktop: { page: 'https://en.wikipedia.org/wiki/Mercury' },
    },
  });
  assert.deepEqual(disambigOutcome, {
    kind: 'disambiguation',
    pageId: 19007,
    title: 'Mercury',
    url: 'https://en.wikipedia.org/wiki/Mercury',
  });
});

test('opensearch URL builder, response parser, and disambiguation query outcome work cleanly', () => {
  const opensearchUrl = buildWikipediaOpensearchUrl('origami', 6);
  assert.ok(opensearchUrl.includes('action=opensearch'));
  assert.ok(opensearchUrl.includes('limit=6'));
  assert.ok(opensearchUrl.includes('redirects=resolve'));

  const suggestions = parseWikipediaOpensearchResponse(
    ['orig', ['Origami', 'Origami', 'Original', 'Origin', 'Origen', 'Orion', 'Overflow']],
    6,
  );
  assert.equal(suggestions.length, 6);
  assert.deepEqual(suggestions, ['Origami', 'Original', 'Origin', 'Origen', 'Orion', 'Overflow']);

  const queryDisambig = extractQueryOutcome({
    query: {
      pages: {
        '19007': {
          pageid: 19007,
          title: 'Mercury',
          fullurl: 'https://en.wikipedia.org/wiki/Mercury',
          pageprops: { disambiguation: '' },
          extract: 'Mercury may refer to:',
        },
      },
    },
  });
  assert.equal(queryDisambig?.kind, 'disambiguation');
  assert.equal(queryDisambig?.title, 'Mercury');

  const similar = extractSearchTitlesAndSuggestion(
    {
      query: {
        searchinfo: { suggestion: 'origami' },
        search: [{ title: 'Origin of language' }, { title: 'Original sin' }],
      },
    },
    3,
  );
  assert.deepEqual(similar, {
    titles: ['Origin of language', 'Original sin'],
    suggestion: 'origami',
  });
});

test('isFallbackImageText and isValidFigurePlate reject generic alts and short captions', () => {
  assert.equal(isFallbackImageText('Article illustration'), true);
  assert.equal(isFallbackImageText('Q1 pic'), true);
  assert.equal(isFallbackImageText(''), true);
  assert.equal(isFallbackImageText('Portrait of Ada Byron aged four'), false);

  assert.equal(
    isValidFigurePlate({
      src: 'https://upload.wikimedia.org/commons/a.jpg',
      originalSrc: 'https://upload.wikimedia.org/commons/a.jpg',
      alt: 'Article illustration',
      caption: 'Article illustration',
      width: 400,
      height: 300,
    }),
    false,
  );
  assert.equal(
    isValidFigurePlate({
      src: 'https://upload.wikimedia.org/commons/a.jpg',
      originalSrc: 'https://upload.wikimedia.org/commons/a.jpg',
      alt: 'Too short',
      caption: 'Too short',
      width: 400,
      height: 300,
    }),
    false,
  );
  assert.equal(
    isValidFigurePlate({
      src: 'https://upload.wikimedia.org/commons/a.jpg',
      originalSrc: 'https://upload.wikimedia.org/commons/a.jpg',
      alt: 'Refer to caption',
      caption: 'The size of Saturn compared to Earth',
      width: 400,
      height: 300,
    }),
    true,
  );
});
