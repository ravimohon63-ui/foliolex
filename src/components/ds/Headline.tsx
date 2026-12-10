import type { CSSProperties, ReactNode } from 'react';
import { m } from 'motion/react';
import { SplitText, useMotionOk, MOTION_DURATIONS_S, MOTION_EASE_ARRAY } from '../../motion';

interface HeadlineProps {
  children: ReactNode;
  id?: string;
  className?: string;
  style?: CSSProperties;
  align?: 'left' | 'center';
  sizeClassName?: string;
}

export function Headline({
  children,
  id,
  className = '',
  style,
  align = 'left',
  sizeClassName = 'text-5xl sm:text-6xl md:text-7xl',
}: HeadlineProps) {
  const motionOk = useMotionOk();
  const plainText = typeof children === 'string' ? children : null;

  if (!plainText) {
    return (
      <h1
        id={id}
        tabIndex={-1}
        style={style}
        className={`ds-headline ${sizeClassName} ${className}`.trim()}
      >
        {children}
      </h1>
    );
  }

  return (
    <h1
      id={id}
      tabIndex={-1}
      style={style}
      className={`ds-headline ${sizeClassName} ${
        align === 'center' ? 'text-center' : ''
      } ${className}`.trim()}
    >
      <span className={`relative inline-block pb-3 ${align === 'center' ? 'mx-auto' : ''}`}>
        <SplitText mode="chars" variant="typeset" stagger={0.024}>
          {plainText}
        </SplitText>
        <m.span
          aria-hidden="true"
          initial={motionOk ? { scaleX: 0 } : false}
          animate={{ scaleX: 1 }}
          transition={
            motionOk
              ? { duration: MOTION_DURATIONS_S.d520, delay: 0.16, ease: MOTION_EASE_ARRAY.out }
              : { duration: 0 }
          }
          style={{ transformOrigin: 'left center' }}
          className="pointer-events-none absolute bottom-0 left-0 block h-[2px] w-20 bg-[var(--plate)]"
        />
      </span>
    </h1>
  );
}
