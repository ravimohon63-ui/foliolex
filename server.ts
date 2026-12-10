import 'dotenv/config';
import dns from 'node:dns/promises';
import net from 'node:net';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { Resvg } from '@resvg/resvg-js';
import { GoogleGenAI, Type } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import {
  buildRewriteSystemInstruction,
  buildServerChunkCacheKey,
  computeBlocksContentHash,
  isValidDepthLevel,
  sanitizeDisagreements,
  sanitizeRewrittenBlocks,
  serializeArticleForPrompt,
  splitBlocksIntoWordChunks,
} from './src/utils/depthRewrite.ts';
import { extractSourceDisagreements } from './src/utils/sourceDisagreements.ts';
import type {
  ArticleReference,
  SourceDisagreement,
  SourceVerificationResult,
} from './src/utils/sourceReceipts.ts';
import {
  extractReferencedQidsFromEntity,
  parseWikidataClaimsToFacts,
} from './src/utils/wikidata.ts';
import type { ArticleBlock, KeyFactRow } from './src/utils/wikipediaParser.ts';

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-3.1-flash-lite';
const WIKI_USER_AGENT = 'FolioEncyclopedia/2.0 (https://folio.local; editorial-reader)';

class BoundedLruCache<K, V> {
  private readonly store = new Map<K, { value: V; expiresAt: number }>();

  constructor(
    private readonly maxEntries: number,
    private readonly defaultTtlMs: number,
  ) {}

  get(key: K): V | undefined {
    const entry = this.store.get(key);
    if (!entry) {
      return undefined;
    }
    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return undefined;
    }
    this.store.delete(key);
    this.store.set(key, entry);
    return entry.value;
  }

  set(key: K, value: V, ttlMs = this.defaultTtlMs): void {
    if (this.store.has(key)) {
      this.store.delete(key);
    } else if (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) {
        this.store.delete(oldestKey);
      }
    }
    this.store.set(key, { value, expiresAt: Date.now() + ttlMs });
  }
}

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

const rewriteCache = new BoundedLruCache<string, ArticleBlock[]>(400, DAY_MS);
const inFlightRewrites = new Map<string, Promise<ArticleBlock[]>>();
const disagreementsCache = new BoundedLruCache<
  string,
  { conflicts: SourceDisagreement[]; verified: boolean }
>(300, DAY_MS);
const entityPeekCache = new BoundedLruCache<string, EntityPeekPayload>(500, 7 * DAY_MS);
const wikidataCache = new BoundedLruCache<
  string,
  { qid: string; description?: string; facts: KeyFactRow[] }
>(500, 7 * DAY_MS);
const wikiHttpCache = new BoundedLruCache<
  string,
  { etag?: string; data: unknown }
>(400, 30 * 60 * 1000);
const verifyCache = new BoundedLruCache<string, SourceVerificationResult>(300, DAY_MS);
const onThisDayCache = new BoundedLruCache<string, OnThisDayItem[]>(16, HOUR_MS);
const ogPngCache = new BoundedLruCache<string, Buffer>(160, DAY_MS);

// Simple sliding-window per-IP rate limiter for AI endpoints
const aiRateLimitWindow = new Map<string, number[]>();
function checkAiRateLimit(ip: string, maxPerMinute = 24): boolean {
  const now = Date.now();
  const windowStart = now - 60_000;
  const recent = (aiRateLimitWindow.get(ip) ?? []).filter((ts) => ts > windowStart);
  if (recent.length >= maxPerMinute) {
    aiRateLimitWindow.set(ip, recent);
    return false;
  }
  recent.push(now);
  aiRateLimitWindow.set(ip, recent);
  if (aiRateLimitWindow.size > 500) {
    const first = aiRateLimitWindow.keys().next().value;
    if (first) aiRateLimitWindow.delete(first);
  }
  return true;
}

export interface EntityPeekPayload {
  title: string;
  description?: string;
  extract: string;
  url: string;
  image?: { src: string; width: number; height: number; alt: string } | null;
  facts: KeyFactRow[];
  receiptCount: number;
}

export interface OnThisDayItem {
  year: number;
  text: string;
  articleTitle: string;
  extract?: string;
  thumbnail?: string | null;
}

function createGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }

  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function hasGeminiKey(): boolean {
  return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim());
}

function extractReadableGeminiError(err: unknown): { status: number; message: string } {
  const rawMessage = err instanceof Error ? err.message : String(err ?? 'Unable to process request.');

  if (rawMessage.includes('GEMINI_API_KEY')) {
    return { status: 503, message: 'Server API key is not configured.' };
  }

  try {
    const parsed = JSON.parse(rawMessage) as {
      error?: { code?: number; message?: string; status?: string };
    };
    const code = parsed?.error?.code;
    const msg = parsed?.error?.message;
    if (code === 503 || parsed?.error?.status === 'UNAVAILABLE') {
      return { status: 503, message: 'Service temporarily busy — please retry in a moment.' };
    }
    if (code === 429) {
      return { status: 429, message: 'Warming up — please wait a moment.' };
    }
    if (typeof msg === 'string' && msg.trim()) {
      return { status: 502, message: msg.trim() };
    }
  } catch {
    // Non-JSON message
  }

  if (rawMessage.includes('503') || rawMessage.includes('UNAVAILABLE')) {
    return { status: 503, message: 'Service temporarily busy — please retry in a moment.' };
  }
  if (rawMessage.includes('429') || rawMessage.includes('RESOURCE_EXHAUSTED')) {
    return { status: 429, message: 'Warming up — please wait a moment.' };
  }

  return { status: 502, message: rawMessage };
}

