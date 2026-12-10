import { useEffect, useState } from 'react';
import { m, useReducedMotion } from 'motion/react';

interface PressRunProps {
  caption?: string;
  className?: string;
}

export function PressRun({
  caption = 'Setting type…',
  className = '',
}: PressRunProps) {
  const prefersReduced = useReducedMotion();
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (!prefersReduced) return;
    const id = window.setInterval(() => {
      setStep((prev) => (prev + 1) % 3);
    }, 600);
    return () => window.clearInterval(id);
  }, [prefersReduced]);

  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex flex-col gap-2.5 py-2 ${className}`.trim()}
    >
      <div className="flex items-center justify-between gap-3">
        <span className="ds-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--plate-ink)]">
          {caption}
        </span>
        {prefersReduced && (
          <span aria-hidden="true" className="inline-flex items-center gap-1.5">
            {[0, 1, 2].map((idx) => (
              <span
                key={idx}
                className="h-1.5 w-1.5 rounded-[var(--r-0)] transition-opacity duration-150"
                style={{
                  backgroundColor: 'var(--ink)',
                  opacity: step === idx ? 1 : 0.22,
                }}
              />
            ))}
          </span>
        )}
      </div>

      <div
        aria-hidden="true"
        className="relative h-[12px] w-full overflow-hidden bg-transparent"
      >
        {/* 2px ink rail over tan track */}
        <div className="absolute inset-x-0 top-1/2 h-[3px] -translate-y-1/2 bg-[var(--tan)]" />
        <div className="absolute inset-x-0 top-1/2 h-[2px] -translate-y-1/2 bg-[var(--ink)]/35" />

        {!prefersReduced ? (
          <m.div
            className="absolute left-0 top-0 h-[12px] w-[12px] bg-[var(--ink)] border border-[var(--ink)]"
            style={{
              boxShadow: '2px 2px 0 var(--plate)',
            }}
            initial={{ x: 0 }}
            animate={{ x: ['0%', 'calc(100% - 12px)', '0%'] }}
            transition={{
              duration: 1.2,
              repeat: Infinity,
              ease: [0.65, 0, 0.35, 1],
            }}
          />
        ) : (
          <div className="absolute left-0 top-1/2 h-[2px] w-1/3 -translate-y-1/2 bg-[var(--ink)]" />
        )}
      </div>
    </div>
  );
}
