import type { ArticleBlock } from './wikipediaParser.ts';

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
