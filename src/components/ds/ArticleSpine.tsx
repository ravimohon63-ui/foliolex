import { useEffect, useState } from 'react';
import { GitBranch, Maximize2, MessageSquareText, Printer, Scale } from 'lucide-react';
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
}: ArticleSpineProps) {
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
      { rootMargin: '-12% 0px -65% 0px', threshold: 0 },
    );

    for (const sec of numberedSections) {
      const el = document.getElementById(sec.id);
      if (el) observer.observe(el);
    }

    return () => observer.disconnect();
  }, [numberedSections]);

  return (
    <aside
      data-print-hide="true"
      aria-label="Article index and controls"
      className="no-print hidden lg:block w-[232px] shrink-0"
    >
      <div className="sticky top-6 max-h-[calc(100vh-3rem)] space-y-6 overflow-y-auto pr-2">
        {/* Depth Instrument */}
        <section className="border-b border-[var(--rule)] pb-5">
          <p className="ds-eyebrow mb-2.5">Reading Depth</p>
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
            diffCount={diffCount}
          />
        </section>

        {/* Conflict Watch */}
        {(conflictCount > 0 || isCheckingDisagreements) && (
          <section className="border-b border-[var(--rule)] pb-4">
            {isCheckingDisagreements ? (
              <p className="ds-mono text-[10.5px] text-[var(--ink-3)]">
                Checking references…
              </p>
            ) : (
              <button
                type="button"
                onClick={onJumpToFirstConflict}
                className="ds-badge-clay flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left transition-transform hover:-translate-x-[1px] hover:-translate-y-[1px] cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--clay)]"
              >
                <span className="inline-flex items-center gap-1.5 ds-mono text-[10.5px] font-bold uppercase tracking-[0.06em]">
                  <Scale className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {conflictCount} {conflictCount === 1 ? 'Conflict' : 'Conflicts'}
                  </span>
                </span>
                <span className="ds-mono text-[10px]">Jump →</span>
              </button>
            )}
          </section>
        )}

        {/* Scroll-Spy Index */}
        {numberedSections.length > 0 && (
          <nav aria-label="Article table of contents" className="border-b border-[var(--rule)] pb-5">
            <p className="ds-eyebrow mb-2.5">Contents</p>
            <ul className="space-y-1">
              {numberedSections.map((section) => {
                const isActive = activeSectionId === section.id;
                return (
                  <li key={section.id}>
                    <button
                      type="button"
                      onClick={() => onSelectSection(section.id)}
                      className={`group flex w-full items-baseline gap-2 rounded-lg px-2 py-1.5 text-left transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--orange)] ${
                        isActive
                          ? 'bg-[var(--cream-2)] font-bold text-[var(--ink)]'
                          : 'text-[var(--ink-2)] hover:text-[var(--ink)]'
                      }`}
                    >
                      <span
                        className={`ds-mono shrink-0 text-[10px] font-bold ${
                          isActive ? 'text-[var(--orange)]' : 'text-[var(--ink-3)]'
                        }`}
                      >
                        {section.numberLabel}
                      </span>
                      <span className="font-['Archivo'] text-[12px] leading-snug line-clamp-2">
                        {section.title}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>
        )}

        {/* Thread Graph Mini-View */}
        {linkedEntities.length > 0 && (
          <section className="border-b border-[var(--rule)] pb-5">
            <p className="ds-eyebrow mb-2.5 flex items-center gap-1.5">
              <GitBranch className="h-3 w-3" aria-hidden="true" />
              <span>Thread Graph</span>
            </p>
            <div className="flex flex-wrap gap-1.5">
              {linkedEntities.slice(0, 8).map((entity) => (
                <button
                  key={entity}
                  type="button"
                  onClick={() => onPeekEntity(entity)}
                  className="rounded-full border border-[var(--rule)] bg-[var(--cream-2)] px-2.5 py-1 text-left font-['Archivo'] text-[11px] font-semibold text-[var(--ink-2)] hover:border-[var(--ink)] hover:text-[var(--ink)] cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--orange)]"
                >
                  {entity}
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Edition Actions */}
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={onOpenScopedAsk}
            className="inline-flex items-center gap-2 rounded-xl border border-[var(--ink)] bg-[var(--cream-2)] px-3 py-2 text-left font-['Archivo'] text-[12px] font-bold text-[var(--ink)] shadow-[2px_2px_0_var(--orange)] hover:bg-[var(--cream-3)] cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--orange)]"
          >
            <MessageSquareText className="h-3.5 w-3.5 text-[var(--orange)]" aria-hidden="true" />
            <span>Ask about this page</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleFocus}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--rule)] bg-[var(--cream-2)] px-2.5 py-1.5 font-['Archivo'] text-[11.5px] font-semibold text-[var(--ink-2)] hover:border-[var(--ink)] hover:text-[var(--ink)] cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--orange)]"
            >
              <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Focus (F)</span>
            </button>
            <button
              type="button"
              onClick={onPrint}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--rule)] bg-[var(--cream-2)] px-2.5 py-1.5 font-['Archivo'] text-[11.5px] font-semibold text-[var(--ink-2)] hover:border-[var(--ink)] hover:text-[var(--ink)] cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--orange)]"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Print</span>
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}
