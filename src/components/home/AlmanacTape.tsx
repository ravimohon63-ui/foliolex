import { useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight, Calendar } from 'lucide-react';
import { m } from 'motion/react';
import { armSharedTransitionSource, bindArticlePrefetch, useMotionOk } from '../../motion';
import type { OnThisDayEntry } from '../../services/wikipedia';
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
    el.scrollBy({
      left: dir * Math.max(280, Math.round(el.clientWidth * 0.6)),
      behavior: motionOk ? 'smooth' : 'auto',
    });
  };

  return (
    <section
      aria-labelledby="otd-heading"
      className="mx-auto w-full max-w-[1280px] px-4 pt-8 pb-20 sm:px-8 sm:pb-24"
    >
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-[var(--rule)] pb-5">
        <div>
          <span className="ds-eyebrow flex items-center gap-2">
            <Calendar className="h-3.5 w-3.5" aria-hidden="true" strokeWidth={1.75} />
            <span>On This Day · {dateLabel || todayFormatted}</span>
          </span>
          <h2
            id="otd-heading"
            className="ds-headline mt-2 leading-[0.9] text-[var(--ink)]"
            style={{ fontSize: 'clamp(42px, 6.8vw, 96px)' }}
          >
            {todayFormatted}
          </h2>
        </div>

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

      {loading ? (
        <div className="ds-card-riso p-6">
          <PressRun caption="Setting archive tape…" />
        </div>
      ) : items.length === 0 ? (
        <div className="ds-card-riso p-6">
          <p className="ds-body text-[var(--ink-2)]">
            Archives are unavailable right now. Search any topic above to read with receipts.
          </p>
        </div>
      ) : (
        <div>
            <div
              ref={trackRef}
              tabIndex={0}
              aria-label="Historical events horizontal tape"
              onScroll={handleScroll}
              onKeyDown={(e) => {
                if (e.key === 'ArrowRight') {
                  e.preventDefault();
                  scrollByStep(1);
                } else if (e.key === 'ArrowLeft') {
                  e.preventDefault();
                  scrollByStep(-1);
                }
              }}
              className="flex gap-5 overflow-x-auto pb-4 snap-x snap-mandatory cursor-grab active:cursor-grabbing"
              style={{ scrollbarWidth: 'none' }}
            >
              {items.slice(0, 10).map((item, idx) => (
                <m.button
                  key={`${item.articleTitle}-${idx}`}
                  type="button"
                  whileTap={motionOk ? { scale: 0.99 } : undefined}
                  onClick={(e) => {
                    armSharedTransitionSource(e.currentTarget, 'title');
                    onSelectArticle(item.articleTitle);
                  }}
                  {...bindArticlePrefetch(item.articleTitle)}
                  className="group ds-card-riso flex min-w-[270px] sm:min-w-[320px] shrink-0 snap-start flex-col justify-between p-6 text-left cursor-pointer"
                >
                  <div>
                    <span
                      className="ds-headline ds-year-outline block leading-[0.88] tabular-nums"
                      style={{
                        fontSize: 'clamp(44px, 5vw, 68px)',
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
                Drag or ← / →
              </span>
            </div>
        </div>
      )}
    </section>
  );
}
