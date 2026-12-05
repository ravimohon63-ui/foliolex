import type { SourceDisagreement, SentenceReceipt } from './sourceReceipts.ts';
import type { ArticleBlock } from './wikipediaParser.ts';

export type DepthLevel = 'simple' | 'standard' | 'expert';

export interface DepthLevelSpec {
  id: DepthLevel;
  label: string;
  fillRatio: number;
  description: string;
}

export const DEPTH_LEVELS: readonly DepthLevelSpec[] = [
  {
    id: 'expert',
    label: 'Expert',
    fillRatio: 0.9,
    description: 'Technical depth and conceptual precision from the source',
  },
  {
    id: 'standard',
    label: 'Standard',
    fillRatio: 0.5,
    description: 'Original Wikipedia reading level',
  },
  {
    id: 'simple',
    label: 'Simple',
    fillRatio: 0.14,
    description: 'Clear, plain-language explanation from the source',
  },
] as const;

export function isValidDepthLevel(value: unknown): value is DepthLevel {
  return value === 'simple' || value === 'standard' || value === 'expert';
}

export function getDepthFillRatio(level: DepthLevel): number {
  const match = DEPTH_LEVELS.find((entry) => entry.id === level);
  return match ? match.fillRatio : 0.5;
}

export function buildDepthCacheKey(pageId: number, level: DepthLevel): string {
  return `${pageId}:${level}`;
}

export function computeBlocksContentHash(blocks: readonly ArticleBlock[]): string {
  let hash = 2166136261;
  for (const block of blocks) {
    const line = `${block.type}:${block.level ?? 0}:${block.text}`;
    for (let i = 0; i < line.length; i += 1) {
      hash ^= line.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
  }
  return (hash >>> 0).toString(36);
}

export function buildTitleDepthCacheKey(
  title: string,
  level: DepthLevel,
  sourceHash?: string,
): string {
  const base = `folio:depth:v1:${title.trim().toLowerCase()}:${level}`;
  return sourceHash ? `${base}:${sourceHash}` : base;
}

export function buildServerChunkCacheKey(
  title: string,
  level: DepthLevel,
  chunkIndex: number,
  sourceHash?: string,
): string {
  const base = `${title.trim().toLowerCase()}:${level}:chunk-${chunkIndex}`;
  return sourceHash ? `${base}:${sourceHash}` : base;
}

export interface CachedDepthEntry {
  blocks: ArticleBlock[];
  chunksCompleted: number;
  totalChunks: number;
  sourceHash?: string;
}

function countWords(text: string): number {
  const matches = text.trim().match(/\S+/g);
  return matches ? matches.length : 0;
}

export function splitBlocksIntoWordChunks(
  blocks: readonly ArticleBlock[],
  targetWords = 800,
): ArticleBlock[][] {
  if (blocks.length === 0) {
    return [];
  }

  const chunks: ArticleBlock[][] = [];
  let current: ArticleBlock[] = [];
  let currentWords = 0;

  for (let i = 0; i < blocks.length; i += 1) {
    const block = blocks[i];
    const blockWords = countWords(block.text);
    const hasParagraph = current.some((item) => item.type === 'paragraph');

    if (
      current.length > 0 &&
      hasParagraph &&
      currentWords + blockWords > targetWords
    ) {
      const carriedHeadings: ArticleBlock[] = [];
      while (current.length > 0 && current[current.length - 1].type === 'heading') {
        const tail = current.pop();
        if (tail) {
          carriedHeadings.unshift(tail);
        }
      }

      if (current.length > 0) {
        chunks.push(current);
      }

      current = [...carriedHeadings, block];
      currentWords = current.reduce((sum, item) => sum + countWords(item.text), 0);
      continue;
    }

    current.push(block);
    currentWords += blockWords;
  }

  if (current.length > 0) {
    chunks.push(current);
  }

  return chunks;
}

export function parseCachedDepthEntry(raw: string | null): CachedDepthEntry | null {
  if (!raw) {
    return null;
  }
  try {
    const parsed = JSON.parse(raw) as Partial<CachedDepthEntry> | null;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      !Array.isArray(parsed.blocks) ||
      parsed.blocks.length === 0 ||
      typeof parsed.chunksCompleted !== 'number' ||
      typeof parsed.totalChunks !== 'number' ||
      parsed.chunksCompleted < 1 ||
      parsed.totalChunks < 1
    ) {
      return null;
    }
    const cleanBlocks = sanitizeRewrittenBlocks(parsed.blocks);
    if (cleanBlocks.length === 0) {
      return null;
    }
    return {
      blocks: cleanBlocks,
      chunksCompleted: Math.min(parsed.chunksCompleted, parsed.totalChunks),
      totalChunks: parsed.totalChunks,
      ...(typeof parsed.sourceHash === 'string' ? { sourceHash: parsed.sourceHash } : {}),
    };
  } catch {
    return null;
  }
}

