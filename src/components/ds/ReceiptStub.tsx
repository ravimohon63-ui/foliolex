import { useState } from 'react';
import { Check, ExternalLink, Share2, ShieldCheck, X } from 'lucide-react';
import { m } from 'motion/react';
import { MOTION_EASE_ARRAY, useMotionOk } from '../../motion';
import {
  inferReferenceMetadata,
  type ArticleReference,
  type CitationStance,
  type SourceDisagreement,
  type SourceVerificationResult,
} from '../../utils/sourceReceipts';
import { QueryFlag } from './QueryFlag';
import { SourceTierMeter } from './SourceTierMeter';
import { Stamp } from './Stamp';

export interface OpenReceiptItem {
  key: string;
  sentenceText: string;
  refIds: string[];
  paragraphIndex: number;
  sourceRect?: { left: number; top: number; width: number; height: number };
}

interface ReceiptStubProps {
  articleTitle?: string;
  receipt: OpenReceiptItem;
  references: ArticleReference[];
  disagreement: SourceDisagreement | null;
  verificationByRefId: Record<string, SourceVerificationResult | undefined>;
  verifyingRefIds: Record<string, boolean>;
  onVerifyRef: (sentenceText: string, ref: ArticleReference) => void;
  onClose: (key: string) => void;
  onFocusSentence?: (key: string) => void;
  isFocused?: boolean;
  isCompressed?: boolean;
  onExpandCompressed?: (key: string) => void;
}

function highlightMatchingWords(passage: string, sentenceText: string): React.ReactNode {
  const words = new Set(
    sentenceText
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length >= 4),
  );
  if (words.size === 0) return passage;

  return passage.split(/(\s+)/).map((tok, i) => {
    const norm = tok.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (norm.length >= 4 && words.has(norm)) {
      return (
        <mark
          key={i}
          className="bg-[var(--plate)] text-[var(--on-plate)] px-0.5 font-semibold"
        >
          {tok}
        </mark>
      );
    }
    return tok;
  });
}

