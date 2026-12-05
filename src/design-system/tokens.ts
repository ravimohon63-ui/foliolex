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
  tan: string;
  rule: string;
  rule2: string;
  clay: string;
  sage: string;
}

export const THEME_TOKENS: Record<ThemeMode, ThemePaletteTokens> = {
  light: {
    cream: '#EFE4D0',
    cream2: '#F6EEE0',
    cream3: '#FAF4E8',
    ink: '#111111',
    ink2: 'rgba(17, 17, 17, 0.72)',
    ink3: 'rgba(17, 17, 17, 0.50)',
    orange: '#F4A04A',
    tan: '#D9CBB0',
    rule: 'rgba(17, 17, 17, 0.14)',
    rule2: 'rgba(17, 17, 17, 0.08)',
    clay: '#B4442A',
    sage: '#4B7A47',
  },
  dark: {
    cream: '#15110C',
    cream2: '#1E1811',
    cream3: '#262018',
    ink: '#F3E9D6',
    ink2: 'rgba(243, 233, 214, 0.74)',
    ink3: 'rgba(243, 233, 214, 0.48)',
    orange: '#F4A04A',
    tan: '#2E2619',
    rule: 'rgba(243, 233, 214, 0.16)',
    rule2: 'rgba(243, 233, 214, 0.08)',
    clay: '#E4795A',
    sage: '#8FBE83',
  },
} as const;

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
