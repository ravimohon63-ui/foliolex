import { useEffect, useMemo, useRef, useState } from 'react';
import { m } from 'motion/react';
import { MOTION_EASE_ARRAY, useMotionOk } from '../../motion';
import type { ArticleSection, AssignedSectionFigure } from '../../utils/articleSections';
import type { DepthLevel } from '../../utils/depthRewrite';
import type { DiffEntry } from '../../utils/diffEngine';
import {
  inferReferenceMetadata,
  type ArticleReference,
  type InlineEntityMention,
  type SourceDisagreement,
} from '../../utils/sourceReceipts';
import {
  getParagraphPlainText,
  resolveParagraphHighlightRanges,
  splitSentenceWithNoteHighlights,
  type StickyNote,
} from '../../utils/stickyNotes';
import type { ArticleBlock } from '../../utils/wikipediaParser';
import { ConflictCard } from '../ds/ConflictCard';
import { DuotoneFigure } from '../ds/DuotoneFigure';
import { PressRun } from '../ds/PressRun';

interface ArticleBodyProps {
  articleBodyRef: React.RefObject<HTMLDivElement | null>;
  sections: readonly ArticleSection[];
  sectionFigures: Record<number, AssignedSectionFigure | undefined>;
  committedDepth: DepthLevel;
  isRewriting: boolean;
  isLoadingBody: boolean;
  showingSourceWording: boolean;
  isHoldSourcePeeking?: boolean;
  rewriteDiffs: readonly DiffEntry[];
  rewriteTransitionSeq: number;
  referencesById: Record<string, ArticleReference>;
  verifiedConflicts: readonly SourceDisagreement[];
  litReceiptKey: string | null;
  entityStackLength: number;
  activeEntityDimSentenceKey: string | null;
  articleNotes: readonly StickyNote[];
  highlightedAnchorId: string | null;
  onOpenReceipt: (
    key: string,
    sentenceText: string,
    refIds: string[],
    paragraphIndex: number,
    sourceRect?: DOMRect,
  ) => void;
  onHoverCitation: (preview: { text: string; meta: string; x: number; y: number } | null) => void;
  onPushEntity: (title: string, sentenceKey: string) => void;
  onHoverEntity: (title: string) => void;
  onClickNoteUnderline: (noteId: string) => void;
}