function isPrivateOrBlockedIp(ip: string): boolean {
  if (!ip) return true;
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    if (parts.length !== 4 || parts.some(Number.isNaN)) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    const lower = ip.toLowerCase();
    if (
      lower === '::' ||
      lower === '::1' ||
      lower.startsWith('fc') ||
      lower.startsWith('fd') ||
      lower.startsWith('fe80') ||
      lower.startsWith('::ffff:127.') ||
      lower.startsWith('::ffff:10.') ||
      lower.startsWith('::ffff:192.168.') ||
      lower.startsWith('::ffff:169.254.')
    ) {
      return true;
    }
    return false;
  }
  return true;
}

async function safeFetchPublicUrlText(rawUrl: string): Promise<{ ok: boolean; text: string; reason?: string }> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { ok: false, text: '', reason: 'Invalid reference URL.' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, text: '', reason: 'Only HTTP/HTTPS reference URLs can be checked.' };
  }

  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return { ok: false, text: '', reason: 'Blocked local host.' };
  }

  try {
    const records = await dns.lookup(host, { all: true });
    if (records.length === 0 || records.some((r) => isPrivateOrBlockedIp(r.address))) {
      return { ok: false, text: '', reason: 'Target host resolves to non-public address.' };
    }
  } catch {
    return { ok: false, text: '', reason: 'Could not resolve reference host.' };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6500);

  try {
    const resp = await fetch(parsed.toString(), {
      signal: controller.signal,
      redirect: 'follow',
      headers: {
        'User-Agent': WIKI_USER_AGENT,
        Accept: 'text/html,text/plain;q=0.9,*/*;q=0.5',
      },
    });

    if (!resp.ok) {
      return {
        ok: false,
        text: '',
        reason: `Source responded with HTTP ${resp.status}`,
      };
    }

    const contentType = (resp.headers.get('content-type') ?? '').toLowerCase();
    if (!contentType.includes('text/html') && !contentType.includes('text/plain')) {
      return {
        ok: false,
        text: '',
        reason: 'Source is not readable HTML or text.',
      };
    }

    const bodyText = await resp.text();
    const capped = bodyText.slice(0, 600_000);
    // Strip scripts/styles and tags cleanly without executing
    const plain = capped
      .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, ' ')
      .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/\s+/g, ' ')
      .trim();

    if (plain.length < 120) {
      return {
        ok: false,
        text: '',
        reason: 'Source page yielded insufficient readable text (possible JS wall or paywall).',
      };
    }

    return { ok: true, text: plain.slice(0, 24000) };
  } catch (err) {
    return {
      ok: false,
      text: '',
      reason: err instanceof Error ? err.message : 'Unable to fetch source URL.',
    };
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchJsonWithEtag(url: string, timeoutMs = 8000): Promise<unknown> {
  const cached = wikiHttpCache.get(url);
  const headers: Record<string, string> = {
    'User-Agent': WIKI_USER_AGENT,
    Accept: 'application/json',
  };
  if (cached?.etag) {
    headers['If-None-Match'] = cached.etag;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { headers, signal: controller.signal });
    if (response.status === 304 && cached) {
      return cached.data;
    }
    if (!response.ok) {
      throw new Error(`Upstream HTTP ${response.status}`);
    }
    const data = await response.json();
    const etag = response.headers.get('etag') ?? undefined;
    wikiHttpCache.set(url, { etag, data });
    return data;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchWikidataFactsByQid(qid: string): Promise<{
  qid: string;
  description?: string;
  facts: KeyFactRow[];
}> {
  const cleanQid = qid.trim().toUpperCase();
  if (!/^Q\d+$/.test(cleanQid)) {
    return { qid: cleanQid, facts: [] };
  }

  const cached = wikidataCache.get(cleanQid);
  if (cached) {
    return cached;
  }

  const url = `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${cleanQid}&props=claims|labels|descriptions&languages=en&format=json`;
  const raw = (await fetchJsonWithEtag(url)) as {
    entities?: Record<
      string,
      {
        descriptions?: Record<string, { value?: string }>;
        claims?: Record<string, unknown[]>;
      }
    >;
  };

  const entity = raw?.entities?.[cleanQid];
  if (!entity) {
    return { qid: cleanQid, facts: [] };
  }

  const referencedQids = extractReferencedQidsFromEntity(entity as never);
  const labelsByQid: Record<string, string> = {};

  if (referencedQids.length > 0) {
    const labelsUrl = `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${referencedQids.join(
      '|',
    )}&props=labels&languages=en&format=json`;
    const labelsRaw = (await fetchJsonWithEtag(labelsUrl).catch(() => null)) as {
      entities?: Record<string, { labels?: { en?: { value?: string } } }>;
    } | null;

    if (labelsRaw?.entities) {
      for (const [id, ent] of Object.entries(labelsRaw.entities)) {
        const label = ent?.labels?.en?.value;
        if (label) {
          labelsByQid[id] = label;
        }
      }
    }
  }

  const facts = parseWikidataClaimsToFacts(entity as never, labelsByQid, 6);
  const result = {
    qid: cleanQid,
    description: entity.descriptions?.en?.value,
    facts,
  };
  wikidataCache.set(cleanQid, result);
  return result;
}

async function generateRewrittenChunk(
  title: string,
  level: 'simple' | 'expert',
  sourceBlocks: ArticleBlock[],
): Promise<ArticleBlock[]> {
  const ai = createGeminiClient();
  const sourceDocument = serializeArticleForPrompt(title, sourceBlocks);

  const response = await ai.models.generateContent({
    model: MODEL_NAME,
    contents: `Rewrite the following Wikipedia article section strictly based only on its content:\n\n${sourceDocument}`,
    config: {
      systemInstruction: buildRewriteSystemInstruction(level),
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          blocks: {
            type: Type.ARRAY,
            description: 'Ordered list of article headings and paragraphs.',
            items: {
              type: Type.OBJECT,
              properties: {
                type: {
                  type: Type.STRING,
                  description: 'Either "heading" or "paragraph".',
                },
                level: {
                  type: Type.INTEGER,
                  description: 'Heading level 2, 3, or 4 for headings; 0 for paragraphs.',
                },
                text: {
                  type: Type.STRING,
                  description: 'The rewritten heading or paragraph prose.',
                },
                sentences: {
                  type: Type.ARRAY,
                  description: 'Sentence-level split preserving source reference IDs.',
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      text: {
                        type: Type.STRING,
                        description: 'Single rewritten sentence without bracketed reference IDs.',
                      },
                      refIds: {
                        type: Type.ARRAY,
                        description: 'Original source reference IDs backing this sentence.',
                        items: { type: Type.STRING },
                      },
                    },
                    required: ['text', 'refIds'],
                  },
                },
              },
              required: ['type', 'level', 'text'],
            },
          },
        },
        required: ['blocks'],
      },
    },
  });

  const rawText = (response?.text ?? '').trim();
  if (!rawText) {
    throw new Error('Gemini returned an empty response.');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('Gemini returned malformed JSON.');
  }

  const sanitized = sanitizeRewrittenBlocks(parsed);
  if (sanitized.length === 0) {
    throw new Error('Gemini returned no usable article blocks.');
  }

  return sanitized;
}

