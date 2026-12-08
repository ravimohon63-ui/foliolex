import { PlateMark } from './PlateMark';

interface ColophonProps {
  className?: string;
  onNavigate?: (path: string) => void;
}

export function Colophon({ className = '', onNavigate }: ColophonProps) {
  const handleLink = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (onNavigate) {
      e.preventDefault();
      onNavigate(path);
    }
  };

  return (
    <footer
      className={`mx-auto w-full max-w-[1040px] border-t border-[var(--rule-strong)] px-4 py-8 text-[var(--ink-2)] sm:px-8 ${className}`.trim()}
    >
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-4">
          <PlateMark />
          <p className="ds-mono text-[11px] tracking-[0.08em] uppercase text-[var(--ink-3)]">
            Open encyclopedia · Wikipedia + Wikidata · Edition 001
          </p>
        </div>

        <nav aria-label="Colophon navigation" className="flex flex-wrap items-center gap-6">
          <a
            href="/ask"
            onClick={(e) => handleLink(e, '/ask')}
            className="ds-nav-link"
          >
            Ask
          </a>
          <a
            href="/compare"
            onClick={(e) => handleLink(e, '/compare')}
            className="ds-nav-link"
          >
            Compare
          </a>
          <a
            href="/notebook"
            onClick={(e) => handleLink(e, '/notebook')}
            className="ds-nav-link"
          >
            Notebook
          </a>
          <a
            href="/specimens"
            onClick={(e) => handleLink(e, '/specimens')}
            className="ds-nav-link"
          >
            Design Specimens
          </a>
        </nav>
      </div>
    </footer>
  );
}
