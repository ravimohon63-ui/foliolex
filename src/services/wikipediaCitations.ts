import {
  cleanReferenceText,
  encodeInlineEntityToken,
  encodeInlineRefToken,
  normalizeReferenceUrl,
  normalizeWikiFragmentId,
  parseAnnotatedParagraphSentences,
  type ArticleReference,
} from '../utils/sourceReceipts';
import { mergeShortParagraphsInSections } from '../utils/articleSections';
import {
  isFallbackImageText,
  type ArticleBlock,
  type ArticleFigure,
  type DisambiguationOption,
} from '../utils/wikipediaParser';

export { mergeShortParagraphsInSections, isFallbackImageText };

export interface WikipediaParsedReceiptsResult {
  blocks: ArticleBlock[];
  referencesById: Record<string, ArticleReference>;
  figures: ArticleFigure[];
}

const BACK_MATTER_HEADINGS = new Set([
  'see also',
  'references',
  'citations',
  'explanatory footnotes',
  'general and cited references',
  'further reading',
  'external links',
  'notes',
  'gallery',
  'bibliography',
  'sources',
  'works cited',
  'footnotes',
]);

function extractBestExternalUrl(element: Element): string | null {
  const anchors = Array.from(element.querySelectorAll('a[href]'));
  const externalCandidates: string[] = [];

  for (const anchor of anchors) {
    const href = anchor.getAttribute('href');
    if (!href || href.startsWith('#')) {
      continue;
    }
    const normalized = normalizeReferenceUrl(href);
    if (!normalized) {
      continue;
    }
    if (anchor.classList.contains('external') || !href.startsWith('/wiki/')) {
      externalCandidates.push(normalized);
    }
  }

  const nonArchive = externalCandidates.find(
    (url) => !url.includes('web.archive.org/web/'),
  );
  return nonArchive ?? externalCandidates[0] ?? null;
}

function serializeInlineWithRefTokens(
  node: Node,
  referencesById: Record<string, ArticleReference>,
): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return node.textContent ?? '';
  }

  if (node.nodeType !== Node.ELEMENT_NODE) {
    return '';
  }

  const el = node as Element;
  const tag = el.tagName.toLowerCase();

  if (tag === 'style' || tag === 'script') {
    return '';
  }

  if (tag === 'sup') {
    if (el.classList.contains('reference')) {
      const anchor = el.querySelector('a[href^="#"]');
      const rawHref = anchor?.getAttribute('href') ?? '';
      const id = normalizeWikiFragmentId(rawHref);
      const label = (anchor?.textContent ?? '').replace(/[\[\]\s]/g, '');
      if (id && referencesById[id]) {
        if (/^\d+$/.test(label)) {
          referencesById[id].label = label;
        }
        return encodeInlineRefToken(id, label || referencesById[id].label || id);
      }
      return '';
    }
    if (el.classList.contains('noprint') || el.classList.contains('Inline-Template')) {
      return '';
    }
  }

  // Restore internal /wiki/... links as clickable entity chips
  if (tag === 'a') {
    const href = el.getAttribute('href') ?? '';
    const isBroken = el.classList.contains('new');
    const isArticleHref =
      !isBroken &&
      href.startsWith('/wiki/') &&
      !/^\/wiki\/(?:Special|Wikipedia|Help|Category|File|Portal|Template|Talk|Module|Draft|TimedText):/i.test(
        href,
      );

    if (isArticleHref) {
      const displayText = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
      const rawSlug = href.slice('/wiki/'.length).split('#')[0] ?? '';
      let targetTitle = '';
      try {
        targetTitle = decodeURIComponent(rawSlug).replace(/_/g, ' ').trim();
      } catch {
        targetTitle = rawSlug.replace(/_/g, ' ').trim();
      }
      if (targetTitle && displayText.length >= 2) {
        return encodeInlineEntityToken(targetTitle, displayText);
      }
    }
  }

  let output = '';
  for (const child of Array.from(el.childNodes)) {
    output += serializeInlineWithRefTokens(child, referencesById);
  }
  return output;
}

