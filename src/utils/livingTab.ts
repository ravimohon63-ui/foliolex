import { getDepthFillRatio, type DepthLevel } from './depthRewrite';

let originalFaviconHref: string | null = null;
let originalTitleSnapshot: string | null = null;

function buildJugFaviconDataUrl(depth: DepthLevel): string {
  const ratio = getDepthFillRatio(depth);
  const fillH = Math.round(16 * ratio);
  const fillY = 23 - fillH;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="6" fill="#F3ECDC"/><path d="M11 7h10l-1 4 4 6v9H8v-9l4-6z" fill="#E3D8C3" stroke="#15120E" stroke-width="2"/><rect x="9" y="${fillY}" width="14" height="${fillH}" fill="#F08A2C"/></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function setLivingTabPouring(articleTitle: string, depth: DepthLevel): void {
  if (typeof document === 'undefined') return;
  if (originalTitleSnapshot === null) {
    originalTitleSnapshot = document.title;
  }
  const link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
  if (link) {
    if (originalFaviconHref === null) {
      originalFaviconHref = link.getAttribute('href') || '/favicon.svg';
    }
    link.href = buildJugFaviconDataUrl(depth);
  }
  document.title = articleTitle ? `Pouring… ${articleTitle} — Folio` : 'Pouring… — Folio';
}

export function restoreLivingTab(fallbackTitle?: string): void {
  if (typeof document === 'undefined') return;
  if (fallbackTitle) {
    document.title = fallbackTitle;
  } else if (originalTitleSnapshot !== null) {
    document.title = originalTitleSnapshot;
  }
  originalTitleSnapshot = null;

  const link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
  if (link && originalFaviconHref !== null) {
    link.href = originalFaviconHref;
    originalFaviconHref = null;
  }
}
