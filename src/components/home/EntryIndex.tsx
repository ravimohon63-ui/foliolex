import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, ChevronDown } from 'lucide-react';
import { m, useMotionValue, useSpring } from 'motion/react';
import {
  armSharedTransitionSource,
  bindArticlePrefetch,
  MOTION_DURATIONS_S,
  MOTION_EASE_ARRAY,
  MOTION_SPRINGS,
  useMotionOk,
  usePointerFine,
} from '../../motion';
import { fetchWikipediaSummary } from '../../services/wikipedia';
import { buildArticleHref, buildCompareHref } from '../../utils/routing';

interface EntrySpec {
  num: string;
  tag: string;
  title: string;
  subtitle: string;
  summaryTitle: string;
  href: string;
}

const ENTRIES: readonly EntrySpec[] = [
  {
    num: '01',
    tag: 'Concept',
    title: 'Understand a concept',
    subtitle: 'Photosynthesis poured at Simple reading depth with proof corrections',
    summaryTitle: 'Photosynthesis',
    href: buildArticleHref('Photosynthesis', { depth: 'simple' }),
  },
  {
    num: '02',
    tag: 'Biography',
    title: 'Trace a life',
    subtitle: 'Ada Lovelace with Wikidata key facts, portraits, and interactive timeline',
    summaryTitle: 'Ada Lovelace',
    href: buildArticleHref('Ada Lovelace'),
  },
  {
    num: '03',
    tag: 'Compare',
    title: 'Compare two things',
    subtitle: 'Align shared Wikidata facts and common references for Quantum computing × AI',
    summaryTitle: 'Quantum computing',
    href: buildCompareHref('Quantum computing', 'Artificial intelligence'),
  },
  {
    num: '04',
    tag: 'Controversy',
    title: 'Follow a controversy',
    subtitle: 'Inspect Climate change with live verification against referenced reports',
    summaryTitle: 'Climate change',
    href: buildArticleHref('Climate change'),
  },
] as const;

interface EntryIndexProps {
  onNavigate: (href: string) => void;
}

