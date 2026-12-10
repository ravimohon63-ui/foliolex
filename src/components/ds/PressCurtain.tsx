import { useEffect, useState } from 'react';
import { m } from 'motion/react';
import { MOTION_DURATIONS_S, MOTION_EASE_ARRAY, useMotionOk } from '../../motion';
import { subscribePressCurtain } from '../../motion/viewTransitions';

/**
 * Living Press Ink-Roller Sweep:
 * A physical letterpress ink brayer cylinder rolls across the viewport laying
 * down printer ink followed by a fresh off-register paper sheet (<700ms, interruptible).
 */
export function PressCurtain({
  forcePhase,
}: {
  forcePhase?: 'idle' | 'in' | 'out';
}) {
  const motionOk = useMotionOk();
  const [phase, setPhase] = useState<'idle' | 'in' | 'out'>('idle');

  useEffect(() => {
    if (forcePhase) {
      setPhase(forcePhase);
      return;
    }
    return subscribePressCurtain(setPhase);
  }, [forcePhase]);

  if (!motionOk || phase === 'idle') return null;

  const isIn = phase === 'in';

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden"
      style={{ zIndex: 'var(--z-curtain, 40)' as never }}
    >
      {/* Amber misregistration plate trails 50ms behind the roller */}
      <m.div
        className="absolute inset-0 bg-[var(--plate)]"
        initial={{ clipPath: 'inset(0 0 0 100%)', x: 4, y: 4 }}
        animate={
          isIn
            ? { clipPath: 'inset(0 0 0 0%)', x: 4, y: 4 }
            : { clipPath: 'inset(0 100% 0 0)', x: 4, y: 4 }
        }
        transition={{
          duration: MOTION_DURATIONS_S.d320,
          delay: isIn ? 0.05 : 0,
          ease: MOTION_EASE_ARRAY.press,
        }}
      />

      {/* Primary inked paper sweep */}
      <m.div
        className="absolute inset-0 bg-[var(--ink)]"
        initial={{ clipPath: 'inset(0 0 0 100%)' }}
        animate={
          isIn
            ? { clipPath: 'inset(0 0 0 0%)' }
            : { clipPath: 'inset(0 100% 0 0)' }
        }
        transition={{
          duration: MOTION_DURATIONS_S.d320,
          delay: isIn ? 0 : 0.04,
          ease: MOTION_EASE_ARRAY.press,
        }}
      />

      {/* Travelling letterpress ink brayer cylinder + registration crosshair */}
      <m.div
        className="absolute top-0 bottom-0 w-9 border-x-2 border-[var(--paper)] bg-[var(--ink)] flex flex-col items-center justify-between py-10"
        initial={{ x: '100vw' }}
        animate={isIn ? { x: '-40px' } : { x: '-110vw' }}
        transition={{
          duration: MOTION_DURATIONS_S.d320,
          ease: MOTION_EASE_ARRAY.press,
        }}
      >
        <span className="h-3 w-3 rounded-full border border-[var(--plate)]" />
        <span className="ds-mono text-[9px] tracking-[0.22em] text-[var(--paper)] -rotate-90 whitespace-nowrap">
          FOLIO PRESS
        </span>
        <span className="h-3 w-3 rounded-full border border-[var(--plate)]" />
      </m.div>
    </div>
  );
}
