import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import type { ArticleReference, SourceDisagreement } from '../../utils/sourceReceipts';

interface SourceReceiptPanelProps {
  sentenceText: string;
  references: ArticleReference[];
  disagreement: SourceDisagreement | null;
  isCheckingDisagreements: boolean;
  disagreementsError?: boolean;
  onRetryDisagreements?: () => void;
  onClose: () => void;
}

export function SourceReceiptPanel({
  sentenceText,
  references,
  disagreement,
  isCheckingDisagreements,
  disagreementsError = false,
  onRetryDisagreements,
  onClose,
}: SourceReceiptPanelProps) {
  const panelRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target) {
        return;
      }
      if (panelRef.current?.contains(target)) {
        return;
      }
      if (target.closest('[data-receipt-dot="true"]')) {
        return;
      }
      onClose();
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  return (
    <aside
      ref={panelRef}
      role="dialog"
      aria-label="Source receipt"
      className="ds-receipt-panel fixed inset-x-4 bottom-4 z-30 max-h-[62vh] overflow-y-auto rounded-2xl border-2 border-[#111111] bg-[#EFE4D0] p-5 text-[#111111] shadow-[4px_4px_0px_#F4A04A] sm:inset-x-auto sm:top-24 sm:right-8 sm:bottom-auto sm:w-[350px] sm:max-h-[calc(100vh-8rem)]"
    >
      <div className="mb-3 flex items-center justify-between gap-3">
        <span className="ds-label uppercase tracking-[0.06em] text-[#111111]/65">
          Source Receipt
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close source receipt"
          className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[#111111]/70 transition-colors hover:bg-[#D9CBB0]/60 hover:text-[#111111] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#111111]"
        >
          <X aria-hidden="true" className="h-4 w-4" strokeWidth={2} />
        </button>
      </div>

      <blockquote className="mb-4 border-l-2 border-[#F4A04A] pl-3 font-['Archivo'] text-[13.5px] font-medium leading-[1.55] text-[#111111]/85">
        {sentenceText}
      </blockquote>

      <div className="space-y-3">
        <p className="ds-label text-[#111111]/60">
          {references.length > 1 ? 'Sources from references' : 'Source from references'}
        </p>
        <ul className="space-y-2.5">
          {references.map((ref) => (
            <li
              key={ref.id}
              className="rounded-xl border border-[#111111]/15 bg-[#EFE4D0] px-3 py-2.5"
            >
              <p className="font-['Archivo'] text-[12.5px] font-medium leading-[1.5] text-[#111111]/90">
                <span className="mr-1.5 font-bold text-[#111111]">[{ref.label}]</span>
                {ref.text}
              </p>
              {ref.url && (
                <a
                  href={ref.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1.5 inline-block font-['Archivo'] text-[11.5px] font-semibold text-[#111111] underline decoration-[#F4A04A] decoration-2 underline-offset-4 transition-colors hover:text-[#111111]/75 focus-visible:outline-2 focus-visible:outline-[#111111]"
                >
                  Open reference ↗
                </a>
              )}
            </li>
          ))}
        </ul>
      </div>

      {disagreement && (
        <div className="mt-4 rounded-xl border border-[#111111]/20 bg-[#D9CBB0]/60 px-3.5 py-3">
          <p className="mb-1 flex items-center gap-1.5 font-['Archivo'] text-[11.5px] font-bold uppercase tracking-[0.04em] text-[#111111]">
            <span
              aria-hidden="true"
              className="inline-block h-2 w-2 rounded-full bg-[#F4A04A] ring-1 ring-[#111111]"
            />
            <span>Another source disagrees</span>
          </p>
          <p className="font-['Archivo'] text-[12.5px] font-medium leading-[1.5] text-[#111111]/90">
            {disagreement.note}
          </p>
          {disagreement.opposingSource && (
            <p className="mt-1 font-['Archivo'] text-[11px] font-semibold text-[#111111]/65">
              Source: {disagreement.opposingSource}
            </p>
          )}
        </div>
      )}

      {!disagreement && isCheckingDisagreements && (
        <p className="mt-3 font-['Archivo'] text-[11px] font-medium text-[#111111]/55">
          Checking other references…
        </p>
      )}

      {!disagreement && !isCheckingDisagreements && disagreementsError && onRetryDisagreements && (
        <button
          type="button"
          onClick={onRetryDisagreements}
          className="mt-3 font-['Archivo'] text-[11px] font-semibold text-[#111111]/65 underline decoration-[#F4A04A] underline-offset-4 hover:text-[#111111] cursor-pointer"
        >
          Recheck other references
        </button>
      )}
    </aside>
  );
}
