import { useId } from 'react';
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
}

const CAVITY_TOP_Y = 18;
const CAVITY_BOTTOM_Y = 58;
const CAVITY_HEIGHT = CAVITY_BOTTOM_Y - CAVITY_TOP_Y;

export function DepthJugControl({
  depth,
  onSelectDepth,
  isRewriting,
  disabled = false,
  statusMessage,
  showRetry = false,
  onRetry,
}: DepthJugControlProps) {
  const rawId = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const clipId = `jug-cavity-${rawId}`;
  const grainId = `jug-grain-${rawId}`;

  const fillRatio = getDepthFillRatio(depth);
  const surfaceY = CAVITY_BOTTOM_Y - CAVITY_HEIGHT * fillRatio;

  const isLocked = isRewriting || disabled;
  const displayMessage = statusMessage || (isRewriting ? 'Adjusting depth…' : null);

  return (
    <aside
      aria-label="Article reading depth"
      className="mx-auto mt-2 max-w-3xl px-6 lg:fixed lg:bottom-8 lg:left-9 lg:z-20 lg:m-0 lg:max-w-none lg:px-0"
    >
      <div
        role="radiogroup"
        aria-label="Reading depth"
        aria-busy={isRewriting}
        className={`flex items-start gap-2 select-none transition-opacity duration-200 ${
          isLocked ? 'opacity-80' : 'opacity-100'
        }`}
      >
        {/* Small hand-inked earthenware jug vessel */}
        <svg
          width="50"
          height="66"
          viewBox="0 0 52 66"
          fill="none"
          aria-hidden="true"
          className="shrink-0 overflow-visible"
        >
          <defs>
            <clipPath id={clipId}>
              <path d="M21 18 C17 22, 15 30, 15.5 41 C16 49, 18.5 55, 20.5 58 L35 58 C37.5 55, 39.5 48, 39.5 39 C39.5 29, 36.5 22, 33 18 Z" />
            </clipPath>
            <filter
              id={grainId}
              x="-10%"
              y="-10%"
              width="120%"
              height="120%"
              colorInterpolationFilters="sRGB"
            >
              <feTurbulence
                type="fractalNoise"
                baseFrequency="0.82"
                numOctaves="2"
                seed="19"
                result="noise"
              />
              <feColorMatrix
                type="matrix"
                values="0 0 0 0 0.067  0 0 0 0 0.067  0 0 0 0 0.067  0 0 0 0.18 0"
                in="noise"
                result="grain"
              />
              <feComposite operator="atop" in="grain" in2="SourceGraphic" />
            </filter>
          </defs>

          {/* Subtle misregistered tan clay body shadow */}
          <path
            d="M21 12 C23 14, 22 17, 20 19 C15 24, 14 33, 15 43 C15.5 50, 18 56, 20 59 L35.5 59 C38 56, 40 49, 40 39 C40 29, 37 23, 33.5 18 C32 16, 32 13, 35 11 C30 10, 25 10, 21 12 Z"
            fill="#D9CBB0"
            fillOpacity="0.65"
            transform="translate(-1.8, 1.8)"
            filter={`url(#${grainId})`}
          />

          {/* Clipped animated orange liquid inside the jug */}
          <g clipPath={`url(#${clipId})`}>
            <g
              style={{
                transform: `translateY(${surfaceY.toFixed(2)}px)`,
                transition: 'transform 560ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            >
              <g className={isRewriting ? 'ds-jug-wave-active' : 'ds-jug-wave'}>
                <path
                  d="M0 0 C6 -2.2, 12 2.2, 18 0 C24 -2.2, 30 2.2, 36 0 C42 -2.2, 48 2.2, 54 0 C60 -2.2, 66 2.2, 72 0 L72 52 L0 52 Z"
                  fill="#F4A04A"
                />
                <path
                  d="M0 1 C6 -1.2, 12 2.8, 18 1 C24 -1.2, 30 2.8, 36 1 C42 -1.2, 48 2.8, 54 1 C60 -1.2, 66 2.8, 72 1"
                  stroke="#111111"
                  strokeOpacity="0.45"
                  strokeWidth="0.9"
                />
              </g>
            </g>
          </g>

          {/* Direct vessel tier hit zones */}
          <path
            d="M14 17 H42 V29 H14 Z"
            fill="transparent"
            className={isLocked ? 'pointer-events-none cursor-wait' : 'cursor-pointer'}
            onClick={() => !isLocked && onSelectDepth('expert')}
          />
          <path
            d="M14 29 H42 V44 H14 Z"
            fill="transparent"
            className={isLocked ? 'pointer-events-none cursor-wait' : 'cursor-pointer'}
            onClick={() => !isLocked && onSelectDepth('standard')}
          />
          <path
            d="M14 44 H42 V60 H14 Z"
            fill="transparent"
            className={isLocked ? 'pointer-events-none cursor-wait' : 'cursor-pointer'}
            onClick={() => !isLocked && onSelectDepth('simple')}
          />

          {/* Hand-inked jug contour */}
          <path
            d="M19 20 C11 20, 7 26, 8 33 C9 38, 13 40, 15 40"
            stroke="#111111"
            strokeWidth="1.45"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M17 23 C12 24, 10 28, 11 32 C11.5 35, 14 36.5, 15.5 37"
            stroke="#111111"
            strokeWidth="1.05"
            strokeLinecap="round"
          />

          <path
            d="M20 10.5 C24.5 9.2, 31 9.5, 36 11.2 C34.5 13.5, 33 15.5, 33.5 17.8 C37.5 22.5, 40.2 30, 40 39.5 C39.8 49, 37.8 55.5, 35.5 59 C30 60.2, 24.5 60.2, 20 59 C17.8 55.5, 15.5 49, 15 40 C14.5 30.5, 16.5 23, 20.5 18.2 C21.5 16, 21 13, 20 10.5 Z"
            stroke="#111111"
            strokeWidth="1.45"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M20.5 10.8 C24.5 12.2, 30 12.2, 35.2 11.2"
            stroke="#111111"
            strokeWidth="1.05"
            strokeLinecap="round"
          />

          {/* Measure ticks aligned directly to Expert (y=22), Standard (y=38), Simple (y=52.4) */}
          <path
            d="M35.5 22 L42 22 M37.8 38 L43 38 M35.8 52.4 L42 52.4"
            stroke="#111111"
            strokeWidth="1.15"
            strokeLinecap="round"
          />
        </svg>

        {/* Three depth level labels aligned to the jug ticks */}
        <div className="mt-[15px] flex h-[43px] flex-col justify-between">
          {DEPTH_LEVELS.map((option) => {
            const isActive = depth === option.id;
            return (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={isActive}
                disabled={isLocked}
                aria-disabled={isLocked}
                onClick={() => !isLocked && onSelectDepth(option.id)}
                title={option.description}
                className={`group flex items-center gap-1.5 text-left font-['Archivo'] text-[11px] leading-none tracking-[-0.01em] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111] ${
                  isLocked ? 'cursor-wait' : 'cursor-pointer'
                } ${
                  isActive
                    ? 'font-bold text-[#111111]'
                    : 'font-semibold text-[#111111]/55 hover:text-[#111111]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`inline-block h-1.5 w-1.5 rounded-full transition-transform duration-200 ${
                    isActive
                      ? 'scale-100 bg-[#F4A04A] ring-1 ring-[#111111]'
                      : 'scale-75 bg-transparent group-hover:bg-[#111111]/30'
                  }`}
                />
                <span>{option.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {displayMessage && (
        <p
          aria-live="polite"
          className="mt-1.5 max-w-[168px] font-['Archivo'] text-[10.5px] font-semibold leading-tight text-[#111111]/75"
        >
          {displayMessage}
        </p>
      )}

      {showRetry && onRetry && !isRewriting && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-2 inline-flex items-center rounded-full border-2 border-[#111111] bg-[#EFE4D0] px-3 py-1 font-['Archivo'] text-[11px] font-semibold text-[#111111] shadow-[2px_2px_0px_#F4A04A] transition-transform hover:-translate-x-[1px] hover:-translate-y-[1px] active:translate-x-[1px] active:translate-y-[1px] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#111111]"
        >
          Retry
        </button>
      )}
    </aside>
  );
}
