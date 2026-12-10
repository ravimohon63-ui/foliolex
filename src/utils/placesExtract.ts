import type { ArticleBlock, KeyFactRow } from './wikipediaParser.ts';

export interface GeoPlaceMention {
  id: string;
  name: string;
  region: string;
  lat: number;
  lon: number;
  x: number; // 0..200 SVG equirectangular plate x
  y: number; // 0..100 SVG equirectangular plate y
  mentions: number;
  paragraphIndex: number;
}

interface GazetteerEntry {
  name: string;
  aliases?: string[];
  region: string;
  lat: number;
  lon: number;
}

const GAZETTEER: readonly GazetteerEntry[] = [
  // Europe & UK
  { name: 'London', region: 'United Kingdom', lat: 51.51, lon: -0.13 },
  { name: 'Oxford', region: 'United Kingdom', lat: 51.75, lon: -1.25 },
  { name: 'Cambridge', region: 'United Kingdom', lat: 52.21, lon: 0.12 },
  { name: 'Edinburgh', region: 'United Kingdom', lat: 55.95, lon: -3.19 },
  { name: 'United Kingdom', aliases: ['Britain', 'Great Britain', 'England'], region: 'Europe', lat: 53.5, lon: -2.0 },
  { name: 'Paris', region: 'France', lat: 48.86, lon: 2.35 },
  { name: 'France', region: 'Europe', lat: 46.6, lon: 2.2 },
  { name: 'Berlin', region: 'Germany', lat: 52.52, lon: 13.41 },
  { name: 'Munich', region: 'Germany', lat: 48.14, lon: 11.58 },
  { name: 'Germany', region: 'Europe', lat: 51.1, lon: 10.4 },
  { name: 'Geneva', region: 'Switzerland', lat: 46.2, lon: 6.14 },
  { name: 'Zurich', aliases: ['Zürich'], region: 'Switzerland', lat: 47.37, lon: 8.54 },
  { name: 'Switzerland', region: 'Europe', lat: 46.8, lon: 8.2 },
  { name: 'Vienna', region: 'Austria', lat: 48.21, lon: 16.37 },
  { name: 'Rome', region: 'Italy', lat: 41.9, lon: 12.5 },
  { name: 'Florence', region: 'Italy', lat: 43.77, lon: 11.25 },
  { name: 'Venice', region: 'Italy', lat: 45.44, lon: 12.32 },
  { name: 'Italy', region: 'Europe', lat: 42.8, lon: 12.6 },
  { name: 'Athens', region: 'Greece', lat: 37.98, lon: 23.73 },
  { name: 'Greece', region: 'Europe', lat: 39.0, lon: 22.0 },
  { name: 'Madrid', region: 'Spain', lat: 40.42, lon: -3.7 },
  { name: 'Spain', region: 'Europe', lat: 40.4, lon: -3.7 },
  { name: 'Amsterdam', region: 'Netherlands', lat: 52.37, lon: 4.9 },
  { name: 'Netherlands', region: 'Europe', lat: 52.2, lon: 5.3 },
  { name: 'Stockholm', region: 'Sweden', lat: 59.33, lon: 18.07 },
  { name: 'Copenhagen', region: 'Denmark', lat: 55.68, lon: 12.57 },
  { name: 'Moscow', region: 'Russia', lat: 55.76, lon: 37.62 },
  { name: 'Saint Petersburg', region: 'Russia', lat: 59.93, lon: 30.36 },
  { name: 'Russia', region: 'Eurasia', lat: 60.0, lon: 90.0 },
  { name: 'Poland', region: 'Europe', lat: 52.0, lon: 19.4 },
  { name: 'Europe', region: 'Continent', lat: 50.0, lon: 14.0 },

  // North America
  { name: 'New York', aliases: ['New York City', 'Manhattan'], region: 'United States', lat: 40.71, lon: -74.01 },
  { name: 'Washington', aliases: ['Washington, D.C.'], region: 'United States', lat: 38.9, lon: -77.04 },
  { name: 'Boston', region: 'United States', lat: 42.36, lon: -71.06 },
  { name: 'Princeton', region: 'United States', lat: 40.35, lon: -74.66 },
  { name: 'Chicago', region: 'United States', lat: 41.88, lon: -87.63 },
  { name: 'San Francisco', region: 'United States', lat: 37.77, lon: -122.42 },
  { name: 'Berkeley', region: 'United States', lat: 37.87, lon: -122.27 },
  { name: 'Los Angeles', aliases: ['Pasadena'], region: 'United States', lat: 34.05, lon: -118.24 },
  { name: 'Houston', region: 'United States', lat: 29.76, lon: -95.37 },
  { name: 'United States', aliases: ['USA', 'America'], region: 'North America', lat: 39.8, lon: -98.6 },
  { name: 'Canada', region: 'North America', lat: 56.1, lon: -106.3 },
  { name: 'Toronto', region: 'Canada', lat: 43.65, lon: -79.38 },
  { name: 'Mexico', region: 'North America', lat: 23.6, lon: -102.5 },
  { name: 'Mexico City', region: 'Mexico', lat: 19.43, lon: -99.13 },

  // South America
  { name: 'Brazil', region: 'South America', lat: -14.2, lon: -51.9 },
  { name: 'Rio de Janeiro', region: 'Brazil', lat: -22.91, lon: -43.17 },
  { name: 'Argentina', region: 'South America', lat: -38.4, lon: -63.6 },
  { name: 'Peru', region: 'South America', lat: -9.2, lon: -75.0 },
  { name: 'Chile', region: 'South America', lat: -33.4, lon: -70.6 },
  { name: 'Amazon', region: 'South America', lat: -3.4, lon: -62.2 },

  // Middle East & Africa
  { name: 'Cairo', region: 'Egypt', lat: 30.04, lon: 31.24 },
  { name: 'Alexandria', region: 'Egypt', lat: 31.2, lon: 29.92 },
  { name: 'Egypt', region: 'North Africa', lat: 26.8, lon: 30.8 },
  { name: 'Jerusalem', region: 'Levant', lat: 31.77, lon: 35.21 },
  { name: 'Baghdad', region: 'Iraq', lat: 33.31, lon: 44.36 },
  { name: 'Istanbul', aliases: ['Constantinople'], region: 'Turkey', lat: 41.01, lon: 28.98 },
  { name: 'Ethiopia', region: 'East Africa', lat: 9.1, lon: 40.5 },
  { name: 'Kenya', region: 'East Africa', lat: -0.02, lon: 37.9 },
  { name: 'South Africa', region: 'Southern Africa', lat: -30.6, lon: 22.9 },
  { name: 'Africa', region: 'Continent', lat: 6.0, lon: 20.0 },

  // Asia & Oceania
  { name: 'India', region: 'South Asia', lat: 20.6, lon: 78.9 },
  { name: 'Delhi', aliases: ['New Delhi'], region: 'India', lat: 28.61, lon: 77.21 },
  { name: 'Mumbai', region: 'India', lat: 19.08, lon: 72.88 },
  { name: 'China', region: 'East Asia', lat: 35.8, lon: 104.2 },
  { name: 'Beijing', region: 'China', lat: 39.9, lon: 116.41 },
  { name: 'Shanghai', region: 'China', lat: 31.23, lon: 121.47 },
  { name: 'Tokyo', region: 'Japan', lat: 35.68, lon: 139.65 },
  { name: 'Kyoto', region: 'Japan', lat: 35.01, lon: 135.77 },
  { name: 'Japan', region: 'East Asia', lat: 36.2, lon: 138.3 },
  { name: 'Seoul', region: 'South Korea', lat: 37.57, lon: 126.98 },
  { name: 'Singapore', region: 'Southeast Asia', lat: 1.35, lon: 103.82 },
  { name: 'Australia', region: 'Oceania', lat: -25.3, lon: 133.8 },
  { name: 'Sydney', region: 'Australia', lat: -33.87, lon: 151.21 },
  { name: 'New Zealand', region: 'Oceania', lat: -40.9, lon: 174.9 },
  { name: 'Asia', region: 'Continent', lat: 34.0, lon: 95.0 },
  { name: 'Antarctica', region: 'Continent', lat: -78.0, lon: 10.0 },
  { name: 'Pacific Ocean', region: 'Ocean', lat: 5.0, lon: -145.0 },
  { name: 'Atlantic Ocean', region: 'Ocean', lat: 18.0, lon: -38.0 },
];

