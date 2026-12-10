import { useEffect, useState } from 'react';
import { m } from 'motion/react';
import { MOTION_DURATIONS_S, MOTION_EASE_ARRAY, useMotionOk } from '../../motion';
import { subscribePressCurtain } from '../../motion/viewTransitions';

/**
 * Two-pass print wipe:
 * Pass 1: ink plate sweeps in from right edge via clip-path.
 * Pass 2: orange plate follows 60ms later settling 3px off-register,
 * then both sweep off to reveal the fresh sheet.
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
      {/* Orange plate trails 60ms behind ink and rests 3px off-register */}
      <m.div
        className="absolute inset-0 bg-[var(--plate)]"
        initial={{ clipPath: 'inset(0 0 0 100%)', x: 3, y: 3 }}
        animate={
          isIn
            ? { clipPath: 'inset(0 0 0 0%)', x: 3, y: 3 }
            : { clipPath: 'inset(0 100% 0 0)', x: 3, y: 3 }
        }
        transition={{
          duration: MOTION_DURATIONS_S.d320,
          delay: isIn ? 0.06 : 0,
          ease: MOTION_EASE_ARRAY.press,
        }}
      />

      {/* Primary black ink sheet sweep */}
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
    </div>
  );
}
