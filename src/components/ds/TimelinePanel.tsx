import { useMemo, useState } from 'react';
import { Clock, CornerDownRight, Globe2 } from 'lucide-react';
import type { GeoPlaceMention } from '../../utils/placesExtract';
import type { TimelineEvent } from '../../utils/wikipediaParser';

interface TimelinePanelProps {
  events: readonly TimelineEvent[];
  places?: readonly GeoPlaceMention[];
  onJumpToParagraph: (paragraphIndex: number) => void;
  className?: string;
}

// Coarse stylized continent rectangles in 200x100 equirectangular projection for halftone dot grid
const LAND_MASSES: ReadonlyArray<[number, number, number, number]> = [
  // North America
  [18, 14, 34, 24],
  [28, 34, 18, 12],
  // South America
  [52, 48, 20, 32],
  // Europe
  [88, 14, 26, 16],
  // Africa
  [88, 34, 28, 34],
  // Asia & Middle East
  [114, 14, 54, 34],
  [128, 46, 22, 12],
  // Oceania / Australia
  [158, 60, 26, 18],
];

function isLandDot(x: number, y: number): boolean {
  for (const [rx, ry, rw, rh] of LAND_MASSES) {
    if (x >= rx && x <= rx + rw && y >= ry && y <= ry + rh) return true;
  }
  return false;
}

