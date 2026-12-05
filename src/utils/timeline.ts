import type { ArticleBlock, TimelineEvent } from './wikipediaParser.ts';

const EVENT_YEAR_RE = /\b(?:in|on|during|around|since|until|by|from|circa|c\.|born(?:\s+on)?|died(?:\s+on)?)\s+(?:(?:\d{1,2}\s+)?(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\s+(?:\d{1,2},?\s+)?)?(\d{3,4})\b|\((\d{4})(?:–\d{2,4})?\)/i;
const LEADING_YEAR_RE = /^(?:by|around|after|before|until|from|since|on|in)\s+(?:(?:\d{1,2}\s+)?(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+(?:\d{1,2},?\s+)?)?(\d{3,4})\b/i;

export function extractArticleTimeline(
  blocks: readonly ArticleBlock[],
  maxEvents = 14,
): TimelineEvent[] {
  const events: TimelineEvent[] = [];
  const seenKeys = new Set<string>();
  let paragraphIndex = 0;

  for (const block of blocks) {
    if (block.type !== 'paragraph') {
      continue;
    }

    const pIdx = paragraphIndex;
    paragraphIndex += 1;

    const sentences =
      block.sentences && block.sentences.length > 0
        ? block.sentences
        : [{ text: block.text, refIds: [] }];

    for (const sentence of sentences) {
      const clean = sentence.text.trim();
      if (clean.length < 30) {
        continue;
      }

      const leadMatch = clean.match(LEADING_YEAR_RE);
      const midMatch = clean.match(EVENT_YEAR_RE);
      const rawYear = leadMatch?.[1] || midMatch?.[1] || midMatch?.[2];
      if (!rawYear) {
        continue;
      }

      const year = Number.parseInt(rawYear, 10);
      if (!Number.isFinite(year) || year < 100 || year > 2030) {
        continue;
      }

      const snippet = clean.length > 175 ? `${clean.slice(0, 172).trimEnd()}…` : clean;
      const dedupeKey = `${year}:${snippet.slice(0, 32).toLowerCase()}`;
      if (seenKeys.has(dedupeKey)) {
        continue;
      }
      seenKeys.add(dedupeKey);

      events.push({
        id: `tl-${year}-${pIdx}-${events.length}`,
        year,
        dateLabel: String(year),
        text: snippet,
        paragraphIndex: pIdx,
      });

      if (events.length >= maxEvents * 2) {
        break;
      }
    }
  }

  return events
    .sort((a, b) => a.year - b.year || a.paragraphIndex - b.paragraphIndex)
    .slice(0, maxEvents);
}
