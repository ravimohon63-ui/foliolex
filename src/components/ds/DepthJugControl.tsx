import { useEffect, useId, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import {
  animate,
  m,
  useMotionValue,
  useSpring,
  useTransform,
  useVelocity,
} from 'motion/react';
import { MOTION_SPRINGS, useMotionOk } from '../../motion';
import {
  DEPTH_LEVELS,
  getDepthFillRatio,
  type DepthLevel,
} from '../../utils/depthRewrite';

interface DepthJugControlProps {
  depth: DepthLevel;
  onSelectDepth: (nextDepth: DepthLevel) => void;
  isRewriting: boolean;
  disabled?: boolean;
  statusMessage?: string | null;
  showRetry?: boolean;
  onRetry?: () => void;
  variant?: 'spine' | 'floating' | 'inline' | 'hero' | 'mini';
  showingSourceWording?: boolean;
  onToggleSourceWording?: () => void;
  onHoldSourceWording?: (holding: boolean) => void;
  diffCount?: number;
}

const CAVITY_TOP_Y = 26;
const CAVITY_BOTTOM_Y = 104;
const CAVITY_HEIGHT = CAVITY_BOTTOM_Y - CAVITY_TOP_Y;

const NEXT_CYCLE: Record<DepthLevel, DepthLevel> = {
  simple: 'standard',
  standard: 'expert',
  expert: 'simple',
};

function levelFromRatio(ratio: number): DepthLevel {
  if (ratio >= 0.7) return 'expert';
  if (ratio <= 0.32) return 'simple';
  return 'standard';
}

const BUBBLE_SEEDS = [
  { cx: 34, delay: 0, dur: 1.35, r: 1.8 },
  { cx: 42, delay: 0.25, dur: 1.15, r: 2.2 },
  { cx: 50, delay: 0.5, dur: 1.45, r: 1.6 },
  { cx: 38, delay: 0.72, dur: 1.25, r: 2.0 },
  { cx: 47, delay: 0.95, dur: 1.38, r: 1.7 },
  { cx: 44, delay: 1.12, dur: 1.2, r: 2.1 },
] as const;

export function DepthJugControl({
  depth,
  onSelectDepth,
  isRewriting,
  disabled = false,
  statusMessage,
  showRetry = false,
  onRetry,
  variant = 'spine',
  showingSourceWording = false,
  onToggleSourceWording,
  onHoldSourceWording,
  diffCount = 0,
}: DepthJugControlProps) {
  const rawId = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const clipId = `jug-cavity-${rawId}`;
  const grainId = `jug-grain-${rawId}`;

  const motionOk = useMotionOk();
  const [simmerPaused, setSimmerPaused] = useState(false);
  const [miniOpen, setMiniOpen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const holdTimerRef = useRef<number | null>(null);
  const didHoldRef = useRef(false);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const prevRatioRef = useRef<number>(getDepthFillRatio(depth));

  const activeDepth: DepthLevel = showingSourceWording ? 'standard' : depth;
  const targetRatio = getDepthFillRatio(activeDepth);

  // Motion values for smooth interruptible pour physics
  const ratioMv = useMotionValue(targetRatio);
  const levelSpring = useSpring(ratioMv, MOTION_SPRINGS.pour);
  const levelVelocity = useVelocity(levelSpring);

  // Convert fill ratio [0..1] to cavity translateY [bottom..top]
  const surfaceY = useTransform(
    levelSpring,
    (r) => CAVITY_BOTTOM_Y - CAVITY_HEIGHT * Math.max(0.08, Math.min(0.96, r)),
  );
  // Wave swell amplitude increases cleanly during fast pours, rests at 1
  const waveScaleY = useTransform(levelVelocity, (v) => {
    const abs = Math.min(2.4, Math.abs(v) * 0.75);
    return 1 + abs;
  });

  const tiltMv = useMotionValue(0);

  useEffect(() => {
    const prev = prevRatioRef.current;
    prevRatioRef.current = targetRatio;
    ratioMv.set(targetRatio);

    if (!motionOk) {
      tiltMv.set(0);
      return;
    }

    const delta = targetRatio - prev;
    if (Math.abs(delta) > 0.05) {
      const peakTilt = delta > 0 ? 6 : -6;
      const controls = animate(tiltMv, [0, peakTilt, 0], {
        duration: 0.56,
        times: [0, 0.35, 1],
        ease: [0.16, 1, 0.3, 1],
      });
      return () => controls.stop();
    }
    return undefined;
  }, [targetRatio, motionOk, ratioMv, tiltMv]);

  const isLocked = isRewriting || disabled;
  const displayMessage = statusMessage || (isRewriting ? 'Pouring full edition…' : null);
  const shouldSimmer = isRewriting && motionOk && !simmerPaused;

  const commitDepth = (next: DepthLevel) => {
    if (isLocked || next === depth) return;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(8);
      } catch {
        // Ignore blocked vibrate
      }
    }
    onSelectDepth(next);
  };

  const handleSvgPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (isLocked || e.button !== 0) return;
    const svg = svgRef.current;
    if (!svg) return;
    svg.setPointerCapture(e.pointerId);
    const startY = e.clientY;
    let moved = false;
    setIsDragging(true);

    const rect = svg.getBoundingClientRect();
    const updateFromClientY = (clientY: number) => {
      const rel = 1 - (clientY - rect.top) / Math.max(rect.height, 1);
      const clamped = Math.max(0.1, Math.min(0.92, rel));
      ratioMv.set(clamped);
      return clamped;
    };

    const onMove = (ev: PointerEvent) => {
      if (Math.abs(ev.clientY - startY) > 6) {
        moved = true;
      }
      if (moved) {
        updateFromClientY(ev.clientY);
      }
    };

    const onUp = (ev: PointerEvent) => {
      svg.removeEventListener('pointermove', onMove);
      svg.removeEventListener('pointerup', onUp);
      svg.removeEventListener('pointercancel', onUp);
      setIsDragging(false);

      if (moved) {
        const finalRatio = updateFromClientY(ev.clientY);
        const snapped = levelFromRatio(finalRatio);
        ratioMv.set(getDepthFillRatio(snapped));
        if (snapped !== depth) {
          commitDepth(snapped);
        }
      } else {
        commitDepth(NEXT_CYCLE[depth]);
      }
    };

    svg.addEventListener('pointermove', onMove);
    svg.addEventListener('pointerup', onUp);
    svg.addEventListener('pointercancel', onUp);
  };

  const handleRadioKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (isLocked) return;
    const order: DepthLevel[] = ['simple', 'standard', 'expert'];
    const idx = order.indexOf(activeDepth);
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
      e.preventDefault();
      commitDepth(order[Math.min(order.length - 1, idx + 1)]);
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
      e.preventDefault();
      commitDepth(order[Math.max(0, idx - 1)]);
    } else if (e.key === 'Home') {
      e.preventDefault();
      commitDepth('simple');
    } else if (e.key === 'End') {
      e.preventDefault();
      commitDepth('expert');
    }
  };

  const svgWidth = variant === 'hero' ? 148 : 96;
  const svgHeight = variant === 'hero' ? 216 : 140;

  // Compact Floating Mini-Jug FAB on narrow screens or focus mode
  if (variant === 'mini') {
    return (
      <div
        className="no-print fixed z-[var(--z-sheet)]"
        style={{
          bottom: 'calc(1rem + env(safe-area-inset-bottom, 0px))',
          left: 'calc(1rem + env(safe-area-inset-left, 0px))',
        }}
      >
        {miniOpen && (
          <div
            role="dialog"
            aria-label="Choose reading depth"
            className="ds-card-riso mb-3 w-[236px] p-3.5"
          >
            <div className="mb-2 flex items-center justify-between border-b border-[var(--rule)] pb-1.5">
              <span className="ds-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--ink-3)]">
                Reading depth
              </span>
              <button
                type="button"
                onClick={() => setMiniOpen(false)}
                className="ds-mono text-[11px] font-semibold text-[var(--ink-2)] hover:text-[var(--ink)] px-1"
              >
                Close
              </button>
            </div>
            <div role="radiogroup" aria-label="Reading depth" className="space-y-1.5">
              {DEPTH_LEVELS.map((option) => {
                const isActive = activeDepth === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="radio"
                    aria-checked={isActive}
                    disabled={isLocked}
                    onClick={() => {
                      commitDepth(option.id);
                      setMiniOpen(false);
                    }}
                    className={`flex w-full items-center justify-between px-2.5 py-2 text-left ds-mono text-[11px] uppercase tracking-[0.08em] border-[1.5px] transition-colors cursor-pointer ${
                      isActive
                        ? 'border-[var(--ink)] bg-[var(--plate)] text-[var(--on-plate)] font-bold'
                        : 'border-[var(--rule)] bg-[var(--paper-3)] text-[var(--ink)] hover:border-[var(--ink)]'
                    }`}
                  >
                    <span>{option.label}</span>
                    <span>{Math.round(option.fillRatio * 100)}%</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={() => setMiniOpen((v) => !v)}
          aria-expanded={miniOpen}
          aria-label={`Reading depth: ${activeDepth}. Open depth selector`}
          className="ds-pill-button !h-14 !w-14 !p-0 flex items-center justify-center"
        >
          <svg width="28" height="36" viewBox="0 0 96 140" fill="none" aria-hidden="true">
            <path
              d="M36 22 C39 26, 38 30, 34 34 C25 43, 22 61, 23.5 82 C24.5 96, 29 107, 34 114 L63 114 C68 107, 72.5 94, 72.5 76 C72.5 56, 66 43, 59 34 C56 30, 56 26, 61 21 C52 19, 43 19, 36 22 Z"
              fill="var(--tan)"
              stroke="var(--ink)"
              strokeWidth="4"
            />
            <rect
              x="24"
              y={114 - 72 * targetRatio}
              width="48"
              height={72 * targetRatio}
              fill="var(--plate)"
              opacity="0.92"
            />
          </svg>
        </button>
      </div>
    );
  }

  const wrapperClass =
    variant === 'floating'
      ? 'mx-auto mt-2 max-w-3xl px-6 lg:fixed lg:bottom-8 lg:left-9 lg:z-20 lg:m-0 lg:max-w-none lg:px-0'
      : variant === 'inline' || variant === 'hero'
        ? 'inline-block'
        : 'w-full';

  return (
    <div aria-label="Article reading depth" className={`no-print ${wrapperClass}`}>
      <div
        role="radiogroup"
        aria-label="Reading depth"
        aria-busy={isRewriting}
        onKeyDown={handleRadioKeyDown}
        className={`flex items-center gap-3 select-none transition-opacity duration-200 ${
          isLocked ? 'opacity-90' : 'opacity-100'
        }`}
      >
        <m.svg
          ref={svgRef}
          width={svgWidth}
          height={svgHeight}
          viewBox="0 0 96 140"
          fill="none"
          aria-hidden="true"
          onPointerDown={handleSvgPointerDown}
          style={{
            rotate: motionOk ? tiltMv : 0,
            transformOrigin: '48px 72px',
            touchAction: 'none',
          }}
          className={`shrink-0 overflow-visible ${
            isLocked ? 'cursor-wait' : isDragging ? 'cursor-grabbing' : 'cursor-grab'
          }`}
        >
          <defs>
            <clipPath id={clipId}>
              <path d="M36 26 C29 34, 25 50, 26 73 C27 89, 31 99, 35 104 L62 104 C66 99, 70 86, 70 69 C70 49, 64 35, 58 26 Z" />
            </clipPath>
            <filter
              id={grainId}
              x="-8%"
              y="-8%"
              width="116%"
              height="116%"
              colorInterpolationFilters="sRGB"
            >
              <feTurbulence
                type="fractalNoise"
                baseFrequency="0.72"
                numOctaves="2"
                seed="17"
                result="noise"
              />
              <feColorMatrix
                type="matrix"
                values="0 0 0 0 0.08  0 0 0 0 0.07  0 0 0 0 0.05  0 0 0 0.16 0"
                in="noise"
                result="grain"
              />
              <feComposite operator="atop" in="grain" in2="SourceGraphic" />
            </filter>
          </defs>

          {/* Misregistered offset plate behind vessel */}
          <path
            d="M36 20 C39 24, 38 29, 34 33 C25 42, 22 60, 23.5 81 C24.5 95, 29 106, 34 113 L63 113 C68 106, 72.5 93, 72.5 75 C72.5 55, 66 42, 59 33 C56 29, 56 24, 61 19 C52 17, 43 17, 36 20 Z"
            fill="var(--plate)"
            transform="translate(3, 3)"
          />

          {/* Vessel body with tan clay + subtle local grain */}
          <path
            d="M36 20 C39 24, 38 29, 34 33 C25 42, 22 60, 23.5 81 C24.5 95, 29 106, 34 113 L63 113 C68 106, 72.5 93, 72.5 75 C72.5 55, 66 42, 59 33 C56 29, 56 24, 61 19 C52 17, 43 17, 36 20 Z"
            fill="var(--tan)"
            filter={`url(#${grainId})`}
          />

          {/* Liquid cavity with double wave layers + simmering bubbles */}
          <g clipPath={`url(#${clipId})`}>
            <m.g style={{ y: motionOk ? surfaceY : CAVITY_BOTTOM_Y - CAVITY_HEIGHT * targetRatio }}>
              {/* Secondary deeper swell */}
              <m.g
                style={{ scaleY: motionOk ? waveScaleY : 1, transformOrigin: '48px 0px' }}
                className={motionOk ? 'ds-jug-wave' : undefined}
              >
                <path
                  d="M-12 2 C-2 -1.5, 8 3.2, 18 1.5 C28 -0.2, 38 3.2, 48 1.5 C58 -0.2, 68 3.2, 78 1.5 C88 -0.2, 98 3.2, 108 1.5 L108 104 L-12 104 Z"
                  fill="var(--plate-ink)"
                  fillOpacity="0.28"
                />
                {/* Primary plate liquid */}
                <path
                  d="M0 0 C10 -3, 20 3, 30 0 C40 -3, 50 3, 60 0 C70 -3, 80 3, 90 0 C100 -3, 110 3, 120 0 L120 104 L0 104 Z"
                  fill="var(--plate)"
                />
                {/* Foam ink rim */}
                <path
                  d="M0 0.8 C10 -2.2, 20 3.2, 30 0.8 C40 -2.2, 50 3.2, 60 0.8 C70 -2.2, 80 3.2, 90 0.8"
                  stroke="var(--ink)"
                  strokeOpacity="0.65"
                  strokeWidth="1.25"
                />
              </m.g>
            </m.g>

            {/* Simmer bubbles while AI works */}
            {shouldSimmer &&
              BUBBLE_SEEDS.map((b, i) => (
                <m.circle
                  key={i}
                  cx={b.cx}
                  cy={102}
                  r={b.r}
                  fill="var(--paper-3)"
                  fillOpacity="0.85"
                  initial={{ y: 0, opacity: 0 }}
                  animate={{ y: -56, opacity: [0, 0.9, 0] }}
                  transition={{
                    duration: b.dur,
                    delay: b.delay,
                    repeat: Infinity,
                    ease: 'linear',
                  }}
                />
              ))}
          </g>

          {/* Jug ear handle */}
          <path
            d="M34 38 C19 38, 12 50, 14 63 C16 74, 22 78, 26 78"
            stroke="var(--ink)"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M30 44 C21 46, 17 53, 19 61 C20 67, 24 70, 26.5 71"
            stroke="var(--ink)"
            strokeWidth="1.25"
            strokeLinecap="round"
          />

          {/* Crisp 2px outer ink vessel contour */}
          <path
            d="M36 18.5 C44 16, 54 16.5, 62 19.5 C59.5 23.5, 57 27, 58 31.5 C65 40.5, 72 55, 71.5 74.5 C71 93, 67 106, 62 114 C53 116.5, 43 116.5, 34 114 C29.5 106, 24.5 93, 23.5 75.5 C22.5 56, 26.5 41.5, 34 32.5 C36 28, 35.5 23, 34 19.5 Z"
            stroke="var(--ink)"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Three engraved detent ticks + click targets */}
          <path
            d="M62 34 L77 34 M68 65 L79 65 M64 95 L77 95"
            stroke="var(--ink)"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <rect
            x="22"
            y="22"
            width="54"
            height="28"
            fill="transparent"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => commitDepth('expert')}
          />
          <rect
            x="22"
            y="50"
            width="54"
            height="30"
            fill="transparent"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => commitDepth('standard')}
          />
          <rect
            x="22"
            y="80"
            width="54"
            height="36"
            fill="transparent"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => commitDepth('simple')}
          />
        </m.svg>

        {/* Mono detent radio buttons aligned cleanly beside engraved ticks */}
        <div
          className={`flex flex-col justify-between ${
            variant === 'hero' ? 'h-[120px]' : 'h-[82px]'
          }`}
        >
          {DEPTH_LEVELS.map((option) => {
            const isActive = activeDepth === option.id;
            return (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={isActive}
                disabled={isLocked}
                aria-disabled={isLocked}
                onClick={() => commitDepth(option.id)}
                title={option.description}
                className={`group flex min-h-[24px] items-center gap-2 text-left ds-mono uppercase tracking-[0.1em] transition-colors ${
                  variant === 'hero' ? 'text-[12px]' : 'text-[10.5px]'
                } ${isLocked ? 'cursor-wait' : 'cursor-pointer'} ${
                  isActive
                    ? 'font-bold text-[var(--ink)]'
                    : 'font-medium text-[var(--ink-3)] hover:text-[var(--ink)]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`inline-block h-2 w-2 border border-[var(--ink)] transition-transform ${
                    isActive
                      ? 'scale-100 bg-[var(--plate)]'
                      : 'scale-75 bg-transparent group-hover:bg-[var(--tan)]'
                  }`}
                />
                <span>{option.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Original / Source wording hold-peek or click latch */}
      {depth !== 'standard' && onToggleSourceWording && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onPointerDown={() => {
              if (!onHoldSourceWording) return;
              didHoldRef.current = false;
              holdTimerRef.current = window.setTimeout(() => {
                didHoldRef.current = true;
                onHoldSourceWording(true);
              }, 160);
            }}
            onPointerUp={() => {
              if (holdTimerRef.current) {
                window.clearTimeout(holdTimerRef.current);
                holdTimerRef.current = null;
              }
              if (didHoldRef.current) {
                onHoldSourceWording?.(false);
              }
            }}
            onPointerLeave={() => {
              if (holdTimerRef.current) {
                window.clearTimeout(holdTimerRef.current);
                holdTimerRef.current = null;
              }
              if (didHoldRef.current) {
                onHoldSourceWording?.(false);
                didHoldRef.current = false;
              }
            }}
            onClick={() => {
              if (didHoldRef.current) {
                didHoldRef.current = false;
                return;
              }
              onToggleSourceWording();
            }}
            aria-pressed={showingSourceWording}
            data-active={showingSourceWording ? 'true' : undefined}
            title="Click to toggle, or hold S / button to peek at original Wikipedia wording"
            className="ds-pill-sm ds-mono text-[10.5px]"
          >
            {showingSourceWording ? 'Show rewrite' : 'Source wording (S)'}
          </button>
          {diffCount > 0 && (
            <span className="ds-mono text-[10px] font-semibold text-[var(--sage)]">
              {diffCount} marks
            </span>
          )}
        </div>
      )}

      {displayMessage && (
        <div className="mt-2.5 flex items-center gap-2">
          <p
            aria-live="polite"
            className="ds-mono text-[10.5px] leading-tight text-[var(--ink-2)]"
          >
            {displayMessage}
          </p>
          {isRewriting && motionOk && (
            <button
              type="button"
              onClick={() => setSimmerPaused((v) => !v)}
              aria-label={simmerPaused ? 'Resume simmer animation' : 'Pause simmer animation'}
              className="inline-flex h-6 w-6 items-center justify-center border border-[var(--rule)] bg-[var(--paper-2)] text-[var(--ink-2)] hover:border-[var(--ink)] hover:text-[var(--ink)] cursor-pointer"
            >
              {simmerPaused ? (
                <Play className="h-3 w-3" aria-hidden="true" strokeWidth={1.75} />
              ) : (
                <Pause className="h-3 w-3" aria-hidden="true" strokeWidth={1.75} />
              )}
            </button>
          )}
        </div>
      )}

      {showRetry && onRetry && !isRewriting && (
        <button
          type="button"
          onClick={onRetry}
          className="ds-pill-sm mt-2"
        >
          Retry
        </button>
      )}
    </div>
  );
}
