import { useEffect, useRef, useState } from 'react';

type CursorMode = 'default' | 'loupe' | 'stamp' | 'drag' | 'original' | 'pull';

function detectContextMode(target: EventTarget | null): CursorMode {
  if (!(target instanceof Element)) return 'default';
  if (target.closest('[data-receipt-btn="true"], [data-cursor="open"], [data-cursor="loupe"]')) {
    return 'loupe';
  }
  if (target.closest('[data-verify-btn="true"], [data-cursor="stamp"]')) {
    return 'stamp';
  }
  if (
    target.closest(
      '[data-cursor="drag"], [draggable="true"], [aria-label="Historical events horizontal tape"], [data-drag-surface="true"]',
    )
  ) {
    return 'drag';
  }
  if (target.closest('[data-cursor="original"], [data-duotone]')) {
    return 'original';
  }
  if (target.closest('[data-cursor="graph"], [data-cursor="pull"]')) {
    return 'pull';
  }
  return 'default';
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  if (target.closest('input, textarea, select, [contenteditable="true"]')) return true;
  const active = document.activeElement;
  if (
    active instanceof HTMLElement &&
    (active.tagName === 'INPUT' ||
      active.tagName === 'TEXTAREA' ||
      active.tagName === 'SELECT' ||
      active.isContentEditable)
  ) {
    return true;
  }
  return false;
}

const MODE_LABELS: Record<Exclude<CursorMode, 'default'>, string> = {
  loupe: 'SLIP',
  stamp: 'STAMP',
  drag: 'DRAG',
  original: 'ORIGINAL',
  pull: 'PULL',
};

export function CursorAccent() {
  const [enabled, setEnabled] = useState(false);
  const [visible, setVisible] = useState(false);
  const [mode, setMode] = useState<CursorMode>('default');
  const [pressed, setPressed] = useState(false);

  const dotRef = useRef<HTMLDivElement | null>(null);
  const ringRef = useRef<HTMLDivElement | null>(null);
  const targetPos = useRef({ x: -100, y: -100 });
  const ringPos = useRef({ x: -100, y: -100 });
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const fineMq = window.matchMedia('(pointer: fine)');
    const reduceMq = window.matchMedia('(prefers-reduced-motion: reduce)');

    const sync = () => {
      setEnabled(fineMq.matches && !reduceMq.matches);
    };
    sync();

    fineMq.addEventListener('change', sync);
    reduceMq.addEventListener('change', sync);
    return () => {
      fineMq.removeEventListener('change', sync);
      reduceMq.removeEventListener('change', sync);
    };
  }, []);

  useEffect(() => {
    if (!enabled) return;

    const step = () => {
      const rx = ringPos.current.x + (targetPos.current.x - ringPos.current.x) * 0.22;
      const ry = ringPos.current.y + (targetPos.current.y - ringPos.current.y) * 0.22;
      ringPos.current.x = rx;
      ringPos.current.y = ry;

      if (dotRef.current) {
        dotRef.current.style.transform = `translate3d(${targetPos.current.x - 4}px, ${targetPos.current.y - 4}px, 0)`;
      }
      if (ringRef.current) {
        ringRef.current.style.transform = `translate3d(${rx - 18}px, ${ry - 18}px, 0)`;
      }

      if (
        Math.abs(targetPos.current.x - rx) > 0.2 ||
        Math.abs(targetPos.current.y - ry) > 0.2
      ) {
        rafRef.current = window.requestAnimationFrame(step);
      } else {
        rafRef.current = null;
      }
    };

    const schedule = () => {
      if (rafRef.current === null) {
        rafRef.current = window.requestAnimationFrame(step);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') {
        setVisible(false);
        return;
      }
      const hasSelection = (window.getSelection()?.toString().trim().length ?? 0) > 0;
      if (isEditableTarget(e.target) || hasSelection) {
        setVisible(false);
        return;
      }

      targetPos.current.x = e.clientX;
      targetPos.current.y = e.clientY;
      setVisible(true);
      const nextMode = detectContextMode(e.target);
      setMode((prev) => (prev === nextMode ? prev : nextMode));
      schedule();
    };

    const onPointerDown = () => setPressed(true);
    const onPointerUp = () => setPressed(false);
    const onLeave = () => setVisible(false);
    const onSelectionChange = () => {
      if ((window.getSelection()?.toString().trim().length ?? 0) > 0) {
        setVisible(false);
      }
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    document.addEventListener('mouseleave', onLeave);
    document.addEventListener('selectionchange', onSelectionChange);

    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      document.removeEventListener('mouseleave', onLeave);
      document.removeEventListener('selectionchange', onSelectionChange);
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [enabled]);

  if (!enabled) return null;

  const activeLabel = mode !== 'default' ? MODE_LABELS[mode] : '';

  return (
    <div
      aria-hidden="true"
      className="no-print pointer-events-none fixed inset-0 overflow-hidden"
      style={{ zIndex: 'var(--z-cursor)' }}
    >
      <div
        ref={dotRef}
        className={`fixed top-0 left-0 h-2 w-2 rounded-full bg-[var(--ink)] transition-opacity duration-150 ${
          visible ? 'opacity-90' : 'opacity-0'
        }`}
      />
      <div
        ref={ringRef}
        className={`fixed top-0 left-0 flex items-center justify-center border-[1.5px] transition-[opacity,border-radius,background-color] duration-150 ${
          visible ? 'opacity-100' : 'opacity-0'
        } ${
          mode === 'stamp'
            ? 'h-9 min-w-[54px] rounded-[2px] border-[var(--ink)] bg-[var(--sage)] text-[var(--paper-3)] px-2'
            : mode === 'loupe'
              ? 'h-9 min-w-[52px] rounded-full border-[var(--ink)] bg-[var(--plate)] text-[var(--on-plate)] px-2 shadow-[2px_2px_0_0_var(--ink)]'
              : mode !== 'default'
                ? 'h-9 min-w-[50px] rounded-full border-[var(--ink)] bg-[var(--plate)] text-[var(--on-plate)] px-2.5'
                : 'h-9 w-9 rounded-full border-[var(--ink)] bg-transparent'
        }`}
        style={{
          scale: pressed ? '0.88' : '1',
        }}
      >
        {mode === 'loupe' && (
          <svg viewBox="0 0 14 14" className="mr-1 h-3 w-3 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8">
            <circle cx="6" cy="6" r="4" />
            <line x1="9" y1="9" x2="13" y2="13" />
          </svg>
        )}
        {activeLabel && (
          <span className="ds-mono text-[8.5px] font-bold tracking-[0.12em] leading-none">
            {activeLabel}
          </span>
        )}
      </div>
    </div>
  );
}

export default CursorAccent;
