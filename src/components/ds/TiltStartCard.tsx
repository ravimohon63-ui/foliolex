import type { MouseEvent, ReactNode } from 'react';
import { m, useMotionValue, useReducedMotion, useSpring } from 'motion/react';
import { computeCardTilt } from '../../utils/motionMath';

interface TiltStartCardProps {
  index: number;
  onClick: () => void;
  children: ReactNode;
  className?: string;
}

const SPRING_CONFIG = { stiffness: 320, damping: 24, mass: 0.5 };

/**
 * Editorial entry card that staggers in on scroll, tilts subtly toward the
 * cursor on pointer move, and lifts with serene ambient elevation on hover.
 * Disables motion when `prefers-reduced-motion: reduce` is active.
 */
export function TiltStartCard({
  index,
  onClick,
  children,
  className = '',
}: TiltStartCardProps) {
  const prefersReduced = useReducedMotion();
  const rawRotateX = useMotionValue(0);
  const rawRotateY = useMotionValue(0);
  const rotateX = useSpring(rawRotateX, SPRING_CONFIG);
  const rotateY = useSpring(rawRotateY, SPRING_CONFIG);

  const handleMouseMove = (event: MouseEvent<HTMLButtonElement>) => {
    if (prefersReduced) return;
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
      initial={prefersReduced ? false : { opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 'some' }}
      whileHover={
        prefersReduced
          ? undefined
          : {
              y: -3,
              boxShadow: 'var(--surface-shadow-hover)',
            }
      }
      whileTap={
        prefersReduced
          ? undefined
          : {
              y: 0,
              scale: 0.99,
            }
      }
      transition={
        prefersReduced
          ? { duration: 0 }
          : {
              opacity: { duration: 0.42, delay: index * 0.08, ease: [0.16, 1, 0.3, 1] },
              y: { duration: 0.42, delay: index * 0.08, ease: [0.16, 1, 0.3, 1] },
              boxShadow: { duration: 0.18, ease: 'easeOut' },
            }
      }
      style={
        prefersReduced
          ? undefined
          : {
              transformPerspective: 900,
              rotateX,
              rotateY,
            }
      }
      className={`ds-card-riso group flex flex-col justify-between p-6 text-left transition-colors duration-200 hover:border-[var(--orange)] hover:bg-[var(--cream-3)] cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--orange)] ${className}`.trim()}
    >
      {children}
    </m.button>
  );
}
