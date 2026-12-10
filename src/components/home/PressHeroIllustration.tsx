import { m } from 'motion/react';
import { MOTION_EASE_ARRAY, useMotionOk } from '../../motion';

/**
 * Flat-Riso Letterpress Machine & Travelling Roller Illustration.
 * Strict semantic CSS token colors only (no raw hex literals).
 */
export function PressHeroIllustration({ className = '' }: { className?: string }) {
  const motionOk = useMotionOk();

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none select-none ${className}`.trim()}
    >
      <svg
        viewBox="0 0 360 220"
        fill="none"
        className="w-full h-auto overflow-visible"
      >
        {/* Off-register Plate Amber bed plate shadow */}
        <rect
          x="36"
          y="142"
          width="288"
          height="32"
          rx="2"
          fill="var(--plate)"
          fillOpacity="0.28"
          transform="translate(5 5)"
        />

        {/* Press bed base */}
        <rect
          x="32"
          y="138"
          width="292"
          height="32"
          rx="2"
          fill="var(--tan)"
          stroke="var(--ink)"
          strokeWidth="2"
        />

        {/* Lead type blocks arranged on bed */}
        <g stroke="var(--ink)" strokeWidth="1.5">
          <rect x="58" y="122" width="38" height="16" fill="var(--paper-3)" />
          <rect x="102" y="126" width="54" height="12" fill="var(--plate)" fillOpacity="0.72" />
          <rect x="162" y="120" width="46" height="18" fill="var(--paper-3)" />
          <rect x="214" y="124" width="66" height="14" fill="var(--paper-2)" />
        </g>

        {/* Upright cast press frame arch */}
        <path
          d="M68 138 L68 58 C68 38, 84 26, 108 26 L252 26 C276 26, 292 38, 292 58 L292 138"
          stroke="var(--ink)"
          strokeWidth="2.2"
          strokeLinecap="round"
        />

        {/* Overhead rail */}
        <line
          x1="48"
          y1="62"
          x2="312"
          y2="62"
          stroke="var(--ink)"
          strokeWidth="1.5"
          strokeDasharray="4 4"
          strokeOpacity="0.45"
        />

        {/* Ink fountain funnel + falling droplet */}
        <path
          d="M272 16 L300 16 L292 38 L280 38 Z"
          fill="var(--plate)"
          stroke="var(--ink)"
          strokeWidth="1.8"
        />
        {motionOk ? (
          <m.circle
            cx="286"
            cy="44"
            r="3.2"
            fill="var(--plate)"
            stroke="var(--ink)"
            strokeWidth="1.2"
            initial={{ y: 0, opacity: 0.9 }}
            animate={{ y: [0, 34, 42], opacity: [0.95, 0.9, 0] }}
            transition={{
              duration: 2.2,
              repeat: Infinity,
              ease: MOTION_EASE_ARRAY.press,
              repeatDelay: 0.8,
            }}
          />
        ) : (
          <circle
            cx="286"
            cy="56"
            r="3.2"
            fill="var(--plate)"
            stroke="var(--ink)"
            strokeWidth="1.2"
          />
        )}

        {/* Travelling letterpress cylinder / brayer */}
        <m.g
          initial={false}
          animate={
            motionOk
              ? { x: [0, 128, 0] }
              : { x: 46 }
          }
          transition={
            motionOk
              ? {
                  duration: 6.4,
                  repeat: Infinity,
                  ease: 'easeInOut',
                }
              : undefined
          }
        >
          {/* Off-register amber roller echo */}
          <circle
            cx="108"
            cy="96"
            r="26"
            fill="var(--plate)"
            fillOpacity="0.6"
            transform="translate(4 4)"
          />
          {/* Main inked roller */}
          <circle
            cx="108"
            cy="96"
            r="26"
            fill="var(--paper-3)"
            stroke="var(--ink)"
            strokeWidth="2.2"
          />
          {/* Roller carriage arm */}
          <line
            x1="108"
            y1="62"
            x2="108"
            y2="96"
            stroke="var(--ink)"
            strokeWidth="2"
          />
          <circle cx="108" cy="96" r="8" fill="var(--ink)" />
          <circle cx="108" cy="96" r="3" fill="var(--plate)" />
          {/* Spoke ticks that rotate with travel */}
          <m.g
            animate={motionOk ? { rotate: [0, 360, 0] } : undefined}
            transition={
              motionOk
                ? { duration: 6.4, repeat: Infinity, ease: 'easeInOut' }
                : undefined
            }
            style={{ transformOrigin: '108px 96px' }}
          >
            <line x1="108" y1="74" x2="108" y2="82" stroke="var(--ink)" strokeWidth="1.5" />
            <line x1="108" y1="110" x2="108" y2="118" stroke="var(--ink)" strokeWidth="1.5" />
            <line x1="86" y1="96" x2="94" y2="96" stroke="var(--ink)" strokeWidth="1.5" />
            <line x1="122" y1="96" x2="130" y2="96" stroke="var(--ink)" strokeWidth="1.5" />
          </m.g>
        </m.g>

        {/* Printed sheet emerging on left */}
        <path
          d="M16 172 L94 172 L86 202 L8 202 Z"
          fill="var(--paper-3)"
          stroke="var(--ink)"
          strokeWidth="1.8"
        />
        <line x1="24" y1="183" x2="74" y2="183" stroke="var(--ink)" strokeWidth="1.5" />
        <line x1="20" y1="191" x2="62" y2="191" stroke="var(--plate)" strokeWidth="2" />

        {/* Registration crosshairs */}
        <g stroke="var(--ink-3)" strokeWidth="1">
          <circle cx="334" cy="36" r="6" />
          <line x1="324" y1="36" x2="344" y2="36" />
          <line x1="334" y1="26" x2="334" y2="46" />
          <circle cx="24" cy="40" r="5" />
          <line x1="16" y1="40" x2="32" y2="40" />
          <line x1="24" y1="32" x2="24" y2="48" />
        </g>
      </svg>
    </div>
  );
}
