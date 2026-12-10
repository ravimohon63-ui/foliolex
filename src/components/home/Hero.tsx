import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AnimatePresence,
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
  MOTION_SPRINGS,
  SplitText,
  useMotionOk,
  usePointerFine,
  useScrollVelocity,
} from '../../motion';
import { playPressThock } from '../../utils/sound';
import { SearchBar } from '../ds/SearchBar';
import { PressHeroIllustration } from './PressHeroIllustration';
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
  rollingTitle?: string | null;
  onRetryProof: () => void;
  onPullRandomProof?: () => void;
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
  rollingTitle,
  onRetryProof,
  onPullRandomProof,
}: HeroProps) {
  const motionOk = useMotionOk();
  const pointerFine = usePointerFine();
  const heroSectionRef = useRef<HTMLElement | null>(null);
  const headlineWrapperRef = useRef<HTMLDivElement | null>(null);
  const searchStickRef = useRef<HTMLDivElement | null>(null);
  const pointerRafRef = useRef<number | null>(null);
  const lastPointerActiveAtRef = useRef<number>(0);

  // Keystroke letterpress 1.5px vertical kick on typesetting stick
  const [keyKick, setKeyKick] = useState(false);
  const kickTimerRef = useRef<number | null>(null);

  // Cycling mono prompt placeholder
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
    const totalCycles = Math.min(3, placeholderPrompts.length) * placeholderPrompts.length;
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

  // Idle variable-axis breathing across headline glyphs when pointer is still
  useEffect(() => {
    if (!motionOk || !pointerFine) return;
    let rafId = 0;
    let lastDraw = 0;

    const tick = (now: number) => {
      rafId = window.requestAnimationFrame(tick);
      if (now - lastPointerActiveAtRef.current < 1400) return;
      if (now - lastDraw < 48) return;
      lastDraw = now;

      const root = headlineWrapperRef.current;
      if (!root) return;
      const glyphs = root.querySelectorAll<HTMLElement>('[data-glyph="1"]');
      const len = Math.min(glyphs.length, 24);
      const t = now * 0.0016;
      for (let i = 0; i < len; i += 1) {
        const wave = (Math.sin(t - i * 0.42) + 1) * 0.5;
        const wght = Math.round(780 - wave * 110);
        const wdth = Math.round(75 + wave * 6);
        glyphs[i].style.fontVariationSettings = `"wdth" ${wdth}, "wght" ${wght}`;
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [motionOk, pointerFine]);

  // Pointer proximity effect on variable font axes
  const handleHeadlinePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!motionOk || !pointerFine || !headlineWrapperRef.current) return;
    lastPointerActiveAtRef.current = performance.now();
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
        if (dist < 180) {
          const factor = 1 - dist / 180;
          const wght = Math.round(800 - factor * 300);
          const wdth = Math.round(75 + factor * 19);
          el.style.fontVariationSettings = `"wdth" ${wdth}, "wght" ${wght}`;
        } else {
          el.style.fontVariationSettings = '"wdth" 75, "wght" 800';
        }
      }
    });
  };

  const handleHeadlinePointerLeave = () => {
    lastPointerActiveAtRef.current = 0;
    if (!headlineWrapperRef.current) return;
    const glyphs = headlineWrapperRef.current.querySelectorAll<HTMLElement>('[data-glyph="1"]');
    glyphs.forEach((el) => {
      el.style.fontVariationSettings = '"wdth" 75, "wght" 800';
    });
  };

  // Scroll-velocity driven horizontal topic strips
  useScroll();
  const velocity = useScrollVelocity();
  const row1X = useMotionValue(0);
  const row2X = useMotionValue(0);
  const row1Spring = useSpring(row1X, MOTION_SPRINGS.settle);
  const row2Spring = useSpring(row2X, MOTION_SPRINGS.settle);

  useMotionValueEvent(velocity, 'change', (v) => {
    if (!motionOk) return;
    const clamped = Math.max(-160, Math.min(160, v * 0.065));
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

  // Tactile lead-type glyphs dropped into composing tray as user types
  const leadTypeGlyphs = useMemo(() => {
    if (!query.trim()) return [];
    return Array.from(query.slice(-18)).map((ch, idx) => ({
      id: `${idx}-${ch}`,
      char: ch === ' ' ? '·' : ch,
    }));
  }, [query]);

  const handleSearchChange = (val: string) => {
    onQueryChange(val);
    if (motionOk) {
      playPressThock();
      setKeyKick(true);
      if (kickTimerRef.current) window.clearTimeout(kickTimerRef.current);
      kickTimerRef.current = window.setTimeout(() => setKeyKick(false), 65);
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
      className="relative flex min-h-[100svh] w-full flex-col justify-between overflow-x-clip px-4 pt-18 pb-7 sm:px-8 sm:pt-24 sm:pb-10"
    >
      {/* Subtle flat-riso printing press apparatus anchored behind upper-right stage on md+ */}
      <div
        aria-hidden="true"
        className="hidden md:block pointer-events-none absolute top-14 right-4 sm:right-10 w-[290px] lg:w-[360px] opacity-[0.34] lg:opacity-[0.42]"
      >
        <PressHeroIllustration />
      </div>

      <div className="relative z-[1] mx-auto grid w-full max-w-[1320px] flex-1 grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
        {/* Left: Giant edge-to-edge display press lockup + Typesetting stick + Velocity chips */}
        <div className="lg:col-span-7 flex flex-col items-start text-left">
          <div className="mb-4 flex items-center gap-3">
            <span className="ds-eyebrow">Open Encyclopedia · Verified Citations</span>
            <span className="hidden sm:inline-block ds-mono text-[10px] uppercase tracking-[0.14em] text-[var(--ink-3)]">
              PRESS NO. 01
            </span>
          </div>

          <div
            ref={headlineWrapperRef}
            onPointerMove={handleHeadlinePointerMove}
            onPointerLeave={handleHeadlinePointerLeave}
            className="relative mb-6 w-full select-none"
          >
            {/* Misregistered Plate Amber overprint ghost layer */}
            <div
              aria-hidden="true"
              className="hidden md:block pointer-events-none absolute inset-0 ds-overprint-plate ds-headline leading-[0.83] tracking-[-0.04em] opacity-90"
              style={{
                fontSize: 'clamp(74px, 14vw, 206px)',
                fontVariationSettings: '"wdth" 75, "wght" 800',
                transform:
                  'translate(var(--plate-shift-x, 4px), calc(var(--plate-shift-y, 4px) + var(--scroll-misreg-y, 0px)))',
              }}
            >
              <span className="block">Ask</span>
              <span className="block">anything.</span>
            </div>

            {/* Primary ink headline */}
            <h1
              tabIndex={-1}
              className="relative z-[1] ds-headline leading-[0.83] tracking-[-0.04em] text-[var(--ink)]"
              style={{ fontVariationSettings: '"wdth" 75, "wght" 800' }}
            >
              {/* Mobile three-line lockup at 21vw */}
              <span
                className="block md:hidden text-[21vw] leading-[0.85]"
                aria-label="Ask anything."
                style={{ textShadow: '3px 3px 0 var(--plate)' }}
              >
                <span className="block">ASK</span>
                <span className="block">ANY</span>
                <span className="block text-[var(--plate-ink)]">THING.</span>
              </span>

              {/* Desktop monumental variable typeset lockup with glyph spans */}
              <span
                className="hidden md:block"
                style={{ fontSize: 'clamp(74px, 14vw, 206px)' }}
              >
                <span className="block">
                  <SplitText mode="chars" variant="typeset" stagger={0.025} delay={0.04}>
                    Ask
                  </SplitText>
                </span>
                <span className="block">
                  <SplitText mode="chars" variant="typeset" stagger={0.024} delay={0.14}>
                    anything.
                  </SplitText>
                </span>
              </span>
            </h1>
          </div>

          <p className="ds-serif mb-6 max-w-[46ch] text-[18.5px] sm:text-[19.5px] leading-[1.52] text-[var(--ink-2)]">
            Every factual sentence carries a receipt to its cited source, surfaces verified
            disagreements, and lets you pour reading depth between plain language and technical detail.
          </p>

          {/* Giant Tactile Typesetting Composing Stick */}
          <m.div
            ref={searchStickRef}
            animate={{ y: keyKick ? 1.5 : 0 }}
            transition={{ duration: 0.06 }}
            className="w-full"
          >
            {/* Ruled pica measurement rail along top of composing stick */}
            <div
              aria-hidden="true"
              className="flex items-center justify-between border-x-2 border-t-2 border-[var(--ink)] bg-[var(--tan)] px-3 py-1"
            >
              <div className="flex items-center gap-4 ds-mono text-[9.5px] uppercase tracking-[0.14em] text-[var(--ink-2)]">
                <span>0p</span>
                <span>12p</span>
                <span className="hidden sm:inline">24p</span>
                <span className="hidden sm:inline">36p</span>
              </div>
              <span className="ds-mono text-[9.5px] font-bold uppercase tracking-[0.14em] text-[var(--ink-2)]">
                COMPOSING STICK · END WITH ? TO ASK
              </span>
            </div>

            <SearchBar
              size="lg"
              value={query}
              onChange={handleSearchChange}
              onSubmit={handleSubmit}
              placeholder={typedPlaceholder}
              className="w-full [&_form]:min-h-[68px] sm:[&_form]:min-h-[74px] [&_form]:!border-t-0 [&_input]:placeholder:font-mono [&_input]:placeholder:text-[13px]"
            />

            {/* Tactile lead-type slugs dropping into place while user types */}
            <AnimatePresence>
              {leadTypeGlyphs.length > 0 && (
                <m.div
                  aria-hidden="true"
                  initial={motionOk ? { opacity: 0, y: -4 } : false}
                  animate={{ opacity: 1, y: 0 }}
                  exit={motionOk ? { opacity: 0, y: -4 } : undefined}
                  className="mt-2 flex flex-wrap items-center gap-1 overflow-hidden border-l-2 border-[var(--plate)] pl-2.5"
                >
                  <span className="ds-mono mr-1.5 text-[9.5px] uppercase tracking-[0.12em] text-[var(--ink-3)]">
                    SET:
                  </span>
                  {leadTypeGlyphs.map((item) => (
                    <m.span
                      key={item.id}
                      initial={motionOk ? { y: -10, opacity: 0, scale: 0.85 } : false}
                      animate={{ y: 0, opacity: 1, scale: 1 }}
                      transition={MOTION_SPRINGS.stamp}
                      className="inline-flex h-6 min-w-[20px] items-center justify-center border border-[var(--ink)] bg-[var(--paper-3)] px-1 ds-mono text-[11px] font-bold text-[var(--ink)]"
                    >
                      {item.char}
                    </m.span>
                  ))}
                </m.div>
              )}
            </AnimatePresence>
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
                  data-magnetic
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
                  data-magnetic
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

        {/* Right: Floating Tilted Live ProofSheet */}
        <div className="lg:col-span-5 pt-2 lg:pt-8">
          <ProofSheet
            proof={proof}
            loading={proofLoading}
            error={proofError}
            rollingTitle={rollingTitle}
            onRetry={onRetryProof}
            onPullRandom={onPullRandomProof}
            onOpenArticle={onSelectTopic}
          />
        </div>
      </div>

      {/* Bottom vertical SCROLL ruler tick */}
      <div className="relative z-[1] mx-auto mt-8 flex w-full max-w-[1320px] items-center justify-between border-t border-[var(--rule)] pt-3">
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

        <span className="ds-mono text-[10px] uppercase tracking-[0.12em] text-[var(--ink-3)] text-right">
          ⌘K Search · ? Shortcuts · End with ? to ask
        </span>
      </div>
    </section>
  );
}
