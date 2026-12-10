import type { ArticleReference, SourceDisagreement, SourceVerificationResult } from './sourceReceipts.ts';
import type { KeyFactRow } from './wikipediaParser.ts';

interface ReceiptPngInput {
  articleTitle?: string;
  sentenceText: string;
  references: readonly ArticleReference[];
  verificationByRefId?: Record<string, SourceVerificationResult | undefined>;
  disagreement?: SourceDisagreement | null;
  darkTheme?: boolean;
}

interface PosterPngInput {
  title: string;
  description?: string;
  wikidataId?: string;
  sourcedSentences: number;
  totalSentences: number;
  facts?: readonly KeyFactRow[];
  leadImageSrc?: string;
  darkTheme?: boolean;
}

function getPalette(dark = false) {
  return dark
    ? {
        paper: '#14100B',
        paper2: '#1C1710',
        ink: '#F2E8D5',
        muted: '#C8BDAA',
        plate: '#F2A04E',
        sage: '#93C987',
        clay: '#EE8E74',
        rule: 'rgba(242, 232, 213, 0.22)',
      }
    : {
        paper: '#F3ECDC',
        paper2: '#F9F4E8',
        ink: '#15120E',
        muted: '#575046',
        plate: '#F08A2C',
        sage: '#2C5D2A',
        clay: '#A33720',
        rule: 'rgba(21, 18, 14, 0.18)',
      };
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const w of words) {
    const test = current ? `${current} ${w}` : w;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = w;
      if (lines.length >= maxLines) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  if (words.length > 0 && lines.length === maxLines) {
    const last = lines[maxLines - 1];
    if (ctx.measureText(last).width > maxWidth * 0.9 && !last.endsWith('…')) {
      lines[maxLines - 1] = `${last.slice(0, Math.max(0, last.length - 3))}…`;
    }
  }
  return lines;
}

function drawPaperTexture(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  dotColor: string,
) {
  ctx.save();
  ctx.fillStyle = dotColor;
  ctx.globalAlpha = 0.04;
  for (let i = 0; i < 1600; i += 1) {
    const x = ((i * 73) % w) + ((i * 19) % 7);
    const y = ((i * 137) % h) + ((i * 29) % 5);
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.restore();
}

function drawRegistrationMarks(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  ink: string,
  plate: string,
) {
  ctx.save();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2;
  const corners = [
    [28, 28],
    [w - 28, 28],
    [28, h - 28],
    [w - 28, h - 28],
  ];
  for (const [cx, cy] of corners) {
    ctx.beginPath();
    ctx.arc(cx, cy, 8, 0, Math.PI * 2);
    ctx.moveTo(cx - 14, cy);
    ctx.lineTo(cx + 14, cy);
    ctx.moveTo(cx, cy - 14);
    ctx.lineTo(cx, cy + 14);
    ctx.stroke();
  }
  ctx.fillStyle = plate;
  ctx.fillRect(46, 26, w - 92, 3);
  ctx.restore();
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Failed to encode PNG'));
    }, 'image/png');
  });
}

