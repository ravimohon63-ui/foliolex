import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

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

test('motion props inside src/components/** animate compositor properties only (no boxShadow, width, height, top, left)', () => {
  const componentsRoot = path.resolve(process.cwd(), 'src/components');
  const files = collectTsxFiles(componentsRoot);
  const bannedMotionPropPattern =
    /(?:animate|whileHover|whileTap|initial)=\{\{[^}]*\b(boxShadow|width|height|top|left)\s*:/gs;

  for (const file of files) {
    const src = fs.readFileSync(file, 'utf8');
    const match = src.match(bannedMotionPropPattern);
    assert.equal(
      match,
      null,
      `${path.relative(process.cwd(), file)} animates a non-compositor property inside a motion prop: ${match?.[0]}`,
    );
  }
});