export function TimelinePanel({
  events,
  places = [],
  onJumpToParagraph,
  className = '',
}: TimelinePanelProps) {
  const hasTimeline = events.length >= 2;
  const hasMap = places.length > 0;
  const [tab, setTab] = useState<'timeline' | 'map'>(hasTimeline ? 'timeline' : 'map');
  const [scrubIndex, setScrubIndex] = useState<number>(0);
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(places[0]?.id ?? null);

  const halftoneDots = useMemo(() => {
    const pts: Array<{ x: number; y: number; land: boolean }> = [];
    for (let x = 6; x <= 194; x += 6) {
      for (let y = 8; y <= 92; y += 6) {
        pts.push({ x, y, land: isLandDot(x, y) });
      }
    }
    return pts;
  }, []);

  if (!hasTimeline && !hasMap) {
    return null;
  }

  const activeTab = tab === 'map' && !hasMap ? 'timeline' : tab === 'timeline' && !hasTimeline ? 'map' : tab;
  const safeScrubIdx = Math.min(scrubIndex, Math.max(0, events.length - 1));
  const scrubbedEvent = events[safeScrubIdx];
  const activePlace = places.find((p) => p.id === selectedPlaceId) ?? places[0] ?? null;

  return (
    <section
      aria-label="Chronological timeline and geographic atlas"
      className={`ds-card-riso p-5 sm:p-6 ${className}`.trim()}
    >
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--rule)] pb-3">
        <div className="flex flex-wrap items-center gap-2">
          {hasTimeline && (
            <button
              type="button"
              onClick={() => setTab('timeline')}
              className={`inline-flex items-center gap-1.5 border px-2.5 py-1 ds-mono text-[10.5px] font-bold uppercase tracking-[0.08em] cursor-pointer transition-colors ${
                activeTab === 'timeline'
                  ? 'border-[var(--ink)] bg-[var(--ink)] text-[var(--paper)]'
                  : 'border-[var(--rule)] bg-[var(--paper-3)] text-[var(--ink-2)] hover:text-[var(--ink)]'
              }`}
            >
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Timeline ({events.length})</span>
            </button>
          )}
          {hasMap && (
            <button
              type="button"
              onClick={() => setTab('map')}
              className={`inline-flex items-center gap-1.5 border px-2.5 py-1 ds-mono text-[10.5px] font-bold uppercase tracking-[0.08em] cursor-pointer transition-colors ${
                activeTab === 'map'
                  ? 'border-[var(--ink)] bg-[var(--plate)] text-[var(--on-plate)]'
                  : 'border-[var(--rule)] bg-[var(--paper-3)] text-[var(--ink-2)] hover:text-[var(--ink)]'
              }`}
            >
              <Globe2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Halftone Atlas ({places.length})</span>
            </button>
          )}
        </div>

        <span className="ds-mono text-[10.5px] text-[var(--ink-3)]">
          {activeTab === 'timeline' && events.length >= 2
            ? `${events[0].dateLabel} – ${events[events.length - 1].dateLabel}`
            : `${places.length} cited location${places.length === 1 ? '' : 's'}`}
        </span>
      </div>

      {activeTab === 'timeline' && hasTimeline && (
        <div className="space-y-6">
          {/* Scrubbable Horizontal Date Ruler */}
          <div className="border border-[var(--rule)] bg-[var(--paper-3)] px-4 py-3">
            <div className="mb-2 flex items-center justify-between gap-2">
              <label htmlFor="timeline-ruler-scrub" className="ds-mono text-[10px] font-bold uppercase tracking-[0.1em] text-[var(--ink-3)]">
                Scrub Year Ruler
              </label>
              {scrubbedEvent && (
                <button
                  type="button"
                  onClick={() => onJumpToParagraph(scrubbedEvent.paragraphIndex)}
                  className="ds-mono text-[10.5px] font-bold text-[var(--plate-ink)] underline decoration-[var(--plate)] underline-offset-4 cursor-pointer"
                >
                  {scrubbedEvent.dateLabel} · Jump →
                </button>
              )}
            </div>
            <input
              id="timeline-ruler-scrub"
              type="range"
              min={0}
              max={events.length - 1}
              value={safeScrubIdx}
              onChange={(e) => setScrubIndex(Number(e.target.value))}
              className="w-full accent-[var(--plate)] cursor-pointer"
            />
          </div>

          <ol className="relative space-y-5 border-l border-[var(--ink)] pl-6">
            {events.map((ev, idx) => {
              const isScrubActive = idx === safeScrubIdx;
              return (
                <li
                  key={ev.id}
                  onMouseEnter={() => setScrubIndex(idx)}
                  className={`relative transition-colors ${
                    isScrubActive ? 'bg-[var(--plate-soft)]/50 -mx-2 px-2 py-1' : ''
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`absolute top-1.5 h-2.5 w-2.5 rounded-full border border-[var(--paper-2)] ${
                      isScrubActive ? '-left-[21px] bg-[var(--plate)] scale-125' : '-left-[29px] bg-[var(--plate)]'
                    }`}
                  />
                  <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:gap-5">
                    <span className="ds-headline-sm text-[22px] leading-none text-[var(--plate-ink)] tabular-nums shrink-0 min-w-[60px]">
                      {ev.dateLabel}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="ds-serif text-[15.5px] leading-snug text-[var(--ink)]">
                        {ev.text}
                      </p>
                      <button
                        type="button"
                        onClick={() => onJumpToParagraph(ev.paragraphIndex)}
                        className="no-print mt-1.5 inline-flex items-center gap-1 ds-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[var(--ink-3)] hover:text-[var(--plate-ink)] cursor-pointer"
                      >
                        <CornerDownRight className="h-3 w-3" aria-hidden="true" />
                        <span>Jump to passage</span>
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      )}

      {activeTab === 'map' && hasMap && (
        <div className="space-y-4">
          <div className="relative border-[1.5px] border-[var(--ink)] bg-[var(--paper-3)] p-2">
            <svg
              viewBox="0 0 200 100"
              className="block h-auto w-full select-none"
              role="img"
              aria-label="Halftone world atlas of places named in article"
            >
              {/* Equator & prime meridian hairlines */}
              <line x1="0" y1="50" x2="200" y2="50" stroke="var(--rule-2)" strokeWidth="0.4" strokeDasharray="2 2" />
              <line x1="100" y1="0" x2="100" y2="100" stroke="var(--rule-2)" strokeWidth="0.4" strokeDasharray="2 2" />

              {/* Halftone dot matrix */}
              {halftoneDots.map((dot, idx) => (
                <circle
                  key={idx}
                  cx={dot.x}
                  cy={dot.y}
                  r={dot.land ? 1.5 : 0.45}
                  fill="var(--ink)"
                  fillOpacity={dot.land ? 0.24 : 0.08}
                />
              ))}

              {/* Geographic place pins */}
              {places.map((place) => {
                const isSelected = activePlace?.id === place.id;
                return (
                  <g
                    key={place.id}
                    transform={`translate(${place.x}, ${place.y})`}
                    role="button"
                    tabIndex={0}
                    aria-label={`${place.name} (${place.mentions} mentions)`}
                    onClick={() => {
                      setSelectedPlaceId(place.id);
                      onJumpToParagraph(place.paragraphIndex);
                    }}
                    onMouseEnter={() => setSelectedPlaceId(place.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedPlaceId(place.id);
                        onJumpToParagraph(place.paragraphIndex);
                      }
                    }}
                    className="cursor-pointer focus:outline-none"
                  >
                    {isSelected && (
                      <circle cx={0} cy={0} r={6.5} fill="var(--plate)" fillOpacity={0.32} />
                    )}
                    <circle
                      cx={0}
                      cy={0}
                      r={isSelected ? 3.2 : 2.4}
                      fill="var(--plate)"
                      stroke="var(--ink)"
                      strokeWidth="0.9"
                    />
                    {isSelected && (
                      <text
                        x={0}
                        y={-6}
                        textAnchor="middle"
                        fontSize="5.2"
                        fontWeight="700"
                        fontFamily="var(--font-mono)"
                        fill="var(--ink)"
                      >
                        {place.name.toUpperCase()}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="flex flex-wrap gap-2">
            {places.map((place) => {
              const isSelected = activePlace?.id === place.id;
              return (
                <button
                  key={place.id}
                  type="button"
                  onClick={() => {
                    setSelectedPlaceId(place.id);
                    onJumpToParagraph(place.paragraphIndex);
                  }}
                  className={`border px-2.5 py-1 ds-mono text-[10.5px] font-semibold cursor-pointer transition-colors ${
                    isSelected
                      ? 'border-[var(--ink)] bg-[var(--plate)] text-[var(--on-plate)]'
                      : 'border-[var(--rule)] bg-[var(--paper-2)] text-[var(--ink)] hover:border-[var(--ink)]'
                  }`}
                >
                  {place.name} · {place.mentions}×
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