export function ReceiptStub({
  articleTitle,
  receipt,
  references,
  disagreement,
  verificationByRefId,
  verifyingRefIds,
  onVerifyRef,
  onClose,
  onFocusSentence,
  isFocused = false,
  isCompressed = false,
  onExpandCompressed,
}: ReceiptStubProps) {
  const motionOk = useMotionOk();
  const [shareState, setShareState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const labelsSummary = references.map((r) => `[${r.label}]`).join(' ');

  const handleShareReceiptPng = async () => {
    if (shareState === 'saving') return;
    setShareState('saving');
    try {
      const { exportReceiptPng } = await import('../../utils/posterExport');
      await exportReceiptPng({
        articleTitle,
        sentenceText: receipt.sentenceText,
        references,
        verificationByRefId,
        disagreement,
        darkTheme: document.documentElement.getAttribute('data-theme') === 'dark',
      });
      setShareState('saved');
      window.setTimeout(() => setShareState('idle'), 2000);
    } catch {
      setShareState('idle');
    }
  };
  const primaryRef = references[0];
  const primaryMeta = primaryRef ? inferReferenceMetadata(primaryRef) : null;

  const anySupports = references.some(
    (r) => verificationByRefId[r.id]?.verdict === 'supports',
  );

  // Compressed stacked slip header strip (56px)
  if (isCompressed) {
    return (
      <div
        data-receipt-stub-key={receipt.key}
        className="ds-receipt-stub h-14 flex items-center justify-between px-4 transition-colors hover:bg-[var(--paper-2)]"
      >
        <button
          type="button"
          onClick={() => onExpandCompressed?.(receipt.key)}
          className="flex flex-1 items-center gap-2 text-left min-w-0 cursor-pointer"
        >
          <span className="ds-mono text-[10.5px] font-bold uppercase tracking-[0.1em] text-[var(--plate-ink)] shrink-0">
            SLIP {labelsSummary}
          </span>
          <span className="ds-serif text-[13.5px] italic text-[var(--ink-2)] truncate">
            {receipt.sentenceText}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onClose(receipt.key)}
          aria-label={`Close receipt ${labelsSummary}`}
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center text-[var(--ink-2)] hover:text-[var(--ink)] cursor-pointer"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" strokeWidth={1.75} />
        </button>
      </div>
    );
  }

  return (
    <m.article
      data-receipt-stub-key={receipt.key}
      tabIndex={0}
      aria-label={`Galley slip ${labelsSummary}`}
      animate={
        anySupports && motionOk
          ? { x: [0, -2, 2, 0] }
          : undefined
      }
      transition={{ duration: 0.16, ease: MOTION_EASE_ARRAY.press }}
      className={`ds-receipt-stub relative ${isFocused ? 'ring-1 ring-[var(--ink)]' : ''}`}
    >
      {/* Side tear notches */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-9 -left-1.5 h-3 w-1.5 border-r-[1.5px] border-y-[1.5px] border-[var(--ink)] bg-[var(--paper)]"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-9 -right-1.5 h-3 w-1.5 border-l-[1.5px] border-y-[1.5px] border-[var(--ink)] bg-[var(--paper)]"
      />

      <div className="p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between gap-2 border-b border-[var(--rule)] pb-2.5">
          <button
            type="button"
            onClick={() => onFocusSentence?.(receipt.key)}
            className="ds-mono text-left text-[10.5px] font-bold uppercase tracking-[0.12em] text-[var(--plate-ink)] hover:underline cursor-pointer"
          >
            SLIP {labelsSummary}
            {primaryMeta ? ` · ${primaryMeta.tierLabel.toUpperCase()}` : ''}
          </button>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => void handleShareReceiptPng()}
              title="Download & copy proof receipt card (.png)"
              aria-label={
                shareState === 'saved'
                  ? `Saved receipt ${labelsSummary} PNG`
                  : `Share .png — receipt ${labelsSummary}`
              }
              className="inline-flex h-7 items-center gap-1 border border-[var(--rule)] bg-[var(--paper-2)] px-2 ds-mono text-[9.5px] font-bold uppercase tracking-[0.06em] text-[var(--ink-2)] hover:border-[var(--ink)] hover:text-[var(--ink)] cursor-pointer"
            >
              {shareState === 'saved' ? (
                <Check className="h-3 w-3 text-[var(--sage)]" aria-hidden="true" strokeWidth={2} />
              ) : (
                <Share2 className="h-3 w-3 text-[var(--plate-ink)]" aria-hidden="true" strokeWidth={1.75} />
              )}
              <span>{shareState === 'saved' ? 'Saved' : 'Share .png'}</span>
            </button>

            <button
              type="button"
              onClick={() => onClose(receipt.key)}
              aria-label={`Close receipt ${labelsSummary}`}
              className="inline-flex h-7 w-7 items-center justify-center text-[var(--ink-2)] transition-colors hover:bg-[var(--tan)] hover:text-[var(--ink)] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" strokeWidth={1.75} />
            </button>
          </div>
        </div>

        <blockquote className="ds-receipt-prose mb-4 border-b border-[var(--rule-2)] pb-3 text-[15px] italic text-[var(--ink)]">
          <span className="ds-sentence-lit">&ldquo;{receipt.sentenceText}&rdquo;</span>
        </blockquote>

        <ul className="space-y-3">
          {references.map((ref) => {
            const meta = inferReferenceMetadata(ref);
            const verification = verificationByRefId[ref.id];
            const isVerifying = Boolean(verifyingRefIds[ref.id]);
            const stance: CitationStance =
              verification?.verdict === 'supports'
                ? 'supports'
                : verification?.verdict === 'contradicts'
                  ? 'contradicts'
                  : verification?.verdict === 'partial'
                    ? 'partial'
                    : disagreement
                      ? 'contradicts'
                      : 'cites';

            return (
              <li
                key={ref.id}
                className="border border-[var(--rule)] bg-[var(--paper-2)] p-3.5"
              >
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="ds-mono text-[10.5px] font-semibold text-[var(--ink)] break-words">
                    REF [{ref.label}]
                    {meta.domain ? ` · ${meta.domain}` : ''}
                    {meta.dateLabel ? ` · ${meta.dateLabel}` : ''}
                  </span>

                  {verification?.verdict === 'supports' && (
                    <Stamp kind="stet" animate seed={ref.id} />
                  )}
                  {(verification?.verdict === 'contradicts' || (!verification && disagreement)) && (
                    <QueryFlag label="AU? Query" />
                  )}
                </div>

                <SourceTierMeter
                  tier={meta.tier}
                  tierLabel={meta.tierLabel}
                  reliability={meta.reliability}
                  stance={stance}
                  matchScore={verification?.matchScore}
                  className="mb-2"
                />

                <p className="ds-ui text-[12.5px] leading-[1.5] text-[var(--ink-2)] break-words">
                  {ref.text}
                </p>

                {verification && (
                  <div
                    className={`mt-3 p-3 text-[12px] ${
                      verification.verdict === 'supports'
                        ? 'ds-badge-sage'
                        : verification.verdict === 'contradicts'
                          ? 'ds-badge-clay'
                          : 'border border-[var(--rule)] bg-[var(--paper-3)] text-[var(--ink-2)]'
                    }`}
                  >
                    <p className="ds-mono mb-1 text-[10.5px] font-bold uppercase tracking-[0.1em]">
                      {verification.verdict === 'supports'
                        ? 'Verified: the source states —'
                        : verification.verdict === 'contradicts'
                          ? 'Contradiction detected'
                          : verification.verdict === 'partial'
                            ? 'Partial overlap'
                            : 'Verification inconclusive'}
                    </p>
                    {verification.quotedPassage && (
                      <p className="ds-serif text-[13.5px] italic leading-snug text-[var(--ink)] mb-1.5 border-l-2 border-[var(--plate)] pl-2.5">
                        &ldquo;{highlightMatchingWords(verification.quotedPassage, receipt.sentenceText)}&rdquo;
                      </p>
                    )}
                    <p className="ds-ui text-[12px] leading-snug">
                      {verification.rationale}
                    </p>
                  </div>
                )}

                <div className="mt-3 flex flex-wrap items-center gap-3">
                  {ref.url && (
                    <a
                      href={ref.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 ds-ui text-[12px] font-semibold text-[var(--ink)] underline decoration-[var(--plate)] decoration-1 underline-offset-4 hover:text-[var(--plate-ink)]"
                    >
                      <span>Open reference</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" strokeWidth={1.75} />
                    </a>
                  )}

                  {ref.url && !verification && (
                    <button
                      type="button"
                      onClick={() => onVerifyRef(receipt.sentenceText, ref)}
                      disabled={isVerifying}
                      className="ds-pill-sm disabled:opacity-60"
                    >
                      <ShieldCheck className="h-3.5 w-3.5 text-[var(--sage)]" aria-hidden="true" strokeWidth={1.75} />
                      <span>{isVerifying ? 'Weighing the source…' : 'Verify claim'}</span>
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>

        {disagreement && (
          <div className="mt-4 ds-badge-clay p-3.5">
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <QueryFlag label="AU? Disagreement recorded" />
            </div>
            <p className="ds-serif text-[14px] leading-snug text-[var(--ink)]">
              {disagreement.note}
            </p>
            {disagreement.opposingSource && (
              <p className="mt-1 ds-mono text-[10.5px] text-[var(--ink-2)]">
                Counter-source: {disagreement.opposingSource}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Physical serrated receipt slip bottom contour */}
      <svg
        aria-hidden="true"
        viewBox="0 0 360 8"
        preserveAspectRatio="none"
        className="block h-[7px] w-full text-[var(--paper)]"
      >
        <polygon
          fill="currentColor"
          points="0,8 0,2 10,7 20,1 30,7 40,2 50,7 60,1 70,7 80,2 90,7 100,1 110,7 120,2 130,7 140,1 150,7 160,2 170,7 180,1 190,7 200,2 210,7 220,1 230,7 240,2 250,7 260,1 270,7 280,2 290,7 300,1 310,7 320,2 330,7 340,1 350,7 360,2 360,8"
        />
      </svg>
    </m.article>
  );
}
