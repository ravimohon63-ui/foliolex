import { useEffect } from 'react';
import { getGsap } from './gsapKernel';
import { useMotionOk, usePointerFine } from './hooks';

interface LenisLike {
  raf: (time: number) => void;
  scrollTo: (target: number | string | HTMLElement, opts?: { immediate?: boolean }) => void;
  on: (event: 'scroll', cb: (args: { velocity: number; scroll: number }) => void) => void;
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

/**
 * Shared Lenis (lerp ~0.085) + GSAP ScrollTrigger rAF ticker loop,
 * plus pointer light-source & scroll-velocity amber plate misregistration driver.
 */
export function SmoothScroll({ active }: { active: boolean }) {
  const motionOk = useMotionOk();
  const pointerFine = usePointerFine();

  // Pointer light-source angle across paper + amber offset follow
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const rootStyle = document.documentElement.style;

    if (!motionOk || !pointerFine) {
      rootStyle.setProperty('--light-x', '50%');
      rootStyle.setProperty('--light-y', '32%');
      rootStyle.setProperty('--plate-shift-x', '0px');
      rootStyle.setProperty('--plate-shift-y', '0px');
      return;
    }

    let targetLightX = 50;
    let targetLightY = 32;
    let targetShiftX = 0;
    let targetShiftY = 0;
    let curShiftX = 0;
    let curShiftY = 0;
    let rafId: number | null = null;

    const tickLight = () => {
      curShiftX += (targetShiftX - curShiftX) * 0.14;
      curShiftY += (targetShiftY - curShiftY) * 0.14;
      rootStyle.setProperty('--plate-shift-x', `${curShiftX.toFixed(2)}px`);
      rootStyle.setProperty('--plate-shift-y', `${curShiftY.toFixed(2)}px`);

      if (Math.abs(targetShiftX - curShiftX) > 0.05 || Math.abs(targetShiftY - curShiftY) > 0.05) {
        rafId = window.requestAnimationFrame(tickLight);
      } else {
        rafId = null;
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const vw = Math.max(1, window.innerWidth);
      const vh = Math.max(1, window.innerHeight);
      const nx = e.clientX / vw;
      const ny = e.clientY / vh;

      targetLightX = Math.round(25 + nx * 50);
      targetLightY = Math.round(15 + ny * 55);
      rootStyle.setProperty('--light-x', `${targetLightX}%`);
      rootStyle.setProperty('--light-y', `${targetLightY}%`);

      // Amber plate shadow leans subtly opposite the light source (-2px..+2px)
      targetShiftX = Number(((0.5 - nx) * 4.2).toFixed(2));
      targetShiftY = Number(((0.5 - ny) * 4.2).toFixed(2));

      if (rafId === null) {
        rafId = window.requestAnimationFrame(tickLight);
      }
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [motionOk, pointerFine]);

  // Unified Lenis + GSAP ScrollTrigger ticker loop
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const rootStyle = document.documentElement.style;

    if (!active || !motionOk || !pointerFine) {
      activeLenis?.destroy();
      activeLenis = null;
      rootStyle.setProperty('--scroll-misreg-y', '0px');
      return;
    }

    let cancelled = false;
    let tickerFn: ((time: number) => void) | null = null;
    let gsapRef: Awaited<ReturnType<typeof getGsap>>['gsap'] | null = null;
    let settleTimer: number | null = null;

    void Promise.all([import('lenis'), getGsap()]).then(([{ default: Lenis }, gsapBundle]) => {
      if (cancelled) return;
      const { gsap, ScrollTrigger } = gsapBundle;
      gsapRef = gsap;

      const instance = new Lenis({
        lerp: 0.085,
        wheelMultiplier: 0.92,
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
      }) as unknown as LenisLike;

      activeLenis = instance;

      // Sync ScrollTrigger updates and grow amber misregistration with scroll speed
      instance.on('scroll', ({ velocity }) => {
        ScrollTrigger.update();
        const clampedVel = Math.max(-28, Math.min(28, velocity * 0.38));
        rootStyle.setProperty('--scroll-misreg-y', `${clampedVel.toFixed(2)}px`);

        if (settleTimer !== null) window.clearTimeout(settleTimer);
        settleTimer = window.setTimeout(() => {
          rootStyle.setProperty('--scroll-misreg-y', '0px');
        }, 140);
      });

      tickerFn = (time: number) => {
        instance.raf(time * 1000);
      };

      gsap.ticker.add(tickerFn);
      gsap.ticker.lagSmoothing(0);
      ScrollTrigger.refresh();
    });

    return () => {
      cancelled = true;
      if (settleTimer !== null) window.clearTimeout(settleTimer);
      if (tickerFn && gsapRef) {
        gsapRef.ticker.remove(tickerFn);
      }
      activeLenis?.destroy();
      activeLenis = null;
      rootStyle.setProperty('--scroll-misreg-y', '0px');
    };
  }, [active, motionOk, pointerFine]);

  return null;
}
