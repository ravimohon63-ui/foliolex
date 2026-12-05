import { ExternalLink, ShieldCheck, X } from 'lucide-react';
import {
  inferReferenceMetadata,
  type ArticleReference,
  type CitationStance,
  type SourceDisagreement,
  type SourceVerificationResult,
} from '../../utils/sourceReceipts';
import { SourceTierMeter } from './SourceTierMeter';

export interface OpenReceiptItem {
  key: string;
  sentenceText: string;
  refIds: string[];
  paragraphIndex: number;
}

interface ReceiptStubProps {
  receipt: OpenReceiptItem;
  references: ArticleReference[];
  disagreement: SourceDisagreement | null;
  verificationByRefId: Record<string, SourceVerificationResult | undefined>;
  verifyingRefIds: Record<string, boolean>;
  onVerifyRef: (sentenceText: string, ref: ArticleReference) => void;
  onClose: (key: string) => void;
  onFocusSentence?: (key: string) => void;
  isFocused?: boolean;
}

export function ReceiptStub({
  receipt,
  references,
  disagreement,
  verificationByRefId,
  verifyingRefIds,
  onVerifyRef,
  onClose,
  onFocusSentence,
  isFocused = false,
}: ReceiptStubProps) {
  const labelsSummary = references.map((r) => `[${r.label}]`).join(' ');

  return (
    <article
      data-receipt-stub-key={receipt.key}
      tabIndex={0}
      aria-label={`Receipt ${labelsSummary} for sentence`}
      className={`ds-receipt-stub rounded-xl transition-shadow focus-visible:outline-2 focus-visible:outline-[var(--orange)] ${
        isFocused ? 'ring-2 ring-[var(--orange)] ring-offset-2 ring-offset-[var(--cream)]' : ''
      }`}
    >
      <div className="px-4 pt-3 pb-4">
        <div className="mb-2.5 flex items-center justify-between gap-2 border-b border-[var(--rule)] pb-2">
          <button
            type="button"
            onClick={() => onFocusSentence?.(receipt.key)}
            className="ds-mono text-left text-[10.5px] font-bold uppercase tracking-[0.12em] text-[var(--orange)] hover:underline cursor-pointer"
          >
            Receipt {labelsSummary}
          </button>
          <button
            type="button"
            onClick={() => onClose(receipt.key)}
            aria-label={`Close receipt ${labelsSummary}`}
            className="inline-flex h-6 w-6 items-center justify-center rounded-full text-[var(--ink-2)] transition-colors hover:bg-[var(--tan)] hover:text-[var(--ink)] cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--orange)]"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" strokeWidth={2.2} />
          </button>
        </div>

        <blockquote className="ds-receipt-prose mb-3 border-l-2 border-[var(--orange)] pl-3 text-[14.5px] text-[var(--ink)]">
          &ldquo;{receipt.sentenceText}&rdquo;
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
                className="rounded-lg border border-[var(--rule)] bg-[var(--cream-2)] p-3"
              >
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1.5">
                  <span className="ds-mono text-[10.5px] font-bold text-[var(--ink)]">
                    REF [{ref.label}]
                    {meta.domain ? ` · ${meta.domain}` : ''}
                    {meta.dateLabel ? ` · ${meta.dateLabel}` : ''}
                  </span>
                </div>

                <SourceTierMeter
                  tier={meta.tier}
                  tierLabel={meta.tierLabel}
                  reliability={meta.reliability}
                  stance={stance}
                  className="mb-2"
                />

                <p className="font-['Archivo'] text-[12px] leading-[1.5] text-[var(--ink-2)]">
                  {ref.text}
                </p>

                {verification && (
                  <div
                    className={`mt-2.5 rounded-lg p-2.5 text-[12px] ${
                      verification.verdict === 'supports'
                        ? 'ds-badge-sage'
                        : verification.verdict === 'contradicts'
                          ? 'ds-badge-clay'
                          : 'border border-[var(--rule)] bg-[var(--cream-3)] text-[var(--ink-2)]'
                    }`}
                  >
                    <p className="ds-mono mb-1 text-[10px] font-bold uppercase tracking-[0.1em]">
                      {verification.verdict === 'supports'
                        ? `Verified (${verification.matchScore}%): source states —`
                        : verification.verdict === 'contradicts'
                          ? `Mismatch detected (${verification.matchScore}%)`
                          : verification.verdict === 'partial'
                            ? `Partial match (${verification.matchScore}%)`
                            : 'Direct check inconclusive'}
                    </p>
                    {verification.quotedPassage && (
                      <p className="font-['Newsreader'] text-[13px] italic leading-snug text-[var(--ink)] mb-1">
                        &ldquo;{verification.quotedPassage}&rdquo;
                      </p>
                    )}
                    <p className="font-['Archivo'] text-[11.5px] leading-snug">
                      {verification.rationale}
                    </p>
                  </div>
                )}

                <div className="mt-2.5 flex flex-wrap items-center gap-3">
                  {ref.url && (
                    <a
                      href={ref.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-['Archivo'] text-[11.5px] font-bold text-[var(--ink)] underline decoration-[var(--orange)] decoration-2 underline-offset-4 hover:opacity-80"
                    >
                      <span>Open reference</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  )}

                  {ref.url && !verification && (
                    <button
                      type="button"
                      onClick={() => onVerifyRef(receipt.sentenceText, ref)}
                      disabled={isVerifying}
                      className="inline-flex items-center gap-1 rounded-full border border-[var(--ink)] bg-[var(--cream-3)] px-2.5 py-0.5 font-['Archivo'] text-[11px] font-semibold text-[var(--ink)] transition-colors hover:bg-[var(--tan)] disabled:opacity-60 cursor-pointer"
                    >
                      <ShieldCheck className="h-3 w-3 text-[var(--sage)]" aria-hidden="true" />
                      <span>{isVerifying ? 'Checking source…' : 'Verify claim'}</span>
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>

        {disagreement && (
          <div className="mt-3 rounded-lg ds-badge-clay p-3">
            <p className="ds-mono mb-1 text-[10px] font-bold uppercase tracking-[0.1em]">
              Disagreement recorded
            </p>
            <p className="font-['Newsreader'] text-[13.5px] leading-snug text-[var(--ink)]">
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
    </article>
  );
}
