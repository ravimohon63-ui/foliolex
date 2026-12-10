import { useEffect, useState, type RefObject } from 'react';
import {
  useInView,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useVelocity,
} from 'motion/react';
import { MOTION_SPRINGS } from './tokens';

interface NavigatorWithConnection extends Navigator {
  connection?: {
    saveData?: boolean;
  };
}

/**
 * Returns false when prefers-reduced-motion: reduce or Save-Data is enabled.
 */
export function useMotionOk(): boolean {
  const prefersReduced = useReducedMotion();
  const [saveData, setSaveData] = useState(false);

  useEffect(() => {
    if (typeof navigator === 'undefined') return;
    const nav = navigator as NavigatorWithConnection;
    setSaveData(Boolean(nav.connection?.saveData));
  }, []);

  return !prefersReduced && !saveData;
}

export function isMotionOkSnapshot(): boolean {
  if (typeof window === 'undefined') return false;
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const nav = navigator as NavigatorWithConnection;
  return !reduced && !nav.connection?.saveData;
}

export function supportsCssScrollTimeline(): boolean {
  if (typeof CSS === 'undefined' || typeof CSS.supports !== 'function') {
    return false;
  }
  return CSS.supports('animation-timeline: view()');
}

export function useScrollProgress(
  target: RefObject<HTMLElement | null>,
  offset: NonNullable<Parameters<typeof useScroll>[0]>['offset'] = ['start end', 'end start'],
) {
  return useScroll({
    target,
    offset,
  });
}

export function useInViewOnce(
  ref: RefObject<Element | null>,
  margin = '0px 0px -36px 0px',
): boolean {
  return useInView(ref, {
    once: true,
    margin: margin as never,
    amount: 'some',
  });
}

export function usePointerFine(): boolean {
  const [fine, setFine] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mq = window.matchMedia('(pointer: fine) and (hover: hover)');
    const update = () => setFine(mq.matches);
    update();
    mq.addEventListener?.('change', update);
    return () => mq.removeEventListener?.('change', update);
  }, []);

  return fine;
}

export function useMagnetic(
  ref: RefObject<HTMLElement | null>,
  { radius = 96, max = 11 }: { radius?: number; max?: number } = {},
) {
  const motionOk = useMotionOk();
  const pointerFine = usePointerFine();
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const x = useSpring(rawX, MOTION_SPRINGS.settle);
  const y = useSpring(rawY, MOTION_SPRINGS.settle);

  useEffect(() => {
    if (!motionOk || !pointerFine) {
      rawX.set(0);
      rawY.set(0);
      return;
    }
    const el = ref.current;
    if (!el) return;

    const handleMove = (event: PointerEvent) => {
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = event.clientX - cx;
      const dy = event.clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > radius || dist === 0) {
        rawX.set(0);
        rawY.set(0);
        return;
      }
      const strength = (1 - dist / radius) * max;
      rawX.set((dx / dist) * strength);
      rawY.set((dy / dist) * strength);
    };

    const handleLeave = () => {
      rawX.set(0);
      rawY.set(0);
    };

    window.addEventListener('pointermove', handleMove, { passive: true });
    el.addEventListener('pointerleave', handleLeave);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      el.removeEventListener('pointerleave', handleLeave);
    };
  }, [motionOk, pointerFine, ref, radius, max, rawX, rawY]);

  return { x, y };
}

export function useScrollVelocity() {
  const { scrollY } = useScroll();
  return useVelocity(scrollY);
}

/**
 * Sets will-change strictly for the active animation window, then clears it.
 */
export function applyTemporaryWillChange(
  element: HTMLElement | null,
  properties: string,
  durationMs: number,
): () => void {
  if (!element) return () => {};
  element.style.willChange = properties;
  const timer = window.setTimeout(() => {
    element.style.willChange = 'auto';
  }, Math.max(0, durationMs) + 40);
  return () => {
    window.clearTimeout(timer);
    if (element.style.willChange === properties) {
      element.style.willChange = 'auto';
    }
  };
}
