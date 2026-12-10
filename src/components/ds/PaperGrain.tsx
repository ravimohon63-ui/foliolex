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
    // Deterministic PRNG for organic cotton-rag speckle
    let seed = 1337;
    const nextRand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    for (let i = 0; i < data.length; i += 4) {
      const r = nextRand();
      const val = r > 0.985 ? 255 : r < 0.018 ? 40 : Math.floor(185 + r * 65);
      data[i] = val;
      data[i + 1] = val;
      data[i + 2] = val;
      data[i + 3] = 255;
    }

    ctx.putImageData(img, 0, 0);

    // Add tiny micro paper fibres on top of grain
    ctx.strokeStyle = 'rgba(21, 18, 14, 0.22)';
    ctx.lineWidth = 0.65;
    for (let f = 0; f < 34; f += 1) {
      const x = nextRand() * size;
      const y = nextRand() * size;
      const len = 3 + nextRand() * 7;
      const ang = nextRand() * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
      ctx.stroke();
    }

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

  return (
    <>
      {/* SVG Turbulence filter layer */}
      <svg
        aria-hidden="true"
        className="ds-paper-grain pointer-events-none fixed inset-0 h-full w-full select-none opacity-[0.035]"
        style={{
          zIndex: 'var(--z-grain, 60)' as never,
          mixBlendMode: 'var(--grain-blend, multiply)' as never,
        }}
      >
        <filter id="folio-paper-fibre">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.78"
            numOctaves="3"
            seed="7"
            stitchTiles="stitch"
          />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="100%" height="100%" filter="url(#folio-paper-fibre)" />
      </svg>

      {/* Crisp cotton-rag fibre tile */}
      {tileUrl && (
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
      )}

      {/* Pointer-following subtle raking light & paper edge vignette */}
      <div
        aria-hidden="true"
        className="ds-paper-grain pointer-events-none fixed inset-0 select-none"
        style={{
          zIndex: 'calc(var(--z-grain, 60) - 1)' as never,
          background:
            'radial-gradient(62% 52% at var(--light-x, 50%) var(--light-y, 32%), transparent 45%, rgba(21, 18, 14, 0.075) 100%)',
        }}
      />
    </>
  );
}
