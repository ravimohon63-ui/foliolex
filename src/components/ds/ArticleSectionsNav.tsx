import { useEffect, useId, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { ArticleSection } from '../../utils/articleSections';

interface ArticleSectionsNavProps {
  sections: readonly ArticleSection[];
  onSelectSection: (sectionId: string) => void;
}

export function ArticleSectionsNav({
  sections,
  onSelectSection,
}: ArticleSectionsNavProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const menuId = useId();

  const numberedSections = sections.filter(
    (section): section is ArticleSection & { numberLabel: string; title: string } =>
      Boolean(section.numberLabel && section.title),
  );

  // Close when article sections reset or user clicks outside / presses Escape
  useEffect(() => {
    setIsOpen(false);
  }, [sections]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (target && containerRef.current?.contains(target)) {
        return;
      }
      setIsOpen(false);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  if (numberedSections.length === 0) {
    return null;
  }

  return (
    <div ref={containerRef} className="relative mt-6 inline-flex flex-col items-center">
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={menuId}
        onClick={() => setIsOpen((prev) => !prev)}
        className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#111111] bg-[#EFE4D0] px-4 py-1.5 font-['Archivo'] text-[12px] font-bold leading-none tracking-[-0.01em] text-[#111111] shadow-[2px_2px_0px_#F4A04A] transition-transform duration-150 hover:-translate-x-[1px] hover:-translate-y-[1px] active:translate-x-[1px] active:translate-y-[1px] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
      >
        <span>Sections</span>
        <ChevronDown
          aria-hidden="true"
          className={`h-3.5 w-3.5 transition-transform duration-150 ${
            isOpen ? 'rotate-180' : ''
          }`}
          strokeWidth={2.25}
        />
      </button>

      {isOpen && (
        <nav
          id={menuId}
          aria-label="Article sections"
          className="absolute top-full z-30 mt-2.5 w-[min(86vw,320px)] max-h-[52vh] overflow-y-auto rounded-2xl border-2 border-[#111111] bg-[#EFE4D0] p-2 text-left shadow-[3px_3px_0px_#F4A04A]"
        >
          <ul className="divide-y divide-[#111111]/10">
            {numberedSections.map((section) => (
              <li key={section.id}>
                <button
                  type="button"
                  onClick={() => {
                    setIsOpen(false);
                    onSelectSection(section.id);
                  }}
                  className="flex w-full items-baseline gap-3 rounded-xl px-3 py-2 text-left transition-colors hover:bg-[#D9CBB0]/55 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#111111]"
                >
                  <span className="shrink-0 font-['Archivo'] text-[11px] font-bold tracking-[0.06em] text-[#F4A04A] tabular-nums">
                    {section.numberLabel}
                  </span>
                  <span className="font-['Archivo'] text-[13px] font-semibold leading-snug text-[#111111]">
                    {section.title}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </div>
  );
}
