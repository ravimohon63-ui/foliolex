import type {
  InlineEntityMention,
  SentenceReceipt,
} from './sourceReceipts.ts';
import {
  isValidFigurePlate,
  type ArticleBlock,
  type ArticleFigure,
} from './wikipediaParser.ts';

export interface ArticleSection {
  id: string;
  numberLabel: string | null;
  title: string | null;
  blocks: ArticleBlock[];
}

function slugifySectionTitle(title: string, fallbackIndex: number): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base || `section-${fallbackIndex}`;
}

/**
 * Splits article blocks into an optional opening intro section (lead/intro paragraphs
 * before the first section heading) followed by numbered editorial sections ("01", "02", ...).
 * Uses `h2` as the primary section boundary (falling back to the highest heading rank
 * present if an article contains only `h3`/`h4` headings).
 */
export function groupArticleIntoSections(
  blocks: readonly ArticleBlock[],
): ArticleSection[] {
  if (!Array.isArray(blocks) || blocks.length === 0) {
    return [];
  }

  let primaryHeadingLevel: 2 | 3 | 4 = 2;
  const hasH2 = blocks.some((b) => b.type === 'heading' && (b.level ?? 2) === 2);
  if (!hasH2) {
    const levels = blocks
      .filter((b) => b.type === 'heading')
      .map((b) => (b.level ?? 2) as 2 | 3 | 4);
    if (levels.length > 0) {
      primaryHeadingLevel = Math.min(...levels) as 2 | 3 | 4;
    }
  }

  const sections: ArticleSection[] = [];
  const introBlocks: ArticleBlock[] = [];
  let currentSection: ArticleSection | null = null;
  let sectionCounter = 0;

  for (const block of blocks) {
    if (block.type === 'heading' && (block.level ?? 2) <= primaryHeadingLevel) {
      if (currentSection) {
        sections.push(currentSection);
      } else if (introBlocks.length > 0) {
        sections.push({
          id: 'section-intro',
          numberLabel: null,
          title: null,
          blocks: [...introBlocks],
        });
      }

      sectionCounter += 1;
      const numberLabel = String(sectionCounter).padStart(2, '0');
      const slug = slugifySectionTitle(block.text, sectionCounter);
      currentSection = {
        id: `section-${numberLabel}-${slug}`,
        numberLabel,
        title: block.text,
        blocks: [],
      };
      continue;
    }

    if (currentSection) {
      currentSection.blocks.push(block);
    } else {
      introBlocks.push(block);
    }
  }

  if (currentSection) {
    sections.push(currentSection);
  } else if (introBlocks.length > 0) {
    sections.push({
      id: 'section-intro',
      numberLabel: null,
      title: null,
      blocks: introBlocks,
    });
  }

  return sections;
}

/**
 * Merges consecutive short paragraphs within the same section (never crossing headings).
 * While the accumulated paragraph is shorter than `minChars` (420), merges the next
 * consecutive paragraph if doing so keeps the merged text <= `maxChars` (900).
 * Combines `sentences` arrays in reading order so source receipts remain intact.
 */
export function mergeShortParagraphsInSections(
  blocks: readonly ArticleBlock[],
  minChars = 420,
  maxChars = 900,
): ArticleBlock[] {
  if (!Array.isArray(blocks) || blocks.length === 0) {
    return [];
  }

  const merged: ArticleBlock[] = [];
  let pending: ArticleBlock | null = null;

  const flushPending = () => {
    if (pending) {
      merged.push(pending);
      pending = null;
    }
  };

  for (const block of blocks) {
    if (block.type !== 'paragraph') {
      flushPending();
      merged.push(block);
      continue;
    }

    const cleanText = block.text.trim();
    if (!cleanText) {
      continue;
    }

    const cloned: ArticleBlock = {
      type: 'paragraph',
      text: cleanText,
      sentences: block.sentences
        ? block.sentences.map((s: SentenceReceipt) => ({
            ...s,
            refIds: [...s.refIds],
            entities: s.entities
              ? s.entities.map((ent: InlineEntityMention) => ({ ...ent }))
              : undefined,
          }))
        : undefined,
    };

    if (!pending) {
      pending = cloned;
      continue;
    }

    const combinedLength = pending.text.length + 1 + cloned.text.length;
    if (pending.text.length < minChars && combinedLength <= maxChars) {
      const prevText = pending.text;
      pending.text = `${prevText} ${cloned.text}`;
      if (pending.sentences || cloned.sentences) {
        const leftSentences = pending.sentences ?? [{ text: prevText, refIds: [] }];
        const rightSentences = cloned.sentences ?? [{ text: cloned.text, refIds: [] }];
        pending.sentences = [...leftSentences, ...rightSentences];
      }
      continue;
    }

    flushPending();
    pending = cloned;
  }

  flushPending();
  return merged;
}

