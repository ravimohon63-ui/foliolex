import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight, Calendar } from 'lucide-react';
import { m } from 'motion/react';
import { armSharedTransitionSource, bindArticlePrefetch, useMotionOk } from '../../motion';
import type { OnThisDayEntry } from '../../services/wikipedia';
import { playPaperRustle } from '../../utils/sound';
import { PressRun } from '../ds/PressRun';

interface AlmanacTapeProps {
  dateLabel: string;
  items: OnThisDayEntry[];
  loading: boolean;
  onSelectArticle: (title: string) => void;
}

export function AlmanacTape({
  dateLabel,
  items,
  loading,
  onSelectArticle,
}: AlmanacTapeProps) {
  const motionOk = useMotionOk();
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [scrollRatio, setScrollRatio] = useState(0);

  // Momentum drag state
  const dragStateRef = useRef({
    active: false,
    startX: 0,
    startScrollLeft: 0,
    lastX: 0,
    lastTime: 0,
    velocity: 0,
    movedDist: 0,
  });
  const inertiaRafRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (inertiaRafRef.current) {
        window.cancelAnimationFrame(inertiaRafRef.current);
      }
    };
  }, []);

  const todayFormatted = new Date().toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
  });

  const handleScroll = () => {
    const el = trackRef.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    setScrollRatio(max > 0 ? el.scrollLeft / max : 0);
  };

  const scrollByStep = (dir: -1 | 1) => {
    const el = trackRef.current;
    if (!el) return;
    playPaperRustle();
    el.scrollBy({
      left: dir * Math.max(280, Math.round(el.clientWidth * 0.6)),
      behavior: motionOk ? 'smooth' : 'auto',
    });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || e.pointerType === 'touch') return;
    const el = trackRef.current;
    if (!el) return;
    if (inertiaRafRef.current) {
      window.cancelAnimationFrame(inertiaRafRef.current);
      inertiaRafRef.current = null;
    }
    dragStateRef.current = {
      active: true,
      startX: e.clientX,
      startScrollLeft: el.scrollLeft,
      lastX: e.clientX,
      lastTime: performance.now(),
      velocity: 0,
      movedDist: 0,
    };
    el.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragStateRef.current;
    if (!st.active) return;
    const el = trackRef.current;
    if (!el) return;
    const dx = e.clientX - st.startX;
    st.movedDist = Math.max(st.movedDist, Math.abs(dx));
    el.scrollLeft = st.startScrollLeft - dx;

    const now = performance.now();
    const dt = Math.max(1, now - st.lastTime);
    st.velocity = (e.clientX - st.lastX) / dt;
    st.lastX = e.clientX;
    st.lastTime = now;
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragStateRef.current;
    if (!st.active) return;
    st.active = false;
    const el = trackRef.current;
    if (el && el.hasPointerCapture(e.pointerId)) {
      el.releasePointerCapture(e.pointerId);
    }

    if (!motionOk || Math.abs(st.velocity) < 0.08 || !el) return;

    let v = -st.velocity * 18;
    const glide = () => {
      v *= 0.92;
      if (Math.abs(v) < 0.35 || !trackRef.current) {
        inertiaRafRef.current = null;
        return;
      }
      trackRef.current.scrollLeft += v;
      inertiaRafRef.current = window.requestAnimationFrame(glide);
    };
    inertiaRafRef.current = window.requestAnimationFrame(glide);
  };

  const leadItem = items[0] ?? null;
  const tapeItems = items.length > 1 ? items.slice(1, 11) : items.slice(0, 10);

  return (
    <section
      aria-labelledby="otd-heading"
      className="mx-auto w-full max-w-[1320px] px-4 pt-8 pb-20 sm:px-8 sm:pb-24"
    >
      {/* Broadsheet Front Page Masthead Banner */}
      <div className="mb-8 border-t-4 border-b-2 border-[var(--ink)] py-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--rule)] pb-2">
          <span className="ds-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--plate-ink)] flex items-center gap-2">
            <Calendar className="h-3.5 w-3.5" aria-hidden="true" strokeWidth={1.75} />
            <span>FRONT PAGE · BROADSHEET EDITION</span>
          </span>
          <span className="ds-mono text-[10px] uppercase tracking-[0.14em] text-[var(--ink-3)]">
            ON THIS DAY · {dateLabel || todayFormatted}
          </span>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2
            id="otd-heading"
            className="ds-headline leading-[0.88] text-[var(--ink)]"
            style={{ fontSize: 'clamp(44px, 7.6vw, 110px)' }}
          >
            {todayFormatted}
          </h2>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => scrollByStep(-1)}
              aria-label="Scroll earlier archive entries"
              className="ds-pill-sm !px-2.5"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" strokeWidth={1.75} />
            </button>
            <button
              type="button"
              onClick={() => scrollByStep(1)}
              aria-label="Scroll later archive entries"
              className="ds-pill-sm !px-2.5"
            >
              <ArrowRight className="h-4 w-4" aria-hidden="true" strokeWidth={1.75} />
            </button>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="ds-card-riso p-6">
          <PressRun caption="Setting broadsheet front page…" />
        </div>
      ) : items.length === 0 ? (
        <div className="ds-card-riso p-6">
          <p className="ds-body text-[var(--ink-2)]">
            Archives are unavailable right now. Search any topic above to read with receipts.
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          {/* Broadsheet Lead Dispatch Story */}
          {leadItem && (
            <div className="grid grid-cols-1 lg:grid-cols-12 border-b-2 border-[var(--ink)] pb-7 gap-6 lg:gap-8">
              <div className="lg:col-span-4 flex flex-col justify-between lg:border-r lg:border-[var(--rule)] lg:pr-6">
                <div>
                  <span className="ds-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--plate-ink)]">
                    LEAD DISPATCH · ARCHIVE NO. 01
                  </span>
                  <span
                    className="ds-headline ds-year-outline block mt-2 leading-[0.84] tabular-nums"
                    style={{ fontSize: 'clamp(58px, 6.8vw, 98px)' }}
                  >
                    {leadItem.year > 0 ? leadItem.year : `${Math.abs(leadItem.year)} BCE`}
                  </span>
                </div>

                <button
                  type="button"
                  data-magnetic
                  onClick={(e) => {
                    armSharedTransitionSource(e.currentTarget, 'title');
                    onSelectArticle(leadItem.articleTitle);
                  }}
                  {...bindArticlePrefetch(leadItem.articleTitle)}
                  className="ds-pill-button primary mt-5 self-start"
                >
                  <span>Read {leadItem.articleTitle}</span>
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" strokeWidth={1.75} />
                </button>
              </div>

              <div className="lg:col-span-8 flex flex-col justify-between">
                <div>
                  <h3
                    className="ds-headline text-[var(--ink)] leading-[0.95] tracking-[-0.025em]"
                    style={{ fontSize: 'clamp(28px, 3.8vw, 48px)' }}
                  >
                    {leadItem.articleTitle}
                  </h3>
                  <p className="ds-serif mt-4 text-[19px] sm:text-[21px] leading-[1.6] text-[var(--ink)]">
                    <span className="float-left mr-3 mt-1 border-[1.5px] border-[var(--ink)] bg-[var(--plate)] px-2.5 py-1 ds-headline text-[34px] leading-none text-[var(--on-plate)]">
                      {leadItem.text.charAt(0)}
                    </span>
                    {leadItem.text.slice(1)}
                  </p>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-[var(--rule)] pt-3">
                  <span className="ds-mono text-[10px] uppercase tracking-[0.12em] text-[var(--ink-3)]">
                    Verified Wikipedia historical entry
                  </span>
                  <span className="ds-mono text-[10px] uppercase tracking-[0.12em] text-[var(--plate-ink)]">
                    COL. 01 — LEAD
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Momentum-Draggable Horizontal Tape */}
          <div>
            <div
              ref={trackRef}
              tabIndex={0}
              data-cursor="drag"
              aria-label="Historical events horizontal tape"
              onScroll={handleScroll}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUpOrCancel}
              onPointerCancel={handlePointerUpOrCancel}
              onKeyDown={(e) => {
                if (e.key === 'ArrowRight') {
                  e.preventDefault();
                  scrollByStep(1);
                } else if (e.key === 'ArrowLeft') {
                  e.preventDefault();
                  scrollByStep(-1);
                }
              }}
              className="flex gap-5 overflow-x-auto pb-4 snap-x snap-mandatory cursor-grab active:cursor-grabbing select-none"
              style={{ scrollbarWidth: 'none' }}
            >
              {tapeItems.map((item, idx) => (
                <m.button
                  key={`${item.articleTitle}-${idx}`}
                  type="button"
                  whileTap={motionOk ? { scale: 0.985 } : undefined}
                  onClick={(e) => {
                    if (dragStateRef.current.movedDist > 8) {
                      e.preventDefault();
                      return;
                    }
                    armSharedTransitionSource(e.currentTarget, 'title');
                    onSelectArticle(item.articleTitle);
                  }}
                  {...bindArticlePrefetch(item.articleTitle)}
                  className="group ds-card-riso flex min-w-[270px] sm:min-w-[320px] shrink-0 snap-start flex-col justify-between p-6 text-left cursor-pointer"
                >
                  <div>
                    <span className="ds-mono text-[9.5px] uppercase tracking-[0.12em] text-[var(--ink-3)] block mb-1">
                      DISPATCH 0{idx + 2}
                    </span>
                    <span
                      className="ds-headline ds-year-outline block leading-[0.88] tabular-nums"
                      style={{
                        fontSize: 'clamp(44px, 5vw, 72px)',
                      }}
                    >
                      {item.year > 0 ? item.year : `${Math.abs(item.year)} BCE`}
                    </span>

                    <p className="ds-serif mt-4 text-[16px] leading-[1.58] text-[var(--ink)] line-clamp-4">
                      {item.text}
                    </p>
                  </div>

                  <span className="mt-6 inline-flex items-center gap-1.5 ds-mono text-[11px] font-semibold text-[var(--plate-ink)]">
                    <span className="truncate">{item.articleTitle}</span>
                    <ArrowUpRight
                      className="h-3.5 w-3.5 shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                      aria-hidden="true"
                      strokeWidth={1.75}
                    />
                  </span>
                </m.button>
              ))}
            </div>

            {/* Ruler tick strip tracking exact scroll progress */}
            <div className="mt-3 flex items-center gap-4">
              <div className="relative h-3 flex-1 border-b border-[var(--ink)]">
                <div className="flex justify-between px-1" aria-hidden="true">
                  {Array.from({ length: 17 }).map((_, i) => (
                    <span key={i} className="h-2 w-[1px] bg-[var(--rule)]" />
                  ))}
                </div>
                <div
                  aria-hidden="true"
                  className="absolute -bottom-[2px] left-0 h-[4px] w-16 bg-[var(--plate)] transition-transform duration-150"
                  style={{
                    transform: `translateX(${Math.round(scrollRatio * 260)}%)`,
                  }}
                />
              </div>
              <span className="ds-mono text-[10px] uppercase tracking-[0.1em] text-[var(--ink-3)] shrink-0">
                Drag with momentum or ← / →
              </span>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
