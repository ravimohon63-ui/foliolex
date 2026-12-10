import { useEffect, useState } from 'react';
import { m, useMotionValueEvent, useScroll } from 'motion/react';
import { MOTION_EASE_ARRAY, MOTION_SPRINGS, useMotionOk } from '../../motion';

const STATEMENT_WORDS =
  'Wikipedia buries its sources. AI hides them. Folio prints them in the margin.'.split(' ');

function GalleyBookSpot({ active, motionOk }: { active: boolean; motionOk: boolean }) {
  return (
    <m.svg
      aria-hidden="true"
      viewBox="0 0 42 32"
      className="inline-block align-baseline mx-2 h-[0.68em] w-auto overflow-visible"
      animate={
        active
          ? { scale: 1, rotate: -4, opacity: 1 }
          : { scale: 0.84, rotate: -12, opacity: 0.35 }
      }
      transition={motionOk ? MOTION_SPRINGS.stamp : { duration: 0 }}
    >
      <rect
        x="3"
        y="5"
        width="16"
        height="22"
        rx="1.5"
        fill="var(--paper)"
        stroke="var(--ink)"
        strokeWidth="1.8"
      />
      <rect
        x="21"
        y="5"
        width="16"
        height="22"
        rx="1.5"
        fill="var(--tan)"
        stroke="var(--ink)"
        strokeWidth="1.8"
      />
      <line x1="7" y1="11" x2="15" y2="11" stroke="var(--ink)" strokeWidth="1.5" />
      <line x1="7" y1="16" x2="15" y2="16" stroke="var(--plate)" strokeWidth="2" />
      <line x1="25" y1="11" x2="33" y2="11" stroke="var(--ink)" strokeWidth="1.5" />
      <line x1="25" y1="16" x2="31" y2="16" stroke="var(--ink)" strokeWidth="1.5" />
    </m.svg>
  );
}

function HiddenPrismSpot({ active, motionOk }: { active: boolean; motionOk: boolean }) {
  return (
    <m.svg
      aria-hidden="true"
      viewBox="0 0 36 32"
      className="inline-block align-baseline mx-2 h-[0.68em] w-auto overflow-visible"
      animate={
        active
          ? { scale: 1, y: 0, opacity: 1 }
          : { scale: 0.84, y: 6, opacity: 0.3 }
      }
      transition={motionOk ? MOTION_SPRINGS.stamp : { duration: 0 }}
    >
      <rect
        x="6"
        y="4"
        width="24"
        height="24"
        fill="var(--plate)"
        transform="translate(2.5 2.5)"
      />
      <rect
        x="4"
        y="3"
        width="24"
        height="24"
        fill="var(--paper-3)"
        stroke="var(--ink)"
        strokeWidth="1.8"
      />
      <path d="M10 10 L22 20 M22 10 L10 20" stroke="var(--clay)" strokeWidth="2.2" strokeLinecap="round" />
    </m.svg>
  );
}

function BrassStampSpot({ active, motionOk }: { active: boolean; motionOk: boolean }) {
  return (
    <m.svg
      aria-hidden="true"
      viewBox="0 0 38 34"
      className="inline-block align-baseline ml-2 h-[0.72em] w-auto overflow-visible"
      animate={
        active
          ? { scale: [0.9, 1.12, 1], y: [motionOk ? -8 : 0, 0], opacity: 1 }
          : { scale: 0.85, y: -6, opacity: 0.35 }
      }
      transition={motionOk ? MOTION_SPRINGS.stamp : { duration: 0 }}
    >
      <rect x="13" y="3" width="12" height="12" rx="2" fill="var(--plate)" stroke="var(--paper)" strokeWidth="1.6" />
      <path d="M6 17 L32 17 L34 25 L4 25 Z" fill="var(--paper)" stroke="var(--ink)" strokeWidth="1.6" />
      <rect x="4" y="27" width="30" height="4" fill="var(--plate)" />
    </m.svg>
  );
}

function ManifestoWord({
  word,
  index,
  total,
  activeProgress,
  motionOk,
}: {
  word: string;
  index: number;
  total: number;
  activeProgress: number;
  motionOk: boolean;
}) {
  const threshold = index / Math.max(total, 1);
  const lit = !motionOk || activeProgress >= threshold * 0.82;

  return (
    <span className="inline-flex items-baseline">
      <m.span
        animate={{
          y: lit ? 0 : 6,
        }}
        transition={{ duration: 0.28, ease: MOTION_EASE_ARRAY.out }}
        className={`inline-block mr-[0.24em] transition-colors duration-300 ${
          lit ? 'text-[var(--paper)]' : 'text-[var(--manifesto-dim)]'
        }`}
      >
        {word}
      </m.span>
      {word === 'sources.' && <GalleyBookSpot active={lit} motionOk={motionOk} />}
      {word === 'AI' && <HiddenPrismSpot active={lit} motionOk={motionOk} />}
      {word === 'margin.' && <BrassStampSpot active={lit} motionOk={motionOk} />}
    </span>
  );
}

export function Manifesto() {
  const motionOk = useMotionOk();
  const [sectionEl, setSectionEl] = useState<HTMLElement | null>(null);
  const { scrollYProgress } = useScroll({
    target: sectionEl ? { current: sectionEl } : undefined,
    offset: ['start 0.85', 'center 0.4'],
  });
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (!motionOk) {
      setProgress(1);
    }
  }, [motionOk]);

  useMotionValueEvent(scrollYProgress, 'change', (latest) => {
    if (motionOk) {
      setProgress(latest);
    }
  });

  return (
    <section
      id="manifesto-band"
      ref={setSectionEl}
      aria-label="Folio principle"
      className="relative w-full min-h-[76svh] flex items-center bg-[var(--ink)] text-[var(--paper)] border-y-2 border-[var(--ink)] px-4 py-24 sm:px-8 sm:py-32 lg:py-40 overflow-hidden"
    >
      {/* Registration corner marks on dark press sheet */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-6 left-6 h-4 w-4 border-t-2 border-l-2 border-[var(--plate)]"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-6 right-6 h-4 w-4 border-t-2 border-r-2 border-[var(--plate)]"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-6 left-6 h-4 w-4 border-b-2 border-l-2 border-[var(--plate)]"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-6 right-6 h-4 w-4 border-b-2 border-r-2 border-[var(--plate)]"
      />

      <div className="mx-auto w-full max-w-[1320px]">
        <div className="mb-8 flex items-center justify-between border-b border-[var(--rule)]/30 pb-3">
          <span className="ds-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--paper)]">
            00 · Why Folio Exists
          </span>
          <span className="ds-mono text-[10.5px] uppercase tracking-[0.14em] text-[var(--manifesto-dim)]">
            PROOF PRESS MANIFESTO
          </span>
        </div>

        <h2
          className="ds-headline max-w-[19ch] leading-[0.92] tracking-[-0.03em]"
          style={{
            fontSize: 'clamp(40px, 7.6vw, 124px)',
            fontVariationSettings: '"wdth" 80, "wght" 750',
          }}
        >
          {STATEMENT_WORDS.map((word, idx) => (
            <ManifestoWord
              key={`${word}-${idx}`}
              word={word}
              index={idx}
              total={STATEMENT_WORDS.length}
              activeProgress={progress}
              motionOk={motionOk}
            />
          ))}
        </h2>
      </div>
    </section>
  );
}
