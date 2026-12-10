import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowUpRight, ChevronRight, FileText, Layers, X } from 'lucide-react';
import { m } from 'motion/react';
import { MOTION_SPRINGS, useMotionOk } from '../../motion';
import { fetchEntityPeek, type EntityPeekData } from '../../services/wikipedia';
import { DuotoneFigure } from './DuotoneFigure';
import { PressRun } from './PressRun';

interface EntityPeekPanelProps {
  stack: readonly string[];
  onPushEntity: (title: string) => void;
  onPopEntity: () => void;
  onJumpStackIndex: (index: number) => void;
  onClose: () => void;
  onOpenFullArticle: (title: string) => void;
}

export function EntityPeekPanel({
  stack,
  onPushEntity,
  onPopEntity,
  onJumpStackIndex,
  onClose,
  onOpenFullArticle,
}: EntityPeekPanelProps) {
  const motionOk = useMotionOk();
  const activeTitle = stack[stack.length - 1] ?? '';
  const collapsedHops = stack.slice(0, -1);
  const [data, setData] = useState<EntityPeekData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!activeTitle) {
      setData(null);
      setError(null);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setError(null);

    fetchEntityPeek(activeTitle, controller.signal)
      .then((res) => {
        if (controller.signal.aborted) return;
        setData(res);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError('Could not load a preview for this topic right now.');
        setLoading(false);
      });

    return () => controller.abort();
  }, [activeTitle]);

  useEffect(() => {
    if (!activeTitle) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (stack.length > 1) {
          onPopEntity();
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [activeTitle, stack.length, onPopEntity, onClose]);

  if (!activeTitle) {
    return null;
  }

  return (
    <div
      className="no-print fixed inset-0 z-[var(--z-sheet)] flex justify-end"
      role="presentation"
    >
      {/* Dim background article to 55% visibility (45% ink veil) */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 bg-[var(--ink)]/45 transition-opacity"
      />

      {/* Right-edge stacked vertical tabs for prior hops */}
      {collapsedHops.length > 0 && (
        <div
          aria-label="Previous entity hops"
          className="relative z-10 hidden sm:flex flex-col items-end justify-start gap-2 pt-20 pr-0"
        >
          {collapsedHops.map((hopTitle, idx) => (
            <button
              key={`${hopTitle}-${idx}`}
              type="button"
              onClick={() => onJumpStackIndex(idx)}
              title={`Return to ${hopTitle}`}
              className="flex h-28 w-8 items-center justify-center border-y-[1.5px] border-l-[1.5px] border-[var(--ink)] bg-[var(--paper-2)] hover:bg-[var(--tan)] cursor-pointer overflow-hidden"
            >
              <span
                className="ds-mono text-[10px] font-bold uppercase tracking-[0.08em] text-[var(--ink)] whitespace-nowrap"
                style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
              >
                0{idx + 1} · {hopTitle.slice(0, 16)}
              </span>
            </button>
          ))}
        </div>
      )}

      <m.aside
        role="dialog"
        aria-label={`Entity preview: ${activeTitle}`}
        data-testid="entity-peek-panel"
        initial={motionOk ? { x: 64, scaleX: 0.92, opacity: 0 } : false}
        animate={{ x: 0, scaleX: 1, opacity: 1 }}
        transition={motionOk ? MOTION_SPRINGS.press : { duration: 0 }}
        style={{ transformOrigin: 'right center' }}
        className="relative z-10 flex h-full w-full sm:w-[min(92vw,440px)] flex-col border-l-2 border-[var(--ink)] bg-[var(--paper)] text-[var(--ink)] overflow-y-auto"
      >
        {/* Top bar & mono breadcrumb trail */}
        <div className="sticky top-0 z-10 border-b border-[var(--rule)] bg-[var(--paper-2)] px-4 py-4 sm:px-6">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {stack.length > 1 && (
                <button
                  type="button"
                  onClick={onPopEntity}
                  aria-label="Back to previous entity"
                  className="ds-pill-sm !px-2.5"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" strokeWidth={1.75} />
                </button>
              )}
              <span className="ds-eyebrow flex items-center gap-2">
                <Layers className="h-3.5 w-3.5 text-[var(--plate-ink)]" aria-hidden="true" strokeWidth={1.75} />
                <span>Follow the Thread · Hop {stack.length}</span>
              </span>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close entity peek"
              className="inline-flex h-8 w-8 items-center justify-center border border-[var(--rule)] bg-[var(--paper-3)] text-[var(--ink-2)] hover:border-[var(--ink)] hover:text-[var(--ink)] cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" strokeWidth={1.75} />
            </button>
          </div>

          {stack.length > 0 && (
            <nav
              aria-label="Entity trail"
              className="mt-3 flex items-center gap-1.5 overflow-x-auto pb-1 ds-mono text-[10.5px]"
              style={{ scrollbarWidth: 'none' }}
            >
              {stack.map((item, idx) => {
                const isLast = idx === stack.length - 1;
                return (
                  <span key={`${item}-${idx}`} className="inline-flex items-center gap-1 shrink-0">
                    {idx > 0 && (
                      <ChevronRight className="h-3 w-3 text-[var(--ink-3)]" aria-hidden="true" />
                    )}
                    <button
                      type="button"
                      disabled={isLast}
                      onClick={() => onJumpStackIndex(idx)}
                      className={`px-2 py-0.5 border font-semibold ${
                        isLast
                          ? 'border-[var(--ink)] bg-[var(--ink)] text-[var(--paper)]'
                          : 'border-[var(--rule)] bg-[var(--paper-3)] text-[var(--ink-2)] hover:border-[var(--ink)] hover:text-[var(--ink)] cursor-pointer'
                      }`}
                    >
                      {item}
                    </button>
                  </span>
                );
              })}
            </nav>
          )}
        </div>

        {/* Entity body */}
        <div className="flex-1 p-4 sm:p-6">
          {loading && !data ? (
            <div className="space-y-4 py-4" aria-busy="true">
              <PressRun caption={`Pulling ${activeTitle}…`} />
              <div className="space-y-3 pt-2">
                <div className="h-7 w-3/4 bg-[var(--tan)]" />
                <div className="h-40 w-full bg-[var(--tan)]" />
                <div className="h-4 w-full bg-[var(--tan)]" />
                <div className="h-4 w-5/6 bg-[var(--tan)]" />
              </div>
            </div>
          ) : error && !data ? (
            <div className="border-2 border-[var(--clay)] bg-[var(--clay-soft)] p-4">
              <p className="ds-body text-[var(--ink)] mb-4">{error}</p>
              <button
                type="button"
                onClick={() => onOpenFullArticle(activeTitle)}
                className="ds-pill-sm"
              >
                Open full article
              </button>
            </div>
          ) : data ? (
            <div className="space-y-6">
              <div>
                <h2 className="ds-headline-sm text-[30px] sm:text-[36px] leading-[0.95] text-balance">
                  {data.title}
                </h2>
                {data.description && (
                  <p className="mt-2 ds-serif text-[16px] italic text-[var(--ink-2)]">
                    {data.description}
                  </p>
                )}

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-2 ds-mono text-[10.5px] font-semibold text-[var(--plate-ink)]">
                    <FileText className="h-3 w-3" aria-hidden="true" strokeWidth={1.75} />
                    <span>{data.receiptCount} receipts indexed</span>
                  </span>
                </div>
              </div>

              {data.image && (
                <DuotoneFigure
                  figure={{
                    src: data.image.src,
                    originalSrc: data.image.src,
                    alt: data.image.alt,
                    caption: data.description || data.title,
                    attribution: 'Wikimedia Commons',
                    width: data.image.width,
                    height: data.image.height,
                  }}
                  requireRealCaption={false}
                  className="my-2"
                />
              )}

              <p className="ds-serif text-[17.5px] leading-[1.62] text-[var(--ink)]">
                {data.extract}
              </p>

              {data.facts.length > 0 && (
                <div className="ds-card-riso p-4">
                  <p className="ds-eyebrow mb-2">Key Facts</p>
                  <dl className="space-y-2">
                    {data.facts.slice(0, 4).map((fact) => {
                      const canHop = [
                        'P61', 'P170', 'P112', 'P800', 'P101', 'P17', 'P50', 'P31', 'P36', 'P131',
                      ].includes(fact.propertyId);
                      const parts = fact.value.split(' · ').map((s) => s.trim()).filter(Boolean);
                      return (
                        <div
                          key={fact.propertyId}
                          className="flex items-baseline justify-between gap-4 border-b border-[var(--rule-2)] pb-2 last:border-none last:pb-0"
                        >
                          <dt className="ds-mono text-[10px] uppercase tracking-[0.08em] text-[var(--ink-3)] shrink-0">
                            {fact.label}
                          </dt>
                          <dd className="text-right ds-ui text-[12.5px] font-semibold text-[var(--ink)]">
                            {canHop ? (
                              <span className="inline-flex flex-wrap justify-end gap-x-2 gap-y-1">
                                {parts.map((part, pIdx) => (
                                  <button
                                    key={`${fact.propertyId}-${part}`}
                                    type="button"
                                    onClick={() => onPushEntity(part)}
                                    className="underline decoration-[var(--plate)] decoration-2 underline-offset-4 hover:text-[var(--plate-ink)] cursor-pointer"
                                  >
                                    {part}
                                    {pIdx < parts.length - 1 ? ' ·' : ''}
                                  </button>
                                ))}
                              </span>
                            ) : (
                              fact.value
                            )}
                          </dd>
                        </div>
                      );
                    })}
                  </dl>
                </div>
              )}

              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => onOpenFullArticle(data.title)}
                  className="ds-pill-button primary"
                >
                  <span>Open full edition</span>
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" strokeWidth={1.75} />
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </m.aside>
    </div>
  );
}
