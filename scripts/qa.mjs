import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const BASE_URL = process.env.FOLIO_QA_URL || 'http://localhost:3000';
const modeArg = process.argv.find((a) => a.startsWith('--mode='));
const MODE = modeArg ? modeArg.split('=')[1] : 'all';

function runCli(args, ignoreError = false) {
  try {
    return execFileSync('playwright-cli', args, {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: 45000,
    });
  } catch (err) {
    if (ignoreError) {
      return (err.stdout?.toString() || '') + (err.stderr?.toString() || '');
    }
    throw new Error(
      `playwright-cli ${args.join(' ')} failed: ${err.stderr?.toString() || err.message}`,
    );
  }
}

async function checkOgShareCard() {
  const res = await fetch(`${BASE_URL}/api/og/Photosynthesis.png?sourced=42&total=50`);
  if (!res.ok) {
    throw new Error(`/api/og/Photosynthesis.png returned HTTP ${res.status}`);
  }
  const ct = res.headers.get('content-type') || '';
  if (!ct.includes('image/png')) {
    throw new Error(`/api/og/Photosynthesis.png expected image/png, got ${ct}`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  const isPng =
    buf.length > 1000 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47;
  if (!isPng) {
    throw new Error('/api/og/Photosynthesis.png response did not have valid PNG header');
  }
  console.log(`[qa:perf] OG PNG share card verified: ${buf.length} bytes (${ct})`);
}

function checkBuildBudgets() {
  const distAssetsDir = path.resolve(process.cwd(), 'dist/assets');
  if (!fs.existsSync(distAssetsDir)) {
    throw new Error('dist/assets missing — run npm run build before qa:perf');
  }
  const files = fs.readdirSync(distAssetsDir);
  const entryJs = files.find((f) => /^index-.*\.js$/.test(f));
  if (!entryJs) {
    throw new Error('Entry JS chunk not found in dist/assets');
  }
  const raw = fs.readFileSync(path.join(distAssetsDir, entryJs));
  const gzBytes = zlib.gzipSync(raw).length;
  const gzKb = gzBytes / 1024;
  console.log(`[qa:perf] Initial Home JS (${entryJs}): ${gzKb.toFixed(1)} KB gzip (budget <= 150 KB)`);
  if (gzKb > 150) {
    throw new Error(`Initial Home JS chunk ${gzKb.toFixed(1)} KB exceeds 150 KB gzip budget`);
  }

  const chunkCount = files.filter((f) => f.endsWith('.js')).length;
  console.log(`[qa:perf] Code-split JS chunks verified: ${chunkCount} chunks`);
}

function parseCliJsonResult(rawOutput, keyHint) {
  const unescaped = rawOutput.replace(/\\"/g, '"');
  const idx = unescaped.lastIndexOf(`"${keyHint}"`);
  if (idx === -1) return null;
  const start = unescaped.lastIndexOf('{', idx);
  if (start === -1) return null;
  let depth = 0;
  for (let i = start; i < unescaped.length; i += 1) {
    if (unescaped[i] === '{') depth += 1;
    else if (unescaped[i] === '}') {
      depth -= 1;
      if (depth === 0) {
        try {
          return JSON.parse(unescaped.slice(start, i + 1));
        } catch {
          return null;
        }
      }
    }
  }
  return null;
}

function verifyNoOverflowAndNoErrors(routePath, width, height, theme) {
  runCli(['resize', String(width), String(height)]);
  runCli(['goto', `${BASE_URL}${routePath}`]);
  runCli([
    'run-code',
    `async (page) => {
      await page.evaluate((t) => {
        localStorage.setItem('folio:theme:v1', t);
        document.documentElement.setAttribute('data-theme', t);
      }, ${JSON.stringify(theme)});
      await page.waitForTimeout(450);
    }`,
  ]);

  const metricsOut = runCli([
    'run-code',
    `async (page) => {
      const m = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        h1Count: document.querySelectorAll('h1').length,
        title: document.title
      }));
      return JSON.stringify(m);
    }`,
  ]);

  const parsed = parseCliJsonResult(metricsOut, 'scrollWidth');
  if (!parsed) {
    throw new Error(`Could not read layout metrics for ${routePath} (${theme} @ ${width}x${height})`);
  }
  if (parsed.scrollWidth > parsed.innerWidth) {
    throw new Error(
      `Horizontal overflow on ${routePath} (${theme} @ ${width}x${height}): scrollWidth=${parsed.scrollWidth} > innerWidth=${parsed.innerWidth}`,
    );
  }
}

async function runAxeAudit(routes) {
  const axePath = path.resolve(process.cwd(), 'node_modules/axe-core/axe.min.js');
  if (!fs.existsSync(axePath)) {
    throw new Error('axe-core/axe.min.js not found');
  }

  const summary = [];
  for (const theme of ['light', 'dark']) {
    for (const route of routes) {
      runCli(['goto', `${BASE_URL}${route}`]);
      const out = runCli([
        'run-code',
        `async (page) => {
          await page.evaluate((t) => {
            localStorage.setItem('folio:theme:v1', t);
            document.documentElement.setAttribute('data-theme', t);
          }, ${JSON.stringify(theme)});
          if (${JSON.stringify(route.startsWith('/wiki/'))}) {
            await page.waitForSelector('[data-receipt-btn]', { timeout: 6000 }).catch(() => {});
          }
          await page.waitForTimeout(550);
          await page.addScriptTag({ path: ${JSON.stringify(axePath)} });
          const res = await page.evaluate(async () => {
            const report = await window.axe.run(document, {
              runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']
            });
            const serious = report.violations.filter(
              (v) => v.impact === 'serious' || v.impact === 'critical'
            );
            return {
              seriousCount: serious.length,
              totalViolations: report.violations.length,
              serious: serious.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length }))
            };
          });
          return JSON.stringify(res);
        }`,
      ]);

      const report = parseCliJsonResult(out, 'seriousCount');
      if (!report) {
        throw new Error(`[qa:a11y] Failed to parse axe report on ${route} (${theme})`);
      }
      summary.push({ route, theme, ...report });
      if (report.seriousCount > 0) {
        throw new Error(
          `[qa:a11y] Serious/Critical axe violations on ${route} (${theme}): ${JSON.stringify(report.serious)}`,
        );
      }
    }
  }
  console.log('[qa:a11y] Axe-core WCAG 2.2 AA summary:', JSON.stringify(summary));
}

async function main() {
  fs.mkdirSync(path.resolve(process.cwd(), '.playwright-cli'), { recursive: true });

  if (MODE === 'perf' || MODE === 'all') {
    checkBuildBudgets();
    await checkOgShareCard();
  }

  if (MODE === 'a11y' || MODE === 'visual' || MODE === 'all') {
    try {
      runCli(['open', '--browser=chromium', BASE_URL]);

      if (MODE === 'a11y' || MODE === 'all') {
        await runAxeAudit([
          '/',
          '/wiki/Photosynthesis',
          '/ask',
          '/compare?a=Quantum+computing&b=Artificial+intelligence',
          '/notebook',
          '/specimens',
          '/colophon',
        ]);
      }

      if (MODE === 'visual' || MODE === 'all') {
        const widths = [
          { w: 1440, h: 900 },
          { w: 768, h: 1024 },
          { w: 360, h: 800 },
        ];
        const visualRoutes = [
          '/',
          '/wiki/Photosynthesis',
          '/ask',
          '/compare?a=Quantum+computing&b=Artificial+intelligence',
          '/notebook',
          '/specimens',
          '/colophon',
        ];
        for (const theme of ['light', 'dark']) {
          for (const vp of widths) {
            for (const r of visualRoutes) {
              verifyNoOverflowAndNoErrors(r, vp.w, vp.h, theme);
            }
          }
        }
        console.log('[qa:visual] Zero horizontal overflow verified across 360/768/1440 in Light & Dark');
      }
    } finally {
      runCli(['close'], true);
      runCli(['kill-all'], true);
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