export async function exportReceiptPng(
  input: ReceiptPngInput,
): Promise<{ copied: boolean; downloaded: boolean }> {
  const w = 1080;
  const h = 680;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D unavailable');

  const pal = getPalette(input.darkTheme);
  ctx.fillStyle = pal.paper;
  ctx.fillRect(0, 0, w, h);
  drawPaperTexture(ctx, w, h, pal.ink);

  // Offset Plate Amber frame shadow
  ctx.fillStyle = pal.plate;
  ctx.fillRect(58, 58, w - 104, h - 104);

  // Main Galley Slip sheet
  ctx.fillStyle = pal.paper2;
  ctx.fillRect(46, 46, w - 104, h - 104);
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 4;
  ctx.strokeRect(46, 46, w - 104, h - 104);

  // Header metadata
  const labels = input.references.map((r) => `[${r.label}]`).join(' ') || '[RECEIPT]';
  ctx.fillStyle = pal.plate;
  ctx.fillRect(46, 46, w - 104, 14);

  ctx.fillStyle = pal.ink;
  ctx.font = '700 20px "JetBrains Mono", monospace';
  ctx.fillText(`FOLIO PROOF SLIP ${labels}`, 86, 114);

  if (input.articleTitle) {
    ctx.fillStyle = pal.muted;
    ctx.font = '600 18px "JetBrains Mono", monospace';
    ctx.fillText(input.articleTitle.toUpperCase().slice(0, 38), 86, 148);
  }

  // Status Stamp (STET / AU?)
  const isVerified = input.references.some(
    (r) => input.verificationByRefId?.[r.id]?.verdict === 'supports',
  );
  if (isVerified || input.disagreement) {
    ctx.save();
    ctx.translate(w - 175, 118);
    ctx.rotate(-0.08);
    ctx.strokeStyle = input.disagreement ? pal.clay : pal.sage;
    ctx.lineWidth = 4;
    ctx.strokeRect(-72, -26, 144, 52);
    ctx.fillStyle = input.disagreement ? pal.clay : pal.sage;
    ctx.font = '800 22px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(input.disagreement ? 'AU? QUERY' : 'STET · OK', 0, 8);
    ctx.restore();
  }

  // Divider rule
  ctx.strokeStyle = pal.rule;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(86, 174);
  ctx.lineTo(w - 86, 174);
  ctx.stroke();

  // Claim quote
  ctx.fillStyle = pal.ink;
  ctx.font = 'italic 32px Georgia, "Newsreader Variable", serif';
  const claimLines = wrapLines(ctx, `"${input.sentenceText}"`, w - 180, 5);
  claimLines.forEach((line, i) => {
    ctx.fillText(line, 86, 232 + i * 44);
  });

  // Cited source box
  const boxY = 468;
  ctx.fillStyle = pal.paper;
  ctx.fillRect(86, boxY, w - 172, 108);
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 2;
  ctx.strokeRect(86, boxY, w - 172, 108);

  const primaryRef = input.references[0];
  ctx.fillStyle = pal.ink;
  ctx.font = '700 17px "JetBrains Mono", monospace';
  ctx.fillText(
    primaryRef ? `REF [${primaryRef.label}] · CITED SOURCE` : 'PRIMARY SOURCE',
    108,
    boxY + 34,
  );
  ctx.fillStyle = pal.muted;
  ctx.font = '400 19px system-ui, sans-serif';
  const refLines = wrapLines(
    ctx,
    primaryRef?.text || 'Cited inline in Folio living press edition.',
    w - 216,
    2,
  );
  refLines.forEach((line, i) => {
    ctx.fillText(line, 108, boxY + 66 + i * 24);
  });

  // Footer colophon
  ctx.fillStyle = pal.muted;
  ctx.font = '600 15px "JetBrains Mono", monospace';
  ctx.fillText('FOLIO · EVERY SENTENCE CARRIES A RECEIPT', 86, h - 78);

  const blob = await canvasToPngBlob(canvas);
  const slug = (input.articleTitle || 'folio')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  triggerDownload(blob, `${slug || 'folio'}-receipt.png`);

  let copied = false;
  if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      copied = true;
    } catch {
      copied = false;
    }
  }

  return { copied, downloaded: true };
}

async function tryLoadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timer = window.setTimeout(() => resolve(null), 2600);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });
}