function extractCleanFigcaption(el: Element): string {
  const capEl = el.querySelector('figcaption, .thumbcaption');
  if (!capEl) {
    return '';
  }
  const clone = capEl.cloneNode(true) as Element;
  clone.querySelectorAll('style, script, sup.reference, .magnify').forEach((n) => n.remove());
  return (clone.textContent ?? '')
    .replace(/\[\d+\]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractFiguresFromHtmlRoot(root: Element, maxFigures = 6): ArticleFigure[] {
  const figures: ArticleFigure[] = [];
  const seenSrc = new Set<string>();
  let currentSectionTitle: string | undefined;

  const nodes = Array.from(root.querySelectorAll('h2, figure, .thumbinner'));
  for (const el of nodes) {
    const tag = el.tagName.toLowerCase();
    if (tag === 'h2') {
      if (el.closest('.toc, #toc, .navbox, .infobox')) {
        continue;
      }
      const h2Text = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
      if (h2Text && !BACK_MATTER_HEADINGS.has(h2Text.toLowerCase())) {
        currentSectionTitle = h2Text;
      }
      continue;
    }

    if (el.closest('.infobox, .navbox, .vertical-navbox, .metadata, .sistersitebox, .hatnote, .ambox')) {
      continue;
    }
    const img = el.querySelector('img');
    if (!img) {
      continue;
    }
    let src = img.getAttribute('src') || img.getAttribute('data-src') || '';
    if (!src) {
      continue;
    }
    if (src.startsWith('//')) {
      src = `https:${src}`;
    } else if (src.startsWith('/')) {
      src = `https://en.wikipedia.org${src}`;
    }

    if (
      seenSrc.has(src) ||
      /flag|icon|symbol|logo|OOjs|placeholder|replace_this_image|no_image|ambox|question_book|stub_icon/i.test(
        src,
      )
    ) {
      continue;
    }

    const width = Number.parseInt(img.getAttribute('width') ?? '', 10) || 440;
    const height = Number.parseInt(img.getAttribute('height') ?? '', 10) || 300;
    if (width < 120 || height < 90) {
      continue;
    }

    const figcaption = extractCleanFigcaption(el);
    const rawAlt = (img.getAttribute('alt') ?? '').replace(/\s+/g, ' ').trim();

    // Skip any image with no real caption (< 12 chars) or placeholder/fallback text
    if (figcaption.length < 12 || isFallbackImageText(figcaption)) {
      continue;
    }

    // Reject explicit fallback/placeholder alts (like "Q1 pic" or "Article illustration"),
    // while permitting standard Wikimedia accessibility string "Refer to caption" alongside a real figcaption.
    const isBenignRefer = /^refer\s+to\s+caption$/i.test(rawAlt);
    if (rawAlt && isFallbackImageText(rawAlt) && !isBenignRefer) {
      continue;
    }

    const alt = rawAlt && !isBenignRefer ? rawAlt : figcaption;

    const originalAnchor = el.querySelector('a[href*="/wiki/File:"]');
    const fileHref = originalAnchor?.getAttribute('href');
    const originalSrc = fileHref
      ? fileHref.startsWith('http')
        ? fileHref
        : `https://en.wikipedia.org${fileHref}`
      : src;

    seenSrc.add(src);
    figures.push({
      src,
      originalSrc,
      alt,
      caption: figcaption,
      attribution: 'Wikimedia Commons',
      width,
      height,
      sectionTitle: currentSectionTitle,
    });

    if (figures.length >= maxFigures) {
      break;
    }
  }

  return figures;
}

export function parseWikipediaHtmlToBlocksAndReferences(
  html: string,
): WikipediaParsedReceiptsResult {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const root = doc.querySelector('.mw-parser-output') ?? doc.body;

  // 1. Extract every reference item across all <ol class="references">
  const referencesById: Record<string, ArticleReference> = {};
  const refItems = Array.from(root.querySelectorAll('ol.references > li[id]'));
  for (const li of refItems) {
    const id = normalizeWikiFragmentId(li.getAttribute('id') ?? '');
    if (!id) {
      continue;
    }

    const clone = li.cloneNode(true) as Element;
    clone.querySelectorAll('style, script, .mw-cite-backlink').forEach((n) => n.remove());

    const refContainer = clone.querySelector('.reference-text') ?? clone;
    const url = extractBestExternalUrl(refContainer);
    const text = cleanReferenceText(refContainer.textContent ?? '');
    if (!text) {
      continue;
    }

    const shortNumMatch = id.match(/cite_note-(?:.+?-)?(\d+)$/);
    const label = shortNumMatch ? shortNumMatch[1] : id.replace(/^cite_note-/, '');

    referencesById[id] = {
      id,
      label,
      text,
      url,
    };
  }

  // Extract inline Wikimedia figures before cleaning non-prose boxes
  const figures = extractFiguresFromHtmlRoot(root, 6);

  // 2. Remove non-prose elements from a working copy before scanning headings & paragraphs
  const proseRoot = root.cloneNode(true) as Element;
  proseRoot
    .querySelectorAll(
      'table, figure, .infobox, .sidebar, .navbox, .vertical-navbox, .hatnote, .shortdescription, .ambox, .mbox-small, .toc, #toc, .mw-editsection, .reflist, .refbegin, ol.references, style, script, .noprint, .thumb',
    )
    .forEach((n) => n.remove());

  const blocks: ArticleBlock[] = [];
  let skipDepth: number | null = null;

  const elements = Array.from(proseRoot.querySelectorAll('h2, h3, h4, p'));
  for (const el of elements) {
    if (el.closest('ol.references, .reflist')) {
      continue;
    }

    const tag = el.tagName.toLowerCase();
    if (tag === 'h2' || tag === 'h3' || tag === 'h4') {
      const level = Number(tag[1]) as 2 | 3 | 4;
      const headingText = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
      const normalized = headingText.toLowerCase();

      if (skipDepth !== null && level <= skipDepth) {
        skipDepth = null;
      }
      if (skipDepth !== null) {
        continue;
      }
      if (BACK_MATTER_HEADINGS.has(normalized)) {
        skipDepth = level;
        continue;
      }
      if (!headingText) {
        continue;
      }

      blocks.push({
        type: 'heading',
        level,
        text: headingText,
      });
      continue;
    }

    if (skipDepth !== null) {
      continue;
    }

    const annotated = serializeInlineWithRefTokens(el, referencesById);
    const sentences = parseAnnotatedParagraphSentences(annotated, referencesById);
    if (sentences.length === 0) {
      continue;
    }

    blocks.push({
      type: 'paragraph',
      text: sentences.map((s) => s.text).join(' '),
      sentences,
    });
  }

  const pruned: ArticleBlock[] = [];
  for (let i = 0; i < blocks.length; i += 1) {
    const current = blocks[i];
    if (current.type === 'paragraph') {
      pruned.push(current);
      continue;
    }
    const currentLevel = current.level ?? 2;
    let hasParagraph = false;
    for (let j = i + 1; j < blocks.length; j += 1) {
      const next = blocks[j];
      if (next.type === 'paragraph') {
        hasParagraph = true;
        break;
      }
      if ((next.level ?? 2) <= currentLevel) {
        break;
      }
    }
    if (hasParagraph) {
      pruned.push(current);
    }
  }

  return {
    blocks: mergeShortParagraphsInSections(pruned, 420, 900),
    referencesById,
    figures,
  };
}

export function parseWikipediaHtmlToDisambiguationOptions(
  html: string,
  maxOptions = 24,
): DisambiguationOption[] {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const root = doc.querySelector('.mw-parser-output') ?? doc.body;
  const working = root.cloneNode(true) as Element;

  working
    .querySelectorAll(
      '.toc, #toc, .navbox, .vertical-navbox, .sidebar, .metadata, #disambigbox, .dmbox, .sisterproject, style, script',
    )
    .forEach((node) => node.remove());

  const options: DisambiguationOption[] = [];
  const seen = new Set<string>();

  for (const li of Array.from(working.querySelectorAll('ul > li'))) {
    const primaryAnchor = Array.from(li.querySelectorAll('a[href^="/wiki/"]')).find((a) => {
      if (a.classList.contains('new')) {
        return false;
      }
      const href = a.getAttribute('href') ?? '';
      return !/\/wiki\/(?:Special|Wikipedia|Help|Category|File|Portal|Template|Talk):/i.test(
        href,
      );
    });

    if (!primaryAnchor) {
      continue;
    }

    const rawTitle =
      primaryAnchor.getAttribute('title') || primaryAnchor.textContent || '';
    const title = rawTitle.replace(/\s+/g, ' ').trim();
    if (!title) {
      continue;
    }

    const key = title.toLowerCase();
    if (seen.has(key)) {
      continue;
    }

    const liClone = li.cloneNode(true) as Element;
    liClone.querySelectorAll('ul, ol, style, script').forEach((n) => n.remove());
    const fullText = (liClone.textContent ?? '').replace(/\s+/g, ' ').trim();
    const anchorText = (primaryAnchor.textContent ?? '').replace(/\s+/g, ' ').trim();

    let description = fullText;
    if (anchorText && fullText.toLowerCase().startsWith(anchorText.toLowerCase())) {
      description = fullText.slice(anchorText.length);
    }
    description = description.replace(/^[\s,;:–—-]+/, '').trim();
    if (description.length > 140) {
      description = `${description.slice(0, 137).trimEnd()}…`;
    }

    seen.add(key);
    options.push(description ? { title, description } : { title });
    if (options.length >= maxOptions) {
      break;
    }
  }

  return options;
}

export async function fetchWikipediaReceipts(
  pageId: number,
  signal?: AbortSignal,
): Promise<WikipediaParsedReceiptsResult | null> {
  const params = new URLSearchParams({
    action: 'parse',
    pageid: String(pageId),
    redirects: '1',
    prop: 'text',
    format: 'json',
    origin: '*',
  });

  const response = await fetch(`/api/wiki/parse?${params.toString()}`, {
    signal,
  }).catch(() =>
    fetch(`https://en.wikipedia.org/w/api.php?${params.toString()}`, { signal }),
  );
  if (!response.ok) {
    throw new Error(`Wikipedia parse returned ${response.status}`);
  }

  const data = (await response.json()) as {
    parse?: { text?: { '*'?: string } };
  };
  const html = data?.parse?.text?.['*'];
  if (!html || typeof html !== 'string') {
    return null;
  }

  const parsed = parseWikipediaHtmlToBlocksAndReferences(html);
  return parsed.blocks.length > 0 ? parsed : null;
}

export async function fetchWikipediaDisambiguationOptions(
  pageId: number,
  signal?: AbortSignal,
): Promise<DisambiguationOption[]> {
  const params = new URLSearchParams({
    action: 'parse',
    pageid: String(pageId),
    redirects: '1',
    prop: 'text',
    format: 'json',
    origin: '*',
  });

  const response = await fetch(`/api/wiki/parse?${params.toString()}`, {
    signal,
  }).catch(() =>
    fetch(`https://en.wikipedia.org/w/api.php?${params.toString()}`, { signal }),
  );
  if (!response.ok) {
    throw new Error(`Wikipedia parse returned ${response.status}`);
  }

  const data = (await response.json()) as {
    parse?: { text?: { '*'?: string } };
  };
  const html = data?.parse?.text?.['*'];
  if (!html || typeof html !== 'string') {
    return [];
  }

  return parseWikipediaHtmlToDisambiguationOptions(html);
}
