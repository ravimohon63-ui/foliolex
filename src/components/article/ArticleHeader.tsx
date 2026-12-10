import { useRef } from 'react';
import { Compass, ExternalLink, GitCompareArrows, ImageDown, Maximize2 } from 'lucide-react';
import { m, useScroll, useTransform } from 'motion/react';
import { useMotionOk, viewTransitionNameFor } from '../../motion';
import type { ArticleSection } from '../../utils/articleSections';
import type { DepthLevel } from '../../utils/depthRewrite';
import { buildCompareHref } from '../../utils/routing';
import type {
  ArticleReference,
  SourceDisagreement,
  SourceVerificationResult,
} from '../../utils/sourceReceipts';
import { isValidFigurePlate, type WikipediaArticle } from '../../utils/wikipediaParser';
import { ArticleSectionsNav } from '../ds/ArticleSectionsNav';
import { DuotoneFigure } from '../ds/DuotoneFigure';
import { Stamp } from '../ds/Stamp';
import { ProvenanceBarcode } from './ProvenanceBarcode';

interface ArticleHeaderProps {
  article: WikipediaArticle;
  committedDepth: DepthLevel;
  showingSourceWording: boolean;
  sections: readonly ArticleSection[];
  referencesById: Record<string, ArticleReference>;
  verifiedConflicts: readonly SourceDisagreement[];
  verificationByRefId: Record<string, SourceVerificationResult | undefined>;
  sourcedSentences: number;
  totalSentences: number;
  onJumpToFirstConflict: () => void;
  onSelectSection: (sectionId: string) => void;
  onSelectSentenceKey: (sentenceKey: string) => void;
  onToggleFocus: () => void;
  onNavigate: (href: string) => void;
  onOpenConstellation?: () => void;
  onExportPoster?: () => void;
}

function LeadFigureParallax({
  figure,
  motionOk,
}: {
  figure: NonNullable<WikipediaArticle['leadImage']>;
  motionOk: boolean;
}) {
  const leadFigRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: leadFigRef,
    offset: ['start end', 'end start'],
  });
  const parallaxY = useTransform(scrollYProgress, [0, 1], [-12, 12]);

  return (
    <div ref={leadFigRef} className="mt-6 overflow-hidden">
      <m.div style={{ y: motionOk ? parallaxY : 0 }}>
        <DuotoneFigure
          figure={figure}
          float="none"
          priority
          requireRealCaption
          viewTransitionName={viewTransitionNameFor('hero')}
        />
      </m.div>
    </div>
  );
}

