export interface ArticleReference {
  id: string;
  label: string;
  text: string;
  url: string | null;
}

export interface SentenceReceipt {
  text: string;
  refIds: string[];
}

export interface SourceDisagreement {
  refIds: string[];
  note: string;
  opposingSource?: string;
  targetSentence?: string;
}

const TOKEN_PREFIX = '\u0000REF:';
const TOKEN_SUFFIX = '\u0000';

export function encodeInlineRefToken(id: string, label: string): string {
  return `${TOKEN_PREFIX}${id}|${label}${TOKEN_SUFFIX}`;
}

export function normalizeWikiFragmentId(rawId: string): string {
  return rawId
    .trim()
    .replace(/^#/, '')
    .replace(/&#95;/g, '_');
}

export function normalizeReferenceUrl(rawHref: string | null | undefined): string | null {
  if (!rawHref || typeof rawHref !== 'string') {
    return null;
  }
  const trimmed = rawHref.trim();
  if (!trimmed || trimmed.startsWith('#')) {
    return null;
  }

  let candidate = trimmed;
  if (candidate.startsWith('//')) {
    candidate = `https:${candidate}`;
  } else if (candidate.startsWith('/wiki/')) {
    candidate = `https://en.wikipedia.org${candidate}`;
  }

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function isExplanatoryNoteLabel(label: string): boolean {
  const cleaned = label.replace(/[\[\]\s]/g, '').toLowerCase();
  if (!cleaned) {
    return false;
  }
  if (/^[a-z]+$/.test(cleaned)) {
    return true;
  }
  return cleaned.startsWith('note');
}

export function cleanReferenceText(raw: string): string {
  return raw
    .replace(/^\^\s*(?:[a-z]\s+)+/i, '')
    .replace(/^\^\s*/, '')
    .replace(/\[\s*citation needed\s*\]/gi, '')
    .replace(/\s+([.,;:!?])/g, '$1')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

const ABBREVIATIONS = new Set([
  'dr',
  'mr',
  'mrs',
  'ms',
  'prof',
  'st',
  'vs',
  'etc',
  'e.g',
  'i.e',
  'fig',
  'vol',
  'no',
  'pp',
  'p',
  'ca',
  'c',
  'approx',
  'jan',
  'feb',
  'mar',
  'apr',
  'jun',
  'jul',
  'aug',
  'sep',
  'sept',
  'oct',
  'nov',
  'dec',
  'u.s',
  'u.k',
]);

function isLikelySentenceBoundary(text: string, punctuationIndex: number): boolean {
  const ch = text[punctuationIndex];
  if (ch === '!' || ch === '?') {
    return true;
  }
  if (ch !== '.') {
    return false;
  }

  // Decimal numbers like 2.5
  const prevChar = punctuationIndex > 0 ? text[punctuationIndex - 1] : '';
  const nextChar = punctuationIndex + 1 < text.length ? text[punctuationIndex + 1] : '';
  if (/\d/.test(prevChar) && /\d/.test(nextChar)) {
    return false;
  }

  // Ellipsis
  if (nextChar === '.' || prevChar === '.') {
    return false;
  }

  // Single-letter middle initial like "Robert J. Lang" or common abbreviations
  const before = text.slice(0, punctuationIndex);
  const wordMatch = before.match(/([A-Za-z.]+)$/);
  if (wordMatch) {
    const token = wordMatch[1].toLowerCase().replace(/^\./, '');
    if (token.length === 1 && /[a-z]/.test(token)) {
      return false;
    }
    if (ABBREVIATIONS.has(token)) {
      return false;
    }
  }

  return true;
}

/**
 * Splits a paragraph containing encoded `[[REF:id|label]]` markers into clean
 * sentences, attaching trailing or inline citations cleanly to each sentence.
 */
export function parseAnnotatedParagraphSentences(
  annotatedParagraph: string,
  referencesById: Record<string, ArticleReference>,
): SentenceReceipt[] {
  if (!annotatedParagraph || !annotatedParagraph.trim()) {
    return [];
  }

  // Normalize spaces around tokens and split into plain chars + token positions
  const segments: Array<{ kind: 'text'; value: string } | { kind: 'ref'; id: string; label: string }> = [];
  const tokenRegex = new RegExp(`${TOKEN_PREFIX}([^|${TOKEN_SUFFIX}]+)\\|([^${TOKEN_SUFFIX}]*)${TOKEN_SUFFIX}`, 'g');
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(annotatedParagraph)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ kind: 'text', value: annotatedParagraph.slice(lastIndex, match.index) });
    }
    segments.push({ kind: 'ref', id: match[1], label: match[2] });
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < annotatedParagraph.length) {
    segments.push({ kind: 'text', value: annotatedParagraph.slice(lastIndex) });
  }

  // Build plain string while tracking each ref's character offset in plain text
  let plain = '';
  const refMarkers: Array<{ offset: number; id: string; label: string }> = [];
  for (const seg of segments) {
    if (seg.kind === 'text') {
      plain += seg.value;
    } else {
      refMarkers.push({ offset: plain.length, id: seg.id, label: seg.label });
    }
  }

  // Clean stray multiple spaces while preserving marker mapping via boundary splits on original `plain`
  const boundaries: number[] = [0];
  for (let i = 0; i < plain.length; i += 1) {
    const ch = plain[i];
    if (ch !== '.' && ch !== '!' && ch !== '?') {
      continue;
    }
    if (!isLikelySentenceBoundary(plain, i)) {
      continue;
    }

    // Consume closing quotes/parens directly following terminal punctuation
    let end = i + 1;
    while (end < plain.length && /["”’')\]]/.test(plain[end])) {
      end += 1;
    }

    // Verify whitespace or end-of-string follows (ignoring ref markers which sit at `end`!)
    const rest = plain.slice(end);
    if (rest.length === 0 || /^\s+/.test(rest)) {
      // Skip whitespace so next sentence starts on content, but record `end` as sentence cut
      boundaries.push(end);
    }
  }
  if (boundaries[boundaries.length - 1] !== plain.length) {
    boundaries.push(plain.length);
  }

  const results: SentenceReceipt[] = [];
  for (let b = 0; b < boundaries.length - 1; b += 1) {
    const start = boundaries[b];
    const end = boundaries[b + 1];
    const rawSlice = plain.slice(start, end);
    const cleanedSentence = rawSlice
      .replace(/\s+\)/g, ')')
      .replace(/\(\s+/g, '(')
      .replace(/\s+([.,;:!?])/g, '$1')
      .replace(/\s{2,}/g, ' ')
      .trim();

    if (!cleanedSentence) {
      continue;
    }

    // Collect references positioned inside [start, end] (inclusive of trailing markers right at `end`)
    // Exclude trailing markers that actually appear after whitespace before the next sentence's first word
    const nextNonSpaceOffset = (() => {
      let idx = end;
      while (idx < plain.length && /\s/.test(plain[idx])) {
        idx += 1;
      }
      return idx;
    })();

    const refIds: string[] = [];
    const seen = new Set<string>();
    for (const marker of refMarkers) {
      // Skip markers belonging to previous sentence's cut boundary when we are on b > 0
      const inCurrentSentence =
        b === 0
          ? marker.offset >= start && marker.offset <= end
          : marker.offset > start && marker.offset <= end;

      // Also capture markers placed just after terminal punctuation before trailing whitespace
      const rightAfterCut = marker.offset > end && marker.offset < nextNonSpaceOffset;

      if (!inCurrentSentence && !rightAfterCut) {
        continue;
      }

      const ref = referencesById[marker.id];
      if (!ref) {
        continue;
      }
      // Skip pure pronunciation footnotes embedded mid-sentence
      if (isExplanatoryNoteLabel(marker.label) && /^Japanese pronunciation|^IPA|pronunciation:/i.test(ref.text)) {
        continue;
      }

      if (!seen.has(marker.id)) {
        seen.add(marker.id);
        refIds.push(marker.id);
      }
    }

    results.push({
      text: cleanedSentence,
      refIds,
    });
  }

  return results;
}

function extractContentWords(text: string): Set<string> {
  const words = text.toLowerCase().match(/[a-z0-9]{4,}/g) ?? [];
  return new Set(words);
}

export function findDisagreementForRefs(
  refIds: readonly string[],
  disagreements: readonly SourceDisagreement[],
  sentenceText?: string,
): SourceDisagreement | null {
  if (refIds.length === 0 || disagreements.length === 0) {
    return null;
  }

  const refSet = new Set(refIds);
  const normalizedTarget = sentenceText?.replace(/\s+/g, ' ').trim().toLowerCase();
  const sentenceWords = normalizedTarget ? extractContentWords(normalizedTarget) : null;

  for (const conflict of disagreements) {
    if (!conflict.refIds.some((id) => refSet.has(id))) {
      continue;
    }

    if (conflict.targetSentence && normalizedTarget) {
      const normalizedConflictSentence = conflict.targetSentence
        .replace(/\s+/g, ' ')
        .trim()
        .toLowerCase();

      if (normalizedConflictSentence === normalizedTarget) {
        return conflict;
      }

      if (sentenceWords && sentenceWords.size > 0) {
        const conflictWords = extractContentWords(normalizedConflictSentence);
        let sharedCount = 0;
        for (const word of conflictWords) {
          if (sentenceWords.has(word)) {
            sharedCount += 1;
          }
        }
        const minOverlap = Math.min(3, Math.max(1, Math.floor(conflictWords.size * 0.3)));
        if (sharedCount < minOverlap) {
          continue;
        }
      }
    }

    return conflict;
  }
  return null;
}
