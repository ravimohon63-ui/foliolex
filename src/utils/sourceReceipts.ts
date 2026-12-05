export interface ArticleReference {
  id: string;
  label: string;
  text: string;
  url: string | null;
}

export interface InlineEntityMention {
  title: string;
  displayText: string;
  startOffset: number;
  endOffset: number;
}

export interface SentenceReceipt {
  text: string;
  refIds: string[];
  entities?: InlineEntityMention[];
}

export interface SourceDisagreement {
  refIds: string[];
  opposingRefIds?: string[];
  note: string;
  opposingSource?: string;
  targetSentence?: string;
  claimA?: string;
  claimB?: string;
  verifiedByLlm?: boolean;
}

export type SourceTier = 'primary' | 'peer-reviewed' | 'press' | 'reference';
export type CitationStance = 'cites' | 'supports' | 'contradicts' | 'partial';

export interface ReferenceMetadata {
  domain: string | null;
  dateLabel: string | null;
  tier: SourceTier;
  tierLabel: string;
  reliability: 1 | 2 | 3;
}

export interface SourceVerificationResult {
  refId: string;
  verdict: 'supports' | 'contradicts' | 'partial' | 'unverified';
  matchScore: number;
  quotedPassage: string | null;
  rationale: string;
  sourceUrl: string | null;
}

const TOKEN_PREFIX = '\u0000REF:';
const TOKEN_SUFFIX = '\u0000';
const ENTITY_PREFIX = '\u0001ENT:';
const ENTITY_SUFFIX = '\u0001';

export function encodeInlineRefToken(id: string, label: string): string {
  return `${TOKEN_PREFIX}${id}|${label}${TOKEN_SUFFIX}`;
}

