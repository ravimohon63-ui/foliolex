import test from 'node:test';
import assert from 'node:assert/strict';
import { computeCardTilt, computeHeadlineCharDelay } from './motionMath';

test('computeCardTilt returns neutral 0,0 at card center and clamps extreme coordinates', () => {
  assert.deepEqual(computeCardTilt(0.5, 0.5, 4), { rotateX: 0, rotateY: 0 });
  assert.deepEqual(computeCardTilt(1, 0, 4), { rotateX: 4, rotateY: 4 });
  assert.deepEqual(computeCardTilt(0, 1, 4), { rotateX: -4, rotateY: -4 });
  // Out-of-bounds ratios clamp safely within maxTiltDeg
  assert.deepEqual(computeCardTilt(3, -2, 4), { rotateX: 4, rotateY: 4 });
  assert.deepEqual(computeCardTilt(Number.NaN, Number.NaN, 4), {
    rotateX: 0,
    rotateY: 0,
  });
});

test('computeHeadlineCharDelay scales linearly and caps at maxDelaySec', () => {
  assert.equal(computeHeadlineCharDelay(0), 0);
  assert.equal(computeHeadlineCharDelay(-4), 0);
  assert.ok(Math.abs(computeHeadlineCharDelay(5) - 0.11) < 1e-6);
  assert.equal(computeHeadlineCharDelay(100), 0.55);
});
