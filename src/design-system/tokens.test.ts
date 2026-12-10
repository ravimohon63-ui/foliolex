import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  THEME_TOKENS,
  TYPOGRAPHY_TOKENS,
  SPACE_TOKENS,
  RADIUS_TOKENS,
  MOTION_DURATION_MS,
  MOTION_EASING,
  Z_INDEX_TOKENS,
  getContrastRatio,
  normalizeSearchQuery,
  formatSearchStatus,
  type ThemePaletteTokens,
} from './tokens.ts';

function collectTsxFiles(dir: string): string[] {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectTsxFiles(full));
    } else if (entry.name.endsWith('.tsx')) {
      files.push(full);
    }
  }
  return files;
}

test('both themes define every Proof Sheet token', () => {
  const expectedKeys: Array<keyof ThemePaletteTokens> = [
    'paper',
    'paper2',
    'paper3',
    'ink',
    'ink2',
    'ink3',
    'plate',
    'plateInk',
    'onPlate',
    'tan',
    'clay',
    'sage',
    'rule',
    'rule2',
  ];
  for (const mode of ['light', 'dark'] as const) {
    for (const key of expectedKeys) {
      assert.ok(THEME_TOKENS[mode][key], `${mode} theme missing token ${key}`);
    }
  }
  assert.equal(SPACE_TOKENS[1], '4px');
  assert.equal(RADIUS_TOKENS.r1, '2px');
  assert.equal(MOTION_DURATION_MS.d120, 120);
  assert.equal(MOTION_EASING.easeOut, 'cubic-bezier(0.16, 1, 0.3, 1)');
  assert.equal(Z_INDEX_TOKENS.grain, 60);
});

test('all text/background pairs pass WCAG AA (>= 4.5:1) including alpha compositing on paper, paper2, paper3, and tan', () => {
  for (const mode of ['light', 'dark'] as const) {
    const t = THEME_TOKENS[mode];
    const surfaces = [t.paper, t.paper2, t.paper3, t.tan];
    const textColors = [t.ink, t.ink2, t.ink3, t.plateInk, t.clay, t.sage];
    for (const surface of surfaces) {
      for (const fg of textColors) {
        const ratio = getContrastRatio(fg, surface);
        assert.ok(
          ratio >= 4.5,
          `${mode} mode fg "${fg}" on "${surface}" had contrast ${ratio.toFixed(2)} (< 4.5:1)`,
        );
      }
    }
    const onPlateRatio = getContrastRatio(t.onPlate, t.plate);
    assert.ok(
      onPlateRatio >= 4.5,
      `${mode} mode onPlate "${t.onPlate}" on plate "${t.plate}" had contrast ${onPlateRatio.toFixed(2)} (< 4.5:1)`,
    );
  }
});

test('--plate is never used as a text color in TSX components', () => {
  const srcRoot = path.resolve(process.cwd(), 'src');
  const tsxFiles = collectTsxFiles(srcRoot);
  for (const file of tsxFiles) {
    const content = fs.readFileSync(file, 'utf8');
    assert.equal(
      /text-\[var\(--plate\)\]/.test(content) || /color:\s*['"]?var\(--plate\)['"]?/.test(content),
      false,
      `${path.relative(process.cwd(), file)} uses --plate as a text color instead of --plate-ink or --on-plate`,
    );
  }
});

test('no raw hex literals appear inside src/components/** (except explicit SVG illustration allowlist)', () => {
  const componentsRoot = path.resolve(process.cwd(), 'src/components');
  const tsxFiles = collectTsxFiles(componentsRoot);
  const allowlist = new Set<string>([
    // Add explicit SVG-only illustration paths here if needed
  ]);
  for (const file of tsxFiles) {
    const rel = path.relative(process.cwd(), file);
    if (allowlist.has(rel)) continue;
    const content = fs.readFileSync(file, 'utf8');
    const matches = content.match(/#[0-9a-fA-F]{3,8}\b/g);
    assert.equal(
      matches,
      null,
      `${rel} contains raw hex literal(s): ${matches?.join(', ')}`,
    );
  }
});

test('typography tokens enforce Bricolage Grotesque display + Newsreader reading + JetBrains Mono', () => {
  assert.equal(TYPOGRAPHY_TOKENS.display.fontFamily, 'Bricolage Grotesque Variable');
  assert.equal(TYPOGRAPHY_TOKENS.display.variationSettings, '"wdth" 75, "wght" 800');
  assert.equal(TYPOGRAPHY_TOKENS.reading.fontFamily, 'Newsreader Variable');
  assert.equal(TYPOGRAPHY_TOKENS.reading.fontSizePx, 19.5);
  assert.equal(TYPOGRAPHY_TOKENS.reading.measureCh, 66);
  assert.equal(TYPOGRAPHY_TOKENS.mono.fontFamily, 'JetBrains Mono');
});

test('search query normalization collapses whitespace and formats clean status', () => {
  assert.equal(normalizeSearchQuery('   bricolage   type  '), 'bricolage type');
  assert.equal(formatSearchStatus('   '), '');
  assert.equal(formatSearchStatus('  galley slip '), 'Query: "galley slip"');
});
