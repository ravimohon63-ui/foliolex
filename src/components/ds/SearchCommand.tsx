import { useEffect, useRef, useState } from 'react';
import {
  BookMarked,
  Compass,
  GitCompareArrows,
  MessageSquareText,
  Palette,
  Search,
  Sparkles,
  SunMoon,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useTheme } from '../../contexts/ThemeContext';
import { fetchWikipediaOpensearch } from '../../services/wikipedia';
import {
  buildArticleHref,
  buildAskHref,
  buildCompareHref,
  buildSearchHref,
} from '../../utils/routing';

interface SearchCommandProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (href: string) => void;
}

export function SearchCommand({ open, onClose, onNavigate }: SearchCommandProps) {
  const { theme, toggleTheme } = useTheme();
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [soundOn, setSoundOn] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    try {
      setSoundOn(window.localStorage.getItem('folio:sound:v1') === 'on');
    } catch {
      setSoundOn(false);
    }
  }, [open]);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setSuggestions([]);
      return;
    }
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 30);
    return () => window.clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      fetchWikipediaOpensearch(trimmed, 6, controller.signal)
        .then((hits) => {
          if (!controller.signal.aborted) setSuggestions(hits);
        })
        .catch(() => {
          if (!controller.signal.aborted) setSuggestions([]);
        });
    }, 200);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [open, query]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const go = (href: string) => {
    onClose();
    onNavigate(href);
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-start justify-center px-4 pt-16 sm:pt-24"
      role="presentation"
    >
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 bg-black/50 backdrop-blur-xs"
      />

      <section
        role="dialog"
        aria-modal="true"
        aria-label="Folio command palette"
        data-testid="command-palette"
        className="relative z-10 w-full max-w-xl overflow-hidden rounded-2xl border border-[var(--ink)] bg-[var(--paper-2)] text-[var(--ink)] "
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const trimmed = query.trim();
            if (!trimmed) return;
            if (trimmed.endsWith('?')) {
              go(buildAskHref(trimmed));
            } else {
              go(buildArticleHref(suggestions[0] || trimmed));
            }
          }}
          className="flex items-center gap-4 border-b border-[var(--rule)] bg-[var(--paper-3)] px-4 py-4"
        >
          <Search className="h-4 w-4 shrink-0 text-[var(--plate-ink)]" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to an article, ask a question, or run a command…"
            aria-label="Command palette search"
            className="w-full bg-transparent ds-ui text-[14.5px] font-medium text-[var(--ink)] placeholder:text-[var(--ink-3)] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="rounded-full p-1 text-[var(--ink-2)] hover:bg-[var(--tan)] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </form>

        <div className="max-h-[60vh] overflow-y-auto p-4 space-y-4">
          {suggestions.length > 0 && (
            <div>
              <p className="ds-eyebrow px-2 mb-2">Open Article</p>
              <ul className="space-y-1">
                {suggestions.map((title) => (
                  <li key={title}>
                    <button
                      type="button"
                      onClick={() => go(buildArticleHref(title))}
                      className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left ds-ui text-[13.5px] font-medium hover:bg-[var(--tan)] cursor-pointer"
                    >
                      <span>{title}</span>
                      <span className="ds-mono text-[10.5px] text-[var(--ink-3)]">/wiki/…</span>
                    </button>
                  </li>
                ))}
                <li>
                  <button
                    type="button"
                    onClick={() => go(buildSearchHref(query))}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left ds-ui text-[13px] font-medium text-[var(--ink-2)] hover:bg-[var(--tan)] cursor-pointer"
                  >
                    <Search className="h-3.5 w-3.5 text-[var(--plate-ink)]" aria-hidden="true" />
                    <span>Full-text search for &ldquo;{query.trim()}&rdquo;</span>
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => go(buildAskHref(query))}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left ds-ui text-[13px] font-medium text-[var(--ink-2)] hover:bg-[var(--tan)] cursor-pointer"
                  >
                    <MessageSquareText className="h-3.5 w-3.5 text-[var(--plate-ink)]" aria-hidden="true" />
                    <span>Ask with receipts: &ldquo;{query.trim()}&rdquo;</span>
                  </button>
                </li>
              </ul>
            </div>
          )}

          <div>
            <p className="ds-eyebrow px-2 mb-2">Destinations &amp; Actions</p>
            <ul className="space-y-1">
              <li>
                <button
                  type="button"
                  onClick={() => go('/')}
                  className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left ds-ui text-[13px] font-medium hover:bg-[var(--tan)] cursor-pointer"
                >
                  <Compass className="h-4 w-4 text-[var(--plate-ink)]" aria-hidden="true" />
                  <span>Home · Cover &amp; On This Day</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => go('/ask')}
                  className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left ds-ui text-[13px] font-medium hover:bg-[var(--tan)] cursor-pointer"
                >
                  <Sparkles className="h-4 w-4 text-[var(--plate-ink)]" aria-hidden="true" />
                  <span>Ask with Receipts (/ask)</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => go(buildCompareHref('Quantum computing', 'Artificial intelligence'))}
                  className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left ds-ui text-[13px] font-medium hover:bg-[var(--tan)] cursor-pointer"
                >
                  <GitCompareArrows className="h-4 w-4 text-[var(--plate-ink)]" aria-hidden="true" />
                  <span>Compare Articles Side-by-Side</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => go('/notebook')}
                  className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left ds-ui text-[13px] font-medium hover:bg-[var(--tan)] cursor-pointer"
                >
                  <BookMarked className="h-4 w-4 text-[var(--plate-ink)]" aria-hidden="true" />
                  <span>Notebook · Pinned Notes &amp; Exports</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => go('/specimens')}
                  className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left ds-ui text-[13px] font-medium hover:bg-[var(--tan)] cursor-pointer"
                >
                  <Palette className="h-4 w-4 text-[var(--plate-ink)]" aria-hidden="true" />
                  <span>Design System Specimens (/specimens)</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => {
                    toggleTheme();
                    onClose();
                  }}
                  className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left ds-ui text-[13px] font-medium hover:bg-[var(--tan)] cursor-pointer"
                >
                  <SunMoon className="h-4 w-4 text-[var(--plate-ink)]" aria-hidden="true" />
                  <span>Switch to {theme === 'light' ? 'Nocturnal Study (Dark)' : 'Warm Vellum (Light)'}</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => {
                    const next = !soundOn;
                    setSoundOn(next);
                    void import('../../utils/sound').then((m) => {
                      m.setSoundEnabled(next);
                      if (next) m.playStampClick();
                    });
                  }}
                  aria-pressed={soundOn}
                  className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left ds-ui text-[13px] font-medium hover:bg-[var(--tan)] cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    {soundOn ? (
                      <Volume2 className="h-4 w-4 text-[var(--plate-ink)]" aria-hidden="true" />
                    ) : (
                      <VolumeX className="h-4 w-4 text-[var(--ink-3)]" aria-hidden="true" />
                    )}
                    <span>Sound: {soundOn ? 'on' : 'off'}</span>
                  </span>
                  <span className="ds-mono text-[10px] uppercase tracking-[0.08em] text-[var(--ink-3)]">
                    &lt; 10 KB
                  </span>
                </button>
              </li>
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}
