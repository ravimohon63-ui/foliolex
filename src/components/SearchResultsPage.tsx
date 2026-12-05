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
      <header className="mx-auto flex w-full max-w-4xl items-center justify-between gap-3 px-6 pt-6 pb-4 sm:px-10">
        <PillButton onClick={onBack}>
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back</span>
        </PillButton>
        <ThemeToggle compact />
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-6 pt-6 pb-20 sm:px-10">
        <span className="ds-eyebrow block text-center">Full-Text Search Index</span>
        <Headline className="mt-2 mb-6 text-center">Search</Headline>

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
              className="ds-pill-button min-h-[36px] px-3.5 py-1 text-[12px]"
            >
              <MessageSquareText className="h-3.5 w-3.5 text-[var(--orange)]" aria-hidden="true" />
              <span>Ask &ldquo;{query}&rdquo; with receipts</span>
            </button>
          </div>
        )}

        {loading ? (
          <div className="space-y-3" aria-busy="true">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="h-20 rounded-2xl bg-[var(--tan)] animate-pulse" />
            ))}
          </div>
        ) : hits.length === 0 ? (
          <p className="py-10 text-center ds-body text-[var(--ink-2)]">
            {query.trim() ? 'No matching results found.' : 'Enter a term to search the encyclopedia.'}
          </p>
        ) : (
          <ul className="space-y-3.5">
            {hits.map((hit) => (
              <li key={hit.title}>
                <button
                  type="button"
                  onClick={() => onSearchArticle(hit.title)}
                  className="ds-card-riso flex w-full flex-col rounded-2xl p-4 sm:p-5 text-left transition-transform hover:-translate-x-[1px] hover:-translate-y-[1px] cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-['Newsreader'] text-[20px] font-semibold text-[var(--ink)]">
                      {hit.title}
                    </h2>
                    <ArrowUpRight className="h-4 w-4 shrink-0 text-[var(--orange)]" aria-hidden="true" />
                  </div>
                  <p className="mt-1.5 font-['Archivo'] text-[13px] leading-relaxed text-[var(--ink-2)]">
                    {hit.snippet}…
                  </p>
                </button>
              </li>
            ))}
          </ul>
        )}
      </main>

      <Colophon onNavigate={onNavigate} />
    </div>
  );
}
