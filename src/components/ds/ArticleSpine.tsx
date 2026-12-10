import { useEffect, useState } from 'react';
import { Compass, GitBranch, ImageDown, Maximize2, MessageSquareText, Printer, Scale } from 'lucide-react';
import { m } from 'motion/react';
import { MOTION_EASE_ARRAY, useMotionOk } from '../../motion';
import type { ArticleSection } from '../../utils/articleSections';
import type { DepthLevel } from '../../utils/depthRewrite';
import { DepthJugControl } from './DepthJugControl';

interface ArticleSpineProps {
  depth: DepthLevel;
  onSelectDepth: (next: DepthLevel) => void;
  isRewriting: boolean;
  isLoadingBody: boolean;
  depthStatusMessage: string | null;
  showRetry: boolean;
  onRetryDepth: () => void;
  showingSourceWording: boolean;
  onToggleSourceWording: () => void;
  onHoldSourceWording?: (held: boolean) => void;
  diffCount: number;
  sections: readonly ArticleSection[];
  onSelectSection: (sectionId: string) => void;
  conflictCount: number;
  isCheckingDisagreements: boolean;
  onJumpToFirstConflict: () => void;
  linkedEntities: readonly string[];
  onPeekEntity: (title: string) => void;
  onOpenScopedAsk: () => void;
  onToggleFocus: () => void;
  onPrint: () => void;
  onOpenConstellation?: () => void;
  onExportPoster?: () => void;
  readingMinutesLeft?: number;
}

