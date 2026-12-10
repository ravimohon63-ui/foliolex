import { useEffect, useMemo, useRef, useState } from 'react';
import {
  m,
  useMotionValue,
  useMotionValueEvent,
  useScroll,
  useSpring,
  useTransform,
} from 'motion/react';
import {
  armSharedTransitionSource,
  bindArticlePrefetch,
  MOTION_DURATIONS_S,
  MOTION_EASE_ARRAY,
  MOTION_SPRINGS,
  SplitText,
  useMotionOk,
  usePointerFine,
  useScrollVelocity,
} from '../../motion';
import { SearchBar } from '../ds/SearchBar';
import { ProofSheet, type LiveProofData } from './ProofSheet';

interface HeroProps {
  query: string;
  onQueryChange: (nextValue: string) => void;
  onSubmitQuery: (query: string) => void;
  onSelectTopic: (topic: string) => void;
  suggestions: readonly string[];
  placeholderPrompts: readonly string[];
  proof: LiveProofData | null;
  proofLoading: boolean;
  proofError: boolean;
  onRetryProof: () => void;
}

export function Hero({
  query,
  onQueryChange,
  onSubmitQuery,
  onSelectTopic,
  suggestions,
  placeholderPrompts,
  proof,
  proofLoading,
  proofError,
  onRetryProof,
}: HeroProps) {
  const motionOk = useMotionOk();
  const pointerFine = usePointerFine();
  const heroSectionRef = useRef<HTMLElement | null>(null);
  const headlineWrapperRef = useRef<HTMLDivElement | null>(null);
  const searchStickRef = useRef<HTMLDivElement | null>(null);
  const pointerRafRef = useRef<number | null>(null);

  // Keystroke letterpress 1px vertical kick on typesetting stick
  const [keyKick, setKeyKick] = useState(false);
  const kickTimerRef = useRef<number | null>(null);

  // Cycling mono prompt placeholder (3 real prompts, stops after 3 cycles)
  const [typedPlaceholder, setTypedPlaceholder] = useState<string>(
    placeholderPrompts[0] || 'Ask anything or search Wikipedia…',
  );

  useEffect(() => {
    if (!motionOk || placeholderPrompts.length === 0 || query.length > 0) {
      setTypedPlaceholder(placeholderPrompts[0] || 'Search Wikipedia or ask a question…');
      return;
    }

    let cancelled = false;
    let timer = 0;
    const totalCycles = Math.min(3, placeholderPrompts.length * 1) * placeholderPrompts.length;
    let step = 0;

    const typeNext = () => {
      if (cancelled) return;
      if (step >= Math.min(6, totalCycles)) {
        setTypedPlaceholder(placeholderPrompts[0]);
        return;
      }

      const full = placeholderPrompts[step % placeholderPrompts.length];
      let charIdx = 0;

      const tickChar = () => {
        if (cancelled) return;
        charIdx += 1;
        setTypedPlaceholder(full.slice(0, charIdx));
        if (charIdx < full.length) {
          timer = window.setTimeout(tickChar, 32);
        } else {
          step += 1;
          timer = window.setTimeout(typeNext, 2200);
        }
      };

      setTypedPlaceholder('');
      timer = window.setTimeout(tickChar, 180);
    };

    timer = window.setTimeout(typeNext, 900);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [motionOk, placeholderPrompts, query.length]);

  // Single pointermove listener adjusting variable font axis on nearest headline glyphs (capped at 40)
  const handleHeadlinePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!motionOk || !pointerFine || !headlineWrapperRef.current) return;
    const clientX = e.clientX;
    const clientY = e.clientY;
    if (pointerRafRef.current) return;

    pointerRafRef.current = window.requestAnimationFrame(() => {
      pointerRafRef.current = null;
      const root = headlineWrapperRef.current;
      if (!root) return;
      const glyphs = Array.from(root.querySelectorAll<HTMLElement>('[data-glyph="1"]')).slice(0, 40);
      for (const el of glyphs) {
        const rect = el.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const dist = Math.hypot(clientX - cx, clientY - cy);
        if (dist < 160) {
          const factor = 1 - dist / 160;
          const wght = Math.round(800 - factor * 280);
          const wdth = Math.round(75 + factor * 17);
          el.style.fontVariationSettings = `"wdth" ${wdth}, "wght" ${wght}`;
        } else {
          el.style.fontVariationSettings = '"wdth" 75, "wght" 800';
        }
      }
    });
  };

  const handleHeadlinePointerLeave = () => {
    if (!headlineWrapperRef.current) return;
    const glyphs = headlineWrapperRef.current.querySelectorAll<HTMLElement>('[data-glyph="1"]');
    glyphs.forEach((el) => {
      el.style.fontVariationSettings = '"wdth" 75, "wght" 800';
    });
  };

  // Scroll-velocity driven horizontal topic strips (opposite directions, rest when still)
  useScroll();
  const velocity = useScrollVelocity();
  const row1X = useMotionValue(0);
  const row2X = useMotionValue(0);
  const row1Spring = useSpring(row1X, MOTION_SPRINGS.settle);
  const row2Spring = useSpring(row2X, MOTION_SPRINGS.settle);

  useMotionValueEvent(velocity, 'change', (v) => {
    if (!motionOk) return;
    const clamped = Math.max(-140, Math.min(140, v * 0.06));
    row1X.set(-clamped);
    row2X.set(clamped);
  });

  // Hero scroll cue tick progress
  const { scrollYProgress: heroScrollProgress } = useScroll({
    target: heroSectionRef,
    offset: ['start start', 'end start'],
  });
  const scrollTickScale = useTransform(heroScrollProgress, [0, 0.85], [0.18, 1]);

  const row1Topics = useMemo(() => suggestions.slice(0, 6), [suggestions]);
  const row2Topics = useMemo(() => suggestions.slice(6, 12), [suggestions]);

  const handleSearchChange = (val: string) => {
    onQueryChange(val);
    if (motionOk) {
      setKeyKick(true);
      if (kickTimerRef.current) window.clearTimeout(kickTimerRef.current);
      kickTimerRef.current = window.setTimeout(() => setKeyKick(false), 60);
    }
  };

  const handleSubmit = (submitted: string) => {
    if (searchStickRef.current) {
      armSharedTransitionSource(searchStickRef.current, 'title');
    }
    onSubmitQuery(submitted);
  };

  return (
    <section
      id="hero-search-section"
      ref={heroSectionRef}
      aria-label="Search Folio"
      className="relative flex min-h-[100svh] w-full flex-col justify-between overflow-x-clip px-4 pt-20 pb-8 sm:px-8 sm:pt-24 sm:pb-10"
    >
      <div className="mx-auto grid w-full max-w-[1280px] flex-1 grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
        {/* Left: Giant display press lockup + Typesetting stick + Velocity chips */}
        <div className="lg:col-span-7 flex flex-col items-start text-left">
          <span className="ds-eyebrow mb-4">
            Open Encyclopedia · Verified Citations
          </span>

          <div
            ref={headlineWrapperRef}
            onPointerMove={handleHeadlinePointerMove}
            onPointerLeave={handleHeadlinePointerLeave}
            className="relative mb-6 w-full select-none"
          >
            {/* Primary ink headline with kerning-locked orange plate offset */}
            <h1
              tabIndex={-1}
              className="relative z-[1] ds-headline leading-[0.86] tracking-[-0.035em] text-[var(--ink)]"
              style={{
                fontVariationSettings: '"wdth" 75, "wght" 800',
                textShadow: '4px 4px 0 var(--plate)',
              }}
            >
              {/* Mobile three-line lockup at 22vw */}
              <span
                className="block md:hidden text-[20vw] leading-[0.86]"
                aria-label="Ask anything."
              >
                <span className="block">ASK</span>
                <span className="block">ANY</span>
                <span className="block text-[var(--plate-ink)]">THING.</span>
              </span>

              {/* Desktop variable typeset lockup with glyph spans */}
              <span
                className="hidden md:inline-block"
                style={{ fontSize: 'clamp(64px, 11vw, 168px)' }}
              >
                <SplitText mode="chars" variant="typeset" stagger={0.028} delay={0.05}>
                  Ask anything.
                </SplitText>
              </span>
            </h1>
          </div>

          <p className="ds-serif mb-6 max-w-[46ch] text-[19px] leading-[1.52] text-[var(--ink-2)]">
            Every factual sentence carries a receipt to its cited source, surfaces verified
            disagreements, and lets you pour reading depth between plain language and technical detail.
          </p>

          {/* Typesetting Stick Search Input */}
          <m.div
            ref={searchStickRef}
            animate={{ y: keyKick ? 1 : 0 }}
            transition={{ duration: 0.06 }}
            className="w-full"
          >
            <SearchBar
              size="lg"
              value={query}
              onChange={handleSearchChange}
              onSubmit={handleSubmit}
              placeholder={typedPlaceholder}
              className="w-full [&_form]:min-h-[68px] sm:[&_form]:min-h-[72px] [&_input]:placeholder:font-mono [&_input]:placeholder:text-[13px]"
            />
          </m.div>

          {/* Two opposite scroll-velocity rows of suggested topic chips */}
          <div className="mt-5 w-full overflow-hidden space-y-2.5" aria-label="Suggested topics">
            <m.div
              style={{ x: motionOk ? row1Spring : 0 }}
              className="flex flex-wrap md:flex-nowrap items-center gap-2"
            >
              {row1Topics.map((topic) => (
                <button
                  key={topic}
                  type="button"
                  onClick={() => onSelectTopic(topic)}
                  {...bindArticlePrefetch(topic)}
                  className="ds-pill-sm shrink-0"
                >
                  {topic}
                </button>
              ))}
            </m.div>

            <m.div
              style={{ x: motionOk ? row2Spring : 0 }}
              className="flex flex-wrap md:flex-nowrap items-center gap-2"
            >
              {row2Topics.map((topic) => (
                <button
                  key={topic}
                  type="button"
                  onClick={() => onSelectTopic(topic)}
                  {...bindArticlePrefetch(topic)}
                  className="ds-pill-sm shrink-0"
                >
                  {topic}
                </button>
              ))}
            </m.div>
          </div>
        </div>

        {/* Right: Tilted Live ProofSheet */}
        <div className="lg:col-span-5 pt-2 lg:pt-6">
          <ProofSheet
            proof={proof}
            loading={proofLoading}
            error={proofError}
            onRetry={onRetryProof}
            onOpenArticle={onSelectTopic}
          />
        </div>
      </div>

      {/* Bottom vertical SCROLL ruler tick */}
      <div className="mx-auto mt-8 flex w-full max-w-[1280px] items-center justify-between border-t border-[var(--rule)] pt-3">
        <div className="flex items-center gap-3">
          <div
            aria-hidden="true"
            className="relative h-5 w-[3px] bg-[var(--tan)] overflow-hidden"
          >
            <m.div
              className="absolute inset-0 bg-[var(--plate)] origin-top"
              style={{ scaleY: motionOk ? scrollTickScale : 1 }}
            />
          </div>
          <span className="ds-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-3)]">
            Scroll
          </span>
        </div>

        <span className="ds-mono text-[10px] uppercase tracking-[0.12em] text-[var(--ink-3)]">
          Press ⌘K anywhere to search · End a query with ? to ask
        </span>
      </div>
    </section>
  );
}
