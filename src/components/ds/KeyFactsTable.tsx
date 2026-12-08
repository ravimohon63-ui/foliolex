import { Database } from 'lucide-react';
import type { KeyFactRow } from '../../utils/wikipediaParser';

interface KeyFactsTableProps {
  facts: readonly KeyFactRow[];
  wikidataId?: string;
  loading?: boolean;
  className?: string;
}

export function KeyFactsTable({
  facts,
  wikidataId,
  loading = false,
  className = '',
}: KeyFactsTableProps) {
  if (!loading && facts.length === 0) {
    return null;
  }

  return (
    <section
      aria-label="Wikidata key facts"
      className={`ds-card-riso p-4 sm:p-6 ${className}`.trim()}
    >
      <div className="mb-4 flex items-center justify-between gap-2 border-b border-[var(--rule)] pb-2">
        <span className="ds-eyebrow flex items-center gap-2">
          <Database className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Key Facts · Structured Index</span>
        </span>
        {wikidataId && (
          <a
            href={`https://www.wikidata.org/wiki/${encodeURIComponent(wikidataId)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="ds-mono text-[10.5px] font-semibold text-[var(--ink-3)] underline decoration-[var(--orange)] underline-offset-4 hover:text-[var(--ink)]"
          >
            {wikidataId} ↗
          </a>
        )}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2" aria-busy="true">
          <div className="h-12 rounded-lg bg-[var(--tan)] animate-pulse" />
          <div className="h-12 rounded-lg bg-[var(--tan)] animate-pulse" />
          <div className="h-12 rounded-lg bg-[var(--tan)] animate-pulse" />
          <div className="h-12 rounded-lg bg-[var(--tan)] animate-pulse" />
        </div>
      ) : (
        <dl className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
          {facts.slice(0, 4).map((fact) => (
            <div key={fact.propertyId} className="border-b border-[var(--rule-2)] pb-2">
              <dt className="ds-mono text-[10.5px] font-semibold uppercase tracking-[0.11em] text-[var(--ink-3)]">
                {fact.label}
              </dt>
              <dd className="mt-1 ds-ui text-[13.5px] font-semibold leading-snug text-[var(--ink)]">
                {fact.value}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}