export function projectEquirectangular(lat: number, lon: number): { x: number; y: number } {
  const x = Math.max(4, Math.min(196, ((lon + 180) / 360) * 200));
  const y = Math.max(4, Math.min(96, ((90 - lat) / 180) * 100));
  return { x: Number(x.toFixed(2)), y: Number(y.toFixed(2)) };
}

export function extractArticlePlaces(
  blocks: readonly ArticleBlock[],
  facts: readonly KeyFactRow[] = [],
  maxPlaces = 10,
): GeoPlaceMention[] {
  const counts = new Map<string, { entry: GazetteerEntry; mentions: number; paragraphIndex: number }>();

  const compiledMatchers = GAZETTEER.map((entry) => {
    const terms = [entry.name, ...(entry.aliases ?? [])].map((t) =>
      t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
    );
    return {
      entry,
      re: new RegExp(`\\b(${terms.join('|')})\\b`, 'g'),
    };
  });

  let pIdx = 0;
  for (const block of blocks) {
    if (block.type !== 'paragraph') continue;
    const curIdx = pIdx;
    pIdx += 1;
    const text = block.text || '';
    if (!text) continue;

    for (const matcher of compiledMatchers) {
      const matches = text.match(matcher.re);
      if (matches && matches.length > 0) {
        const existing = counts.get(matcher.entry.name);
        if (existing) {
          existing.mentions += matches.length;
        } else {
          counts.set(matcher.entry.name, {
            entry: matcher.entry,
            mentions: matches.length,
            paragraphIndex: curIdx,
          });
        }
      }
    }
  }

  for (const fact of facts) {
    const text = fact.value || '';
    for (const matcher of compiledMatchers) {
      if (matcher.re.test(text)) {
        const existing = counts.get(matcher.entry.name);
        if (existing) {
          existing.mentions += 2;
        } else {
          counts.set(matcher.entry.name, {
            entry: matcher.entry,
            mentions: 2,
            paragraphIndex: 0,
          });
        }
      }
      matcher.re.lastIndex = 0;
    }
  }

  return [...counts.values()]
    .sort((a, b) => b.mentions - a.mentions || a.paragraphIndex - b.paragraphIndex)
    .slice(0, maxPlaces)
    .map(({ entry, mentions, paragraphIndex }) => {
      const coords = projectEquirectangular(entry.lat, entry.lon);
      return {
        id: `place-${entry.name.toLowerCase().replace(/\s+/g, '-')}`,
        name: entry.name,
        region: entry.region,
        lat: entry.lat,
        lon: entry.lon,
        x: coords.x,
        y: coords.y,
        mentions,
        paragraphIndex,
      };
    });
}
