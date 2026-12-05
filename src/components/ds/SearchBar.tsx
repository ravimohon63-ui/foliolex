import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
  type RefObject,
} from 'react';
import { Search, X } from 'lucide-react';
import { fetchWikipediaOpensearch } from '../../services/wikipedia';

interface SearchBarProps {
  value: string;
  onChange: (nextValue: string) => void;
  onSubmit?: (query: string) => void;
  placeholder?: string;
  size?: 'md' | 'lg';
  className?: string;
  inputRef?: RefObject<HTMLInputElement | null>;
}

const OPENSEARCH_DEBOUNCE_MS = 300;
const MAX_SUGGESTIONS = 6;

export function SearchBar({
  value,
  onChange,
  onSubmit,
  placeholder = 'Search specimen...',
  size = 'md',
  className = '',
  inputRef: externalInputRef,
}: SearchBarProps) {
  const inputId = useId();
  const listboxId = useId();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const internalInputRef = useRef<HTMLInputElement | null>(null);
  const resolvedInputRef = externalInputRef ?? internalInputRef;

  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [canFetchSuggestions, setCanFetchSuggestions] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const isLarge = size === 'lg';

  // Close dropdown on click outside
  useEffect(() => {
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (!target || containerRef.current?.contains(target)) {
        return;
      }
      setIsOpen(false);
      setActiveIndex(-1);
    };

    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, []);

  // Debounced Wikipedia opensearch autocomplete (300ms, max 6 suggestions)
  useEffect(() => {
    const trimmed = value.trim();
    if (!canFetchSuggestions || trimmed.length < 2) {
      setSuggestions([]);
      setIsOpen(false);
      setActiveIndex(-1);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      fetchWikipediaOpensearch(trimmed, MAX_SUGGESTIONS, controller.signal)
        .then((items) => {
          if (controller.signal.aborted) {
            return;
          }
          const limited = items.slice(0, MAX_SUGGESTIONS);
          setSuggestions(limited);
          setIsOpen(limited.length > 0);
          setActiveIndex(-1);
        })
        .catch(() => {
          if (!controller.signal.aborted) {
            setSuggestions([]);
            setIsOpen(false);
          }
        });
    }, OPENSEARCH_DEBOUNCE_MS);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [value, canFetchSuggestions]);

  const selectSuggestion = (title: string) => {
    setCanFetchSuggestions(false);
    setSuggestions([]);
    setIsOpen(false);
    setActiveIndex(-1);
    onChange(title);
    onSubmit?.(title);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isOpen && activeIndex >= 0 && suggestions[activeIndex]) {
      selectSuggestion(suggestions[activeIndex]);
      return;
    }
    setCanFetchSuggestions(false);
    setIsOpen(false);
    setActiveIndex(-1);
    onSubmit?.(value);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (!isOpen || suggestions.length === 0) {
      if (event.key === 'Escape') {
        setIsOpen(false);
        setActiveIndex(-1);
      }
      return;
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((prev) => (prev + 1) % suggestions.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
    } else if (event.key === 'Escape') {
      event.preventDefault();
      setIsOpen(false);
      setActiveIndex(-1);
    }
  };

  return (
    <div ref={containerRef} className={`relative ${className}`.trim()}>
      <form
        role="search"
        onSubmit={handleSubmit}
        className={`ds-search-shell w-full ${
          isLarge
            ? 'min-h-[56px] sm:min-h-[60px] px-5 sm:px-6 gap-3.5'
            : 'px-4 gap-2.5'
        }`}
      >
        <label htmlFor={inputId} className="sr-only">
          Search
        </label>
        <Search
          aria-hidden="true"
          className={`${isLarge ? 'w-5 h-5' : 'w-4 h-4'} shrink-0 text-[#111111]`}
          strokeWidth={1.75}
        />
        <input
          ref={resolvedInputRef}
          id={inputId}
          type="text"
          inputMode="search"
          autoComplete="off"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={isOpen}
          aria-controls={isOpen ? listboxId : undefined}
          aria-activedescendant={
            isOpen && activeIndex >= 0 ? `${listboxId}-opt-${activeIndex}` : undefined
          }
          value={value}
          onChange={(e) => {
            setCanFetchSuggestions(true);
            onChange(e.target.value);
          }}
          onFocus={() => {
            if (suggestions.length > 0 && value.trim().length >= 2) {
              setIsOpen(true);
            }
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          aria-label="Search"
          className={`w-full min-w-0 bg-transparent text-[#111111] placeholder:text-[#111111]/60 font-['Archivo'] font-semibold leading-tight tracking-[-0.015em] focus:outline-none ${
            isLarge ? 'text-[15px] sm:text-[16px]' : 'text-[13px]'
          }`}
        />
        {value.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setCanFetchSuggestions(false);
              setSuggestions([]);
              setIsOpen(false);
              setActiveIndex(-1);
              onChange('');
              resolvedInputRef.current?.focus();
            }}
            aria-label="Clear search"
            className="inline-flex items-center justify-center w-6 h-6 rounded-full text-[#111111] hover:bg-[#F4A04A] transition-colors shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#111111]"
          >
            <X aria-hidden="true" className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>
        )}
      </form>

      {isOpen && suggestions.length > 0 && (
        <ul
          id={listboxId}
          role="listbox"
          aria-label="Search suggestions"
          className="absolute left-0 right-0 top-full z-40 mt-2.5 flex flex-col gap-1.5"
        >
          {suggestions.map((suggestion, idx) => {
            const isActive = idx === activeIndex;
            return (
              <li
                key={suggestion}
                id={`${listboxId}-opt-${idx}`}
                role="option"
                aria-selected={isActive}
              >
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => selectSuggestion(suggestion)}
                  className={`w-full rounded-full border-2 border-[#111111] px-4 py-2 text-left font-['Archivo'] font-semibold leading-tight tracking-[-0.01em] text-[#111111] shadow-[2px_2px_0px_#F4A04A] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#111111] ${
                    isLarge ? 'text-[14px]' : 'text-[12.5px]'
                  } ${
                    isActive
                      ? 'bg-[#D9CBB0]'
                      : 'bg-[#EFE4D0] hover:bg-[#D9CBB0]'
                  }`}
                >
                  {suggestion}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
