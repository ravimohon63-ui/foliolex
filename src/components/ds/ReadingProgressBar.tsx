import { useEffect, useState } from 'react';
import { m, useReducedMotion, useScroll, useSpring } from 'motion/react';
import { computeScrollProgress } from '../../utils/articleSections';

interface ReadingProgressBarProps {
  contentKey?: string | number;
}

export function ReadingProgressBar({ contentKey }: ReadingProgressBarProps) {
  const prefersReduced = useReducedMotion();
  const [ariaPercent, setAriaPercent] = useState(0);
  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 240,
    damping: 32,
    restDelta: 0.001,
  });

  useEffect(() => {
    let rafId: number | null = null;
    const syncAria = () => {
      rafId = null;
      const ratio = computeScrollProgress(
        window.scrollY,
        document.documentElement.scrollHeight,
        window.innerHeight,
      );
      setAriaPercent(Math.round(ratio * 100));
    };
    const schedule = () => {
      if (rafId === null) rafId = window.requestAnimationFrame(syncAria);
    };
    syncAria();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule, { passive: true });
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [contentKey]);

  return (
    <div
      role="progressbar"
      aria-label="Reading progress"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={ariaPercent}
      data-testid="reading-progress-bar"
      className="no-print pointer-events-none fixed top-0 right-0 left-0 z-50 h-[3px] bg-[var(--rule-2)]"
    >
      <m.div
        data-testid="reading-progress-fill"
        className="h-full w-full origin-left bg-[var(--plate)]"
        style={{ scaleX: prefersReduced ? scrollYProgress : smoothProgress }}
      />
    </div>
  );
}