export function serializeArticleForPrompt(
  title: string,
  blocks: readonly ArticleBlock[],
  maxChars = 22000,
): string {
  const parts: string[] = [`TITLE: ${title.trim()}`];
  let totalLength = parts[0].length;

  for (const block of blocks) {
    let text = block.text.trim();
    if (!text) {
      continue;
    }

    if (block.type === 'paragraph' && block.sentences && block.sentences.length > 0) {
      text = block.sentences
        .map((sentence) => {
          const clean = sentence.text.trim();
          if (!clean) {
            return '';
          }
          if (sentence.refIds.length > 0) {
            return `${clean} [${sentence.refIds.join(',')}]`;
          }
          return clean;
        })
        .filter(Boolean)
        .join(' ');
    }

    const formatted =
      block.type === 'heading'
        ? `${'#'.repeat(Math.min(Math.max(block.level ?? 2, 2), 4))} ${text}`
        : text;

    const addition = formatted.length + 2;
    if (totalLength + addition > maxChars && parts.length > 1) {
      break;
    }

    parts.push(formatted);
    totalLength += addition;
  }

  return parts.join('\n\n');
}

export function buildRewriteSystemInstruction(level: Exclude<DepthLevel, 'standard'>): string {
  const baseRule =
    'You are an editorial rewriter for Folio. Rewrite the provided Wikipedia article strictly using ONLY facts, dates, numbers, names, and claims explicitly stated in the original Wikipedia text. Never invent details, external context, examples, or opinions not present in the source text. Preserve an authoritative, clean editorial structure with section headings (level 2, 3, or 4) and clear paragraphs. When source sentences include bracketed reference IDs like [cite_note-2,cite_note-3], populate each rewritten paragraph\'s `sentences` array with `{ text, refIds }` mapping every factual sentence strictly to the matching reference IDs from the source (never invent reference IDs; omit bracketed IDs from `text` itself).';

  if (level === 'simple') {
    return `${baseRule} Target depth: SIMPLE. Write in clear, accessible, everyday English for a curious newcomer. Break complex concepts into short, vivid sentences, immediately explain specialized terms using only information from the source, and simplify section headings while keeping every key section covered faithfully.`;
  }

  return `${baseRule} Target depth: EXPERT. Write with concise, scholarly precision for an advanced reader. Foreground causal mechanisms, domain terminology, theoretical distinctions, and exact quantitative or historical details from the source text, tightening introductory filler without adding anything outside the source.`;
}

function sanitizeSentenceReceipts(rawSentences: unknown): SentenceReceipt[] | undefined {
  if (!Array.isArray(rawSentences) || rawSentences.length === 0) {
    return undefined;
  }

  const cleaned: SentenceReceipt[] = [];
  for (const item of rawSentences) {
    if (!item || typeof item !== 'object') {
      continue;
    }
    const rec = item as { text?: unknown; refIds?: unknown };
    const text =
      typeof rec.text === 'string'
        ? rec.text.replace(/\s*\[cite_note[^\]]*\]/gi, '').trim()
        : '';
    if (!text) {
      continue;
    }

    const refIds: string[] = [];
    const seen = new Set<string>();
    if (Array.isArray(rec.refIds)) {
      for (const id of rec.refIds) {
        if (typeof id === 'string') {
          const trimmed = id.trim();
          if (trimmed && !seen.has(trimmed)) {
            seen.add(trimmed);
            refIds.push(trimmed);
          }
        }
      }
    }

    cleaned.push({ text, refIds });
  }

  return cleaned.length > 0 ? cleaned : undefined;
}