export async function exportArticlePosterPng(input: PosterPngInput): Promise<void> {
  const w = 1200;
  const h = 1600;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D unavailable');

  const pal = getPalette(input.darkTheme);
  ctx.fillStyle = pal.paper;
  ctx.fillRect(0, 0, w, h);
  drawPaperTexture(ctx, w, h, pal.ink);
  drawRegistrationMarks(ctx, w, h, pal.ink, pal.plate);

  // Header metadata row
  ctx.fillStyle = pal.ink;
  ctx.font = '700 20px "JetBrains Mono", monospace';
  ctx.fillText('FOLIO · BROADSHEET EDITION', 76, 86);
  ctx.textAlign = 'right';
  ctx.fillStyle = pal.plate;
  ctx.fillText(
    `${input.sourcedSentences} / ${input.totalSentences} RECEIPTED${input.wikidataId ? ` · ${input.wikidataId}` : ''}`,
    w - 76,
    86,
  );
  ctx.textAlign = 'left';

  // Display title + overprint plate
  const titleFont = '800 96px system-ui, "Bricolage Grotesque Variable", sans-serif';
  ctx.font = titleFont;
  const titleLines = wrapLines(ctx, input.title.toUpperCase(), w - 160, 3);

  // Plate amber offset shadow
  ctx.save();
  ctx.fillStyle = pal.plate;
  titleLines.forEach((line, i) => {
    ctx.fillText(line, 84, 212 + i * 102);
  });
  ctx.restore();

  // Ink headline foreground
  ctx.fillStyle = pal.ink;
  titleLines.forEach((line, i) => {
    ctx.fillText(line, 76, 204 + i * 102);
  });

  const afterTitleY = 204 + titleLines.length * 102;
  if (input.description) {
    ctx.fillStyle = pal.muted;
    ctx.font = 'italic 34px Georgia, "Newsreader Variable", serif';
    const descLines = wrapLines(ctx, input.description, w - 160, 2);
    descLines.forEach((line, i) => {
      ctx.fillText(line, 76, afterTitleY + 24 + i * 44);
    });
  }

  // Lead 2-color Duotone / Halftone Graphic Plate
  const plateY = afterTitleY + 132;
  const plateH = 540;
  const plateW = w - 152;
  ctx.fillStyle = pal.plate;
  ctx.fillRect(88, plateY + 12, plateW, plateH);
  ctx.fillStyle = pal.paper2;
  ctx.fillRect(76, plateY, plateW, plateH);
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 4;
  ctx.strokeRect(76, plateY, plateW, plateH);

  let drewImage = false;
  if (input.leadImageSrc) {
    const loaded = await tryLoadImage(input.leadImageSrc);
    if (loaded) {
      try {
        ctx.save();
        ctx.beginPath();
        ctx.rect(82, plateY + 6, plateW - 12, plateH - 12);
        ctx.clip();
        ctx.filter = 'grayscale(100%) contrast(1.2)';
        const scale = Math.max(plateW / loaded.width, plateH / loaded.height);
        const dw = loaded.width * scale;
        const dh = loaded.height * scale;
        const verticalBias = loaded.height > loaded.width ? 0.18 : 0.5;
        ctx.drawImage(
          loaded,
          76 + (plateW - dw) / 2,
          plateY + (plateH - dh) * verticalBias,
          dw,
          dh,
        );
        ctx.filter = 'none';
        ctx.fillStyle = pal.plate;
        ctx.globalAlpha = 0.24;
        ctx.fillRect(82, plateY + 6, plateW - 12, plateH - 12);
        ctx.restore();
        drewImage = true;
      } catch {
        drewImage = false;
      }
    }
  }

  if (!drewImage) {
    // Procedural Risograph halftone wave & specimen emblem plate
    ctx.save();
    for (let gy = plateY + 34; gy < plateY + plateH - 24; gy += 22) {
      for (let gx = 104; gx < 76 + plateW - 24; gx += 22) {
        const wave = Math.sin((gx + gy) * 0.015) * 0.5 + 0.5;
        const r = 1.5 + wave * 4.5;
        ctx.fillStyle = wave > 0.65 ? pal.plate : pal.ink;
        ctx.globalAlpha = wave > 0.65 ? 0.85 : 0.25;
        ctx.beginPath();
        ctx.arc(gx, gy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // Bottom Key Facts Strip
  const facts = (input.facts ?? []).slice(0, 3);
  const stripY = plateY + plateH + 64;
  if (facts.length > 0) {
    const colW = plateW / facts.length;
    facts.forEach((f, idx) => {
      const fx = 76 + idx * colW;
      ctx.strokeStyle = pal.rule;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(fx, stripY);
      ctx.lineTo(fx + colW - 24, stripY);
      ctx.stroke();

      ctx.fillStyle = pal.plate;
      ctx.font = '700 18px "JetBrains Mono", monospace';
      ctx.fillText(f.label.toUpperCase().slice(0, 22), fx, stripY + 36);
      ctx.fillStyle = pal.ink;
      ctx.font = '600 26px system-ui, sans-serif';
      const valLines = wrapLines(ctx, f.value, colW - 28, 2);
      valLines.forEach((vl, vi) => {
        ctx.fillText(vl, fx, stripY + 74 + vi * 32);
      });
    });
  }

  // Poster Colophon & Imprimatur Stamp
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(76, h - 120);
  ctx.lineTo(w - 76, h - 120);
  ctx.stroke();

  ctx.fillStyle = pal.ink;
  ctx.font = '800 32px system-ui, sans-serif';
  ctx.fillText('FOLIO PRESS', 76, h - 72);
  ctx.fillStyle = pal.muted;
  ctx.font = '600 18px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText('OPEN WEB ARCHIVE · CC BY-SA 4.0', w - 76, h - 76);

  const blob = await canvasToPngBlob(canvas);
  const slug = input.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  triggerDownload(blob, `${slug || 'folio'}-riso-poster.png`);
}
