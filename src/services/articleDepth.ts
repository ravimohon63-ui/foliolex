import type { DepthLevel } from '../utils/depthRewrite';
import type { ArticleReference, SourceDisagreement } from '../utils/sourceReceipts';
import type { ArticleBlock } from '../utils/wikipediaParser';

export interface RewriteArticleParams {
  pageId: number;
  title: string;
  level: Exclude<DepthLevel, 'standard'>;
  blocks: ArticleBlock[];
  chunkIndex?: number;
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
  signal,
}: RewriteArticleParams): Promise<RewriteArticleResult> {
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
    }),
    signal,
  });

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
}: DisagreementsParams): Promise<SourceDisagreement[]> {
  const response = await fetch('/api/article/disagreements', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      pageId,
      title,
      blocks,
      references,
    }),
    signal,
  });

  const payload = (await response.json().catch(() => null)) as
    | { conflicts?: SourceDisagreement[]; error?: string }
    | null;

  if (!response.ok) {
    throw new Error(payload?.error || `Source check failed (${response.status})`);
  }

  return Array.isArray(payload?.conflicts) ? payload.conflicts : [];
}
