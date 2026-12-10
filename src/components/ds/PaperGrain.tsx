import { useEffect, useState } from 'react';

let cachedTileUrl: string | null = null;

function generatePaperNoiseTile(): string | null {
  if (cachedTileUrl) return cachedTileUrl;
  if (typeof document === 'undefined') return null;

  try {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const img = ctx.createImageData(size, size);
    const data = img.data;
    // Deterministic seeded PRNG so tile pattern stays crisp and repeatable
    let seed = 1337;
    const nextRand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    for (let i = 0; i < data.length; i += 4) {
      const n = Math.floor(nextRand() * 255);
      data[i] = n;
      data[i + 1] = n;
      data[i + 2] = n;
      data[i + 3] = 255;
    }

    ctx.putImageData(img, 0, 0);
    cachedTileUrl = canvas.toDataURL('image/png');
    return cachedTileUrl;
  } catch {
    return null;
  }
}

export function PaperGrain() {
  const [tileUrl, setTileUrl] = useState<string | null>(cachedTileUrl);

  useEffect(() => {
    if (tileUrl) return;
    const url = generatePaperNoiseTile();
    if (url) setTileUrl(url);
  }, [tileUrl]);

  if (!tileUrl) return null;

  return (
    <div
      aria-hidden="true"
      className="ds-paper-grain pointer-events-none fixed inset-0 select-none"
      style={{
        zIndex: 'var(--z-grain, 60)' as never,
        backgroundImage: `url(${tileUrl})`,
        backgroundRepeat: 'repeat',
        backgroundSize: '256px 256px',
        opacity: 'var(--grain-opacity, 0.05)',
        mixBlendMode: 'var(--grain-blend, multiply)' as never,
      }}
    />
  );
}
