export const PALETTE = {
  cream: '#EFE4D0',
  ink: '#111111',
  orange: '#F4A04A',
  tan: '#D9CBB0',
} as const;

export type PaletteColorKey = keyof typeof PALETTE;
export type PaletteHex = (typeof PALETTE)[PaletteColorKey];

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
} as const;

export const BUTTON_SHADOW_TOKENS = {
  borderWidthPx: 2,
  borderColor: PALETTE.ink,
  restingShadow: `0px 4px 0px ${PALETTE.orange}`,
  hoverShadow: `4px 6px 0px ${PALETTE.orange}`,
  blurRadiusPx: 0,
} as const;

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
