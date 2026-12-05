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
      className={`mx-auto w-full max-w-6xl border-t-2 border-[var(--ink)] px-6 py-8 text-[var(--ink-2)] sm:px-10 ${className}`.trim()}
    >
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-3">
          <PlateMark />
          <p className="ds-mono text-[11px] tracking-[0.08em] uppercase">
            Printed from the open web · Wikipedia + Wikidata · Edition 001
          </p>
        </div>

        <nav aria-label="Colophon navigation" className="flex flex-wrap items-center gap-4 text-[12px] font-semibold">
          <a
            href="/ask"
            onClick={(e) => handleLink(e, '/ask')}
            className="underline decoration-[var(--orange)] decoration-2 underline-offset-4 hover:text-[var(--ink)]"
          >
            Ask
          </a>
          <a
            href="/notebook"
            onClick={(e) => handleLink(e, '/notebook')}
            className="underline decoration-[var(--orange)] decoration-2 underline-offset-4 hover:text-[var(--ink)]"
          >
            Notebook
          </a>
          <a
            href="/specimens"
            onClick={(e) => handleLink(e, '/specimens')}
            className="underline decoration-[var(--orange)] decoration-2 underline-offset-4 hover:text-[var(--ink)]"
          >
            Design Specimens
          </a>
        </nav>
      </div>
    </footer>
  );
}
