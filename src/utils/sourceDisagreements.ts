import type { ArticleReference, SourceDisagreement } from './sourceReceipts.ts';
import type { ArticleBlock } from './wikipediaParser.ts';

const CONTRAST_OPENER_RE =
  /^(?:however|by contrast|in contrast|on the other hand|conversely|contrary to|despite this|nevertheless|nonetheless|other (?:sources|historians|scholars|researchers|authors|critics|studies|accounts)|some (?:historians|scholars|researchers|critics|sources)|critics|opponents|skeptics)\b/i;

const STRONG_DISPUTE_RE =
  /\b(?:disput\w*|contest\w*|contradict\w*|conflict\w*|disagre\w*|debat\w*|debunk\w*|refut\w*|challeng\w*|apocryphal|skeptic\w*|rejected|denied|questioned|contrary to|no consensus|scholars differ|historians differ|not certain|uncertain|counterclaim|rival)\b/i;

const MODERATE_COUNTER_RE =
  /\b(?:instead|rather|earlier|later|actually|never|not |only |differ|alternative|critics|however)\b/i;

const INTRA_SENTENCE_DISPUTE_RE =
  /\b(?:disputed|contested|contradicted|conflicting|disagree|debunked|refuted|apocryphal|no consensus|scholars differ|historians differ|contrary to|critics (?:argue|claim|contend|note)|other sources (?:claim|state|suggest|report)|debate over|dispute over)\b/i;

const REFERENCE_CONFLICT_RE =
  /\b(?:contradicts|disputes|refutes|debunks|contrary to|disagrees with)\b/i;

function trimNote(text: string, maxLength = 230): string {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (cleaned.length <= maxLength) {
    return cleaned;
  }
  const slice = cleaned.slice(0, maxLength - 1);
  const lastSpace = slice.lastIndexOf(' ');
  const cut = lastSpace > maxLength * 0.6 ? slice.slice(0, lastSpace) : slice;
  return `${cut.replace(/[,;:\s]+$/, '')}…`;
}

function formatOpposingSource(ref: ArticleReference): string {
  const quotedTitle = ref.text.match(/"([^"]{4,85})"/);
  if (quotedTitle) {
    return `[${ref.label}] ${quotedTitle[1]}`;
  }
  const firstClause = ref.text.split(/(?:\.\s+|\s+Archived\b|\s+Retrieved\b)/)[0] ?? ref.text;
  return `[${ref.label}] ${trimNote(firstClause, 75)}`;
}

export function extractSourceDisagreements(
  blocks: readonly ArticleBlock[],
  references: readonly ArticleReference[],
): SourceDisagreement[] {
  if (blocks.length === 0 || references.length === 0) {
    return [];
  }

  const refMap = new Map<string, ArticleReference>();
  for (const ref of references) {
    refMap.set(ref.id, ref);
  }

  const results: SourceDisagreement[] = [];
  const coveredRefIds = new Set<string>();

  const registerConflict = (conflict: SourceDisagreement) => {
    const freshRefs = conflict.refIds.filter((id) => refMap.has(id) && !coveredRefIds.has(id));
    if (freshRefs.length === 0) {
      return;
    }
    for (const id of freshRefs) {
      coveredRefIds.add(id);
    }
    results.push({
      ...conflict,
      refIds: freshRefs,
    });
  };

  for (const block of blocks) {
    if (block.type !== 'paragraph' || !block.sentences || block.sentences.length === 0) {
      continue;
    }

    const sentences = block.sentences;
    const consumedOpposingIndices = new Set<number>();

    for (let i = 0; i < sentences.length; i += 1) {
      const curr = sentences[i];
      const currValidRefs = curr.refIds.filter((id) => refMap.has(id));
      if (currValidRefs.length === 0) {
        continue;
      }
      const currRefSet = new Set(currValidRefs);

      if (i + 1 < sentences.length) {
        const next = sentences[i + 1];
        const nextText = next.text.trim();
        if (nextText.length >= 25 && CONTRAST_OPENER_RE.test(nextText)) {
          const nextValidRefs = next.refIds.filter((id) => refMap.has(id));
          const nextRefSet = new Set(nextValidRefs);
          const distinctNextRefs = nextValidRefs.filter((id) => !currRefSet.has(id));

          const hasStrongDispute = STRONG_DISPUTE_RE.test(nextText);
          const hasDistinctSourceCounter =
            distinctNextRefs.length > 0 && MODERATE_COUNTER_RE.test(nextText);

          if (hasStrongDispute || hasDistinctSourceCounter) {
            const targetRefs = currValidRefs.filter((id) => !nextRefSet.has(id));
            const attachRefs = targetRefs.length > 0 ? targetRefs : currValidRefs;
            const opposingRef =
              distinctNextRefs.length > 0 ? refMap.get(distinctNextRefs[0]) : undefined;

            consumedOpposingIndices.add(i + 1);
            registerConflict({
              refIds: attachRefs,
              ...(distinctNextRefs.length > 0 ? { opposingRefIds: distinctNextRefs } : {}),
              note: trimNote(nextText),
              targetSentence: curr.text,
              claimA: trimNote(curr.text, 190),
              claimB: trimNote(nextText, 190),
              ...(opposingRef ? { opposingSource: formatOpposingSource(opposingRef) } : {}),
            });
            continue;
          }
        }
      }

      if (!consumedOpposingIndices.has(i) && INTRA_SENTENCE_DISPUTE_RE.test(curr.text)) {
        const secondaryRef =
          currValidRefs.length >= 2 ? refMap.get(currValidRefs[1]) : undefined;
        registerConflict({
          refIds: currValidRefs,
          ...(secondaryRef ? { opposingRefIds: [secondaryRef.id] } : {}),
          note: trimNote(curr.text),
          targetSentence: curr.text,
          claimA: trimNote(curr.text, 190),
          claimB: trimNote(curr.text, 190),
          ...(secondaryRef ? { opposingSource: formatOpposingSource(secondaryRef) } : {}),
        });
      }
    }
  }

  for (const ref of references) {
    if (coveredRefIds.has(ref.id)) {
      continue;
    }
    if (REFERENCE_CONFLICT_RE.test(ref.text)) {
      registerConflict({
        refIds: [ref.id],
        note: trimNote(ref.text),
      });
    }
  }

  return results;
}
