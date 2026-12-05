import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { GoogleGenAI, Type } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import {
  buildRewriteSystemInstruction,
  buildServerChunkCacheKey,
  isValidDepthLevel,
  sanitizeRewrittenBlocks,
  serializeArticleForPrompt,
} from './src/utils/depthRewrite.ts';
import { extractSourceDisagreements } from './src/utils/sourceDisagreements.ts';
import type { ArticleReference, SourceDisagreement } from './src/utils/sourceReceipts.ts';
import type { ArticleBlock } from './src/utils/wikipediaParser.ts';

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-3.1-flash-lite';

const rewriteCache = new Map<string, ArticleBlock[]>();
const inFlightRewrites = new Map<string, Promise<ArticleBlock[]>>();
const disagreementsCache = new Map<number, SourceDisagreement[]>();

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

function extractReadableGeminiError(err: unknown): { status: number; message: string } {
  const rawMessage = err instanceof Error ? err.message : String(err ?? 'Unable to rewrite article.');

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
      return { status: 503, message: 'Service temporarily busy — tap a level to retry.' };
    }
    if (code === 429) {
      return { status: 429, message: 'Warming up — please wait a moment.' };
    }
    if (typeof msg === 'string' && msg.trim()) {
      return { status: 502, message: msg.trim() };
    }
  } catch {
    // Non-JSON error message; handle below
  }

  if (rawMessage.includes('503') || rawMessage.includes('UNAVAILABLE')) {
    return { status: 503, message: 'Service temporarily busy — please retry in a moment.' };
  }
  if (rawMessage.includes('429') || rawMessage.includes('RESOURCE_EXHAUSTED')) {
    return { status: 429, message: 'Warming up — please wait a moment.' };
  }

  return { status: 502, message: rawMessage };
}

async function generateRewrittenArticle(
  title: string,
  level: 'simple' | 'expert',
  sourceBlocks: ArticleBlock[],
): Promise<ArticleBlock[]> {
  const ai = createGeminiClient();
  const sourceDocument = serializeArticleForPrompt(title, sourceBlocks);

  const response = await ai.models.generateContent({
    model: MODEL_NAME,
    contents: `Rewrite the following Wikipedia article strictly based only on its content:\n\n${sourceDocument}`,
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
                    description: 'For paragraph blocks, sentence-level split with matching source reference IDs.',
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

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.post('/api/article/rewrite', async (req, res) => {
    try {
      const { pageId, title, level, blocks, chunkIndex } = req.body as {
        pageId?: unknown;
        title?: unknown;
        level?: unknown;
        blocks?: unknown;
        chunkIndex?: unknown;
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

      const safeChunkIndex =
        typeof chunkIndex === 'number' && Number.isInteger(chunkIndex) && chunkIndex >= 0
          ? chunkIndex
          : 0;

      const cacheKey = buildServerChunkCacheKey(title, level, safeChunkIndex);
      const cached = rewriteCache.get(cacheKey);
      if (cached) {
        return res.json({ blocks: cached, cached: true });
      }

      let pending = inFlightRewrites.get(cacheKey);
      if (!pending) {
        pending = generateRewrittenArticle(title, level, sourceBlocks)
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
      if (status !== 429 && status !== 503) {
        console.error('[api/article/rewrite]', err);
      }
      return res.status(status).json({ error: message });
    }
  });

  app.post('/api/article/disagreements', (req, res) => {
    try {
      const { pageId, title, blocks, references } = req.body as {
        pageId?: unknown;
        title?: unknown;
        blocks?: unknown;
        references?: unknown;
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
        return res.json({ conflicts: [], cached: true });
      }

      const cached = disagreementsCache.get(pageId);
      if (cached) {
        return res.json({ conflicts: cached, cached: true });
      }

      const conflicts = extractSourceDisagreements(sourceBlocks, refList);
      disagreementsCache.set(pageId, conflicts);
      return res.json({ conflicts, cached: false });
    } catch (err) {
      console.error('[api/article/disagreements]', err);
      return res.status(500).json({ error: 'Unable to analyze source disagreements.' });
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
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Not found');
      }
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
