import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowUpRight, MessageSquareText } from 'lucide-react';
import { m } from 'motion/react';
import { armSharedTransitionSource, bindArticlePrefetch, MOTION_EASE_ARRAY, useMotionOk } from '../motion';
import {
  fetchWikipediaSearchHits,
  fetchWikipediaSummary,
} from '../services/wikipedia';
import { buildAskHref } from '../utils/routing';
import { Colophon } from './ds/Colophon';
import { FolioLogoMark } from './ds/FolioLogoMark';
import { PressJamIllustration } from './ds/PressJamIllustration';
import { PressRun } from './ds/PressRun';
import { SearchBar } from './ds/SearchBar';
import { ThemeToggle } from './ds/ThemeToggle';

interface SearchResultsPageProps {
  initialQuery: string;
  onBack: () => void;
  onSearchArticle: (title: string) => void;
  onNavigate: (href: string) => void;
}

interface HitPreview {
  thumbnailSrc?: string;
  firstSentence?: string;
}

export function SearchResultsPage({
  initialQuery,
  onBack,
  onSearchArticle,
  onNavigate,
}: SearchResultsPageProps) {
  const motionOk = useMotionOk();
  const [query, setQuery] = useState(initialQuery);
  const [hits, setHits] = useState<Array<{ title: string; snippet: string }>>([]);
  const [previews, setPreviews] = useState<Record<string, HitPreview>>({});
  const [loading, setLoading] = useState(false);
  const [activeIdx, setActiveIdx] = useState<number>(0);
  const listRef = useRef<HTMLUListElement | null>(null);

  useEffect(() => {
    const trimmed = initialQuery.trim();
    setQuery(trimmed);
    setActiveIdx(0);
    if (!trimmed) {
      setHits([]);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    fetchWikipediaSearchHits(trimmed, 10, controller.signal)
      .then((res) => {
        if (!controller.signal.aborted) {
          setHits(res);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setHits([]);
          setLoading(false);
        }
      });
    return () => controller.abort();
  }, [initialQuery]);

  // Lazy load top 6 thumbnails & lead sentences client-side
  useEffect(() => {
    if (hits.length === 0) return;
    const controller = new AbortController();
    const targets = hits.slice(0, 6);
    for (const hit of targets) {
      if (previews[hit.title]) continue;
      fetchWikipediaSummary(hit.title, controller.signal)
        .then((article) => {
          if (controller.signal.aborted || !article) return;
          const firstSentence = article.blocks?.[0]?.text?.split(/(?<=[.!?])\s+/)[0];
          setPreviews((prev) => ({
            ...prev,
            [hit.title]: {
              thumbnailSrc: article.leadImage?.src,
              firstSentence,
            },
          }));
        })
        .catch(() => undefined);
    }
    return () => controller.abort();
  }, [hits]);

  // Keyboard navigation j/k/ArrowUp/ArrowDown + Enter
  useEffect(() => {
    if (hits.length === 0) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.key === 'j' || e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIdx((i) => Math.min(hits.length - 1, i + 1));
      } else if (e.key === 'k' || e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIdx((i) => Math.max(0, i - 1));
      } else if (e.key === 'Enter' && hits[activeIdx]) {
        e.preventDefault();
        onSearchArticle(hits[activeIdx].title);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hits, activeIdx, onSearchArticle]);

  return (
    <div className="min-h-screen flex flex-col bg-[var(--paper)] text-[var(--ink)]">
      <header className="mx-auto flex w-full max-w-[1280px] items-center justify-between gap-4 border-b border-[var(--rule)] px-4 py-4 sm:px-8">
        <div className="flex items-center gap-6">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2.5 cursor-pointer"
          >
            <FolioLogoMark size={20} />
            <span className="ds-headline-sm text-[20px]">Folio</span>
          </button>
          <button type="button" onClick={onBack} className="ds-nav-link">
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" strokeWidth={1.75} />
            <span>Home</span>
          </button>
        </div>
        <ThemeToggle compact />
      </header>

      <main className="mx-auto w-full max-w-[1024px] flex-1 px-4 pt-8 pb-16 sm:px-8 sm:pt-10 sm:pb-20">
        <div className="mb-8 border-b-2 border-[var(--ink)] pb-6">
          <span className="ds-eyebrow">Full-Text Search Index · Keyboard: j / k / Enter</span>
          <div className="relative mt-2 select-none">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-0 left-0 ds-headline ds-overprint-plate text-[clamp(48px,9vw,116px)] leading-[0.88] tracking-[-0.03em]"
              style={{ transform: 'translate3d(4px, 4px, 0)' }}
            >
              Search
            </span>
            <h1 className="relative z-[1] ds-headline text-[clamp(48px,9vw,116px)] leading-[0.88] tracking-[-0.03em]">
              Search
            </h1>
          </div>
        </div>

        <SearchBar
          size="lg"
          value={query}
          onChange={setQuery}
          onSubmit={(q) => q.trim() && onNavigate(`/search?q=${encodeURIComponent(q.trim())}`)}
          placeholder="Search all Wikipedia titles…"
          className="mb-6"
        />

        {query.trim() && (
          <div className="mb-8 flex justify-end">
            <button
              type="button"
              onClick={() => onNavigate(buildAskHref(query))}
              className="ds-pill-button"
            >
              <MessageSquareText className="h-4 w-4 text-[var(--plate-ink)]" aria-hidden="true" strokeWidth={1.75} />
              <span>Ask &ldquo;{query}&rdquo; with receipts</span>
            </button>
          </div>
        )}

        {loading ? (
          <div className="space-y-4" aria-busy="true">
            <PressRun caption="Searching index…" />
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-20 border border-[var(--rule)] bg-[var(--tan)]" />
            ))}
          </div>
        ) : hits.length === 0 ? (
          <div className="mx-auto max-w-md border-[1.5px] border-dashed border-[var(--ink)] bg-[var(--paper-2)] p-8 text-center">
            <PressJamIllustration kind="crumpled" className="mb-4" />
            <p className="ds-serif text-[18px] text-[var(--ink)]">
              {query.trim() ? 'No matching results found.' : 'Enter a term to search the encyclopedia.'}
            </p>
          </div>
        ) : (
          <ul ref={listRef} className="space-y-4">
            {hits.map((hit, idx) => {
              const preview = previews[hit.title];
              const isActive = activeIdx === idx;
              return (
                <m.li
                  key={hit.title}
                  initial={motionOk ? { opacity: 0, y: 14 } : false}
                  animate={{ opacity: 1, y: 0 }}
                  transition={
                    motionOk
                      ? {
                          duration: 0.32,
                          delay: Math.min(idx * 0.045, 0.36),
                          ease: MOTION_EASE_ARRAY.out,
                        }
                      : { duration: 0 }
                  }
                >
                  <button
                    type="button"
                    {...bindArticlePrefetch(hit.title)}
                    onMouseEnter={() => setActiveIdx(idx)}
                    onClick={(e) => {
                      armSharedTransitionSource(e.currentTarget, 'title', hit.title);
                      onSearchArticle(hit.title);
                    }}
                    className={`ds-card-riso ds-card-riso-interactive flex w-full items-start gap-4 p-4 sm:p-5 text-left cursor-pointer ${
                      isActive ? 'ring-2 ring-[var(--ink)]' : ''
                    }`}
                  >
                    {preview?.thumbnailSrc && (
                      <div className="hidden sm:block h-16 w-16 shrink-0 border border-[var(--ink)] bg-[var(--tan)] overflow-hidden">
                        <img
                          src={preview.thumbnailSrc}
                          alt=""
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="ds-duotone-img h-full w-full object-cover"
                          data-duotone="true"
                        />
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="ds-article-heading text-[20px] truncate">
                          <span className="ds-mono text-[11px] font-bold text-[var(--plate-ink)] mr-2.5">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          {hit.title}
                        </h2>
                        <ArrowUpRight className="h-4 w-4 shrink-0 text-[var(--plate-ink)]" aria-hidden="true" strokeWidth={1.75} />
                      </div>
                      <p className="mt-1.5 ds-ui text-[13.5px] leading-relaxed text-[var(--ink-2)] line-clamp-2">
                        {preview?.firstSentence || `${hit.snippet}…`}
                      </p>
                    </div>
                  </button>
                </m.li>
              );
            })}
          </ul>
        )}
      </main>

      <Colophon onNavigate={onNavigate} />
    </div>
  );
}
