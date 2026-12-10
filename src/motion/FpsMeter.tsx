import { useEffect, useState } from 'react';

export function FpsMeter() {
  const [fps, setFps] = useState<number | null>(null);
  const enabled =
    import.meta.env.DEV &&
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('fps') === '1';

  useEffect(() => {
    if (!enabled) return;
    let frames = 0;
    let last = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      frames += 1;
      if (now - last >= 500) {
        setFps(Math.round((frames * 1000) / (now - last)));
        frames = 0;
        last = now;
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [enabled]);

  if (!enabled || fps === null) return null;

  return (
    <div
      aria-hidden="true"
      className="fixed bottom-3 right-3 z-[var(--z-grain)] rounded-[var(--r-1)] border-[1.5px] border-[var(--ink)] bg-[var(--paper-3)] px-2.5 py-1 ds-mono text-[11px] font-bold text-[var(--ink)] pointer-events-none"
    >
      {fps} FPS
    </div>
  );
}
