import { useEffect, useRef, useState, type ReactNode } from 'react';
import { HOME_HERO_COPY, HOME_SCENES } from '../design-system/scenes';
import { FolioLogoMark } from './ds/FolioLogoMark';
import { Headline } from './ds/Headline';
import { LineArtHero } from './ds/LineArtHero';
import { PillButton } from './ds/PillButton';
import { SceneVisual } from './ds/SceneVisual';
import { ScrollHint } from './ds/ScrollHint';
import { SearchBar } from './ds/SearchBar';

interface HomePageProps {
  query: string;
  onQueryChange: (nextValue: string) => void;
  onSearch: (searchTerm: string) => void;
  onOpenNotebook: () => void;
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function SceneReveal({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [revealed, setRevealed] = useState(() => prefersReducedMotion());

  useEffect(() => {
    if (revealed) {
      return;
    }
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setRevealed(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setRevealed(true);
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.25 },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [revealed]);

  return (
    <div
      ref={ref}
      style={{
        transition:
          'opacity 480ms cubic-bezier(0.16, 1, 0.3, 1), transform 480ms cubic-bezier(0.16, 1, 0.3, 1)',
      }}
      className={`w-full max-w-2xl mx-auto flex flex-col items-center text-center ${
        revealed ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'
      }`}
    >
      {children}
    </div>
  );
}

export function HomePage({
  query,
  onQueryChange,
  onSearch,
  onOpenNotebook,
}: HomePageProps) {
  const scrollToFirstScene = () => {
    const firstScene = document.getElementById(HOME_SCENES[0].id);
    firstScene?.scrollIntoView({
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    });
  };

  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    });
  };

  return (
    <main className="min-h-screen bg-[#EFE4D0] text-[#111111]">
      {/* Screen 1: Full-Viewport Hero */}
      <section className="min-h-[100svh] flex flex-col justify-between px-6 sm:px-12 py-7 sm:py-9">
        <header className="flex items-center justify-between gap-4">
          <a
            href="/"
            onClick={(event) => {
              event.preventDefault();
              scrollToTop();
            }}
            className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 rounded-md focus-visible:outline-2 focus-visible:outline-[#111111] focus-visible:outline-offset-4"
          >
            <FolioLogoMark size={26} />
            <span
              className="ds-headline text-2xl sm:text-[28px] leading-none tracking-[0.02em]"
              style={{ textShadow: '2px 2px 0px #F4A04A' }}
            >
              {HOME_HERO_COPY.brandName}
            </span>
          </a>

          <PillButton onClick={onOpenNotebook}>Notebook</PillButton>
        </header>

        <div className="w-full max-w-2xl mx-auto flex flex-col items-center text-center my-auto py-8">
          <div className="mb-8 sm:mb-10">
            <LineArtHero />
          </div>

          <Headline className="mb-7 sm:mb-8 text-center text-balance">
            {HOME_HERO_COPY.promptLine}
          </Headline>

          <SearchBar
            size="lg"
            value={query}
            onChange={onQueryChange}
            onSubmit={onSearch}
            placeholder={HOME_HERO_COPY.searchPlaceholder}
            className="w-full max-w-xl"
          />
        </div>

        <div className="flex justify-start">
          <ScrollHint
            label={HOME_HERO_COPY.scrollHint}
            onClick={scrollToFirstScene}
            className="-ml-3"
          />
        </div>
      </section>

      {/* Scroll Scenes: 3 Full-Screen, Mostly Empty Space */}
      {HOME_SCENES.map((scene) => (
        <section
          key={scene.id}
          id={scene.id}
          aria-labelledby={`${scene.id}-heading`}
          className="min-h-[100svh] flex flex-col items-center justify-center px-6 sm:px-12 py-24"
        >
          <SceneReveal>
            <div className="mb-10 sm:mb-12">
              <SceneVisual
                kind={scene.visualKind}
                ariaLabel={scene.ariaLabel}
              />
            </div>

            <h2
              id={`${scene.id}-heading`}
              className="ds-headline text-5xl sm:text-6xl md:text-7xl text-center text-balance"
            >
              {scene.headline}
            </h2>
          </SceneReveal>
        </section>
      ))}
    </main>
  );
}