export function ArticleSpine({
  depth,
  onSelectDepth,
  isRewriting,
  isLoadingBody,
  depthStatusMessage,
  showRetry,
  onRetryDepth,
  showingSourceWording,
  onToggleSourceWording,
  onHoldSourceWording,
  diffCount,
  sections,
  onSelectSection,
  conflictCount,
  isCheckingDisagreements,
  onJumpToFirstConflict,
  linkedEntities,
  onPeekEntity,
  onOpenScopedAsk,
  onToggleFocus,
  onPrint,
  onOpenConstellation,
  onExportPoster,
  readingMinutesLeft,
}: ArticleSpineProps) {
  const motionOk = useMotionOk();
  const numberedSections = sections.filter(
    (s): s is ArticleSection & { numberLabel: string; title: string } =>
      Boolean(s.numberLabel && s.title),
  );
  const [activeSectionId, setActiveSectionId] = useState<string>(
    numberedSections[0]?.id ?? '',
  );

  useEffect(() => {
    if (numberedSections.length === 0 || typeof IntersectionObserver === 'undefined') {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]?.target?.id) {
          setActiveSectionId(visible[0].target.id);
        }
      },
      { rootMargin: '-14% 0px -65% 0px', threshold: 0 },
    );

    for (const sec of numberedSections) {
      const el = document.getElementById(sec.id);
      if (el) observer.observe(el);
    }

    return () => observer.disconnect();
  }, [numberedSections]);

  const activeIdx = Math.max(
    0,
    numberedSections.findIndex((s) => s.id === activeSectionId),
  );
  const remainingMinutes =
    typeof readingMinutesLeft === 'number'
      ? Math.max(
          1,
          Math.round(
            readingMinutesLeft *
              (1 - activeIdx / Math.max(numberedSections.length, 1)),
          ),
        )
      : null;

  return (
    <aside
      data-print-hide="true"
      aria-label="Article spine ruler and reading depth"
      className="no-print hidden lg:block lg:sticky lg:top-16 lg:self-start w-[220px] shrink-0"
    >
      <div className="max-h-[calc(100vh-5rem)] space-y-6 overflow-y-auto pr-2">
        {/* Spine Vertical Ruler Index */}
        {numberedSections.length > 0 && (
          <nav aria-label="Article table of contents ruler" className="border-b border-[var(--rule)] pb-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className="ds-eyebrow">Contents Ruler</span>
              {remainingMinutes !== null && (
                <span className="ds-mono text-[10px] text-[var(--ink-3)] tabular-nums">
                  {remainingMinutes}m left
                </span>
              )}
            </div>

            <div className="relative pl-3.5 border-l border-[var(--rule)]">
              {/* Gliding plate active marker along ruler */}
              <m.span
                aria-hidden="true"
                animate={{
                  y: activeIdx * 34,
                }}
                transition={
                  motionOk
                    ? { duration: 0.24, ease: MOTION_EASE_ARRAY.out }
                    : { duration: 0 }
                }
                className="absolute -left-[2.5px] top-1.5 h-4 w-[4px] bg-[var(--plate)]"
              />

              <ul className="space-y-1">
                {numberedSections.map((section) => {
                  const isActive = activeSectionId === section.id;
                  return (
                    <li key={section.id} className="min-h-[30px] flex items-center">
                      <button
                        type="button"
                        onClick={() => onSelectSection(section.id)}
                        className={`group flex w-full items-baseline gap-2 py-1 text-left transition-colors cursor-pointer ${
                          isActive
                            ? 'font-bold text-[var(--ink)]'
                            : 'text-[var(--ink-3)] hover:text-[var(--ink)]'
                        }`}
                      >
                        <span
                          className={`ds-mono shrink-0 text-[10px] font-bold ${
                            isActive ? 'text-[var(--plate-ink)]' : 'text-[var(--ink-3)]'
                          }`}
                        >
                          {section.numberLabel}
                        </span>
                        <span className="ds-ui text-[12px] leading-snug truncate">
                          {section.title}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          </nav>
        )}

        {/* Docked 96x140 Depth Jug */}
        <section className="border-b border-[var(--rule)] pb-5">
          <p className="ds-eyebrow mb-3">Reading Depth</p>
          <DepthJugControl
            variant="spine"
            depth={depth}
            onSelectDepth={onSelectDepth}
            isRewriting={isRewriting}
            disabled={isRewriting || isLoadingBody}
            statusMessage={isLoadingBody ? null : depthStatusMessage}
            showRetry={showRetry}
            onRetry={onRetryDepth}
            showingSourceWording={showingSourceWording}
            onToggleSourceWording={onToggleSourceWording}
            onHoldSourceWording={onHoldSourceWording}
            diffCount={diffCount}
          />
        </section>

        {/* Conflict Watch */}
        {(conflictCount > 0 || isCheckingDisagreements) && (
          <section className="border-b border-[var(--rule)] pb-4">
            {isCheckingDisagreements ? (
              <p className="ds-mono text-[10.5px] text-[var(--ink-3)]">
                Checking other references…
              </p>
            ) : (
              <button
                type="button"
                onClick={onJumpToFirstConflict}
                className="ds-badge-clay flex w-full items-center justify-between gap-2 px-3 py-2 text-left transition-transform hover:-translate-x-[1px] hover:-translate-y-[1px] cursor-pointer"
              >
                <span className="inline-flex items-center gap-1.5 ds-mono text-[10.5px] font-bold uppercase tracking-[0.06em]">
                  <Scale className="h-3.5 w-3.5" aria-hidden="true" strokeWidth={1.75} />
                  <span>
                    {conflictCount} {conflictCount === 1 ? 'Conflict' : 'Conflicts'}
                  </span>
                </span>
                <span className="ds-mono text-[10px]">Jump →</span>
              </button>
            )}
          </section>
        )}

        {/* Thread Entities */}
        {linkedEntities.length > 0 && (
          <section className="border-b border-[var(--rule)] pb-5">
            <div className="mb-2 flex items-center justify-between gap-2">
              <p className="ds-eyebrow flex items-center gap-1.5">
                <GitBranch className="h-3 w-3" aria-hidden="true" strokeWidth={1.75} />
                <span>Thread Graph</span>
              </p>
              {onOpenConstellation && (
                <button
                  type="button"
                  onClick={onOpenConstellation}
                  className="inline-flex items-center gap-1 ds-mono text-[10px] font-bold uppercase tracking-[0.06em] text-[var(--plate-ink)] underline decoration-[var(--plate)] underline-offset-2 cursor-pointer"
                >
                  <Compass className="h-3 w-3" aria-hidden="true" />
                  <span>Map</span>
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {linkedEntities.slice(0, 7).map((entity) => (
                <button
                  key={entity}
                  type="button"
                  onClick={() => onPeekEntity(entity)}
                  className="border border-[var(--rule)] bg-[var(--paper-2)] px-2 py-1 ds-ui text-[11px] font-medium text-[var(--ink-2)] transition-colors hover:border-[var(--plate)] hover:text-[var(--ink)] cursor-pointer"
                >
                  {entity}
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Actions */}
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={onOpenScopedAsk}
            className="ds-pill-sm w-full justify-start"
          >
            <MessageSquareText className="h-3.5 w-3.5 text-[var(--plate-ink)]" aria-hidden="true" strokeWidth={1.75} />
            <span>Ask about this page</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleFocus}
              className="ds-pill-sm flex-1"
            >
              <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" strokeWidth={1.75} />
              <span>Focus (F)</span>
            </button>
            <button
              type="button"
              onClick={onPrint}
              className="ds-pill-sm flex-1"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" strokeWidth={1.75} />
              <span>Print</span>
            </button>
          </div>

          {onExportPoster && (
            <button
              type="button"
              onClick={onExportPoster}
              className="ds-pill-sm w-full justify-start"
            >
              <ImageDown className="h-3.5 w-3.5 text-[var(--plate-ink)]" aria-hidden="true" strokeWidth={1.75} />
              <span>Print riso poster (.png)</span>
            </button>
          )}
        </div>
      </div>
    </aside>
  );
}
