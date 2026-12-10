import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Dices, RotateCcw } from 'lucide-react';
import { m } from 'motion/react';
import {
  armSharedTransitionSource,
  bindArticlePrefetch,
  MOTION_DURATIONS_S,
  MOTION_EASE_ARRAY,
  useMotionOk,
} from '../../motion';
import type { ArticleReference } from '../../utils/sourceReceipts';
import { PressRun } from '../ds/PressRun';
import { ReceiptStub } from '../ds/ReceiptStub';

export interface LiveProofData {
  articleTitle: string;
  sentenceText: string;
  ref: ArticleReference;
}

interface ProofSheetProps {
  proof: LiveProofData | null;
  loading: boolean;
  error: boolean;
  rollingTitle?: string | null;
  onRetry: () => void;
  onPullRandom?: () => void;
  onOpenArticle: (title: string) => void;
}

export function ProofSheet({
  proof,
  loading,
  error,
  rollingTitle,
  onRetry,
  onPullRandom,
  onOpenArticle,
}: ProofSheetProps) {
  const motionOk = useMotionOk();
  const [slipOpen, setSlipOpen] = useState(false);
  const [markPulsed, setMarkPulsed] = useState(false);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const markRef = useRef<HTMLButtonElement | null>(null);
  const slipAnchorRef = useRef<HTMLDivElement | null>(null);
  const titleRef = useRef<HTMLButtonElement | null>(null);
  const [threadCoords, setThreadCoords] = useState<{
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    w: number;
    h: number;
  } | null>(null);

  // Trigger the 1.2s proof pulse + tear-out slip once proof data arrives
  useEffect(() => {
    if (!proof) {
      setSlipOpen(false);
      setMarkPulsed(false);
      return;
    }

    if (!motionOk) {
      setSlipOpen(true);
      setMarkPulsed(false);
      return;
    }

    const timer = window.setTimeout(() => {
      setMarkPulsed(true);
      setSlipOpen(true);
    }, 1100);

    return () => window.clearTimeout(timer);
  }, [proof, motionOk]);

  // Measure orange thread vector between [n] mark and open galley slip
  useEffect(() => {
    if (!slipOpen || !proof) {
      setThreadCoords(null);
      return;
    }

    const measure = () => {
      const container = sheetRef.current;
      const mark = markRef.current;
      const anchor = slipAnchorRef.current;
      if (!container || !mark || !anchor) return;
      const cr = container.getBoundingClientRect();
      const mr = mark.getBoundingClientRect();
      const ar = anchor.getBoundingClientRect();
      setThreadCoords({
        x1: mr.left - cr.left + mr.width / 2,
        y1: mr.top - cr.top + mr.height / 2,
        x2: ar.left - cr.left + 20,
        y2: ar.top - cr.top + 2,
        w: cr.width,
        h: cr.height,
      });
    };

    const raf = window.requestAnimationFrame(measure);
    window.addEventListener('resize', measure, { passive: true });
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', measure);
    };
  }, [slipOpen, proof]);

  return (
    <m.div
      ref={sheetRef}
      animate={
        motionOk
          ? { rotate: [-1.8, -1.2, -1.8], y: [0, -3, 0] }
          : { rotate: -1.6 }
      }
      transition={
        motionOk
          ? { duration: 7, repeat: Infinity, ease: 'easeInOut' }
          : undefined
      }
      className="relative will-change-transform"
    >
      {/* Registration crop tick marks around floating slip */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-2 -left-2 h-3 w-3 border-t-2 border-l-2 border-[var(--plate)]"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-2 -right-2 h-3 w-3 border-b-2 border-r-2 border-[var(--ink)]"
      />

      <div className="ds-card-riso ds-torn-paper p-5 sm:p-6 pb-8">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--rule)] pb-2.5">
          <span className="ds-mono text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-3)] truncate max-w-[230px]">
            {rollingTitle
              ? `TYPESETTING · ${rollingTitle}`
              : proof
                ? `PROOF · ${proof.articleTitle}`
                : 'PROOF SHEET · LIVE EXCERPT'}
          </span>

          <div className="flex items-center gap-3">
            {onPullRandom && (
              <button
                type="button"
                onClick={onPullRandom}
                disabled={loading || Boolean(rollingTitle)}
                aria-label="Pull proof — load another live Wikipedia excerpt"
                title="Pull a random proof from Wikipedia"
                className="inline-flex items-center gap-1 ds-mono text-[10.5px] font-bold uppercase tracking-[0.08em] text-[var(--ink-2)] hover:text-[var(--ink)] disabled:opacity-50 cursor-pointer"
              >
                <Dices className="h-3.5 w-3.5 text-[var(--plate-ink)]" aria-hidden="true" strokeWidth={1.75} />
                <span>Pull proof</span>
              </button>
            )}

            {proof && !rollingTitle && (
              <button
                ref={titleRef}
                type="button"
                onClick={() => {
                  armSharedTransitionSource(titleRef.current, 'title');
                  onOpenArticle(proof.articleTitle);
                }}
                {...bindArticlePrefetch(proof.articleTitle)}
                className="inline-flex items-center gap-1 ds-mono text-[10.5px] font-bold uppercase tracking-[0.08em] text-[var(--plate-ink)] hover:underline cursor-pointer"
              >
                <span>Open</span>
                <ArrowUpRight className="h-3 w-3" aria-hidden="true" strokeWidth={1.75} />
              </button>
            )}
          </div>
        </div>

        {loading || rollingTitle ? (
          <div className="space-y-4 py-4">
            <PressRun caption={rollingTitle ? `Locking ${rollingTitle}…` : 'Pulling a proof…'} />
            <div className="space-y-2.5">
              <div className="h-4 w-full bg-[var(--tan)]" />
              <div className="h-4 w-11/12 bg-[var(--tan)]" />
              <div className="h-4 w-2/3 bg-[var(--tan)]" />
            </div>
          </div>
        ) : error || !proof ? (
          <div className="py-5">
            <p className="ds-serif text-[17px] leading-relaxed text-[var(--ink-2)]">
              Could not pull a live Wikipedia proof right now. Your connection or the encyclopedia
              mirror may be offline.
            </p>
            <button
              type="button"
              onClick={onRetry}
              className="ds-pill-sm mt-4"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" strokeWidth={1.75} />
              <span>Retry press run</span>
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="ds-serif text-[19px] sm:text-[21px] leading-[1.52] text-[var(--ink)]">
              <span className={slipOpen ? 'ds-sentence-lit' : undefined}>
                {proof.sentenceText}
              </span>
              <m.button
                ref={markRef}
                type="button"
                data-cursor="loupe"
                onClick={() => setSlipOpen((v) => !v)}
                aria-expanded={slipOpen}
                aria-label={`Toggle source [${proof.ref.label}] receipt`}
                animate={
                  markPulsed && motionOk
                    ? { scale: [1, 1.26, 1] }
                    : undefined
                }
                transition={{ duration: 0.36, ease: MOTION_EASE_ARRAY.press }}
                className="ml-1.5 inline-flex min-h-[24px] min-w-[24px] items-center justify-center border-[1.5px] border-[var(--ink)] bg-[var(--plate)] px-1.5 py-[1px] ds-mono text-[10.5px] font-bold text-[var(--on-plate)] align-super cursor-pointer"
              >
                [{proof.ref.label}]
              </m.button>
            </p>

            {/* Drawn 1.5px orange SVG thread linking [n] mark to slip notch */}
            {slipOpen && threadCoords && threadCoords.w > 0 && (
              <svg
                aria-hidden="true"
                width={threadCoords.w}
                height={threadCoords.h}
                className="pointer-events-none absolute inset-0 z-10 overflow-visible"
              >
                <m.path
                  d={`M ${threadCoords.x1} ${threadCoords.y1} C ${threadCoords.x1 + 24} ${
                    threadCoords.y1 + 14
                  }, ${threadCoords.x2 - 12} ${threadCoords.y2 - 22}, ${threadCoords.x2} ${
                    threadCoords.y2
                  }`}
                  fill="none"
                  stroke="var(--plate)"
                  strokeWidth="1.5"
                  strokeDasharray="3 2"
                  initial={motionOk ? { pathLength: 0, opacity: 0.9 } : false}
                  animate={{ pathLength: 1, opacity: 0.68 }}
                  transition={{ duration: 0.24, ease: MOTION_EASE_ARRAY.out }}
                />
              </svg>
            )}

            <div ref={slipAnchorRef}>
              {slipOpen ? (
                <m.div
                  initial={motionOk ? { opacity: 0, y: -8, scale: 0.97 } : false}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ duration: MOTION_DURATIONS_S.d200, ease: MOTION_EASE_ARRAY.out }}
                  className="max-h-[280px] overflow-y-auto pr-1 pb-1"
                >
                  <ReceiptStub
                    receipt={{
                      key: 'home-proof-stub',
                      sentenceText: proof.sentenceText,
                      refIds: [proof.ref.id],
                      paragraphIndex: 0,
                    }}
                    references={[proof.ref]}
                    disagreement={null}
                    verificationByRefId={{}}
                    verifyingRefIds={{}}
                    onVerifyRef={() => onOpenArticle(proof.articleTitle)}
                    onClose={() => setSlipOpen(false)}
                    onFocusSentence={() => onOpenArticle(proof.articleTitle)}
                    isFocused
                  />
                </m.div>
              ) : (
                <button
                  type="button"
                  onClick={() => setSlipOpen(true)}
                  className="ds-pill-sm"
                >
                  Pull slip [{proof.ref.label}]
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </m.div>
  );
}
