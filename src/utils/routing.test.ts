import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildArticleHref,
  buildAskHref,
  buildCompareHref,
  parseFolioLocation,
} from './routing.ts';

test('parseFolioLocation parses canonical path routes and legacy query redirects cleanly', () => {
  const home = parseFolioLocation('/', '');
  assert.equal(home.route.view, 'home');
  assert.equal(home.canonicalRedirect, null);

  const legacyQuery = parseFolioLocation('/', '?q=Ada%20Lovelace&depth=simple');
  assert.equal(legacyQuery.route.view, 'article');
  assert.equal(legacyQuery.route.searchTerm, 'Ada Lovelace');
  assert.equal(legacyQuery.route.depth, 'simple');
  assert.equal(legacyQuery.canonicalRedirect, '/wiki/Ada_Lovelace?depth=simple');

  const legacyNotebook = parseFolioLocation('/', '?view=notebook');
  assert.equal(legacyNotebook.route.view, 'notebook');
  assert.equal(legacyNotebook.canonicalRedirect, '/notebook');

  const wikiPath = parseFolioLocation('/wiki/Quantum_computing', '?depth=expert&note=n1');
  assert.equal(wikiPath.route.view, 'article');
  assert.equal(wikiPath.route.searchTerm, 'Quantum computing');
  assert.equal(wikiPath.route.depth, 'expert');
  assert.equal(wikiPath.route.focusedNoteId, 'n1');

  const comparePath = parseFolioLocation('/compare', '?a=CRISPR&b=AI');
  assert.equal(comparePath.route.view, 'compare');
  assert.equal(comparePath.route.compareA, 'CRISPR');
  assert.equal(comparePath.route.compareB, 'AI');

  const specimens = parseFolioLocation('/specimens', '');
  assert.equal(specimens.route.view, 'specimens');
});

test('route href builders construct clean path URLs', () => {
  assert.equal(buildArticleHref('Ada Lovelace'), '/wiki/Ada_Lovelace');
  assert.equal(
    buildArticleHref('Photosynthesis', { depth: 'simple', noteId: 'n-9' }),
    '/wiki/Photosynthesis?depth=simple&note=n-9',
  );
  assert.equal(buildAskHref('Why is the sky blue?', 'Rayleigh scattering'), '/ask?q=Why+is+the+sky+blue%3F&article=Rayleigh+scattering');
  assert.equal(buildCompareHref('A', 'B'), '/compare?a=A&b=B');
});
