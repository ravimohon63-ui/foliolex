import { useEffect, useState } from 'react';
import { m, useMotionValueEvent, useScroll } from 'motion/react';
import { MOTION_EASE_ARRAY, useMotionOk } from '../../motion';

const STATEMENT_WORDS =
  'Wikipedia buries its sources. AI hides them. Folio prints them in the margin.'.split(' ');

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
  const lit = !motionOk || activeProgress >= threshold * 0.85;

  return (
    <m.span
      animate={{ opacity: lit ? 1 : 0.52 }}
      transition={{ duration: 0.22, ease: MOTION_EASE_ARRAY.out }}
      className="inline-block mr-[0.26em] text-[var(--paper)]"
    >
      {word}
    </m.span>
  );
}

export function Manifesto() {
  const motionOk = useMotionOk();
  const [sectionEl, setSectionEl] = useState<HTMLElement | null>(null);
  const { scrollYProgress } = useScroll({
    target: sectionEl ? { current: sectionEl } : undefined,
    offset: ['start 0.85', 'center 0.42'],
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
      className="w-full bg-[var(--ink)] text-[var(--paper)] border-y-2 border-[var(--ink)] px-4 py-20 sm:px-8 sm:py-28 lg:py-36"
    >
      <div className="mx-auto w-full max-w-[1280px]">
        <span className="ds-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--plate-ink)] block mb-6" style={{ color: 'var(--paper)', opacity: 0.72 }}>
          00 · Why Folio Exists
        </span>

        <h2
          className="ds-headline max-w-[18ch] leading-[0.94] tracking-[-0.025em]"
          style={{
            fontSize: 'clamp(38px, 6.8vw, 108px)',
            fontVariationSettings: '"wdth" 82, "wght" 700',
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
