import type { DepthLevel } from '../utils/depthRewrite';
import type {
  ArticleReference,
  SourceDisagreement,
  SourceVerificationResult,
} from '../utils/sourceReceipts';
import type { ArticleBlock } from '../utils/wikipediaParser';

export interface RewriteArticleParams {
  pageId: number;
  title: string;
  level: Exclude<DepthLevel, 'standard'>;
  blocks: ArticleBlock[];
  chunkIndex?: number;
  fullArticle?: boolean;
  onProgressChunk?: (blocks: ArticleBlock[], chunkIndex: number, totalChunks: number) => void;
  signal?: AbortSignal;
}

export interface RewriteArticleResult {
  blocks: ArticleBlock[];
  cached: boolean;
}

export class DepthRewriteApiError extends Error {
  readonly status: number;
  readonly isRateLimit: boolean;

  constructor(message: string, status: number, isRateLimit: boolean) {
    super(message);
    this.name = 'DepthRewriteApiError';
    this.status = status;
    this.isRateLimit = isRateLimit;
  }
}

export function isRateLimitStatusOrMessage(status: number, message: string): boolean {
  if (status === 429 || status === 503) {
    return true;
  }
  return /\b(?:429|503)\b|rate[- ]?limit|resource_exhausted|quota|unavailable|temporarily busy/i.test(
    message,
  );
}

export async function requestArticleDepthRewrite({
  pageId,
  title,
  level,
  blocks,
  chunkIndex = 0,
  fullArticle = true,
  onProgressChunk,
  signal,
}: RewriteArticleParams): Promise<RewriteArticleResult> {
  const wantStream = fullArticle && Boolean(onProgressChunk);

  const response = await fetch('/api/article/rewrite', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      pageId,
      title,
      level,
      blocks,
      chunkIndex,
      fullArticle,
      stream: wantStream,
    }),
    signal,
  });

  const contentType = response.headers.get('content-type') ?? '';

  if (wantStream && response.ok && contentType.includes('application/x-ndjson') && response.body) {
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    const assembled: ArticleBlock[] = [];

    while (true) {
      const { value, done } = await reader.read();
      if (value) {
        buffer += decoder.decode(value, { stream: !done });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';
        for (const line of lines) {
          const clean = line.trim();
          if (!clean) continue;
          const ev = JSON.parse(clean) as
            | {
                type: 'chunk';
                chunkIndex: number;
                totalChunks: number;
                blocks: ArticleBlock[];
              }
            | { type: 'error'; status: number; error: string };
          if (ev.type === 'error') {
            throw new DepthRewriteApiError(
              ev.error || 'Rewrite error',
              ev.status || 502,
              isRateLimitStatusOrMessage(ev.status || 502, ev.error || ''),
            );
          }
          if (ev.type === 'chunk' && Array.isArray(ev.blocks)) {
            assembled.push(...ev.blocks);
            onProgressChunk?.([...assembled], ev.chunkIndex, ev.totalChunks);
          }
        }
      }
      if (done) break;
    }

    if (assembled.length === 0) {
      throw new DepthRewriteApiError('Received an empty rewritten article.', 502, false);
    }

    return { blocks: assembled, cached: false };
  }

  const payload = (await response.json().catch(() => null)) as
    | { blocks?: ArticleBlock[]; cached?: boolean; error?: string }
    | null;

  if (!response.ok) {
    const message = payload?.error || `Rewrite failed (${response.status})`;
    throw new DepthRewriteApiError(
      message,
      response.status,
      isRateLimitStatusOrMessage(response.status, message),
    );
  }

  if (!payload || !Array.isArray(payload.blocks) || payload.blocks.length === 0) {
    throw new DepthRewriteApiError('Received an empty rewritten article.', 502, false);
  }

  return {
    blocks: payload.blocks,
    cached: Boolean(payload.cached),
  };
}

export interface DisagreementsParams {
  pageId: number;
  title: string;
  blocks: ArticleBlock[];
  references: ArticleReference[];
  signal?: AbortSignal;
}

export async function requestArticleDisagreements({
  pageId,
  title,
  blocks,
  references,
  signal,
}: DisagreementsParams): Promise<{
  conflicts: SourceDisagreement[];
  verified: boolean;
}> {
  const response = await fetch('/api/article/disagreements', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      pageId,
      title,
      blocks,
      references,
      verify: true,
    }),
    signal,
  });

  const payload = (await response.json().catch(() => null)) as
    | { conflicts?: SourceDisagreement[]; verified?: boolean; error?: string }
    | null;

  if (!response.ok) {
    throw new Error(payload?.error || `Source check failed (${response.status})`);
  }

  return {
    conflicts: Array.isArray(payload?.conflicts) ? payload.conflicts : [],
    verified: Boolean(payload?.verified),
  };
}

export async function requestVerifyCitationClaim(
  sentenceText: string,
  ref: ArticleReference,
  signal?: AbortSignal,
): Promise<SourceVerificationResult> {
  const resp = await fetch('/api/article/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sentenceText, ref }),
    signal,
  });

  const payload = (await resp.json().catch(() => null)) as
    | (SourceVerificationResult & { error?: string })
    | null;

  if (!resp.ok || !payload) {
    throw new Error(payload?.error || `Verification returned ${resp.status}`);
  }
  return payload;
}

export interface ScopedAskSentence {
  text: string;
  refIds: string[];
}

export interface ScopedAskResult {
  answerable: boolean;
  answerSentences: ScopedAskSentence[];
  reason?: string;
}

export async function requestScopedAsk(params: {
  question: string;
  articleTitle: string;
  blocks: ArticleBlock[];
  referencesById: Record<string, ArticleReference>;
  signal?: AbortSignal;
}): Promise<ScopedAskResult> {
  const resp = await fetch('/api/ask', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      question: params.question,
      articleTitle: params.articleTitle,
      blocks: params.blocks,
      referencesById: params.referencesById,
    }),
    signal: params.signal,
  });

  const payload = (await resp.json().catch(() => null)) as
    | (ScopedAskResult & { error?: string })
    | null;

  if (!resp.ok || !payload) {
    throw new Error(payload?.error || `Ask returned ${resp.status}`);
  }
  return payload;
}
