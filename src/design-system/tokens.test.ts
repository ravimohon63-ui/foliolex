import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PALETTE,
  COLOR_SWATCHES,
  TYPOGRAPHY_TOKENS,
  BUTTON_SHADOW_TOKENS,
  isAllowedPaletteHex,
  normalizeSearchQuery,
  formatSearchStatus,
} from './tokens.ts';

test('palette contains strictly the 4 specified colors', () => {
  assert.deepEqual(PALETTE, {
    cream: '#EFE4D0',
    ink: '#111111',
    orange: '#F4A04A',
    tan: '#D9CBB0',
  });
  assert.equal(COLOR_SWATCHES.length, 4);
  for (const swatch of COLOR_SWATCHES) {
    assert.equal(isAllowedPaletteHex(swatch.hex), true);
  }
  assert.equal(isAllowedPaletteHex('#FFFFFF'), false);
  assert.equal(isAllowedPaletteHex('#000000'), false);
});

test('headline uses Anton, uppercase, ink, and 4px 4px solid orange shadow with no blur', () => {
  assert.equal(TYPOGRAPHY_TOKENS.headline.fontFamily, 'Anton');
  assert.equal(TYPOGRAPHY_TOKENS.headline.textTransform, 'uppercase');
  assert.equal(TYPOGRAPHY_TOKENS.headline.color, '#111111');
  assert.equal(TYPOGRAPHY_TOKENS.headline.textShadow, '4px 4px 0px #F4A04A');
});

test('body and labels use Archivo semi-bold tight scale', () => {
  assert.equal(TYPOGRAPHY_TOKENS.body.fontFamily, 'Archivo');
  assert.equal(TYPOGRAPHY_TOKENS.body.fontWeight, 600);
  assert.ok(TYPOGRAPHY_TOKENS.body.lineHeight <= 1.3);
  assert.equal(TYPOGRAPHY_TOKENS.label.fontFamily, 'Archivo');
  assert.equal(TYPOGRAPHY_TOKENS.label.fontWeight, 600);
});

test('button shadow tokens enforce 2px black border and zero-blur shifting orange shadow', () => {
  assert.equal(BUTTON_SHADOW_TOKENS.borderWidthPx, 2);
  assert.equal(BUTTON_SHADOW_TOKENS.borderColor, '#111111');
  assert.equal(BUTTON_SHADOW_TOKENS.blurRadiusPx, 0);
  assert.notEqual(
    BUTTON_SHADOW_TOKENS.restingShadow,
    BUTTON_SHADOW_TOKENS.hoverShadow
  );
});

test('search query normalization collapses whitespace and formats clean status', () => {
  assert.equal(normalizeSearchQuery('   anton   type  '), 'anton type');
  assert.equal(formatSearchStatus('   '), '');
  assert.equal(formatSearchStatus('  pill button '), 'Query: "pill button"');
});
