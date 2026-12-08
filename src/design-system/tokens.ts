export const PALETTE = {
  cream: '#EFE4D0',
  ink: '#111111',
  orange: '#F4A04A',
  tan: '#D9CBB0',
} as const;

export type PaletteColorKey = keyof typeof PALETTE;
export type PaletteHex = (typeof PALETTE)[PaletteColorKey];
export type ThemeMode = 'light' | 'dark';

export interface ThemePaletteTokens {
  cream: string;
  cream2: string;
  cream3: string;
  ink: string;
  ink2: string;
  ink3: string;
  orange: string;
  orangeInk: string;
  tan: string;
  rule: string;
  rule2: string;
  clay: string;
  sage: string;
}

export const THEME_TOKENS: Record<ThemeMode, ThemePaletteTokens> = {
  light: {
    cream: '#F4EFE6',
    cream2: '#FAF7F2',
    cream3: '#FFFFFF',
    ink: '#171614',
    ink2: 'rgba(23, 22, 20, 0.78)',
    ink3: 'rgba(23, 22, 20, 0.65)',
    orange: '#E58D35',
    orangeInk: '#9A4204',
    tan: '#E5DDD0',
    rule: 'rgba(23, 22, 20, 0.14)',
    rule2: 'rgba(23, 22, 20, 0.07)',
    clay: '#A33720',
    sage: '#2C5D2A',
  },
  dark: {
    cream: '#101113',
    cream2: '#17181C',
    cream3: '#1E2025',
    ink: '#ECE7DF',
    ink2: 'rgba(236, 231, 223, 0.78)',
    ink3: 'rgba(236, 231, 223, 0.65)',
    orange: '#D8964C',
    orangeInk: '#E8B77D',
    tan: '#25272E',
    rule: 'rgba(236, 231, 223, 0.12)',
    rule2: 'rgba(236, 231, 223, 0.06)',
    clay: '#E88B72',
    sage: '#8EC583',
  },
} as const;

interface RgbColor {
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
  key: PaletteColorKey;
  name: string;
  hex: PaletteHex;
  role: string;
}

export const COLOR_SWATCHES: readonly ColorSwatchSpec[] = [
  {
    key: 'cream',
    name: 'Cream',
    hex: PALETTE.cream,
    role: 'Canvas background',
  },
  {
    key: 'ink',
    name: 'Ink',
    hex: PALETTE.ink,
    role: 'Display, body & 2px borders',
  },
  {
    key: 'orange',
    name: 'Orange',
    hex: PALETTE.orange,
    role: 'Offset shadows & line-art fills',
  },
  {
    key: 'tan',
    name: 'Tan',
    hex: PALETTE.tan,
    role: 'Secondary surfaces & fills',
  },
] as const;

export const TYPOGRAPHY_TOKENS = {
  headline: {
    fontFamily: 'Anton',
    textTransform: 'uppercase',
    color: PALETTE.ink,
    textShadow: `4px 4px 0px ${PALETTE.orange}`,
  },
  reading: {
    fontFamily: 'Newsreader',
    fontWeight: 400,
    fontSizePx: 19.5,
    lineHeight: 1.68,
    leadFontSizePx: 21.5,
    leadLineHeight: 1.56,
    h2FontSizePx: 27,
    measureCh: 66,
  },
  body: {
    fontFamily: 'Archivo',
    fontWeight: 600,
    fontSizePx: 14,
    lineHeight: 1.25,
    letterSpacingEm: -0.015,
    color: PALETTE.ink,
  },
  label: {
    fontFamily: 'Archivo',
    fontWeight: 600,
    fontSizePx: 12,
    lineHeight: 1.15,
    letterSpacingEm: -0.01,
    color: PALETTE.ink,
  },
  mono: {
    fontFamily: 'JetBrains Mono',
    fontWeight: 500,
    fontSizePx: 11,
    letterSpacingEm: 0.14,
  },
} as const;

export const BUTTON_SHADOW_TOKENS = {
  borderWidthPx: 2,
  borderColor: PALETTE.ink,
  restingShadow: `0px 4px 0px ${PALETTE.orange}`,
  hoverShadow: `4px 6px 0px ${PALETTE.orange}`,
  blurRadiusPx: 0,
} as const;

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

const ALLOWED_HEX_SET = new Set<string>(Object.values(PALETTE));

export function isAllowedPaletteHex(hex: string): boolean {
  return ALLOWED_HEX_SET.has(hex.toUpperCase());
}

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
