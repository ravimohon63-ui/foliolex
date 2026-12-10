import test from 'node:test';
import assert from 'node:assert/strict';
import { extractArticlePlaces, projectEquirectangular } from './placesExtract.ts';

test('projectEquirectangular maps London & Sydney into valid 200x100 SVG space', () => {
  const london = projectEquirectangular(51.51, -0.13);
  const sydney = projectEquirectangular(-33.87, 151.21);
  assert.ok(london.x > 95 && london.x < 105);
  assert.ok(london.y > 18 && london.y < 26);
  assert.ok(sydney.x > 175 && sydney.x <= 196);
  assert.ok(sydney.y > 65 && sydney.y <= 96);
});

test('extractArticlePlaces discovers cities & countries from article blocks and facts', () => {
  const blocks = [
    { type: 'paragraph' as const, text: 'Ada Lovelace was born in London and corresponded with scientists in Paris and London.' },
    { type: 'paragraph' as const, text: 'Later work influenced researchers in Zurich and Cambridge.' },
  ];
  const facts = [{ propertyId: 'P27', label: 'Country', value: 'United Kingdom' }];

  const places = extractArticlePlaces(blocks, facts);
  assert.ok(places.length >= 4);
  assert.equal(places[0]?.name, 'London');
  assert.equal(places[0]?.mentions, 2);
  assert.equal(places[0]?.paragraphIndex, 0);
  assert.ok(places.some((p) => p.name === 'United Kingdom'));
  assert.ok(places.some((p) => p.name === 'Zurich'));
});