export function ArticleHeader({
  article,
  committedDepth,
  showingSourceWording,
  sections,
  referencesById,
  verifiedConflicts,
  verificationByRefId,
  sourcedSentences,
  totalSentences,
  onJumpToFirstConflict,
  onSelectSection,
  onSelectSentenceKey,
  onToggleFocus,
  onNavigate,
  onOpenConstellation,
  onExportPoster,
}: ArticleHeaderProps) {
  const motionOk = useMotionOk();
  const numberedCount = sections.filter((s) => Boolean(s.numberLabel && s.title)).length;

  const showLeadFigure = Boolean(
    article.leadImage && isValidFigurePlate(article.leadImage, true),
  );
  const isAdaptation = committedDepth !== 'standard' && !showingSourceWording;

  return (
    <header className="mb-8 border-b-2 border-[var(--ink)] pb-6 sm:mb-10 sm:pb-8">
      {/* Top Mono Metadata & Attribution Line */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2.5 ds-mono text-[10.5px] uppercase tracking-[0.1em] text-[var(--ink-3)]">
          <span className="font-semibold text-[var(--ink)]">
            {totalSentences > 0
              ? `${sourcedSentences} / ${totalSentences} sentences receipted`
              : 'Folio Edition'}
          </span>
          {article.wikidataId && (
            <>
              <span aria-hidden="true">·</span>
              <a
                href={`https://www.wikidata.org/wiki/${encodeURIComponent(article.wikidataId)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[var(--plate-ink)] underline decoration-[var(--rule)] underline-offset-4"
              >
                {article.wikidataId}
              </a>
            </>
          )}
          {numberedCount > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span>{numberedCount} sections</span>
            </>
          )}
          <span aria-hidden="true">·</span>
          <a
            href={article.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 hover:text-[var(--plate-ink)] underline decoration-[var(--rule)] underline-offset-4"
          >
            <span>Wikipedia Source</span>
            <ExternalLink className="h-3 w-3" aria-hidden="true" strokeWidth={1.75} />
          </a>
          <span aria-hidden="true">·</span>
          <a
            href="https://creativecommons.org/licenses/by-sa/4.0/"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-[var(--plate-ink)] underline decoration-[var(--rule)] underline-offset-4"
          >
            CC BY-SA 4.0
          </a>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          {isAdaptation && (
            <span className="border-[1.5px] border-[var(--ink)] bg-[var(--paper-2)] px-2.5 py-1 ds-mono text-[10px] font-bold uppercase tracking-[0.08em] text-[var(--plate-ink)]">
              {committedDepth} adaptation
            </span>
          )}

          {verifiedConflicts.length > 0 && (
            <button
              type="button"
              onClick={onJumpToFirstConflict}
              aria-label={`Jump to ${verifiedConflicts.length} contested claims`}
              className="inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Stamp kind="query" label="Contested" seed={article.title} />
            </button>
          )}

          <button
            type="button"
            onClick={() => onNavigate(buildCompareHref(article.title, ''))}
            className="ds-pill-sm ds-mono text-[10.5px] uppercase tracking-[0.06em]"
          >
            <GitCompareArrows className="h-3.5 w-3.5 text-[var(--plate-ink)]" aria-hidden="true" strokeWidth={1.75} />
            <span>Compare</span>
          </button>

          {onOpenConstellation && (
            <button
              type="button"
              onClick={onOpenConstellation}
              className="ds-pill-sm ds-mono text-[10.5px] uppercase tracking-[0.06em]"
            >
              <Compass className="h-3.5 w-3.5 text-[var(--plate-ink)]" aria-hidden="true" strokeWidth={1.75} />
              <span>Constellation</span>
            </button>
          )}

          {onExportPoster && (
            <button
              type="button"
              onClick={onExportPoster}
              className="ds-pill-sm ds-mono text-[10.5px] uppercase tracking-[0.06em]"
            >
              <ImageDown className="h-3.5 w-3.5 text-[var(--plate-ink)]" aria-hidden="true" strokeWidth={1.75} />
              <span>Poster .png</span>
            </button>
          )}
        </div>
      </div>

      {/* Display Lockup Title with 4px misregistered orange plate */}
      <div className="relative mb-3 select-text">
        <h1
          id="article-headline"
          tabIndex={-1}
          style={{
            fontSize: 'clamp(44px, 7.2vw, 118px)',
            fontVariationSettings: '"wdth" 75, "wght" 800',
            textShadow: '4px 4px 0 var(--plate)',
            viewTransitionName: viewTransitionNameFor('title'),
          }}
          className="relative z-[1] ds-headline leading-[0.88] tracking-[-0.03em] text-[var(--ink)] text-balance"
        >
          {article.title}
        </h1>
      </div>

      {article.description && (
        <p className="mt-4 ds-serif text-[20px] italic leading-snug text-[var(--ink-2)] max-w-[58ch]">
          {article.description}
        </p>
      )}

      {/* Signature Interactive Provenance Barcode */}
      <ProvenanceBarcode
        sections={sections}
        committedDepth={committedDepth}
        referencesById={referencesById}
        verifiedConflicts={verifiedConflicts}
        verificationByRefId={verificationByRefId}
        sourcedSentences={sourcedSentences}
        totalSentences={totalSentences}
        onSelectSentence={onSelectSentenceKey}
        className="mt-6"
      />

      {/* Lead Duotone Image with subtle 24px parallax max (only parallax in article) */}
      {showLeadFigure && article.leadImage && (
        <LeadFigureParallax figure={article.leadImage} motionOk={motionOk} />
      )}

      {/* Mobile section navigation + focus pill */}
      <div className="no-print mt-5 flex flex-wrap items-center gap-2 lg:hidden">
        <ArticleSectionsNav sections={sections} onSelectSection={onSelectSection} />
        <button type="button" onClick={onToggleFocus} className="ds-pill-sm">
          <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" strokeWidth={1.75} />
          <span>Focus (F)</span>
        </button>
      </div>
    </header>
  );
}
