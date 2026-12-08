import type { CSSProperties, ReactNode } from 'react';
import { m, useReducedMotion } from 'motion/react';
import { computeHeadlineCharDelay } from '../../utils/motionMath';

interface HeadlineProps {
  children: ReactNode;
  id?: string;
  className?: string;
  style?: CSSProperties;
  align?: 'left' | 'center';
  sizeClassName?: string;
}

/**
 * Sculptural Fraunces optical-serif display headline with per-letter rising
 * entrance on load and a fine amber hairline rule that sweeps in underneath.
 * Switches off cleanly under `prefers-reduced-motion: reduce`.
 */
export function Headline({
  children,
  id,
  className = '',
  style,
  align = 'left',
  sizeClassName = 'text-5xl sm:text-6xl md:text-7xl',
}: HeadlineProps) {
  const prefersReduced = useReducedMotion();
  const plainText = typeof children === 'string' ? children : null;

  if (!plainText) {
    return (
      <h1
        id={id}
        style={style}
        className={`ds-headline ${sizeClassName} ${className}`.trim()}
      >
        {children}
      </h1>
    );
  }

  const tokens = plainText.split(/(\s+)/);
  let globalCharIdx = 0;

  return (
    <h1
      id={id}
      aria-label={plainText}
      style={style}
      className={`ds-headline ${sizeClassName} ${
        align === 'center' ? 'text-center' : ''
      } ${className}`.trim()}
    >
      <span className="sr-only">{plainText}</span>
      <span
        aria-hidden="true"
        className={`relative inline-block pb-3 ${align === 'center' ? 'mx-auto' : ''}`}
      >
        {tokens.map((token, tokenIdx) => {
          if (/^\s+$/.test(token)) {
            return <span key={`ws-${tokenIdx}`}>{' '}</span>;
          }
          const chars = Array.from(token);
          return (
            <span key={`w-${tokenIdx}`} className="inline-block whitespace-nowrap">
              {chars.map((char, cIdx) => {
                const idx = globalCharIdx;
                globalCharIdx += 1;
                const delay = prefersReduced ? 0 : computeHeadlineCharDelay(idx);
                return (
                  <span
                    key={`c-${tokenIdx}-${cIdx}`}
                    className="inline-block overflow-hidden align-bottom pr-[0.07em] pb-[0.12em] -mr-[0.07em] -mb-[0.12em]"
                  >
                    <m.span
                      className="inline-block"
                      initial={prefersReduced ? false : { y: '108%', opacity: 0 }}
                      animate={{ y: '0%', opacity: 1 }}
                      transition={
                        prefersReduced
                          ? { duration: 0 }
                          : {
                              duration: 0.44,
                              delay,
                              ease: [0.16, 1, 0.3, 1],
                            }
                      }
                    >
                      {char}
                    </m.span>
                  </span>
                );
              })}
            </span>
          );
        })}

        <m.span
          aria-hidden="true"
          initial={prefersReduced ? false : { scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={
            prefersReduced
              ? { duration: 0 }
              : { duration: 0.56, delay: 0.16, ease: [0.16, 1, 0.3, 1] }
          }
          style={{ transformOrigin: 'left center' }}
          className="pointer-events-none absolute bottom-0 left-0 block h-[2px] w-20 bg-[var(--orange)]"
        />
      </span>
    </h1>
  );
}
