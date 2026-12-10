import { useEffect, useRef } from 'react';

const KONAMI_SEQUENCE = [
  'arrowup',
  'arrowup',
  'arrowdown',
  'arrowdown',
  'arrowleft',
  'arrowright',
  'arrowleft',
  'arrowright',
  'b',
  'a',
];

export function EasterEggs() {
  const keyHistoryRef = useRef<string[]>([]);
  const stetTimerRef = useRef<number | null>(null);
  const misregTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const normalized = e.key.toLowerCase();
      const next = [...keyHistoryRef.current, normalized].slice(-12);
      keyHistoryRef.current = next;

      // Silent easter egg #1: typing "stet" flashes crisp STET badge over visible [n] marks for 1.2s
      const tailChars = next.slice(-4).join('');
      if (tailChars === 'stet') {
        document.documentElement.dataset.stetFlash = 'true';
        if (stetTimerRef.current) window.clearTimeout(stetTimerRef.current);
        stetTimerRef.current = window.setTimeout(() => {
          delete document.documentElement.dataset.stetFlash;
        }, 1200);
        return;
      }

      // Silent easter egg #2: Konami code drifts plates into misregistration mode for 5s
      if (next.length >= KONAMI_SEQUENCE.length) {
        const tailSeq = next.slice(-KONAMI_SEQUENCE.length);
        const matched = KONAMI_SEQUENCE.every((token, idx) => tailSeq[idx] === token);
        if (matched) {
          const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
          if (!reduced) {
            document.documentElement.dataset.misregister = 'true';
            if (misregTimerRef.current) window.clearTimeout(misregTimerRef.current);
            misregTimerRef.current = window.setTimeout(() => {
              delete document.documentElement.dataset.misregister;
            }, 5000);
          }
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      if (stetTimerRef.current) window.clearTimeout(stetTimerRef.current);
      if (misregTimerRef.current) window.clearTimeout(misregTimerRef.current);
      delete document.documentElement.dataset.stetFlash;
      delete document.documentElement.dataset.misregister;
    };
  }, []);

  return null;
}

export default EasterEggs;