export function sanitizeRewrittenBlocks(raw: unknown): ArticleBlock[] {
  let candidateList: unknown = raw;
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    candidateList = (raw as { blocks?: unknown }).blocks;
  }

  if (!Array.isArray(candidateList)) {
    return [];
  }

  const normalized: ArticleBlock[] = [];
  for (const item of candidateList) {
    if (!item || typeof item !== 'object') {
      continue;
    }

    const record = item as {
      type?: unknown;
      level?: unknown;
      text?: unknown;
      sentences?: unknown;
    };
    const rawText =
      typeof record.text === 'string'
        ? record.text.replace(/\s*\[cite_note[^\]]*\]/gi, '').trim()
        : '';

    if (record.type === 'heading') {
      if (!rawText) {
        continue;
      }
      const numericLevel = typeof record.level === 'number' ? record.level : 2;
      const clampedLevel = Math.min(Math.max(Math.round(numericLevel), 2), 4) as 2 | 3 | 4;
      normalized.push({
        type: 'heading',
        level: clampedLevel,
        text: rawText,
      });
    } else if (record.type === 'paragraph') {
      const sentences = sanitizeSentenceReceipts(record.sentences);
      const text = sentences ? sentences.map((s) => s.text).join(' ') : rawText;
      if (!text) {
        continue;
      }
      normalized.push(
        sentences
          ? { type: 'paragraph', text, sentences }
          : { type: 'paragraph', text },
      );
    }
  }

  const pruned: ArticleBlock[] = [];
  for (let i = 0; i < normalized.length; i += 1) {
    const current = normalized[i];
    if (current.type === 'paragraph') {
      pruned.push(current);
      continue;
    }

    const currentLevel = current.level ?? 2;
    let hasParagraph = false;
    for (let j = i + 1; j < normalized.length; j += 1) {
      const next = normalized[j];
      if (next.type === 'paragraph') {
        hasParagraph = true;
        break;
      }
      if ((next.level ?? 2) <= currentLevel) {
        break;
      }
    }

    if (hasParagraph) {
      pruned.push(current);
    }
  }

  return pruned;
}

export function sanitizeDisagreements(raw: unknown): SourceDisagreement[] {
  let candidateList: unknown = raw;
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    candidateList = (raw as { conflicts?: unknown }).conflicts;
  }
  if (!Array.isArray(candidateList)) {
    return [];
  }

  const cleaned: SourceDisagreement[] = [];
  for (const item of candidateList) {
    if (!item || typeof item !== 'object') {
      continue;
    }
    const rec = item as {
      refIds?: unknown;
      opposingRefIds?: unknown;
      note?: unknown;
      opposingSource?: unknown;
      targetSentence?: unknown;
      claimA?: unknown;
      claimB?: unknown;
      verifiedByLlm?: unknown;
    };
    const note = typeof rec.note === 'string' ? rec.note.trim() : '';
    if (!note) {
      continue;
    }

    const refIds: string[] = [];
    if (Array.isArray(rec.refIds)) {
      for (const id of rec.refIds) {
        if (typeof id === 'string' && id.trim()) {
          refIds.push(id.trim());
        }
      }
    }
    if (refIds.length === 0) {
      continue;
    }

    const opposingRefIds: string[] = [];
    if (Array.isArray(rec.opposingRefIds)) {
      for (const id of rec.opposingRefIds) {
        if (typeof id === 'string' && id.trim()) {
          opposingRefIds.push(id.trim());
        }
      }
    }

    const opposingSource =
      typeof rec.opposingSource === 'string' && rec.opposingSource.trim()
        ? rec.opposingSource.trim()
        : undefined;

    cleaned.push({
      refIds,
      ...(opposingRefIds.length > 0 ? { opposingRefIds } : {}),
      note,
      opposingSource,
      ...(typeof rec.targetSentence === 'string' && rec.targetSentence.trim()
        ? { targetSentence: rec.targetSentence.trim() }
        : {}),
      ...(typeof rec.claimA === 'string' && rec.claimA.trim() ? { claimA: rec.claimA.trim() } : {}),
      ...(typeof rec.claimB === 'string' && rec.claimB.trim() ? { claimB: rec.claimB.trim() } : {}),
      ...(typeof rec.verifiedByLlm === 'boolean' ? { verifiedByLlm: rec.verifiedByLlm } : {}),
    });
  }

  return cleaned;
}

export class ArticleDepthCache {
  private readonly store = new Map<string, ArticleBlock[]>();

  get(pageId: number, level: DepthLevel): ArticleBlock[] | undefined {
    return this.store.get(buildDepthCacheKey(pageId, level));
  }

  has(pageId: number, level: DepthLevel): boolean {
    return this.store.has(buildDepthCacheKey(pageId, level));
  }

  set(pageId: number, level: DepthLevel, blocks: ArticleBlock[]): void {
    this.store.set(buildDepthCacheKey(pageId, level), blocks);
  }
}
