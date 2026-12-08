import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowUpRight, MessageSquareText } from 'lucide-react';
import { fetchWikipediaSearchHits } from '../services/wikipedia';
import { buildAskHref } from '../utils/routing';
import { Colophon } from './ds/Colophon';
import { Headline } from './ds/Headline';
import { PillButton } from './ds/PillButton';
import { SearchBar } from './ds/SearchBar';
import { ThemeToggle } from './ds/ThemeToggle';

interface SearchResultsPageProps {
  initialQuery: string;
  onBack: () => void;
  onSearchArticle: (title: string) => void;
  onNavigate: (href: string) => void;
}

export function SearchResultsPage({
  initialQuery,
  onBack,
  onSearchArticle,
  onNavigate,
}: SearchResultsPageProps) {
  const [query, setQuery] = useState(initialQuery);
  const [hits, setHits] = useState<Array<{ title: string; snippet: string }>>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const trimmed = initialQuery.trim();
    setQuery(trimmed);
    if (!trimmed) {
      setHits([]);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    fetchWikipediaSearchHits(trimmed, 12, controller.signal)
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

  return (
    <div className="min-h-screen flex flex-col bg-[var(--cream)] text-[var(--ink)]">
      <header className="mx-auto flex w-full max-w-[1040px] items-center justify-between gap-4 border-b border-[var(--rule)] px-4 py-5 sm:px-8">
        <button type="button" onClick={onBack} className="ds-nav-link">
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Home</span>
        </button>
        <ThemeToggle compact />
      </header>

      <main className="mx-auto w-full max-w-[1024px] flex-1 px-4 pt-6 pb-16 sm:px-8 sm:pt-8 sm:pb-20">
        <div className="mx-auto max-w-3xl">
          <span className="ds-eyebrow block text-center">Full-Text Search Index</span>
          <Headline align="center" className="mt-2 mb-6">
            Search
          </Headline>

          <SearchBar
            size="lg"
            value={query}
            onChange={setQuery}
            onSubmit={(q) => q.trim() && onNavigate(`/search?q=${encodeURIComponent(q.trim())}`)}
            placeholder="Search all Wikipedia titles…"
            className="mb-8"
          />

          {query.trim() && (
            <div className="mb-6 flex justify-end">
              <button
                type="button"
                onClick={() => onNavigate(buildAskHref(query))}
                className="ds-pill-button"
              >
                <MessageSquareText className="h-4 w-4 text-[var(--orange-ink)]" aria-hidden="true" />
                <span>Ask &ldquo;{query}&rdquo; with receipts</span>
              </button>
            </div>
          )}

          {loading ? (
            <div className="space-y-4" aria-busy="true">
              {[0, 1, 2, 3, 4].map((i) => (
                <div key={i} className="h-24 rounded-2xl bg-[var(--tan)] animate-pulse" />
              ))}
            </div>
          ) : hits.length === 0 ? (
            <p className="py-12 text-center ds-body text-[var(--ink-2)]">
              {query.trim() ? 'No matching results found.' : 'Enter a term to search the encyclopedia.'}
            </p>
          ) : (
            <ul className="space-y-4">
              {hits.map((hit) => (
                <li key={hit.title}>
                  <button
                    type="button"
                    onClick={() => onSearchArticle(hit.title)}
                    className="ds-card-riso ds-card-riso-interactive flex w-full flex-col p-4 sm:p-6 text-left cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="ds-article-heading text-[20px]">
                        {hit.title}
                      </h2>
                      <ArrowUpRight className="h-4 w-4 shrink-0 text-[var(--orange-ink)]" aria-hidden="true" />
                    </div>
                    <p className="mt-2 ds-ui text-[13.5px] leading-relaxed text-[var(--ink-2)]">
                      {hit.snippet}…
                    </p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </main>

      <Colophon onNavigate={onNavigate} />
    </div>
  );
}
