export type ThemeMode = 'light' | 'dark';

export interface ThemePaletteTokens {
  paper: string;
  paper2: string;
  paper3: string;
  ink: string;
  ink2: string;
  ink3: string;
  plate: string;
  plateInk: string;
  onPlate: string;
  tan: string;
  clay: string;
  sage: string;
  rule: string;
  rule2: string;
}

export const THEME_TOKENS: Record<ThemeMode, ThemePaletteTokens> = {
  light: {
    paper: '#F3ECDC',
    paper2: '#F9F4E8',
    paper3: '#FFFDF6',
    ink: '#15120E',
    ink2: 'rgba(21, 18, 14, 0.78)',
    ink3: 'rgba(21, 18, 14, 0.64)',
    plate: '#F08A2C',
    plateInk: '#9A4204',
    onPlate: '#15120E',
    tan: '#E3D8C3',
    clay: '#A33720',
    sage: '#2C5D2A',
    rule: 'rgba(21, 18, 14, 0.16)',
    rule2: 'rgba(21, 18, 14, 0.08)',
  },
  dark: {
    paper: '#14100B',
    paper2: '#1C1710',
    paper3: '#251E15',
    ink: '#F2E8D5',
    ink2: 'rgba(242, 232, 213, 0.80)',
    ink3: 'rgba(242, 232, 213, 0.66)',
    plate: '#F2A04E',
    plateInk: '#F0BE86',
    onPlate: '#15120E',
    tan: '#2B2418',
    clay: '#EE8E74',
    sage: '#93C987',
    rule: 'rgba(242, 232, 213, 0.16)',
    rule2: 'rgba(242, 232, 213, 0.08)',
  },
} as const;

export const SPACE_TOKENS = {
  1: '4px',
  2: '8px',
  3: '12px',
  4: '16px',
  5: '20px',
  6: '24px',
  7: '28px',
  8: '32px',
} as const;

export const RADIUS_TOKENS = {
  r0: '0px',
  r1: '2px',
  r2: '6px',
  rPill: '999px',
} as const;

export const MOTION_DURATION_MS = {
  d120: 120,
  d200: 200,
  d320: 320,
  d520: 520,
  d800: 800,
  d1200: 1200,
} as const;

export const MOTION_EASING = {
  easeOut: 'cubic-bezier(0.16, 1, 0.3, 1)',
  easeInOut: 'cubic-bezier(0.65, 0, 0.35, 1)',
  easePress: 'cubic-bezier(0.7, 0, 0.2, 1)',
} as const;

export const Z_INDEX_TOKENS = {
  content: 0,
  rail: 10,
  header: 20,
  sheet: 30,
  curtain: 40,
  cursor: 50,
  grain: 60,
} as const;

export const TYPOGRAPHY_TOKENS = {
  display: {
    fontFamily: 'Bricolage Grotesque Variable',
    variationSettings: '"wdth" 75, "wght" 800',
    plateOffsetPx: 4,
  },
  reading: {
    fontFamily: 'Newsreader Variable',
    fontWeight: 400,
    fontSizePx: 19.5,
    lineHeight: 1.68,
    leadFontSizePx: 21.5,
    leadLineHeight: 1.56,
    h2FontSizePx: 30,
    measureCh: 66,
  },
  ui: {
    fontFamily: 'Bricolage Grotesque Variable',
    fontWeight: 600,
    fontSizePx: 14,
    lineHeight: 1.4,
  },
  label: {
    fontFamily: 'Bricolage Grotesque Variable',
    fontWeight: 600,
    fontSizePx: 12,
    lineHeight: 1.25,
  },
  mono: {
    fontFamily: 'JetBrains Mono',
    fontWeight: 500,
    fontSizePx: 11,
    letterSpacingEm: 0.14,
  },
} as const;

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export function parseColorOverBackground(color: string, backgroundHex: string): RgbColor {
  const parseHex = (hex: string): RgbColor => {
    const clean = hex.replace('#', '').trim();
    const num = Number.parseInt(clean, 16);
    return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
  };
  const bg = parseHex(backgroundHex);
  const rgbaMatch = color.match(
    /rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/i,
  );
  if (rgbaMatch) {
    const r = Number(rgbaMatch[1]);
    const g = Number(rgbaMatch[2]);
    const b = Number(rgbaMatch[3]);
    const a = rgbaMatch[4] === undefined ? 1 : Number(rgbaMatch[4]);
    return {
      r: r * a + bg.r * (1 - a),
      g: g * a + bg.g * (1 - a),
      b: b * a + bg.b * (1 - a),
    };
  }
  return parseHex(color);
}

export function getRelativeLuminance({ r, g, b }: RgbColor): number {
  const linear = [r, g, b].map((channel) => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

export function getContrastRatio(foreground: string, backgroundHex: string): number {
  const fgRgb = parseColorOverBackground(foreground, backgroundHex);
  const bgRgb = parseColorOverBackground(backgroundHex, backgroundHex);
  const l1 = getRelativeLuminance(fgRgb);
  const l2 = getRelativeLuminance(bgRgb);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export interface ColorSwatchSpec {
  key: keyof ThemePaletteTokens;
  cssVar: string;
  name: string;
  role: string;
}

export const COLOR_SWATCHES: readonly ColorSwatchSpec[] = [
  { key: 'paper', cssVar: '--paper', name: 'Proof Paper / Night Press', role: 'Primary ground canvas' },
  { key: 'paper2', cssVar: '--paper-2', name: 'Raised Sheet', role: 'Cards, panels, and rails' },
  { key: 'paper3', cssVar: '--paper-3', name: 'Galley Slip', role: 'Slips, inputs, and notes' },
  { key: 'tan', cssVar: '--tan', name: 'Press Tan', role: 'Tracks, skeletons, and secondary wells' },
  { key: 'ink', cssVar: '--ink', name: 'Printer Ink', role: 'Headlines, prose, and 1.5px borders' },
  { key: 'plate', cssVar: '--plate', name: 'Plate Amber', role: 'Offset plates, fills, and rules (graphic only)' },
  { key: 'plateInk', cssVar: '--plate-ink', name: 'Amber Ink', role: 'Accessible accent text and receipt marks' },
  { key: 'clay', cssVar: '--clay', name: 'Author Clay', role: 'Disagreements, AU? flags, and struck copy' },
  { key: 'sage', cssVar: '--sage', name: 'Stet Sage', role: 'Verified stamps and proofed additions' },
] as const;

export type ReaderFontChoice = 'serif' | 'sans';
export type ReaderSizeChoice = 'sm' | 'md' | 'lg';
export type ReaderLeadingChoice = 'compact' | 'normal' | 'relaxed';

export interface ReaderPreferences {
  font: ReaderFontChoice;
  size: ReaderSizeChoice;
  leading: ReaderLeadingChoice;
}

export const DEFAULT_READER_PREFERENCES: ReaderPreferences = {
  font: 'serif',
  size: 'md',
  leading: 'normal',
};

export function normalizeSearchQuery(rawQuery: string): string {
  return rawQuery.trim().replace(/\s+/g, ' ');
}

export function formatSearchStatus(rawQuery: string): string {
  const cleaned = normalizeSearchQuery(rawQuery);
  if (!cleaned) {
    return '';
  }
  return `Query: "${cleaned}"`;
}