export function ArticleBody({
  articleBodyRef,
  sections,
  sectionFigures,
  committedDepth,
  isRewriting,
  isLoadingBody,
  showingSourceWording,
  isHoldSourcePeeking = false,
  rewriteDiffs,
  rewriteTransitionSeq,
  referencesById,
  verifiedConflicts,
  litReceiptKey,
  entityStackLength,
  activeEntityDimSentenceKey,
  articleNotes,
  highlightedAnchorId,
  onOpenReceipt,
  onHoverCitation,
  onPushEntity,
  onHoverEntity,
  onClickNoteUnderline,
}: ArticleBodyProps) {
  const motionOk = useMotionOk();
  const [showProofMarksFlash, setShowProofMarksFlash] = useState(false);
  const [visibleParagraphs, setVisibleParagraphs] = useState<Set<number>>(new Set());
  const [readParagraphs, setReadParagraphs] = useState<Set<number>>(new Set());
  const flashTimerRef = useRef<number | null>(null);

  // Brief 1.35s proofreader strikethrough + per-word amber flash window when rewrite completes
  useEffect(() => {
    if (rewriteTransitionSeq === 0 || !motionOk || showingSourceWording || committedDepth === 'standard') {
      setShowProofMarksFlash(false);
      return;
    }

    setShowProofMarksFlash(true);
    if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
    flashTimerRef.current = window.setTimeout(() => {
      setShowProofMarksFlash(false);
    }, 1350);

    return () => {
      if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
    };
  }, [rewriteTransitionSeq, motionOk, showingSourceWording, committedDepth]);

  // Track which paragraphs are in viewport and mark read progress for margin ticks
  useEffect(() => {
    const root = articleBodyRef.current;
    if (!root || typeof IntersectionObserver === 'undefined') return;
    setReadParagraphs(new Set());
    const paras = root.querySelectorAll<HTMLElement>('[data-note-paragraph-index]');
    const observer = new IntersectionObserver(
      (entries) => {
        const newlyRead: number[] = [];
        setVisibleParagraphs((prev) => {
          const next = new Set(prev);
          for (const entry of entries) {
            const raw = entry.target.getAttribute('data-note-paragraph-index');
            const idx = raw ? Number.parseInt(raw, 10) : -1;
            if (idx < 0) continue;
            if (entry.isIntersecting) {
              next.add(idx);
              newlyRead.push(idx);
            } else {
              next.delete(idx);
            }
          }
          return next;
        });
        if (newlyRead.length > 0) {
          setReadParagraphs((prev) => {
            let changed = false;
            const next = new Set(prev);
            for (const idx of newlyRead) {
              if (!next.has(idx)) {
                next.add(idx);
                changed = true;
              }
            }
            return changed ? next : prev;
          });
        }
      },
      { threshold: 0.08 },
    );
    paras.forEach((p) => observer.observe(p));
    return () => observer.disconnect();
  }, [articleBodyRef, sections, committedDepth]);

  const diffByRewrittenText = useMemo(() => {
    const map = new Map<string, DiffEntry>();
    for (const d of rewriteDiffs) {
      map.set(d.rewrittenText.trim(), d);
    }
    return map;
  }, [rewriteDiffs]);

  // Extract genuine pull quote ONLY if any sentence carries >= 3 verified/indexed receipts
  const realPullQuote = useMemo(() => {
    let best: { text: string; count: number } | null = null;
    for (const sec of sections) {
      for (const blk of sec.blocks) {
        if (blk.type !== 'paragraph' || !blk.sentences) continue;
        for (const s of blk.sentences) {
          const validCount = s.refIds.filter((id) => Boolean(referencesById[id])).length;
          if (validCount >= 3 && s.text.length >= 60 && s.text.length <= 240) {
            if (!best || validCount > best.count) {
              best = { text: s.text, count: validCount };
            }
          }
        }
      }
    }
    return best;
  }, [sections, referencesById]);

  const conflictByParagraphText = useMemo(() => {
    const map = new Map<string, Array<{ conflict: SourceDisagreement; index: number }>>();
    verifiedConflicts.forEach((conflict, index) => {
      const target = (conflict.targetSentence || '').replace(/\s+/g, ' ').trim();
      const key = target.toLowerCase().slice(0, 80);
      const list = map.get(key) ?? [];
      list.push({ conflict, index });
      map.set(key, list);
    });
    return map;
  }, [verifiedConflicts]);

  const renderTextWithHighlightsAndEntities = (
    text: string,
    startOffset: number,
    paragraphRanges: ReturnType<typeof resolveParagraphHighlightRanges>,
    entities: readonly InlineEntityMention[] | undefined,
    sentenceStart: number,
    sentenceKey: string,
    keyBase: string,
    changedWords?: ReadonlySet<string> | null,
  ) => {
    const segments =
      paragraphRanges.length > 0
        ? splitSentenceWithNoteHighlights(text, startOffset, paragraphRanges)
        : [{ text, noteId: null }];

    const renderPlainWithFlash = (plain: string, prefix: string) => {
      if (!changedWords || changedWords.size === 0) return plain;
      return plain.split(/(\s+)/).map((tok, i) => {
        const norm = tok.toLowerCase().replace(/[^a-z0-9]/g, '');
        if (norm.length >= 3 && changedWords.has(norm)) {
          return (
            <span key={`${prefix}-fw-${i}`} className="ds-word-flash">
              {tok}
            </span>
          );
        }
        return tok;
      });
    };

    const renderEntitiesInsidePlainChunk = (chunkText: string, chunkLocalOffset: number) => {
      if (!entities || entities.length === 0) {
        return renderPlainWithFlash(chunkText, keyBase);
      }

      const chunkStartInSentence = chunkLocalOffset;
      const chunkEndInSentence = chunkStartInSentence + chunkText.length;

      const overlapping = entities.filter(
        (ent) => ent.startOffset >= chunkStartInSentence && ent.endOffset <= chunkEndInSentence,
      );
      if (overlapping.length === 0) {
        return renderPlainWithFlash(chunkText, keyBase);
      }

      const parts: React.ReactNode[] = [];
      let cursor = 0;
      for (const ent of overlapping) {
        const relStart = ent.startOffset - chunkStartInSentence;
        const relEnd = ent.endOffset - chunkStartInSentence;
        if (relStart < cursor || relEnd > chunkText.length) continue;
        if (relStart > cursor) {
          parts.push(
            <span key={`${keyBase}-pre-${relStart}`}>
              {renderPlainWithFlash(chunkText.slice(cursor, relStart), `${keyBase}-${relStart}`)}
            </span>,
          );
        }
        const mentionText = chunkText.slice(relStart, relEnd);
        parts.push(
          <button
            key={`${keyBase}-ent-${relStart}`}
            type="button"
            data-entity-chip="true"
            onClick={() => onPushEntity(ent.title, sentenceKey)}
            onMouseEnter={() => onHoverEntity(ent.title)}
            className="ds-entity-link inline border-b-[1.5px] border-[var(--plate)] px-[1px] text-inherit font-inherit leading-inherit cursor-pointer"
          >
            {mentionText}
          </button>,
        );
        cursor = relEnd;
      }
      if (cursor < chunkText.length) {
        parts.push(
          <span key={`${keyBase}-tail-${cursor}`}>
            {renderPlainWithFlash(chunkText.slice(cursor), `${keyBase}-tail-${cursor}`)}
          </span>,
        );
      }
      return parts;
    };

    let runningOffsetInSentence = startOffset - sentenceStart;

    return segments.map((seg, segIdx) => {
      const segLocalOffset = Math.max(0, runningOffsetInSentence);
      runningOffsetInSentence += seg.text.length;

      if (!seg.noteId) {
        return (
          <span key={`${keyBase}-txt-${segIdx}`}>
            {renderEntitiesInsidePlainChunk(seg.text, segLocalOffset)}
          </span>
        );
      }

      const noteId = seg.noteId;
      const isAnchorHighlighted = highlightedAnchorId === noteId;
      return (
        <mark
          key={`${keyBase}-hl-${segIdx}-${noteId}`}
          role="button"
          tabIndex={0}
          data-note-underline-id={noteId}
          aria-label={`View sticky note for: ${seg.text}`}
          onClick={(event) => {
            event.stopPropagation();
            onClickNoteUnderline(noteId);
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              onClickNoteUnderline(noteId);
            }
          }}
          className={`ds-marker-swipe inline text-inherit underline decoration-[var(--plate)] decoration-[2px] underline-offset-[4px] cursor-pointer ${
            isAnchorHighlighted ? 'bg-[var(--plate-soft)]' : ''
          }`}
        >
          {seg.text}
        </mark>
      );
    });
  };

  const renderParagraphInlineContent = (
    block: ArticleBlock,
    keyPrefix: string,
    paragraphIndex: number,
  ) => {
    const paragraphText = getParagraphPlainText(block);
    const paragraphRanges = resolveParagraphHighlightRanges(
      paragraphText,
      paragraphIndex,
      articleNotes,
    );

    if (!block.sentences || block.sentences.length === 0) {
      return renderTextWithHighlightsAndEntities(
        block.text,
        0,
        paragraphRanges,
        undefined,
        0,
        `${keyPrefix}-plain`,
        keyPrefix,
      );
    }

    let charCursor = 0;
    const isParaVisible = visibleParagraphs.has(paragraphIndex);

    return block.sentences.map((sentence, sIdx) => {
      const leadingSpaceStart = charCursor;
      const leadingSpace =
        sIdx > 0 ? (
          <span key={`${keyPrefix}-sp-${sIdx}`}>
            {renderTextWithHighlightsAndEntities(
              ' ',
              leadingSpaceStart,
              paragraphRanges,
              undefined,
              leadingSpaceStart,
              `${keyPrefix}-${sIdx}`,
              `${keyPrefix}-sp-${sIdx}`,
            )}
          </span>
        ) : null;
      if (sIdx > 0) charCursor += 1;

      const sentenceStart = charCursor;
      charCursor += sentence.text.length;

      const validRefIds = sentence.refIds.filter((id) => Boolean(referencesById[id]));
      const receiptKey = `${keyPrefix}-${sIdx}`;
      const isLit = litReceiptKey === receiptKey;
      const isDimmedByPeek =
        Boolean(entityStackLength > 0 && activeEntityDimSentenceKey) &&
        activeEntityDimSentenceKey !== receiptKey;

      const matchedDiff =
        showProofMarksFlash && isParaVisible ? diffByRewrittenText.get(sentence.text.trim()) : null;

      let changedWords: Set<string> | null = null;
      if (matchedDiff) {
        const origSet = new Set(
          matchedDiff.originalText
            .toLowerCase()
            .split(/[^a-z0-9]+/)
            .filter((w) => w.length >= 3),
        );
        changedWords = new Set<string>();
        for (const w of matchedDiff.rewrittenText.toLowerCase().split(/[^a-z0-9]+/)) {
          if (w.length >= 3 && !origSet.has(w)) {
            changedWords.add(w);
          }
        }
      }

      const labels = validRefIds
        .map((id) => referencesById[id]?.label || id)
        .filter(Boolean);
      const firstRef = validRefIds[0] ? referencesById[validRefIds[0]] : null;

      return (
        <m.span
          key={receiptKey}
          data-sentence-key={receiptKey}
          data-lit={isLit ? 'true' : undefined}
          initial={
            showProofMarksFlash && isParaVisible
              ? { opacity: 0.45 }
              : false
          }
          animate={{ opacity: isDimmedByPeek ? 0.45 : 1 }}
          transition={
            showProofMarksFlash && isParaVisible
              ? { duration: 0.22, delay: Math.min(sIdx * 0.018, 0.18) }
              : { duration: 0.16 }
          }
        >
          {leadingSpace}

          {matchedDiff && (
            <span className="mr-1.5 inline">
              <del className="text-[var(--clay)] decoration-[var(--clay)] decoration-1 mr-1">
                {matchedDiff.originalText}
              </del>
              <span aria-hidden="true" className="ds-mono text-[10px] font-bold text-[var(--sage)] mr-0.5">
                ^
              </span>
            </span>
          )}

          <span
            className={`group/sentence ${
              isLit
                ? 'ds-sentence-lit'
                : 'group-hover/mark:underline decoration-[var(--plate)]'
            }`}
          >
            {renderTextWithHighlightsAndEntities(
              sentence.text,
              sentenceStart,
              paragraphRanges,
              sentence.entities,
              sentenceStart,
              receiptKey,
              receiptKey,
              changedWords,
            )}
          </span>

          {validRefIds.length > 0 && (() => {
            const shortMark = `[${labels[0]}${labels.length > 1 ? `+${labels.length - 1}` : ''}]`;
            return (
              <button
                type="button"
                data-receipt-btn="true"
                aria-label={`${shortMark} Show source ${labels.join(', ')} for this sentence`}
                aria-expanded={isLit}
                onClick={(e) =>
                  onOpenReceipt(
                    receiptKey,
                    sentence.text,
                    validRefIds,
                    paragraphIndex,
                    e.currentTarget.getBoundingClientRect(),
                  )
                }
                onMouseEnter={(e) => {
                  if (
                    typeof window !== 'undefined' &&
                    window.matchMedia?.('(hover: hover)').matches &&
                    firstRef
                  ) {
                    const meta = inferReferenceMetadata(firstRef);
                    const rect = e.currentTarget.getBoundingClientRect();
                    onHoverCitation({
                      text: firstRef.text.slice(0, 110) + (firstRef.text.length > 110 ? '…' : ''),
                      meta: `${meta.tierLabel}${meta.domain ? ` · ${meta.domain}` : ''}`,
                      x: Math.min(Math.max(rect.left, 140), window.innerWidth - 150),
                      y: rect.top - 10,
                    });
                  }
                }}
                onMouseLeave={() => onHoverCitation(null)}
                className={`no-print group/mark relative inline-flex min-h-[24px] min-w-[24px] -my-0.5 items-center justify-center align-super ml-[2px] mr-[2px] px-1 py-[1px] ds-mono text-[10.5px] font-bold leading-none underline decoration-[var(--plate)] underline-offset-2 transition-colors cursor-pointer ${
                  isLit
                    ? 'border-[1.5px] border-[var(--ink)] bg-[var(--plate)] text-[var(--on-plate)] no-underline'
                    : 'text-[var(--plate-ink)] hover:bg-[var(--paper-2)]'
                }`}
              >
                {shortMark}
              </button>
            );
          })()}
        </m.span>
      );
    });
  };

  let leadRendered = false;
  let globalParagraphIndex = 0;
  let renderedConflictIdx = 0;
  let pullQuoteRendered = false;

  return (
    <div
      ref={articleBodyRef}
      className={`transition-opacity duration-200 ${
        isRewriting ? 'opacity-65' : 'opacity-100'
      } ${isHoldSourcePeeking ? 'bg-[var(--tan)]/30 p-3 -mx-3 transition-colors' : ''}`}
    >
      {sections.map((section, sectionIdx) => {
        const firstParagraphIdx = section.blocks.findIndex((b) => b.type === 'paragraph');
        const isNumberedSection = Boolean(section.numberLabel && section.title);
        const assignedFigure = sectionFigures[sectionIdx] ?? null;

        return (
          <section
            key={`${committedDepth}-${section.id}-${sectionIdx}`}
            id={isNumberedSection ? section.id : undefined}
            aria-labelledby={isNumberedSection ? `${section.id}-heading` : undefined}
            className={
              isNumberedSection
                ? sectionIdx === 0
                  ? 'pt-2 scroll-mt-16'
                  : 'mt-12 border-t border-[var(--rule)] pt-8 scroll-mt-16 sm:mt-16 sm:pt-10'
                : ''
            }
          >
            {isNumberedSection && (
              <div className="mb-4">
                <span className="ds-eyebrow mb-1.5 block text-[var(--plate-ink)]">
                  {section.numberLabel} / SECTION
                </span>
                <m.h2
                  id={`${section.id}-heading`}
                  initial={
                    motionOk && sectionIdx > 0
                      ? { clipPath: 'inset(100% 0 0 0)', opacity: 0 }
                      : false
                  }
                  whileInView={{ clipPath: 'inset(0% 0 0 0)', opacity: 1 }}
                  viewport={{ once: true, amount: 0.3 }}
                  transition={{ duration: 0.36, ease: MOTION_EASE_ARRAY.out }}
                  className="ds-serif text-[28px] sm:text-[30px] font-semibold leading-[1.18] text-[var(--ink)] text-balance"
                >
                  {section.title}
                </m.h2>
              </div>
            )}

            <div className="flex flex-col md:block md:flow-root">
              {assignedFigure && !assignedFigure.isLead && (
                <DuotoneFigure
                  figure={assignedFigure.figure}
                  float={assignedFigure.float}
                  priority={false}
                  className="order-2 md:order-none"
                />
              )}

              {section.blocks.map((block, blockIdx) => {
                const prevBlock = blockIdx > 0 ? section.blocks[blockIdx - 1] : null;
                const isPreOrFirstParagraph =
                  firstParagraphIdx === -1 || blockIdx <= firstParagraphIdx;
                const orderClass = assignedFigure && !assignedFigure.isLead
                  ? isPreOrFirstParagraph
                    ? 'order-1 md:order-none'
                    : 'order-3 md:order-none'
                  : '';
                const immediatelyFollowsMobilePlate =
                  Boolean(assignedFigure && !assignedFigure.isLead) &&
                  firstParagraphIdx !== -1 &&
                  blockIdx === firstParagraphIdx + 1;

                if (block.type === 'heading') {
                  const headingMargin =
                    blockIdx === 0
                      ? ''
                      : immediatelyFollowsMobilePlate
                        ? 'mt-1 md:mt-7'
                        : block.level === 3
                          ? 'mt-7'
                          : 'mt-6';

                  if (block.level === 3) {
                    return (
                      <h3
                        key={`${committedDepth}-${sectionIdx}-h3-${blockIdx}`}
                        className={`ds-article-heading pt-2 text-[21px] sm:text-[22px] ${headingMargin} ${orderClass}`.trim()}
                      >
                        {block.text}
                      </h3>
                    );
                  }
                  return (
                    <h4
                      key={`${committedDepth}-${sectionIdx}-h4-${blockIdx}`}
                      className={`ds-article-heading pt-1 text-[18px] ${headingMargin} ${orderClass}`.trim()}
                    >
                      {block.text}
                    </h4>
                  );
                }

                const currentParagraphIdx = globalParagraphIndex;
                globalParagraphIndex += 1;

                const isArticleLead = !leadRendered;
                if (isArticleLead) {
                  leadRendered = true;
                }

                const isFirstSectionParagraph =
                  isNumberedSection && blockIdx === firstParagraphIdx;

                let paraMarginClass = '';
                if (blockIdx > 0) {
                  if (immediatelyFollowsMobilePlate) {
                    paraMarginClass =
                      prevBlock?.type === 'heading' ? 'mt-0 md:mt-3' : 'mt-0 md:mt-[1.2em]';
                  } else if (prevBlock?.type === 'heading') {
                    paraMarginClass = prevBlock.level === 3 ? 'mt-3' : 'mt-2.5';
                  } else {
                    paraMarginClass = 'mt-[1.2em]';
                  }
                }

                const attachedConflicts: Array<{
                  conflict: SourceDisagreement;
                  index: number;
                }> = [];
                if (block.sentences) {
                  for (const s of block.sentences) {
                    const key = s.text.replace(/\s+/g, ' ').trim().toLowerCase().slice(0, 80);
                    const hits = conflictByParagraphText.get(key);
                    if (hits) {
                      for (const h of hits) {
                        if (!attachedConflicts.some((a) => a.index === h.index)) {
                          attachedConflicts.push(h);
                        }
                      }
                    }
                  }
                }

                const pKeyPrefix = `${committedDepth}-${sectionIdx}-p-${blockIdx}`;
                const paraRefCount = block.sentences
                  ? block.sentences.reduce(
                      (acc, s) => acc + s.refIds.filter((id) => Boolean(referencesById[id])).length,
                      0,
                    )
                  : 0;
                const paraIsLit = Boolean(litReceiptKey && litReceiptKey.startsWith(`${pKeyPrefix}-`));
                const paraIsRead = readParagraphs.has(currentParagraphIdx);

                const marginTick = paraRefCount > 0 && (
                  <span
                    aria-hidden="true"
                    className="no-print pointer-events-none absolute -left-5 top-2.5 hidden md:flex flex-col items-center gap-0.5"
                  >
                    <span
                      className={`block w-[3px] transition-all duration-300 ${
                        paraIsLit
                          ? 'h-5 bg-[var(--plate)]'
                          : paraIsRead
                            ? 'h-3.5 bg-[var(--ink)]/70'
                            : 'h-2.5 bg-[var(--rule)]'
                      }`}
                    />
                  </span>
                );

                const renderedParagraph = isArticleLead ? (
                  <div className="relative mb-3 md:mb-6">
                    {marginTick}
                    <div aria-hidden="true" className="mb-4 h-[3px] w-12 bg-[var(--plate)]" />
                    <p
                      data-note-paragraph-index={currentParagraphIdx}
                      className="ds-article-lead ds-drop-cap"
                    >
                      {renderParagraphInlineContent(
                        block,
                        pKeyPrefix,
                        currentParagraphIdx,
                      )}
                    </p>
                  </div>
                ) : (
                  <div className="relative">
                    {marginTick}
                    <p
                      data-note-paragraph-index={currentParagraphIdx}
                      className={`ds-article-prose ${
                        isFirstSectionParagraph ? 'ds-drop-cap' : ''
                      }`.trim()}
                    >
                      {renderParagraphInlineContent(
                        block,
                        pKeyPrefix,
                        currentParagraphIdx,
                      )}
                    </p>
                  </div>
                );

                const showPullQuoteAfter =
                  !pullQuoteRendered &&
                  realPullQuote &&
                  sectionIdx === 1 &&
                  blockIdx === firstParagraphIdx;
                if (showPullQuoteAfter) pullQuoteRendered = true;

                const wrapClasses = `${paraMarginClass} ${orderClass}`.trim() || undefined;

                return (
                  <div
                    key={`${committedDepth}-${sectionIdx}-pwrap-${blockIdx}`}
                    className={wrapClasses}
                  >
                    {renderedParagraph}

                    {showPullQuoteAfter && realPullQuote && (
                      <blockquote className="my-8 border-l-4 border-[var(--plate)] bg-[var(--paper-2)] px-6 py-4 ds-serif text-[24px] sm:text-[27px] italic leading-[1.36] text-[var(--ink)]">
                        <p>&ldquo;{realPullQuote.text}&rdquo;</p>
                        <footer className="mt-2 ds-mono text-[10.5px] not-italic uppercase tracking-[0.1em] text-[var(--plate-ink)]">
                          Backed by {realPullQuote.count} distinct cited references
                        </footer>
                      </blockquote>
                    )}

                    {attachedConflicts.map((item) => {
                      const domId = `conflict-${renderedConflictIdx}`;
                      renderedConflictIdx += 1;
                      return (
                        <ConflictCard
                          key={`${domId}-${item.index}`}
                          id={domId}
                          conflict={item.conflict}
                          referencesById={referencesById}
                          onOpenReceiptIds={(claimText, ids) =>
                            onOpenReceipt(`conflict-${item.index}`, claimText, ids, currentParagraphIdx)
                          }
                        />
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}

      {isLoadingBody && (
        <div
          role="status"
          aria-live="polite"
          aria-label="Loading rest of article"
          className="mt-8 space-y-4"
        >
          <PressRun caption="Setting type…" />
          <div className="space-y-3 pt-2">
            <div className="h-4 w-full bg-[var(--tan)]" />
            <div className="h-4 w-11/12 bg-[var(--tan)]" />
            <div className="h-4 w-5/6 bg-[var(--tan)]" />
          </div>
        </div>
      )}
    </div>
  );
}