export function encodeInlineEntityToken(title: string, displayText: string): string {
  const safeTitle = title.replace(/[\u0001|]/g, '').trim();
  const safeDisplay = displayText.replace(/[\u0001]/g, '');
  if (!safeTitle || !safeDisplay.trim()) {
    return displayText;
  }
  return `${ENTITY_PREFIX}${safeTitle}|${safeDisplay}${ENTITY_SUFFIX}`;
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

export function inferReferenceMetadata(ref: ArticleReference): ReferenceMetadata {
  let domain: string | null = null;
  if (ref.url) {
    try {
      domain = new URL(ref.url).hostname.replace(/^www\./, '');
    } catch {
      domain = null;
    }
  }

  const lowerText = ref.text.toLowerCase();
  const lowerDomain = (domain ?? '').toLowerCase();

  // Extract date (e.g. 14 May 2021, May 2021, 2021-05-14, or standalone year)
  const fullDateMatch =
    ref.text.match(/\b(\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\s+\d{4})\b/i) ||
    ref.text.match(/\b((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\s+\d{1,2},?\s+\d{4})\b/i) ||
    ref.text.match(/\b(\d{4}-\d{2}-\d{2})\b/) ||
    ref.text.match(/\((\d{4})\)/) ||
    ref.text.match(/\b(1[6-9]\d{2}|20[0-2]\d)\b/);
  const dateLabel = fullDateMatch ? fullDateMatch[1] : null;

  // Classify tier heuristics strictly from real citation text & domain
  const isPeerReviewed =
    /\b(?:doi:|pmid:|pmc\d|arxiv:|bibcode:|journal|proceedings|transactions on|annals of|nature|science|lancet|cell|pnas|ieee|acm|springer|elsevier|wiley|oxford university press|cambridge university press|mit press|university press)\b/i.test(
      lowerText,
    ) ||
    /(?:doi\.org|arxiv\.org|ncbi\.nlm\.nih\.gov|nature\.com|science\.org|sciencedirect\.com|springer\.com|jstor\.org|oup\.com|cambridge\.org|mit\.edu|harvard\.edu|stanford\.edu|ox\.ac\.uk)$/.test(
      lowerDomain,
    );

  const isPrimary =
    /\.(?:gov|edu|ac\.uk|int|mil)\b/i.test(lowerDomain) ||
    /\b(?:nobelprize\.org|nasa\.gov|loc\.gov|archives\.gov|un\.org|who\.int|ipcc\.ch|legislation|supreme court|patent|manuscript|letters of|diary of|treaty|census)\b/i.test(
      `${lowerDomain} ${lowerText}`,
    );

  const isPress =
    /(?:bbc\.com|bbc\.co\.uk|nytimes\.com|reuters\.com|apnews\.com|theguardian\.com|washingtonpost\.com|economist\.com|ft\.com|wsj\.com|npr\.org|scientificamerican\.com|newscientist\.com|smithsonianmag\.com|nationalgeographic\.com)$/.test(
      lowerDomain,
    ) || /\b(?:new york times|reuters|associated press|the guardian|bbc news|scientific american)\b/i.test(lowerText);

  let tier: SourceTier = 'reference';
  let tierLabel = 'Reference';
  let reliability: 1 | 2 | 3 = domain || /\b(?:isbn|press|published)\b/i.test(lowerText) ? 2 : 1;

  if (isPeerReviewed) {
    tier = 'peer-reviewed';
    tierLabel = 'Peer-reviewed / Press';
    reliability = 3;
  } else if (isPrimary) {
    tier = 'primary';
    tierLabel = 'Primary / Institutional';
    reliability = 3;
  } else if (isPress) {
    tier = 'press';
    tierLabel = 'Journalism';
    reliability = 2;
  } else if (/\bisbn\b/i.test(lowerText)) {
    tier = 'reference';
    tierLabel = 'Book / Reference';
    reliability = 2;
  }

  return {
    domain,
    dateLabel,
    tier,
    tierLabel,
    reliability,
  };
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

  const prevChar = punctuationIndex > 0 ? text[punctuationIndex - 1] : '';
  const nextChar = punctuationIndex + 1 < text.length ? text[punctuationIndex + 1] : '';
  if (/\d/.test(prevChar) && /\d/.test(nextChar)) {
    return false;
  }

  if (nextChar === '.' || prevChar === '.') {
    return false;
  }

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
 * Splits a paragraph containing encoded `REF` and `ENT` markers into clean
 * sentences, attaching citations (`refIds`) and clickable entity mentions cleanly.
 */
export function parseAnnotatedParagraphSentences(
  annotatedParagraph: string,
  referencesById: Record<string, ArticleReference>,
): SentenceReceipt[] {
  if (!annotatedParagraph || !annotatedParagraph.trim()) {
    return [];
  }

  type Segment =
    | { kind: 'text'; value: string }
    | { kind: 'ref'; id: string; label: string }
    | { kind: 'entity'; title: string; displayText: string };

  const segments: Segment[] = [];
  const tokenRegex = new RegExp(
    `(?:${TOKEN_PREFIX}([^|${TOKEN_SUFFIX}]+)\\|([^${TOKEN_SUFFIX}]*)${TOKEN_SUFFIX})|(?:${ENTITY_PREFIX}([^|${ENTITY_SUFFIX}]+)\\|([^${ENTITY_SUFFIX}]+)${ENTITY_SUFFIX})`,
    'g',
  );
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(annotatedParagraph)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ kind: 'text', value: annotatedParagraph.slice(lastIndex, match.index) });
    }
    if (match[1] !== undefined) {
      segments.push({ kind: 'ref', id: match[1], label: match[2] ?? '' });
    } else if (match[3] !== undefined && match[4] !== undefined) {
      segments.push({ kind: 'entity', title: match[3], displayText: match[4] });
    }
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < annotatedParagraph.length) {
    segments.push({ kind: 'text', value: annotatedParagraph.slice(lastIndex) });
  }

  let plain = '';
  const refMarkers: Array<{ offset: number; id: string; label: string }> = [];
  const entitySpans: Array<{ title: string; displayText: string; start: number; end: number }> = [];

  for (const seg of segments) {
    if (seg.kind === 'text') {
      plain += seg.value;
    } else if (seg.kind === 'ref') {
      refMarkers.push({ offset: plain.length, id: seg.id, label: seg.label });
    } else {
      const start = plain.length;
      plain += seg.displayText;
      entitySpans.push({
        title: seg.title,
        displayText: seg.displayText,
        start,
        end: plain.length,
      });
    }
  }

  const boundaries: number[] = [0];
  for (let i = 0; i < plain.length; i += 1) {
    const ch = plain[i];
    if (ch !== '.' && ch !== '!' && ch !== '?') {
      continue;
    }
    if (!isLikelySentenceBoundary(plain, i)) {
      continue;
    }

    let end = i + 1;
    while (end < plain.length && /["”’')\]]/.test(plain[end])) {
      end += 1;
    }

    const rest = plain.slice(end);
    if (rest.length === 0 || /^\s+/.test(rest)) {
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
    const leadingTrim = rawSlice.length - rawSlice.trimStart().length;
    const cleanedSentence = rawSlice
      .replace(/\s+\)/g, ')')
      .replace(/\(\s+/g, '(')
      .replace(/\s+([.,;:!?])/g, '$1')
      .replace(/\s{2,}/g, ' ')
      .trim();

    if (!cleanedSentence) {
      continue;
    }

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
      const inCurrentSentence =
        b === 0
          ? marker.offset >= start && marker.offset <= end
          : marker.offset > start && marker.offset <= end;

      const rightAfterCut = marker.offset > end && marker.offset < nextNonSpaceOffset;

      if (!inCurrentSentence && !rightAfterCut) {
        continue;
      }

      const ref = referencesById[marker.id];
      if (!ref) {
        continue;
      }
      if (
        isExplanatoryNoteLabel(marker.label) &&
        /^Japanese pronunciation|^IPA|pronunciation:/i.test(ref.text)
      ) {
        continue;
      }

      if (!seen.has(marker.id)) {
        seen.add(marker.id);
        refIds.push(marker.id);
      }
    }

    // Resolve entity chips inside cleanedSentence reliably via slice match
    const entities: InlineEntityMention[] = [];
    const sliceOrigin = start + leadingTrim;
    let searchFloor = 0;
    for (const ent of entitySpans) {
      if (ent.end <= sliceOrigin || ent.start >= end) {
        continue;
      }
      const approxOffset = Math.max(0, ent.start - sliceOrigin);
      const idx = cleanedSentence.indexOf(ent.displayText, Math.min(searchFloor, approxOffset));
      const fallbackIdx =
        idx !== -1 ? idx : cleanedSentence.indexOf(ent.displayText, searchFloor);
      if (fallbackIdx !== -1) {
        entities.push({
          title: ent.title,
          displayText: ent.displayText,
          startOffset: fallbackIdx,
          endOffset: fallbackIdx + ent.displayText.length,
        });
        searchFloor = fallbackIdx + ent.displayText.length;
      }
    }

    results.push({
      text: cleanedSentence,
      refIds,
      ...(entities.length > 0 ? { entities } : {}),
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
