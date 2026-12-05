import type { KeyFactRow } from './wikipediaParser.ts';

export const WIKIDATA_PROPERTY_LABELS: ReadonlyArray<{
  id: string;
  label: string;
}> = [
  { id: 'P31', label: 'Category' },
  { id: 'P361', label: 'Part of' },
  { id: 'P571', label: 'Founded / Inception' },
  { id: 'P569', label: 'Born' },
  { id: 'P570', label: 'Died' },
  { id: 'P577', label: 'Published' },
  { id: 'P61', label: 'Discoverer / Inventor' },
  { id: 'P170', label: 'Creator' },
  { id: 'P112', label: 'Founder' },
  { id: 'P50', label: 'Author' },
  { id: 'P106', label: 'Occupation' },
  { id: 'P101', label: 'Field' },
  { id: 'P136', label: 'Genre' },
  { id: 'P27', label: 'Nationality' },
  { id: 'P17', label: 'Country' },
  { id: 'P131', label: 'Location' },
  { id: 'P36', label: 'Capital' },
  { id: 'P800', label: 'Notable work' },
  { id: 'P1542', label: 'Result / Effect' },
];

interface WikidataClaim {
  mainsnak?: {
    datavalue?: {
      type?: string;
      value?: unknown;
    };
  };
}

interface WikidataEntity {
  id?: string;
  labels?: Record<string, { value?: string }>;
  descriptions?: Record<string, { value?: string }>;
  claims?: Record<string, WikidataClaim[]>;
}

const MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

function formatWikidataTime(rawTime: string, precision = 11): string | null {
  // Wikidata ISO-like format: +1815-12-10T00:00:00Z
  const m = rawTime.match(/^([+-]?)(\d{4,})-(\d{2})-(\d{2})/);
  if (!m) {
    return null;
  }
  const sign = m[1] === '-' ? ' BCE' : '';
  const year = Number.parseInt(m[2], 10);
  const month = Number.parseInt(m[3], 10);
  const day = Number.parseInt(m[4], 10);
  if (!Number.isFinite(year)) {
    return null;
  }
  if (precision <= 9 || month === 0) {
    return `${year}${sign}`;
  }
  const monthName = MONTH_NAMES[month - 1] ?? '';
  if (precision === 10 || day === 0) {
    return monthName ? `${monthName} ${year}${sign}` : `${year}${sign}`;
  }
  return monthName ? `${day} ${monthName} ${year}${sign}` : `${year}${sign}`;
}

export function extractReferencedQidsFromEntity(entity: WikidataEntity): string[] {
  const qids: string[] = [];
  const seen = new Set<string>();
  const claims = entity.claims ?? {};

  for (const prop of WIKIDATA_PROPERTY_LABELS) {
    const list = claims[prop.id];
    if (!Array.isArray(list)) {
      continue;
    }
    for (const claim of list.slice(0, 3)) {
      const val = claim?.mainsnak?.datavalue;
      if (val?.type === 'wikibase-entityid' && val.value && typeof val.value === 'object') {
        const qid = (val.value as { id?: string }).id;
        if (qid && /^Q\d+$/.test(qid) && !seen.has(qid)) {
          seen.add(qid);
          qids.push(qid);
        }
      }
    }
  }
  return qids.slice(0, 35);
}

export function parseWikidataClaimsToFacts(
  entity: WikidataEntity,
  labelsByQid: Record<string, string>,
  maxRows = 6,
): KeyFactRow[] {
  const claims = entity.claims ?? {};
  const rows: KeyFactRow[] = [];

  for (const spec of WIKIDATA_PROPERTY_LABELS) {
    const claimList = claims[spec.id];
    if (!Array.isArray(claimList) || claimList.length === 0) {
      continue;
    }

    const formattedValues: string[] = [];
    for (const claim of claimList.slice(0, 3)) {
      const dv = claim?.mainsnak?.datavalue;
      if (!dv) {
        continue;
      }
      if (dv.type === 'wikibase-entityid' && dv.value && typeof dv.value === 'object') {
        const targetId = (dv.value as { id?: string }).id;
        const resolved = targetId ? labelsByQid[targetId] : undefined;
        if (resolved && !formattedValues.includes(resolved)) {
          formattedValues.push(resolved);
        }
      } else if (dv.type === 'time' && dv.value && typeof dv.value === 'object') {
        const tv = dv.value as { time?: string; precision?: number };
        const formatted = tv.time ? formatWikidataTime(tv.time, tv.precision) : null;
        if (formatted && !formattedValues.includes(formatted)) {
          formattedValues.push(formatted);
        }
      } else if (dv.type === 'string' && typeof dv.value === 'string' && dv.value.trim()) {
        formattedValues.push(dv.value.trim());
      } else if (dv.type === 'quantity' && dv.value && typeof dv.value === 'object') {
        const amount = (dv.value as { amount?: string }).amount;
        if (amount) {
          formattedValues.push(amount.replace(/^\+/, ''));
        }
      }
    }

    if (formattedValues.length > 0) {
      rows.push({
        propertyId: spec.id,
        label: spec.label,
        value: formattedValues.slice(0, 3).join(' · '),
      });
    }

    if (rows.length >= maxRows) {
      break;
    }
  }

  return rows;
}