export function getSectionTextLength(section: ArticleSection): number {
  return section.blocks.reduce((sum, block) => {
    if (block.type !== 'paragraph') {
      return sum;
    }
    return sum + block.text.length;
  }, 0);
}

function normalizeImageDedupKey(src: string): string {
  const withoutQuery = src.split('?')[0] ?? src;
  const lastSegment = withoutQuery.split('/').pop() ?? withoutQuery;
  return lastSegment.replace(/^\d+px-/, '').toLowerCase();
}

export interface AssignedSectionFigure {
  figure: ArticleFigure;
  float: 'left' | 'right';
  isLead: boolean;
}

/**
 * Assigns validated captioned image plates ONLY to sections exceeding `minSectionChars` (700)
 * and alternates float alignment (`right`, `left`, ...) across rendered plates.
 */
export function assignFiguresToSections(
  sections: readonly ArticleSection[],
  leadImage: ArticleFigure | null | undefined,
  inlineFigures: readonly ArticleFigure[],
  minSectionChars = 700,
): Array<AssignedSectionFigure | null> {
  const result: Array<AssignedSectionFigure | null> = new Array(sections.length).fill(null);
  const validLead = isValidFigurePlate(leadImage, true) ? leadImage! : null;
  const leadKey = validLead ? normalizeImageDedupKey(validLead.src) : null;

  const availableInline = inlineFigures.filter((fig) => {
    if (!isValidFigurePlate(fig, true)) {
      return false;
    }
    if (leadKey && normalizeImageDedupKey(fig.src) === leadKey) {
      return false;
    }
    return true;
  });

  const usedInlineIndices = new Set<number>();
  let renderedCount = 0;

  for (let i = 0; i < sections.length; i += 1) {
    const section = sections[i];
    if (getSectionTextLength(section) <= minSectionChars) {
      continue;
    }

    const isIntro = !section.numberLabel || !section.title;

    if (isIntro && validLead) {
      result[i] = {
        figure: validLead,
        float: renderedCount % 2 === 0 ? 'right' : 'left',
        isLead: true,
      };
      renderedCount += 1;
      continue;
    }

    let pickedIdx = -1;
    if (section.title) {
      const targetTitle = section.title.toLowerCase().trim();
      pickedIdx = availableInline.findIndex(
        (fig, idx) =>
          !usedInlineIndices.has(idx) &&
          (fig.sectionTitle ?? '').toLowerCase().trim() === targetTitle,
      );
    }

    if (pickedIdx === -1) {
      pickedIdx = availableInline.findIndex((_, idx) => !usedInlineIndices.has(idx));
    }

    if (pickedIdx !== -1) {
      usedInlineIndices.add(pickedIdx);
      result[i] = {
        figure: availableInline[pickedIdx],
        float: renderedCount % 2 === 0 ? 'right' : 'left',
        isLead: isIntro && i === 0,
      };
      renderedCount += 1;
    }
  }

  return result;
}

/**
 * Computes clamped [0, 1] reading progress from scroll metrics.
 */
export function computeScrollProgress(
  scrollY: number,
  scrollHeight: number,
  innerHeight: number,
): number {
  const maxScroll = scrollHeight - innerHeight;
  if (!Number.isFinite(maxScroll) || maxScroll <= 0) {
    return 0;
  }
  const safeScrollY = Number.isFinite(scrollY) ? scrollY : 0;
  return Math.min(Math.max(safeScrollY / maxScroll, 0), 1);
}
