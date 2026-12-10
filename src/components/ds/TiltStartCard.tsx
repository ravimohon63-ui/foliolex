import type { MouseEvent, ReactNode } from 'react';
import { m, useMotionValue, useSpring } from 'motion/react';
import { computeCardTilt } from '../../utils/motionMath';
import { MOTION_DURATIONS_S, MOTION_EASE_ARRAY, MOTION_SPRINGS, useMotionOk, usePointerFine } from '../../motion';

interface TiltStartCardProps {
  index: number;
  onClick: () => void;
  children: ReactNode;
  className?: string;
}

export function TiltStartCard({
  index,
  onClick,
  children,
  className = '',
}: TiltStartCardProps) {
  const motionOk = useMotionOk();
  const pointerFine = usePointerFine();
  const rawRotateX = useMotionValue(0);
  const rawRotateY = useMotionValue(0);
  const rotateX = useSpring(rawRotateX, MOTION_SPRINGS.settle);
  const rotateY = useSpring(rawRotateY, MOTION_SPRINGS.settle);

  const handleMouseMove = (event: MouseEvent<HTMLButtonElement>) => {
    if (!motionOk || !pointerFine) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const xRatio = (event.clientX - rect.left) / rect.width;
    const yRatio = (event.clientY - rect.top) / rect.height;
    const { rotateX: nextX, rotateY: nextY } = computeCardTilt(xRatio, yRatio, 3.6);
    rawRotateX.set(nextX);
    rawRotateY.set(nextY);
  };

  const resetTilt = () => {
    rawRotateX.set(0);
    rawRotateY.set(0);
  };

  return (
    <m.button
      type="button"
      onClick={onClick}
      onMouseMove={handleMouseMove}
      onMouseLeave={resetTilt}
      onBlur={resetTilt}
      initial={motionOk ? { opacity: 0, y: 20 } : false}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 'some' }}
      whileTap={motionOk ? { scale: 0.99 } : undefined}
      transition={
        motionOk
          ? {
              opacity: { duration: MOTION_DURATIONS_S.d320, delay: index * 0.08, ease: MOTION_EASE_ARRAY.out },
              y: { duration: MOTION_DURATIONS_S.d320, delay: index * 0.08, ease: MOTION_EASE_ARRAY.out },
            }
          : { duration: 0 }
      }
      style={
        motionOk && pointerFine
          ? {
              transformPerspective: 900,
              rotateX,
              rotateY,
            }
          : undefined
      }
      className={`ds-card-riso ds-card-riso-interactive group flex flex-col justify-between p-6 text-left cursor-pointer ${className}`.trim()}
    >
      {children}
    </m.button>
  );
}
