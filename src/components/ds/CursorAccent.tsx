import { useEffect, useRef, useState } from 'react';

type CursorLabel = 'OPEN' | 'DRAG' | 'ORIGINAL' | '';

function detectContextLabel(target: EventTarget | null): CursorLabel {
  if (!(target instanceof Element)) return '';
  if (target.closest('[data-receipt-btn="true"], [data-cursor="open"]')) {
    return 'OPEN';
  }
  if (
    target.closest(
      '[data-cursor="drag"], [draggable="true"], [aria-label="Historical events horizontal tape"], [data-drag-surface="true"]',
    )
  ) {
    return 'DRAG';
  }
  if (target.closest('[data-cursor="original"], [data-duotone]')) {
    return 'ORIGINAL';
  }
  return '';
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

export function CursorAccent() {
  const [enabled, setEnabled] = useState(false);
  const [visible, setVisible] = useState(false);
  const [label, setLabel] = useState<CursorLabel>('');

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
      const rx = ringPos.current.x + (targetPos.current.x - ringPos.current.x) * 0.24;
      const ry = ringPos.current.y + (targetPos.current.y - ringPos.current.y) * 0.24;
      ringPos.current.x = rx;
      ringPos.current.y = ry;

      if (dotRef.current) {
        dotRef.current.style.transform = `translate3d(${targetPos.current.x - 4}px, ${targetPos.current.y - 4}px, 0)`;
      }
      if (ringRef.current) {
        ringRef.current.style.transform = `translate3d(${rx - 14}px, ${ry - 14}px, 0)`;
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
      const nextLabel = detectContextLabel(e.target);
      setLabel((prev) => (prev === nextLabel ? prev : nextLabel));
      schedule();
    };

    const onLeave = () => setVisible(false);
    const onSelectionChange = () => {
      if ((window.getSelection()?.toString().trim().length ?? 0) > 0) {
        setVisible(false);
      }
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('mouseleave', onLeave);
    document.addEventListener('selectionchange', onSelectionChange);

    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('mouseleave', onLeave);
      document.removeEventListener('selectionchange', onSelectionChange);
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [enabled]);

  if (!enabled) return null;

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
        className={`fixed top-0 left-0 flex items-center justify-center rounded-full border-[1.5px] transition-opacity duration-150 ${
          visible ? 'opacity-100' : 'opacity-0'
        } ${
          label
            ? 'h-7 min-w-7 px-2 border-[var(--ink)] bg-[var(--plate)] text-[var(--on-plate)]'
            : 'h-7 w-7 border-[var(--ink)] bg-transparent'
        }`}
      >
        {label && (
          <span className="ds-mono text-[8.5px] font-bold tracking-[0.12em] leading-none">
            {label}
          </span>
        )}
      </div>
    </div>
  );
}

export default CursorAccent;
