import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ElementType,
} from 'react';
import { m } from 'motion/react';
import { computeHeadlineCharDelay } from '../utils/motionMath';
import { useMotionOk } from './hooks';
import { MOTION_DURATIONS_S, MOTION_EASE_ARRAY } from './tokens';

interface SplitTextProps {
  children: string;
  as?: ElementType;
  mode?: 'chars' | 'words' | 'lines';
  variant?: 'rise' | 'typeset';
  stagger?: number;
  mask?: boolean;
  delay?: number;
  className?: string;
  style?: CSSProperties;
  id?: string;
  tabIndex?: number;
}

export function SplitText({
  children,
  as: Component = 'span',
  mode = 'chars',
  variant = 'rise',
  stagger = 0.024,
  mask = true,
  delay = 0,
  className = '',
  style,
  id,
  tabIndex,
}: SplitTextProps) {
  const motionOk = useMotionOk();
  const containerRef = useRef<HTMLElement | null>(null);
  const [lineGroups, setLineGroups] = useState<string[][] | null>(null);

  // Compute wrapped lines for mode === 'lines' and debounce recompute on resize
  useLayoutEffect(() => {
    if (mode !== 'lines' || !motionOk) {
      setLineGroups(null);
      return;
    }
    const el = containerRef.current;
    if (!el) return;

    const measure = () => {
      const wordEls = Array.from(el.querySelectorAll<HTMLElement>('[data-split-word]'));
      if (wordEls.length === 0) return;
      const lines: string[][] = [];
      let currentTop = -Infinity;
      for (const w of wordEls) {
        const top = Math.round(w.offsetTop);
        const text = w.dataset.splitWord || '';
        if (Math.abs(top - currentTop) > 4 || lines.length === 0) {
          currentTop = top;
          lines.push([text]);
        } else {
          lines[lines.length - 1].push(text);
        }
      }
      setLineGroups(lines);
    };

    measure();
    let timer: number | undefined;
    const observer =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            window.clearTimeout(timer);
            timer = window.setTimeout(measure, 120);
          })
        : null;
    observer?.observe(el);

    return () => {
      window.clearTimeout(timer);
      observer?.disconnect();
    };
  }, [children, mode, motionOk]);

  // Clear line groups if children change while not measuring
  useEffect(() => {
    if (mode !== 'lines') setLineGroups(null);
  }, [mode, children]);

  if (!motionOk) {
    return (
      <Component
        id={id}
        tabIndex={tabIndex}
        aria-label={children}
        className={className}
        style={style}
      >
        {children}
      </Component>
    );
  }

  if (mode === 'lines') {
    const words = children.split(/\s+/).filter(Boolean);
    return (
      <Component
        ref={containerRef}
        id={id}
        tabIndex={tabIndex}
        aria-label={children}
        className={className}
        style={style}
      >
        <span className="sr-only">{children}</span>
        {lineGroups ? (
          <span aria-hidden="true" className="block">
            {lineGroups.map((group, lineIdx) => (
              <span
                key={`line-${lineIdx}`}
                className={mask ? 'block overflow-hidden' : 'block'}
              >
                <m.span
                  className="block"
                  initial={{ y: '105%', opacity: 0 }}
                  animate={{ y: '0%', opacity: 1 }}
                  transition={{
                    duration: MOTION_DURATIONS_S.d520,
                    delay: delay + lineIdx * Math.max(0.05, stagger * 2),
                    ease: MOTION_EASE_ARRAY.out,
                  }}
                >
                  {group.join(' ')}
                </m.span>
              </span>
            ))}
          </span>
        ) : (
          <span aria-hidden="true">
            {words.map((word, idx) => (
              <span key={`${word}-${idx}`} data-split-word={word} className="inline-block mr-[0.25em]">
                {word}
              </span>
            ))}
          </span>
        )}
      </Component>
    );
  }

  const tokens = children.split(/(\s+)/);

  if (mode === 'words') {
    let wordCounter = 0;
    return (
      <Component
        id={id}
        tabIndex={tabIndex}
        aria-label={children}
        className={className}
        style={style}
      >
        <span className="sr-only">{children}</span>
        <span aria-hidden="true">
          {tokens.map((token, tIdx) => {
            if (/^\s+$/.test(token)) return <span key={`ws-${tIdx}`}>{' '}</span>;
            const currentWord = wordCounter++;
            return (
              <span
                key={`word-${tIdx}`}
                className={
                  mask
                    ? 'inline-block overflow-hidden align-bottom pb-[0.08em] -mb-[0.08em]'
                    : 'inline-block align-bottom'
                }
              >
                <m.span
                  className="inline-block"
                  initial={{ y: '105%', opacity: 0 }}
                  animate={{ y: '0%', opacity: 1 }}
                  transition={{
                    duration: MOTION_DURATIONS_S.d320,
                    delay: delay + currentWord * stagger,
                    ease: MOTION_EASE_ARRAY.out,
                  }}
                >
                  {token}
                </m.span>
              </span>
            );
          })}
        </span>
      </Component>
    );
  }

  // mode === 'chars'
  let charCounter = 0;
  return (
    <Component
      id={id}
      tabIndex={tabIndex}
      aria-label={children}
      className={className}
      style={style}
    >
      <span className="sr-only">{children}</span>
      <span aria-hidden="true">
        {tokens.map((token, tIdx) => {
          if (/^\s+$/.test(token)) return <span key={`ws-${tIdx}`}>{' '}</span>;
          const chars = Array.from(token);
          return (
            <span key={`w-${tIdx}`} className="inline-block whitespace-nowrap">
              {chars.map((char, cIdx) => {
                const idx = charCounter++;
                const charDelay = delay + computeHeadlineCharDelay(idx, stagger, 0.48);
                const jitterY = variant === 'typeset' ? (idx % 2 === 0 ? -1 : 1) : 0;
                return (
                  <span
                    key={`c-${tIdx}-${cIdx}`}
                    className={
                      mask
                        ? 'inline-block overflow-hidden align-bottom pr-[0.06em] pb-[0.1em] -mr-[0.06em] -mb-[0.1em]'
                        : 'inline-block align-bottom'
                    }
                  >
                    <m.span
                      className="inline-block"
                      initial={{ y: `calc(108% + ${jitterY}px)`, opacity: 0 }}
                      animate={{ y: '0%', opacity: 1 }}
                      transition={{
                        duration: variant === 'typeset' ? MOTION_DURATIONS_S.d320 : 0.44,
                        delay: charDelay,
                        ease: variant === 'typeset' ? MOTION_EASE_ARRAY.press : MOTION_EASE_ARRAY.out,
                      }}
                    >
                      {char}
                    </m.span>
                  </span>
                );
              })}
            </span>
          );
        })}
      </span>
    </Component>
  );
}
