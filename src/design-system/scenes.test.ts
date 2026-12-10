import test from 'node:test';
import assert from 'node:assert/strict';
import { HOME_HERO_COPY } from './scenes.ts';

test('home hero copy matches requested prompt line and scroll hint', () => {
  assert.equal(HOME_HERO_COPY.brandName, 'Folio');
  assert.equal(HOME_HERO_COPY.promptLine, 'Ask anything.');
  assert.equal(HOME_HERO_COPY.scrollHint, 'Scroll for more');
});