async function verifyCandidateDisagreementsWithLlm(
  title: string,
  candidates: SourceDisagreement[],
  referencesById: Record<string, ArticleReference>,
): Promise<SourceDisagreement[]> {
  if (candidates.length === 0 || !hasGeminiKey()) {
    return [];
  }

  const limited = candidates.slice(0, 8);
  const ai = createGeminiClient();

  const promptPayload = limited.map((c, idx) => ({
    index: idx,
    claimA: c.targetSentence || c.claimA || c.note,
    sourceA: c.refIds.map((id) => referencesById[id]?.text).filter(Boolean).join(' | '),
    claimBOrCounterNote: c.claimB || c.note,
    sourceB: c.opposingSource || (c.opposingRefIds ?? []).map((id) => referencesById[id]?.text).filter(Boolean).join(' | '),
  }));

  const response = await ai.models.generateContent({
    model: MODEL_NAME,
    contents: `Article: "${title}"\n\nEvaluate each candidate pair to determine whether two cited sources GENUINELY disagree or present competing factual/historical claims. Reject mere stylistic transitions (e.g., normal chronology or mild caveats with only one viewpoint). Only confirm real source disagreements or explicit scholarly disputes.\n\nCandidates:\n${JSON.stringify(promptPayload, null, 2)}`,
    config: {
      systemInstruction:
        'You are a strict citation-conflict verifier for an encyclopedia. Return JSON verifying only genuine source contradictions or scholarly disputes. Rewrite confirmed notes concisely and neutrally.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          results: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                index: { type: Type.INTEGER },
                confirmed: { type: Type.BOOLEAN },
                neutralSummary: { type: Type.STRING },
                claimA: { type: Type.STRING },
                claimB: { type: Type.STRING },
              },
              required: ['index', 'confirmed', 'neutralSummary'],
            },
          },
        },
        required: ['results'],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim()) as {
    results?: Array<{
      index: number;
      confirmed: boolean;
      neutralSummary?: string;
      claimA?: string;
      claimB?: string;
    }>;
  };

  const confirmed: SourceDisagreement[] = [];
  for (const item of parsed.results ?? []) {
    if (!item.confirmed) {
      console.info(`[disagreements] rejected lexical candidate #${item.index} in "${title}"`);
      continue;
    }
    const base = limited[item.index];
    if (!base) continue;
    confirmed.push({
      ...base,
      note: item.neutralSummary?.trim() || base.note,
      claimA: item.claimA?.trim() || base.claimA || base.targetSentence,
      claimB: item.claimB?.trim() || base.claimB || base.note,
      verifiedByLlm: true,
    });
  }

  return confirmed;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  // --- Wikipedia / Wikidata Proxy Endpoints ---
  app.get('/api/wiki/summary/:slug', async (req, res) => {
    try {
      const slug = encodeURIComponent(req.params.slug);
      const data = await fetchJsonWithEtag(
        `https://en.wikipedia.org/api/rest_v1/page/summary/${slug}`,
      );
      return res.json(data);
    } catch (err) {
      const status = err instanceof Error && err.message.includes('404') ? 404 : 502;
      return res.status(status).json({ error: 'Unable to fetch summary' });
    }
  });

  app.get('/api/wiki/query', async (req, res) => {
    try {
      const qs = new URLSearchParams(req.query as Record<string, string>);
      qs.set('format', 'json');
      qs.set('origin', '*');
      const data = await fetchJsonWithEtag(
        `https://en.wikipedia.org/w/api.php?${qs.toString()}`,
      );
      return res.json(data);
    } catch {
      return res.status(502).json({ error: 'Unable to query Wikipedia' });
    }
  });

  app.get('/api/wiki/parse', async (req, res) => {
    try {
      const qs = new URLSearchParams(req.query as Record<string, string>);
      qs.set('format', 'json');
      qs.set('origin', '*');
      const data = await fetchJsonWithEtag(
        `https://en.wikipedia.org/w/api.php?${qs.toString()}`,
        12000,
      );
      return res.json(data);
    } catch {
      return res.status(502).json({ error: 'Unable to parse Wikipedia page' });
    }
  });

  app.get('/api/wiki/opensearch', async (req, res) => {
    try {
      const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
      const limit = typeof req.query.limit === 'string' ? req.query.limit : '6';
      if (!search) {
        return res.json([search, [], [], []]);
      }
      const qs = new URLSearchParams({
        action: 'opensearch',
        search,
        limit,
        namespace: '0',
        redirects: 'resolve',
        format: 'json',
      });
      const data = await fetchJsonWithEtag(
        `https://en.wikipedia.org/w/api.php?${qs.toString()}`,
      );
      return res.json(data);
    } catch {
      return res.status(502).json([req.query.search ?? '', [], [], []]);
    }
  });

  app.get('/api/wikidata/:qid', async (req, res) => {
    try {
      const data = await fetchWikidataFactsByQid(req.params.qid);
      return res.json(data);
    } catch {
      return res.status(502).json({ qid: req.params.qid, facts: [] });
    }
  });

  // --- On This Day live feed ---
  app.get('/api/onthisday', async (_req, res) => {
    try {
      const now = new Date();
      const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
      const dd = String(now.getUTCDate()).padStart(2, '0');
      const cacheKey = `${mm}-${dd}`;
      const cached = onThisDayCache.get(cacheKey);
      if (cached) {
        return res.json({ date: cacheKey, items: cached });
      }

      const raw = (await fetchJsonWithEtag(
        `https://api.wikimedia.org/feed/v1/wikipedia/en/onthisday/selected/${mm}/${dd}`,
        8000,
      ).catch(() =>
        fetchJsonWithEtag(
          `https://en.wikipedia.org/api/rest_v1/feed/onthisday/selected/${mm}/${dd}`,
          8000,
        ),
      )) as {
        selected?: Array<{
          year?: number;
          text?: string;
          pages?: Array<{
            normalizedtitle?: string;
            title?: string;
            extract?: string;
            thumbnail?: { source?: string };
          }>;
        }>;
      };

      const items: OnThisDayItem[] = (raw?.selected ?? [])
        .filter((ev) => typeof ev.year === 'number' && typeof ev.text === 'string' && ev.pages?.[0])
        .slice(0, 6)
        .map((ev) => {
          const primaryPage = ev.pages![0];
          return {
            year: ev.year!,
            text: ev.text!.trim(),
            articleTitle: (primaryPage.normalizedtitle || primaryPage.title || '').replace(/_/g, ' '),
            extract: primaryPage.extract,
            thumbnail: primaryPage.thumbnail?.source ?? null,
          };
        })
        .filter((it) => Boolean(it.articleTitle));

      onThisDayCache.set(cacheKey, items);
      return res.json({ date: cacheKey, items });
    } catch {
      return res.json({ date: '', items: [] });
    }
  });

  // --- EntityPeek live lookup (summary + lead image + Wikidata key facts + citation count) ---
  app.post('/api/entity/peek', async (req, res) => {
    try {
      const rawTitle = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
      if (!rawTitle) {
        return res.status(400).json({ error: 'Entity title is required.' });
      }

      const cacheKey = rawTitle.toLowerCase();
      const cached = entityPeekCache.get(cacheKey);
      if (cached) {
        return res.json(cached);
      }

      const slug = encodeURIComponent(rawTitle.replace(/\s+/g, '_'));
      const summary = (await fetchJsonWithEtag(
        `https://en.wikipedia.org/api/rest_v1/page/summary/${slug}`,
      )) as {
        title?: string;
        description?: string;
        extract?: string;
        pageid?: number;
        wikibase_item?: string;
        thumbnail?: { source?: string; width?: number; height?: number };
        content_urls?: { desktop?: { page?: string } };
      };

      const resolvedTitle = summary.title || rawTitle;
      const wikidataPromise = summary.wikibase_item
        ? fetchWikidataFactsByQid(summary.wikibase_item).catch(() => ({
            qid: summary.wikibase_item!,
            facts: [],
          }))
        : Promise.resolve({ qid: '', facts: [] as KeyFactRow[] });

      // Query link/reference footprint lightly via extlinks / sections count
      const parseMetaPromise = summary.pageid
        ? fetchJsonWithEtag(
            `https://en.wikipedia.org/w/api.php?action=parse&pageid=${summary.pageid}&prop=externallinks&format=json`,
          ).catch(() => null)
        : Promise.resolve(null);

      const [wd, parseMeta] = await Promise.all([wikidataPromise, parseMetaPromise]);
      const extLinks = (parseMeta as { parse?: { externallinks?: string[] } } | null)?.parse
        ?.externallinks;

      const words = (summary.extract ?? '').split(/\s+/).filter(Boolean);
      const compactExtract =
        words.length > 120 ? `${words.slice(0, 120).join(' ')}…` : summary.extract ?? '';

      const payload: EntityPeekPayload = {
        title: resolvedTitle,
        description: summary.description,
        extract: compactExtract,
        url:
          summary.content_urls?.desktop?.page ||
          `https://en.wikipedia.org/wiki/${encodeURIComponent(resolvedTitle.replace(/\s+/g, '_'))}`,
        image:
          summary.thumbnail?.source && summary.thumbnail.width && summary.thumbnail.height
            ? {
                src: summary.thumbnail.source,
                width: summary.thumbnail.width,
                height: summary.thumbnail.height,
                alt: summary.description || resolvedTitle,
              }
            : null,
        facts: wd.facts.slice(0, 5),
        receiptCount: Array.isArray(extLinks) ? extLinks.length : 0,
      };

      entityPeekCache.set(cacheKey, payload);
      return res.json(payload);
    } catch {
      return res.status(404).json({ error: 'Entity details unavailable.' });
    }
  });

  // --- Depth Rewrite (Supports single-call full-article rewrite w/ chunking & NDJSON streaming) ---
  app.post('/api/article/rewrite', async (req, res) => {
    const clientIp = req.ip || 'local';
    if (!checkAiRateLimit(clientIp, 30)) {
      return res.status(429).json({ error: 'Warming up — please wait a moment.' });
    }

    try {
      const { pageId, title, level, blocks, chunkIndex, fullArticle, stream } = req.body as {
        pageId?: unknown;
        title?: unknown;
        level?: unknown;
        blocks?: unknown;
        chunkIndex?: unknown;
        fullArticle?: unknown;
        stream?: unknown;
      };

      if (typeof pageId !== 'number' || !Number.isFinite(pageId) || pageId <= 0) {
        return res.status(400).json({ error: 'Valid article pageId is required.' });
      }
      if (typeof title !== 'string' || !title.trim()) {
        return res.status(400).json({ error: 'Valid article title is required.' });
      }
      if (!isValidDepthLevel(level)) {
        return res.status(400).json({ error: 'Depth level must be simple, standard, or expert.' });
      }

      const sourceBlocks = sanitizeRewrittenBlocks(blocks);
      if (sourceBlocks.length === 0) {
        return res.status(400).json({ error: 'Original article blocks are required.' });
      }

      if (level === 'standard') {
        return res.json({ blocks: sourceBlocks, cached: true });
      }

      const contentHash = computeBlocksContentHash(sourceBlocks);

      // Single-call full-article mode (with progressive NDJSON streaming if requested)
      if (fullArticle === true) {
        const fullKey = buildServerChunkCacheKey(title, level, -1, contentHash);
        const fullCached = rewriteCache.get(fullKey);
        if (fullCached) {
          if (stream === true) {
            res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
            res.write(`${JSON.stringify({ type: 'chunk', chunkIndex: 0, totalChunks: 1, blocks: fullCached, done: true })}\n`);
            return res.end();
          }
          return res.json({ blocks: fullCached, cached: true });
        }

        const chunks = splitBlocksIntoWordChunks(sourceBlocks, 900);
        if (stream === true) {
          res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
          res.setHeader('Cache-Control', 'no-cache');
        }

        const assembled: ArticleBlock[] = [];
        for (let idx = 0; idx < chunks.length; idx += 1) {
          const chunk = chunks[idx];
          const chunkHash = computeBlocksContentHash(chunk);
          const chunkKey = buildServerChunkCacheKey(title, level, idx, chunkHash);
          let rewritten = rewriteCache.get(chunkKey);
          if (!rewritten) {
            let pending = inFlightRewrites.get(chunkKey);
            if (!pending) {
              pending = generateRewrittenChunk(title, level, chunk)
                .then((out) => {
                  rewriteCache.set(chunkKey, out);
                  return out;
                })
                .finally(() => {
                  inFlightRewrites.delete(chunkKey);
                });
              inFlightRewrites.set(chunkKey, pending);
            }
            rewritten = await pending;
          }
          assembled.push(...rewritten);
          if (stream === true) {
            res.write(
              `${JSON.stringify({
                type: 'chunk',
                chunkIndex: idx,
                totalChunks: chunks.length,
                blocks: rewritten,
                done: idx === chunks.length - 1,
              })}\n`,
            );
          }
        }

        rewriteCache.set(fullKey, assembled);
        if (stream === true) {
          return res.end();
        }
        return res.json({ blocks: assembled, cached: false });
      }

      // Single-chunk backwards-compatible path
      const safeChunkIndex =
        typeof chunkIndex === 'number' && Number.isInteger(chunkIndex) && chunkIndex >= 0
          ? chunkIndex
          : 0;
      const cacheKey = buildServerChunkCacheKey(title, level, safeChunkIndex, contentHash);
      const cached = rewriteCache.get(cacheKey);
      if (cached) {
        return res.json({ blocks: cached, cached: true });
      }

      let pending = inFlightRewrites.get(cacheKey);
      if (!pending) {
        pending = generateRewrittenChunk(title, level, sourceBlocks)
          .then((rewritten) => {
            rewriteCache.set(cacheKey, rewritten);
            return rewritten;
          })
          .finally(() => {
            inFlightRewrites.delete(cacheKey);
          });
        inFlightRewrites.set(cacheKey, pending);
      }

      const rewrittenBlocks = await pending;
      return res.json({ blocks: rewrittenBlocks, cached: false });
    } catch (err) {
      const { status, message } = extractReadableGeminiError(err);
      if (res.headersSent) {
        res.write(`${JSON.stringify({ type: 'error', status, error: message })}\n`);
        return res.end();
      }
      if (status !== 429 && status !== 503) {
        console.error('[api/article/rewrite]', err);
      }
      return res.status(status).json({ error: message });
    }
  });

  // --- Verified Source Disagreements (Lexical Candidates -> LLM Verifier) ---
  app.post('/api/article/disagreements', async (req, res) => {
    try {
      const { pageId, title, blocks, references, verify = true } = req.body as {
        pageId?: unknown;
        title?: unknown;
        blocks?: unknown;
        references?: unknown;
        verify?: unknown;
      };

      if (typeof pageId !== 'number' || !Number.isFinite(pageId) || pageId <= 0) {
        return res.status(400).json({ error: 'Valid article pageId is required.' });
      }
      if (typeof title !== 'string' || !title.trim()) {
        return res.status(400).json({ error: 'Valid article title is required.' });
      }

      const sourceBlocks = sanitizeRewrittenBlocks(blocks);
      const refList = Array.isArray(references)
        ? references.filter(
            (r): r is ArticleReference =>
              Boolean(r) &&
              typeof r === 'object' &&
              typeof (r as ArticleReference).id === 'string' &&
              typeof (r as ArticleReference).text === 'string',
          )
        : [];

      if (sourceBlocks.length === 0 || refList.length === 0) {
        return res.json({ conflicts: [], verified: true, cached: true });
      }

      const contentHash = computeBlocksContentHash(sourceBlocks);
      const cacheKey = `${pageId}:${contentHash}:${Boolean(verify)}`;
      const cached = disagreementsCache.get(cacheKey);
      if (cached) {
        return res.json({ ...cached, cached: true });
      }

      const candidates = extractSourceDisagreements(sourceBlocks, refList);
      if (candidates.length === 0) {
        const empty = { conflicts: [], verified: true };
        disagreementsCache.set(cacheKey, empty);
        return res.json({ ...empty, cached: false });
      }

      const refMap: Record<string, ArticleReference> = {};
      for (const r of refList) refMap[r.id] = r;

      // Strictly confirm via LLM when key is configured; never render unverified guesses
      if (verify !== false && hasGeminiKey() && checkAiRateLimit(req.ip || 'local', 20)) {
        try {
          const verifiedConflicts = sanitizeDisagreements(
            await verifyCandidateDisagreementsWithLlm(title, candidates, refMap),
          );
          const payload = { conflicts: verifiedConflicts, verified: true };
          disagreementsCache.set(cacheKey, payload);
          return res.json({ ...payload, cached: false });
        } catch (err) {
          const { status } = extractReadableGeminiError(err);
          // On rate-limit / temporary unavailability, do not render unverified candidates
          return res.json({
            conflicts: [],
            verified: false,
            rateLimited: status === 429,
          });
        }
      }

      // If no server key configured, only confirm explicit multi-source intra-sentence disputes
      // with two distinct cited references & explicit dispute verb (high precision fallback)
      const highConfidenceOnly = candidates.filter(
        (c) =>
          (c.opposingRefIds && c.opposingRefIds.length > 0) &&
          /\b(?:disput\w*|contradict\w*|debunk\w*|refut\w*|scholars differ|historians differ|apocryphal)\b/i.test(
            c.note,
          ),
      );
      return res.json({ conflicts: highConfidenceOnly, verified: false, cached: false });
    } catch (err) {
      console.error('[api/article/disagreements]', err);
      return res.status(500).json({ conflicts: [], verified: false });
    }
  });

  // --- Source Claim Verification ("Does this source support this claim?") ---
  app.post('/api/article/verify', async (req, res) => {
    const clientIp = req.ip || 'local';
    if (!checkAiRateLimit(clientIp, 20)) {
      return res.status(429).json({ error: 'Warming up — please wait a moment.' });
    }

    try {
      const { sentenceText, ref } = req.body as {
        sentenceText?: unknown;
        ref?: unknown;
      };

      if (typeof sentenceText !== 'string' || !sentenceText.trim()) {
        return res.status(400).json({ error: 'Sentence claim is required.' });
      }
      if (!ref || typeof ref !== 'object' || typeof (ref as ArticleReference).id !== 'string') {
        return res.status(400).json({ error: 'Reference object is required.' });
      }

      const reference = ref as ArticleReference;
      const verifyKey = `${reference.id}:${sentenceText.slice(0, 120)}`;
      const cached = verifyCache.get(verifyKey);
      if (cached) {
        return res.json(cached);
      }

      let sourceBody = '';
      let fetchReason = '';
      if (reference.url) {
        const fetched = await safeFetchPublicUrlText(reference.url);
        if (fetched.ok) {
          sourceBody = fetched.text;
        } else {
          fetchReason = fetched.reason || '';
        }
      }

      if (!sourceBody && !hasGeminiKey()) {
        const result: SourceVerificationResult = {
          refId: reference.id,
          verdict: 'unverified',
          matchScore: 0,
          quotedPassage: null,
          rationale: fetchReason || 'External source could not be retrieved automatically.',
          sourceUrl: reference.url,
        };
        return res.json(result);
      }

      if (!sourceBody) {
        const result: SourceVerificationResult = {
          refId: reference.id,
          verdict: 'unverified',
          matchScore: 0,
          quotedPassage: null,
          rationale:
            fetchReason ||
            'Full source text was inaccessible directly; inspect the linked citation directly.',
          sourceUrl: reference.url,
        };
        verifyCache.set(verifyKey, result);
        return res.json(result);
      }

      if (!hasGeminiKey()) {
        // Pure lexical passage matcher fallback if no Gemini key
        const claimTokens = new Set(sentenceText.toLowerCase().match(/[a-z0-9]{4,}/g) ?? []);
        const sentences = sourceBody.split(/(?<=[.!?])\s+/);
        let bestSentence = '';
        let bestOverlap = 0;
        for (const s of sentences) {
          const sTokens = new Set(s.toLowerCase().match(/[a-z0-9]{4,}/g) ?? []);
          let count = 0;
          for (const t of claimTokens) if (sTokens.has(t)) count += 1;
          const ratio = claimTokens.size > 0 ? count / claimTokens.size : 0;
          if (ratio > bestOverlap) {
            bestOverlap = ratio;
            bestSentence = s;
          }
        }

        const result: SourceVerificationResult = {
          refId: reference.id,
          verdict: bestOverlap >= 0.45 ? 'supports' : bestOverlap >= 0.25 ? 'partial' : 'unverified',
          matchScore: Math.round(bestOverlap * 100),
          quotedPassage: bestSentence ? bestSentence.slice(0, 320) : null,
          rationale: bestSentence
            ? 'Lexical overlap match from the fetched public source.'
            : 'No matching passage located in the fetched page text.',
          sourceUrl: reference.url,
        };
        verifyCache.set(verifyKey, result);
        return res.json(result);
      }

      const ai = createGeminiClient();
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Claim from encyclopedia article:\n"${sentenceText}"\n\nCitation record:\n"${reference.text}"\n\nFetched plain-text excerpt from the cited source:\n${sourceBody.slice(0, 14000)}`,
        config: {
          systemInstruction:
            'You verify whether a fetched cited source supports an encyclopedia claim. Quote an exact verbatim passage from the fetched source text when present (never fabricate quotes). Output verdict: supports | partial | contradicts | unverified, integer matchScore 0..100, concise rationale.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              verdict: { type: Type.STRING },
              matchScore: { type: Type.INTEGER },
              quotedPassage: { type: Type.STRING },
              rationale: { type: Type.STRING },
            },
            required: ['verdict', 'matchScore', 'rationale'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        verdict?: string;
        matchScore?: number;
        quotedPassage?: string;
        rationale?: string;
      };

      const verdict =
        parsed.verdict === 'supports' ||
        parsed.verdict === 'contradicts' ||
        parsed.verdict === 'partial'
          ? parsed.verdict
          : 'unverified';

      const result: SourceVerificationResult = {
        refId: reference.id,
        verdict,
        matchScore: Math.max(0, Math.min(100, Math.round(parsed.matchScore ?? 0))),
        quotedPassage: parsed.quotedPassage?.trim() || null,
        rationale: parsed.rationale?.trim() || 'Checked against source text.',
        sourceUrl: reference.url,
      };
      verifyCache.set(verifyKey, result);
      return res.json(result);
    } catch (err) {
      const { status, message } = extractReadableGeminiError(err);
      return res.status(status).json({ error: message });
    }
  });

  // --- Scoped Question Answering with Per-Sentence Receipts (/api/ask) ---
  app.post('/api/ask', async (req, res) => {
    const clientIp = req.ip || 'local';
    if (!checkAiRateLimit(clientIp, 20)) {
      return res.status(429).json({ error: 'Warming up — please wait a moment.' });
    }

    try {
      const { question, articleTitle, blocks, referencesById } = req.body as {
        question?: unknown;
        articleTitle?: unknown;
        blocks?: unknown;
        referencesById?: unknown;
      };

      if (typeof question !== 'string' || !question.trim()) {
        return res.status(400).json({ error: 'A question is required.' });
      }

      const sourceBlocks = sanitizeRewrittenBlocks(blocks);
      const refMap =
        referencesById && typeof referencesById === 'object'
          ? (referencesById as Record<string, ArticleReference>)
          : {};

      const citedSentences: Array<{ text: string; refIds: string[] }> = [];
      for (const b of sourceBlocks) {
        if (b.type === 'paragraph' && b.sentences) {
          for (const s of b.sentences) {
            const validRefs = s.refIds.filter((id) => Boolean(refMap[id]));
            if (validRefs.length > 0) {
              citedSentences.push({ text: s.text, refIds: validRefs });
            }
          }
        }
      }

      if (citedSentences.length === 0 || !hasGeminiKey()) {
        return res.json({
          answerable: false,
          answerSentences: [],
          reason:
            citedSentences.length === 0
              ? 'No citation-backed passages were available for that question.'
              : 'AI answer synthesis requires a configured Gemini API key.',
        });
      }

      // Rank top cited sentences matching the question tokens
      const qTokens = new Set(question.toLowerCase().match(/[a-z0-9]{3,}/g) ?? []);
      const ranked = [...citedSentences]
        .map((item) => {
          const words = item.text.toLowerCase().match(/[a-z0-9]{3,}/g) ?? [];
          let score = 0;
          for (const w of words) if (qTokens.has(w)) score += 1;
          return { ...item, score };
        })
        .sort((a, b) => b.score - a.score)
        .slice(0, 28);

      const contextText = ranked
        .map((s) => `${s.text} [${s.refIds.join(',')}]`)
        .join('\n');

      const ai = createGeminiClient();
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Topic: ${typeof articleTitle === 'string' ? articleTitle : 'Wikipedia'}\nQuestion: ${question}\n\nCited source statements:\n${contextText}`,
        config: {
          systemInstruction:
            'Answer the question ONLY using the provided cited statements. Every sentence you produce MUST include valid reference IDs from the statements supporting that sentence in `refIds`. If the statements cannot answer the question cleanly with receipts, set answerable=false and return empty answerSentences. Never hallucinate facts or cite missing IDs.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              answerable: { type: Type.BOOLEAN },
              reason: { type: Type.STRING },
              answerSentences: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    text: { type: Type.STRING },
                    refIds: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                  },
                  required: ['text', 'refIds'],
                },
              },
            },
            required: ['answerable', 'answerSentences'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        answerable?: boolean;
        reason?: string;
        answerSentences?: Array<{ text: string; refIds: string[] }>;
      };

      // Enforce Non-Negotiable #4: Never show an AI sentence without valid receipts
      const verifiedSentences = (parsed.answerSentences ?? [])
        .map((s) => ({
          text: String(s.text ?? '').replace(/\s*\[cite_note[^\]]*\]/gi, '').trim(),
          refIds: (Array.isArray(s.refIds) ? s.refIds : []).filter((id) => Boolean(refMap[id])),
        }))
        .filter((s) => s.text.length > 0 && s.refIds.length > 0);

      if (!parsed.answerable || verifiedSentences.length === 0) {
        return res.json({
          answerable: false,
          answerSentences: [],
          reason:
            parsed.reason?.trim() ||
            'The retrieved citations in this article do not contain enough verifiable evidence to answer that question directly.',
        });
      }

      return res.json({
        answerable: true,
        answerSentences: verifiedSentences,
      });
    } catch (err) {
      const { status, message } = extractReadableGeminiError(err);
      return res.status(status).json({ error: message });
    }
  });

  // --- Dynamic OpenGraph Share Card (1200x630 PNG via Resvg, SVG optional) ---
  const ogFontFiles = [
    '/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf',
    '/usr/share/fonts/truetype/noto/NotoSerif-Bold.ttf',
    '/usr/share/fonts/truetype/noto/NotoSerif-Regular.ttf',
    '/usr/share/fonts/truetype/jetbrains-mono/JetBrainsMono-Bold.ttf',
    '/usr/share/fonts/truetype/jetbrains-mono/JetBrainsMono-Regular.ttf',
  ].filter((f) => fs.existsSync(f));

  app.get('/api/og/:slug', async (req, res) => {
    const wantsSvg = /\.svg$/i.test(req.params.slug);
    const raw = req.params.slug.replace(/\.(svg|png)$/i, '');
    const title = decodeURIComponent(raw).replace(/_/g, ' ').trim() || 'Folio';
    const citedCount =
      typeof req.query.sourced === 'string'
        ? req.query.sourced
        : typeof req.query.cited === 'string'
          ? req.query.cited
          : '';
    const totalCount = typeof req.query.total === 'string' ? req.query.total : '';
    const badgeText =
      citedCount && totalCount
        ? `${citedCount} of ${totalCount} sentences sourced · Folio`
        : 'Every sentence carries a receipt · Folio';

    const cacheKey = `${title}:${citedCount}:${totalCount}`;
    if (!wantsSvg) {
      const cachedPng = ogPngCache.get(cacheKey);
      if (cachedPng) {
        res.setHeader('Content-Type', 'image/png');
        res.setHeader('Cache-Control', 'public, max-age=86400');
        return res.send(cachedPng);
      }
    }

    // Wrap long article titles across up to 2 lines cleanly
    const upper = title.toUpperCase();
    const words = upper.split(/\s+/).filter(Boolean);
    const line1Parts: string[] = [];
    const line2Parts: string[] = [];
    for (const w of words) {
      if (line1Parts.join(' ').length + w.length <= 18) {
        line1Parts.push(w);
      } else if (line2Parts.join(' ').length + w.length <= 18) {
        line2Parts.push(w);
      }
    }
    const line1 = line1Parts.join(' ') || upper.slice(0, 18);
    const line2 = line2Parts.join(' ');
    const titleSize = line2 ? 84 : 98;
    const line1Y = line2 ? 250 : 292;
    const line2Y = 348;

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#F3ECDC"/>
  <rect x="44" y="44" width="1120" height="548" fill="#F08A2C"/>
  <rect x="36" y="36" width="1120" height="548" fill="#FFFDF6" stroke="#15120E" stroke-width="4"/>
  <!-- Corner printer crop marks -->
  <path d="M22 36h14M36 22v14 M1156 36h14M1156 22v14 M22 584h14M36 584v14 M1156 584h14M1156 584v14" stroke="#15120E" stroke-width="2"/>
  <text x="88" y="106" font-family="JetBrains Mono, monospace" font-size="20" font-weight="700" fill="#9A4204" letter-spacing="3">FOLIO EDITION 001 · PROOF SHEET</text>
  <line x1="88" y1="128" x2="1112" y2="128" stroke="#15120E" stroke-width="2" opacity="0.22"/>
  <text x="88" y="${line1Y}" font-family="Noto Sans, sans-serif" font-size="${titleSize}" font-weight="700" fill="#F08A2C" transform="translate(5,5)">${escapeXml(line1)}</text>
  <text x="88" y="${line1Y}" font-family="Noto Sans, sans-serif" font-size="${titleSize}" font-weight="700" fill="#15120E">${escapeXml(line1)}</text>
  ${line2 ? `<text x="88" y="${line2Y}" font-family="Noto Sans, sans-serif" font-size="${titleSize}" font-weight="700" fill="#F08A2C" transform="translate(5,5)">${escapeXml(line2)}</text><text x="88" y="${line2Y}" font-family="Noto Sans, sans-serif" font-size="${titleSize}" font-weight="700" fill="#15120E">${escapeXml(line2)}</text>` : ''}
  <rect x="92" y="438" width="600" height="56" rx="28" fill="#F08A2C"/>
  <rect x="88" y="434" width="600" height="56" rx="28" fill="#F9F4E8" stroke="#15120E" stroke-width="3"/>
  <circle cx="122" cy="462" r="8" fill="#2C5D2A"/>
  <text x="144" y="470" font-family="Noto Sans, sans-serif" font-size="22" font-weight="700" fill="#15120E">${escapeXml(badgeText)}</text>
  <text x="88" y="544" font-family="JetBrains Mono, monospace" font-size="18" font-weight="400" fill="#15120E" opacity="0.72">Wikipedia + Wikidata · Verifiable Reference Edition</text>
</svg>`;

    if (wantsSvg) {
      res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      return res.send(svg);
    }

    try {
      const resvg = new Resvg(svg, {
        fitTo: { mode: 'width', value: 1200 },
        font: {
          fontFiles: ogFontFiles,
          loadSystemFonts: ogFontFiles.length === 0,
        },
      });
      const pngBuffer = Buffer.from(resvg.render().asPng());
      ogPngCache.set(cacheKey, pngBuffer);
      res.setHeader('Content-Type', 'image/png');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      return res.send(pngBuffer);
    } catch (err) {
      console.error('[api/og] rasterize fallback to svg:', err);
      res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      return res.send(svg);
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (!fs.existsSync(indexFile)) {
        return res.status(404).send('Not found');
      }
      if (req.path.startsWith('/wiki/')) {
        const slug = req.path.slice('/wiki/'.length);
        const title = decodeURIComponent(slug).replace(/_/g, ' ').trim();
        if (title) {
          let html = fs.readFileSync(indexFile, 'utf8');
          const safeTitle = escapeXml(title);
          const safeSlug = encodeURIComponent(slug);
          html = html
            .replace(
              /<title>.*?<\/title>/,
              `<title>${safeTitle} — Folio</title>`,
            )
            .replace(
              /content="Folio — Read with receipts"/g,
              `content="${safeTitle} — Folio"`,
            )
            .replace(
              /\/api\/og\/Folio\.(svg|png)/g,
              `/api/og/${safeSlug}.png`,
            );
          return res.type('html').send(html);
        }
      }
      return res.sendFile(indexFile);
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
