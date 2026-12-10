import { ArrowLeft, ArrowUpRight, BookOpen, CheckCircle2, FileText, Layers, Scale } from 'lucide-react';
import { Colophon, computeEditionMetadata } from './ds/Colophon';
import { FolioLogoMark } from './ds/FolioLogoMark';
import { PlateMark } from './ds/PlateMark';
import { Stamp } from './ds/Stamp';
import { ThemeToggle } from './ds/ThemeToggle';

interface ColophonPageProps {
  onBack: () => void;
  onNavigate?: (path: string) => void;
}

export function ColophonPage({ onBack, onNavigate }: ColophonPageProps) {
  const edition = computeEditionMetadata();

  const handleNav = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (onNavigate) {
      e.preventDefault();
      onNavigate(path);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--paper)] text-[var(--ink)]">
      <header className="border-b border-[var(--rule)] bg-[var(--paper)]">
        <div className="mx-auto flex w-full max-w-[1040px] flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="ds-pill-sm"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" strokeWidth={1.75} />
              <span>Back</span>
            </button>
            <a
              href="/"
              onClick={(e) => handleNav(e, '/')}
              className="inline-flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <FolioLogoMark size={20} />
              <span className="ds-headline-sm text-[20px] leading-none">Folio</span>
            </a>
          </div>

          <div className="flex items-center gap-3">
            <a
              href="/specimens"
              onClick={(e) => handleNav(e, '/specimens')}
              className="ds-pill-sm"
            >
              Specimens
            </a>
            <ThemeToggle compact />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[820px] flex-1 px-4 py-12 sm:px-8 sm:py-16">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-[var(--ink)] pb-6">
          <div>
            <span className="ds-eyebrow">Colophon · The Proof Sheet</span>
            <div className="relative mt-2">
              <span
                aria-hidden="true"
                className="pointer-events-none select-none absolute top-0 left-0 ds-headline ds-overprint-plate text-[clamp(44px,8vw,96px)] leading-[0.88]"
                style={{ transform: 'translate3d(4px, 4px, 0)' }}
              >
                How Folio prints a proof.
              </span>
              <h1 className="relative z-[1] ds-headline text-[clamp(44px,8vw,96px)] leading-[0.88]">
                How Folio prints a proof.
              </h1>
            </div>
          </div>
          <PlateMark cropMarks />
        </div>

        <p className="ds-mono mt-4 text-[11px] uppercase tracking-[0.1em] text-[var(--ink-3)]">
          Printed from the open web · Wikipedia + Wikidata · Edition No. {edition.dayOfYear},{' '}
          {edition.weekday} {edition.formattedDate}
        </p>

        <div className="mt-10 space-y-12 ds-serif text-[19px] leading-[1.68] text-[var(--ink)]">
          {/* 01 Thesis */}
          <section aria-labelledby="colophon-thesis">
            <span className="ds-eyebrow text-[var(--plate-ink)]">01 · Thesis</span>
            <h2 id="colophon-thesis" className="ds-section-heading mt-1 mb-4">
              Every sentence carries a receipt
            </h2>
            <p>
              Reference sites usually ask you to trust a wall of prose first and inspect footnotes
              later—if footnotes exist at all. AI summaries often sever the thread completely.
              Folio treats an encyclopedia page the way a print shop treats a galley proof: every
              factual claim sits inline next to its numbered mark, and every mark pulls out a
              verifiable slip showing where the claim came from, what tier of source backed it, and
              what the cited text actually says.
            </p>
          </section>

          {/* 02 Receipts & Verification */}
          <section aria-labelledby="colophon-receipts" className="border-t border-[var(--rule)] pt-8">
            <span className="ds-eyebrow text-[var(--plate-ink)]">02 · Receipts &amp; Verification</span>
            <h2 id="colophon-receipts" className="ds-section-heading mt-1 mb-4">
              Galley slips, STET stamps, and author queries
            </h2>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 my-6">
              <div className="ds-card-riso p-5">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="ds-mono text-[10.5px] uppercase tracking-[0.12em] text-[var(--ink-3)] flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[var(--sage)]" aria-hidden="true" strokeWidth={1.75} />
                    Verified Source
                  </span>
                  <Stamp kind="stet" seed="colophon-stet" />
                </div>
                <p className="ds-body text-[var(--ink-2)]">
                  When a reference URL is fetched and a passage confirms the sentence, Folio stamps
                  it <strong>STET</strong> (“let it stand”) and quotes the matching passage verbatim
                  alongside a token-overlap score. If a URL cannot be fetched or the text is
                  inconclusive, Folio says so plainly instead of faking certainty.
                </p>
              </div>

              <div className="ds-card-riso p-5">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="ds-mono text-[10.5px] uppercase tracking-[0.12em] text-[var(--ink-3)] flex items-center gap-1.5">
                    <Scale className="h-3.5 w-3.5 text-[var(--clay)]" aria-hidden="true" strokeWidth={1.75} />
                    Contested Claims
                  </span>
                  <Stamp kind="query" seed="colophon-au" />
                </div>
                <p className="ds-body text-[var(--ink-2)]">
                  Source disagreements carry an <strong>AU?</strong> author’s query flag. Folio only
                  surfaces a disagreement after cross-checking live referenced sources—never from a
                  synthetic guess. Unverified conflicts remain suppressed while sources are checked.
                </p>
              </div>
            </div>

            <div className="ds-card-riso p-5 mt-4">
              <div className="flex items-center gap-2 mb-2">
                <Layers className="h-4 w-4 text-[var(--plate-ink)]" aria-hidden="true" strokeWidth={1.75} />
                <span className="ds-mono text-[11px] font-semibold uppercase tracking-[0.1em]">
                  Depth adaptations are always labelled
                </span>
              </div>
              <p className="ds-body text-[var(--ink-2)]">
                The Depth Jug lets you pour an article between <strong>Standard</strong> (verbatim
                Wikipedia prose), <strong>Simple</strong> (plain-language adaptation), and{' '}
                <strong>Expert</strong> (technical synthesis). Whenever AI-adapted prose is active,
                Folio labels the edition banner clearly, preserves every inline citation marker,
                records every change in the <em>Proof corrections</em> diff drawer, and lets you
                peek or return to the original Wikipedia wording at any moment.
              </p>
            </div>
          </section>

          {/* 03 Type & Tools */}
          <section aria-labelledby="colophon-tools" className="border-t border-[var(--rule)] pt-8">
            <span className="ds-eyebrow text-[var(--plate-ink)]">03 · Type &amp; Press Architecture</span>
            <h2 id="colophon-tools" className="ds-section-heading mt-1 mb-4">
              Set on Proof Paper &amp; Night Press
            </h2>
            <p className="mb-4">
              Display headings and UI labels are set in <strong>Bricolage Grotesque Variable</strong>{' '}
              (width axis 75–100, weights 200–800). Long-form reading prose is set in{' '}
              <strong>Newsreader Variable</strong> with optical sizing enabled. Slip numbers, source
              tiers, coordinates, and edition stamps use <strong>JetBrains Mono</strong>. All three
              families are self-hosted via Latin-subset variable files with metric-matched fallback
              faces so layout shift stays near zero.
            </p>
            <p>
              The front end is built with React 19, TypeScript, Tailwind CSS v4, and the Motion
              library (`LazyMotion`). Smooth inertial scroll (`Lenis`) runs exclusively on exploratory
              showcase routes while reading rooms preserve native scrolling, find-in-page, and
              browser accessibility.
            </p>
          </section>

          {/* 04 Licensing & Attribution */}
          <section aria-labelledby="colophon-licensing" className="border-t border-[var(--rule)] pt-8">
            <span className="ds-eyebrow text-[var(--plate-ink)]">04 · Wikimedia Attribution &amp; Reuse</span>
            <h2 id="colophon-licensing" className="ds-section-heading mt-1 mb-4">
              Open licenses and source credits
            </h2>
            <p className="mb-4">
              Encyclopedia article text is fetched live from <strong>Wikipedia</strong> and
              redistributed under the{' '}
              <a
                href="https://creativecommons.org/licenses/by-sa/4.0/"
                target="_blank"
                rel="noopener noreferrer"
                className="underline decoration-[var(--plate)] underline-offset-4 text-[var(--plate-ink)] hover:text-[var(--ink)]"
              >
                Creative Commons Attribution-ShareAlike 4.0 International License (CC BY-SA 4.0)
              </a>
              . Structured entity properties and dates come from <strong>Wikidata</strong> under the{' '}
              <a
                href="https://creativecommons.org/publicdomain/zero/1.0/"
                target="_blank"
                rel="noopener noreferrer"
                className="underline decoration-[var(--plate)] underline-offset-4 text-[var(--plate-ink)] hover:text-[var(--ink)]"
              >
                CC0 1.0 Public Domain Dedication
              </a>
              .
            </p>
            <p className="mb-4">
              Every article page prints a live source revision link, original Wikipedia permalink,
              and licence attribution line in its header, clearly flags Simple/Expert views as
              adaptations of the underlying CC BY-SA text, and displays per-image Wikimedia Commons
              author and licence metadata beneath each figure.
            </p>
            <div className="flex flex-wrap gap-4 pt-1">
              <a
                href="https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use"
                target="_blank"
                rel="noopener noreferrer"
                className="ds-pill-sm"
              >
                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" strokeWidth={1.75} />
                <span>Wikimedia Terms of Use</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" strokeWidth={1.75} />
              </a>
              <a
                href="/specimens"
                onClick={(e) => handleNav(e, '/specimens')}
                className="ds-pill-sm"
              >
                <FileText className="h-3.5 w-3.5" aria-hidden="true" strokeWidth={1.75} />
                <span>Inspect Design Specimens</span>
              </a>
            </div>
          </section>

          {/* 05 Product Limits */}
          <section aria-labelledby="colophon-limits" className="border-t border-[var(--rule)] pt-8">
            <span className="ds-eyebrow text-[var(--plate-ink)]">05 · Honest Limits</span>
            <h2 id="colophon-limits" className="ds-section-heading mt-1 mb-4">
              What Folio does not do
            </h2>
            <ul className="list-disc pl-6 space-y-2 text-[var(--ink-2)]">
              <li>
                <strong>No omniscient fact-checking:</strong> Source verification inspects cited
                web pages directly; paywalled PDFs, books without open URLs, or blocked publishers
                return an honest unverified status rather than a fabricated confirmation.
              </li>
              <li>
                <strong>Local browser notebook:</strong> Sticky notes and deck order live in{' '}
                <code className="ds-mono text-[14px]">localStorage</code> on your device—use{' '}
                <em>Copy as Markdown</em> or JSON export in your Notebook to back them up.
              </li>
              <li>
                <strong>No live Wikipedia mirroring guarantees:</strong> Edits on Wikipedia appear
                according to live REST API caches and client/server rate protections.
              </li>
            </ul>
          </section>
        </div>
      </main>
      <Colophon onNavigate={onNavigate} />
    </div>
  );
}
