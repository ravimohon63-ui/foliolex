import { useEffect } from 'react';
import { useMotionOk, usePointerFine } from './hooks';

interface LenisLike {
  raf: (time: number) => void;
  scrollTo: (target: number | string | HTMLElement, opts?: { immediate?: boolean }) => void;
  destroy: () => void;
}

let activeLenis: LenisLike | null = null;

/**
 * Route programmatic vertical scrolls through Lenis when active on Home or Specimens,
 * otherwise fall back cleanly to native window.scrollTo.
 */
export function scrollFolioTo(
  target: number | string | HTMLElement,
  opts?: { immediate?: boolean },
): void {
  if (activeLenis) {
    activeLenis.scrollTo(target, { immediate: opts?.immediate });
    return;
  }
  if (typeof window === 'undefined') return;
  if (typeof target === 'number') {
    window.scrollTo({ top: target, behavior: opts?.immediate ? 'auto' : 'smooth' });
  } else if (typeof target === 'string') {
    const el = document.querySelector<HTMLElement>(target);
    el?.scrollIntoView({ behavior: opts?.immediate ? 'auto' : 'smooth' });
  } else if (target instanceof HTMLElement) {
    target.scrollIntoView({ behavior: opts?.immediate ? 'auto' : 'smooth' });
  }
}

export function SmoothScroll({ active }: { active: boolean }) {
  const motionOk = useMotionOk();
  const pointerFine = usePointerFine();

  useEffect(() => {
    if (!active || !motionOk || !pointerFine) {
      activeLenis?.destroy();
      activeLenis = null;
      return;
    }

    let cancelled = false;
    let rafId = 0;

    void import('lenis').then(({ default: Lenis }) => {
      if (cancelled) return;
      const instance = new Lenis({
        lerp: 0.1,
        wheelMultiplier: 0.9,
        smoothWheel: true,
        prevent: (node) => {
          const activeEl = document.activeElement;
          if (
            activeEl &&
            (activeEl.tagName === 'INPUT' ||
              activeEl.tagName === 'TEXTAREA' ||
              (activeEl as HTMLElement).isContentEditable)
          ) {
            return true;
          }
          return (
            node instanceof HTMLElement &&
            Boolean(node.closest('input, textarea, [data-lenis-prevent]'))
          );
        },
      });

      activeLenis = instance;

      const loop = (time: number) => {
        if (cancelled) return;
        instance.raf(time);
        rafId = window.requestAnimationFrame(loop);
      };
      rafId = window.requestAnimationFrame(loop);
    });

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      activeLenis?.destroy();
      activeLenis = null;
    };
  }, [active, motionOk, pointerFine]);

  return null;
}
