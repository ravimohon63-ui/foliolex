import test from 'node:test';
import assert from 'node:assert/strict';
import { HOME_HERO_COPY, HOME_SCENES } from './scenes.ts';

test('home hero copy matches requested prompt line and scroll hint', () => {
  assert.equal(HOME_HERO_COPY.promptLine, 'Ask anything.');
  assert.equal(HOME_HERO_COPY.scrollHint, 'Scroll for more');
});

test('home page defines 3 scroll scenes with exact requested headlines', () => {
  assert.equal(HOME_SCENES.length, 3);
  assert.deepEqual(
    HOME_SCENES.map((s) => s.headline),
    [
      'Read it your way',
      'See where it came from',
      'Follow the thread',
    ]
  );
});