export function EntryIndex({ onNavigate }: EntryIndexProps) {
  const motionOk = useMotionOk();
  const pointerFine = usePointerFine();
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [expandedTouchIdx, setExpandedTouchIdx] = useState<number | null>(null);
  const [thumbsByTitle, setThumbsByTitle] = useState<Record<string, string | null>>({});
  const containerRef = useRef<HTMLDivElement | null>(null);

  const cursorX = useMotionValue(-300);
  const cursorY = useMotionValue(-300);
  const previewX = useSpring(cursorX, MOTION_SPRINGS.settle);
  const previewY = useSpring(cursorY, MOTION_SPRINGS.settle);

  // Fetch 4 live Wikipedia thumbnails cleanly once
  useEffect(() => {
    const controller = new AbortController();
    Promise.all(
      ENTRIES.map(async (entry) => {
        const summary = await fetchWikipediaSummary(entry.summaryTitle, controller.signal).catch(
          () => null,
        );
        return [entry.summaryTitle, summary?.leadImage?.src ?? null] as const;
      }),
    )
      .then((pairs) => {
        if (controller.signal.aborted) return;
        const map: Record<string, string | null> = {};
        for (const [title, src] of pairs) {
          map[title] = src;
        }
        setThumbsByTitle(map);
      })
      .catch(() => undefined);

    return () => controller.abort();
  }, []);

  const handleContainerPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!motionOk || !pointerFine || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    cursorX.set(e.clientX - rect.left + 28);
    cursorY.set(e.clientY - rect.top - 96);
  };

  const activeEntry = hoveredIdx !== null ? ENTRIES[hoveredIdx] : null;
  const activeThumb = activeEntry ? thumbsByTitle[activeEntry.summaryTitle] : null;

  return (
    <section
      aria-labelledby="entry-index-heading"
      className="mx-auto w-full max-w-[1280px] px-4 py-16 sm:px-8 sm:py-24"
    >
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-[var(--rule)] pb-4">
        <div>
          <span className="ds-eyebrow">Index · Four Ways In</span>
          <h2 id="entry-index-heading" className="ds-section-heading mt-1.5">
            Start here
          </h2>
        </div>
        <span className="ds-mono text-[10.5px] uppercase tracking-[0.12em] text-[var(--ink-3)]">
          01 — 04 Live Editions
        </span>
      </div>

      <div
        ref={containerRef}
        onPointerMove={handleContainerPointerMove}
        onPointerLeave={() => setHoveredIdx(null)}
        className="relative divide-y divide-[var(--rule)] border-y-2 border-[var(--ink)]"
      >
        {ENTRIES.map((entry, idx) => {
          const isDimmed = hoveredIdx !== null && hoveredIdx !== idx;
          const isTouchOpen = expandedTouchIdx === idx;
          const thumbSrc = thumbsByTitle[entry.summaryTitle];
          const prefetch = bindArticlePrefetch(entry.summaryTitle);

          return (
            <div key={entry.num} className="group">
              <button
                type="button"
                onPointerEnter={(e) => {
                  setHoveredIdx(idx);
                  prefetch.onPointerEnter(e);
                }}
                onPointerLeave={prefetch.onPointerLeave}
                onFocus={(e) => {
                  setHoveredIdx(idx);
                  prefetch.onFocus(e);
                }}
                onBlur={(e) => {
                  setHoveredIdx((prev) => (prev === idx ? null : prev));
                  prefetch.onBlur(e);
                }}
                onTouchStart={prefetch.onTouchStart}
                onClick={(e) => {
                  if (!pointerFine) {
                    setExpandedTouchIdx((prev) => (prev === idx ? null : idx));
                    return;
                  }
                  const headingEl = e.currentTarget.querySelector<HTMLElement>('[data-entry-title]');
                  armSharedTransitionSource(headingEl ?? e.currentTarget, 'title');
                  onNavigate(entry.href);
                }}
                style={{ opacity: isDimmed ? 0.35 : 1 }}
                className="flex w-full flex-col gap-3 py-6 text-left transition-opacity duration-200 md:flex-row md:items-center md:justify-between md:py-8 cursor-pointer"
              >
                <div className="flex items-baseline gap-4 sm:gap-7">
                  <span className="ds-mono text-[13px] font-bold text-[var(--plate-ink)] shrink-0">
                    {entry.num}
                  </span>
                  <div>
                    <span className="ds-mono text-[10px] uppercase tracking-[0.14em] text-[var(--ink-3)] block mb-1">
                      {entry.tag}
                    </span>
                    <span
                      data-entry-title
                      className="ds-headline block text-[var(--ink)] leading-[0.94] tracking-[-0.025em]"
                      style={{ fontSize: 'clamp(36px, 6.2vw, 88px)' }}
                    >
                      {entry.title}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-5 pl-8 md:pl-0 md:max-w-[360px]">
                  <p className="ds-serif text-[16px] sm:text-[17px] italic leading-snug text-[var(--ink-2)]">
                    {entry.subtitle}
                  </p>
                  {pointerFine ? (
                    <ArrowUpRight
                      aria-hidden="true"
                      strokeWidth={1.75}
                      className="h-6 w-6 shrink-0 text-[var(--plate-ink)] transition-transform duration-200 group-hover:translate-x-1 group-hover:-translate-y-1"
                    />
                  ) : (
                    <ChevronDown
                      aria-hidden="true"
                      strokeWidth={1.75}
                      className={`h-5 w-5 shrink-0 text-[var(--plate-ink)] transition-transform duration-200 ${
                        isTouchOpen ? 'rotate-180' : ''
                      }`}
                    />
                  )}
                </div>
              </button>

              {/* Touch accordion detail */}
              {!pointerFine && isTouchOpen && (
                <div className="mb-6 ml-8 flex flex-col gap-4 border-l-2 border-[var(--plate)] pl-4">
                  {thumbSrc && (
                    <div className="ds-duotone-frame w-44 aspect-[4/3]">
                      <img
                        src={thumbSrc}
                        alt={entry.summaryTitle}
                        loading="lazy"
                        decoding="async"
                        data-duotone="true"
                        referrerPolicy="no-referrer"
                        className="ds-duotone-img h-full w-full object-cover"
                      />
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => onNavigate(entry.href)}
                    className="ds-pill-button primary self-start"
                  >
                    <span>Open {entry.summaryTitle}</span>
                    <ArrowUpRight className="h-4 w-4" aria-hidden="true" strokeWidth={1.75} />
                  </button>
                </div>
              )}
            </div>
          );
        })}

        {/* Floating cursor-following duotone preview on pointer: fine */}
        {pointerFine && motionOk && activeEntry && activeThumb && (
          <m.div
            aria-hidden="true"
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: MOTION_DURATIONS_S.d200, ease: MOTION_EASE_ARRAY.out }}
            style={{
              x: previewX,
              y: previewY,
              rotate: -2.5,
            }}
            className="pointer-events-none absolute top-0 left-0 z-20 hidden w-[210px] border-[1.5px] border-[var(--ink)] bg-[var(--paper-3)] p-1.5 lg:block"
          >
            <div className="ds-duotone-frame aspect-[4/3] w-full">
              <img
                src={activeThumb}
                alt=""
                data-duotone="true"
                referrerPolicy="no-referrer"
                className="ds-duotone-img h-full w-full object-cover"
              />
            </div>
            <span className="mt-1.5 block ds-mono text-[10px] uppercase tracking-[0.1em] text-[var(--ink-2)] truncate">
              {activeEntry.summaryTitle}
            </span>
          </m.div>
        )}
      </div>
    </section>
  );
}
