import type { ArticleBlock } from './wikipediaParser.ts';

export interface DiffEntry {
  id: string;
  sectionTitle: string | null;
  originalText: string;
  rewrittenText: string;
  refIds: string[];
  kind: 'modified' | 'added' | 'condensed';
}

function tokenizeWords(text: string): Set<string> {
  return new Set((text.toLowerCase().match(/[a-z0-9]{3,}/g) ?? []));
}

function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) {
    return 0;
  }
  let shared = 0;
  for (const w of a) {
    if (b.has(w)) {
      shared += 1;
    }
  }
  const union = a.size + b.size - shared;
  return union > 0 ? shared / union : 0;
}

function normalizeForCompare(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

interface FlatSentenceItem {
  text: string;
  refIds: string[];
  sectionTitle: string | null;
}

function flattenBlockSentences(blocks: readonly ArticleBlock[]): FlatSentenceItem[] {
  const items: FlatSentenceItem[] = [];
  let currentSection: string | null = null;

  for (const block of blocks) {
    if (block.type === 'heading') {
      if ((block.level ?? 2) === 2) {
        currentSection = block.text.trim();
      }
      continue;
    }
    if (block.sentences && block.sentences.length > 0) {
      for (const sentence of block.sentences) {
        const clean = sentence.text.trim();
        if (clean) {
          items.push({
            text: clean,
            refIds: sentence.refIds,
            sectionTitle: currentSection,
          });
        }
      }
    } else if (block.text.trim()) {
      items.push({
        text: block.text.trim(),
        refIds: [],
        sectionTitle: currentSection,
      });
    }
  }

  return items;
}

/**
 * Computes a complete transparent diff between the standard Wikipedia source text
 * and a depth-rewritten version for the ChangeLog audit below the article.
 */
export function computeRewriteDiff(
  originalBlocks: readonly ArticleBlock[],
  rewrittenBlocks: readonly ArticleBlock[],
): DiffEntry[] {
  const originals = flattenBlockSentences(originalBlocks);
  const rewrites = flattenBlockSentences(rewrittenBlocks);
  const usedOrig = new Set<number>();
  const diffs: DiffEntry[] = [];

  rewrites.forEach((rw, rwIdx) => {
    const rwRefSet = new Set(rw.refIds);
    const rwWords = tokenizeWords(rw.text);

    let bestIdx = -1;
    let bestScore = 0;

    originals.forEach((orig, origIdx) => {
      if (usedOrig.has(origIdx)) {
        return;
      }
      let score = jaccardSimilarity(rwWords, tokenizeWords(orig.text));
      if (rwRefSet.size > 0 && orig.refIds.some((id) => rwRefSet.has(id))) {
        score += 0.35;
      }
      if (rw.sectionTitle && orig.sectionTitle === rw.sectionTitle) {
        score += 0.08;
      }
      if (score > bestScore) {
        bestScore = score;
        bestIdx = origIdx;
      }
    });

    if (bestIdx !== -1 && bestScore >= 0.22) {
      usedOrig.add(bestIdx);
      const orig = originals[bestIdx];
      if (normalizeForCompare(orig.text) !== normalizeForCompare(rw.text)) {
        diffs.push({
          id: `diff-${rwIdx}-${bestIdx}`,
          sectionTitle: rw.sectionTitle || orig.sectionTitle,
          originalText: orig.text,
          rewrittenText: rw.text,
          refIds: rw.refIds.length > 0 ? rw.refIds : orig.refIds,
          kind: 'modified',
        });
      }
    } else {
      diffs.push({
        id: `diff-new-${rwIdx}`,
        sectionTitle: rw.sectionTitle,
        originalText: '(Condensed from surrounding section prose)',
        rewrittenText: rw.text,
        refIds: rw.refIds,
        kind: 'added',
      });
    }
  });

  return diffs;
}
