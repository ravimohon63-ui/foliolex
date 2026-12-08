/**
 * Pure tilt and stagger math helpers for Framer Motion UI interactions.
 */

export interface TiltAngles {
  rotateX: number;
  rotateY: number;
}

/**
 * Given normalized pointer coordinates (0..1 across width/height of a card),
 * return subtle 3D perspective tilt angles (in degrees) tilting the card edge
 * toward the cursor.
 */
export function computeCardTilt(
  xRatio: number,
  yRatio: number,
  maxTiltDeg = 4,
): TiltAngles {
  const clampedX = Math.max(0, Math.min(1, Number.isFinite(xRatio) ? xRatio : 0.5));
  const clampedY = Math.max(0, Math.min(1, Number.isFinite(yRatio) ? yRatio : 0.5));
  const normX = (clampedX - 0.5) * 2; // -1 (left) to +1 (right)
  const normY = (clampedY - 0.5) * 2; // -1 (top)  to +1 (bottom)

  // Moving pointer right (+normX) tilts right edge down (+rotateY)
  // Moving pointer up (-normY) tilts top edge down (+rotateX)
  const rotateY = Number((normX * maxTiltDeg).toFixed(3)) || 0;
  const rotateX = Number((-normY * maxTiltDeg).toFixed(3)) || 0;

  return { rotateX, rotateY };
}

/**
 * Compute capped per-letter entrance delay so long titles stay brisk.
 */
export function computeHeadlineCharDelay(
  charIndex: number,
  stepSec = 0.022,
  maxDelaySec = 0.55,
): number {
  if (!Number.isFinite(charIndex) || charIndex <= 0) return 0;
  return Math.min(charIndex * stepSec, maxDelaySec);
}
