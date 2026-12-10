import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, CheckCircle2, Layers } from 'lucide-react';
import { AnimatePresence, m, useMotionValueEvent, useScroll } from 'motion/react';
import {
  armSharedTransitionSource,
  bindArticlePrefetch,
  MOTION_DURATIONS_S,
  MOTION_EASE_ARRAY,
  MOTION_SPRINGS,
  scrollFolioTo,
  useMotionOk,
} from '../../motion';
import { fetchWikipediaSummary } from '../../services/wikipedia';
import {
  buildTitleDepthCacheKey,
  computeBlocksContentHash,
  parseCachedDepthEntry,
  type DepthLevel,
} from '../../utils/depthRewrite';
import { buildArticleHref } from '../../utils/routing';
import { playCollisionThud, playPourChime } from '../../utils/sound';
import type { ArticleReference } from '../../utils/sourceReceipts';
import type { ArticleBlock } from '../../utils/wikipediaParser';
import { DepthJugControl } from '../ds/DepthJugControl';
import { PressRun } from '../ds/PressRun';
import { ReceiptStub } from '../ds/ReceiptStub';
import { Stamp } from '../ds/Stamp';

export interface ThreePullsSourceData {
  articleTitle: string;
  blocks: ArticleBlock[];
  referencesById: Record<string, ArticleReference>;
}

interface ThreePullsProps {
  sourceData: ThreePullsSourceData | null;
  loading: boolean;
  onNavigate: (href: string) => void;
}

interface PeekSnippet {
  title: string;
  extract: string;
}

const ACTS = [
  { id: 0, eyebrow: 'Act I · Pour Your Depth', heading: 'Pour your depth' },
  { id: 1, eyebrow: 'Act II · Tear Out The Slip', heading: 'Pull every receipt' },
  { id: 2, eyebrow: 'Act III · Catch Collisions', heading: 'Surface verified conflicts' },
] as const;

function clipProseAtWord(text: string, maxChars: number): string {
  const clean = text.trim();
  if (clean.length <= maxChars) return clean;
  const slice = clean.slice(0, maxChars);
  const lastSentenceEnd = Math.max(
    slice.lastIndexOf('. '),
    slice.lastIndexOf('! '),
    slice.lastIndexOf('? '),
  );
  if (lastSentenceEnd > maxChars * 0.55) {
    return slice.slice(0, lastSentenceEnd + 1);
  }
  const lastSpace = slice.lastIndexOf(' ');
  const cutoff = lastSpace > maxChars * 0.6 ? lastSpace : maxChars;
  return `${slice.slice(0, cutoff).trimEnd()}…`;
}

interface PinnedThreePullsStageProps {
  activeAct: number;
  onSyncFromScroll: (nextAct: number) => void;
  onSelectActTab: (actId: number, scrollTop: number | null) => void;
  renderContent: () => React.ReactNode;
}

function PinnedThreePullsStage({
  activeAct,
  onSyncFromScroll,
  onSelectActTab,
  renderContent,
}: PinnedThreePullsStageProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const manualLockUntilRef = useRef(0);

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start start', 'end end'],
  });

  useMotionValueEvent(scrollYProgress, 'change', (latest) => {
    if (typeof performance !== 'undefined' && performance.now() < manualLockUntilRef.current) {
      return;
    }
    const nextAct = latest < 0.34 ? 0 : latest < 0.67 ? 1 : 2;
    onSyncFromScroll(nextAct);
  });

  const handleClickTab = (actId: number) => {
    if (typeof performance !== 'undefined') {
      manualLockUntilRef.current = performance.now() + 750;
    }
    const el = sectionRef.current;
    let targetY: number | null = null;
    if (el && typeof window !== 'undefined') {
      const rect = el.getBoundingClientRect();
      const sectionTop = window.scrollY + rect.top;
      const scrollable = Math.max(0, el.offsetHeight - window.innerHeight);
      const targetFractions = [0.1, 0.5, 0.9];
      targetY = sectionTop + scrollable * (targetFractions[actId] ?? 0.5);
    }
    onSelectActTab(actId, targetY);
  };

  return (
    <section
      ref={sectionRef}
      aria-label="How Folio works"
      className="relative w-full"
      style={{ height: '240svh' }}
    >
      <div className="sticky top-0 flex min-h-[100svh] w-full flex-col justify-start px-4 pt-20 pb-8 sm:px-8 sm:pt-24 sm:pb-10">
        <div className="mx-auto w-full max-w-[1320px]">
          <div className="relative mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--rule)] pb-3">
            <div className="flex flex-wrap items-center gap-3 sm:gap-5">
              <span className="ds-eyebrow">The Three Pulls · Scroll Film</span>
              <div className="flex items-center gap-2" role="tablist" aria-label="Story acts">
                {ACTS.map((act) => {
                  const active = activeAct === act.id;
                  return (
                    <button
                      key={act.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => handleClickTab(act.id)}
                      className={`ds-mono px-3 py-1.5 text-[10.5px] uppercase tracking-[0.1em] border transition-colors cursor-pointer ${
                        active
                          ? 'border-[var(--ink)] bg-[var(--plate)] text-[var(--on-plate)] font-bold'
                          : 'border-[var(--rule)] bg-[var(--paper-2)] text-[var(--ink-3)] hover:text-[var(--ink)]'
                      }`}
                    >
                      0{act.id + 1}
                    </button>
                  );
                })}
              </div>
            </div>

            <a href="#manifesto-band" className="ds-pill-sm">
              Skip the story
            </a>

            {/* Smooth scroll progress hairline along the section bar */}
            <m.div
              aria-hidden="true"
              className="pointer-events-none absolute right-0 bottom-[-1px] left-0 h-[2px] bg-[var(--plate)]"
              style={{ scaleX: scrollYProgress, transformOrigin: '0% 50%' }}
            />
          </div>

          <div className="relative min-h-[430px]">
            <AnimatePresence mode="wait">
              <m.div
                key={activeAct}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: MOTION_DURATIONS_S.d200, ease: MOTION_EASE_ARRAY.out }}
              >
                {renderContent()}
              </m.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
}

export function ThreePulls({ sourceData, loading, onNavigate }: ThreePullsProps) {
  const motionOk = useMotionOk();
  const [activeAct, setActiveAct] = useState(0);
  const [mobileAct, setMobileAct] = useState(0);
  const [jugDepth, setJugDepth] = useState<DepthLevel>('standard');
  const [pourPulseKey, setPourPulseKey] = useState(0);
  const [selectedCitedIdx, setSelectedCitedIdx] = useState(0);
  const [cachedSimpleParagraph, setCachedSimpleParagraph] = useState<string | null>(null);
  const [entityPeeks, setEntityPeeks] = useState<PeekSnippet[]>([]);

  // Act II SVG thread measurement
  const act2BoxRef = useRef<HTMLDivElement | null>(null);
  const act2BtnRef = useRef<HTMLButtonElement | null>(null);
  const act2SlipRef = useRef<HTMLDivElement | null>(null);
  const [act2Thread, setAct2Thread] = useState<{
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    w: number;
    h: number;
  } | null>(null);

  const [isDesktopPin, setIsDesktopPin] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 900 : true,
  );

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 900px)');
    const update = () => setIsDesktopPin(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  const usePinnedTrack = isDesktopPin && motionOk;

  const handleSyncFromScroll = (nextAct: number) => {
    setActiveAct((prev) => {
      if (prev !== nextAct && nextAct === 2) {
        playCollisionThud();
      }
      return prev === nextAct ? prev : nextAct;
    });
    const nextDepth: DepthLevel = nextAct === 0 ? 'standard' : 'simple';
    setJugDepth((prev) => (prev === nextDepth ? prev : nextDepth));
  };

  const handleSelectActTab = (actId: number, targetY: number | null) => {
    setActiveAct(actId);
    setJugDepth(actId === 0 ? 'standard' : 'simple');
    if (actId === 2) playCollisionThud();
    if (targetY !== null) {
      scrollFolioTo(targetY);
    }
  };

  const handleManualJugChange = (nextDepth: DepthLevel) => {
    setJugDepth(nextDepth);
    setPourPulseKey((k) => k + 1);
    playPourChime();
  };

  // Extract a real lead paragraph & cited sentences
  const firstParagraph = sourceData?.blocks.find(
    (b) =>
      b.type === 'paragraph' &&
      b.sentences?.some((s) => s.refIds.length > 0 && s.text.length > 40),
  );

  const citedSentences = useMemo(() => {
    if (!sourceData) return [];
    const collected: { text: string; refIds: string[] }[] = [];
    for (const block of sourceData.blocks) {
      if (block.type !== 'paragraph' || !block.sentences) continue;
      for (const s of block.sentences) {
        const validIds = s.refIds.filter((id) => Boolean(sourceData.referencesById[id]));
        if (validIds.length > 0 && s.text.trim().length > 35) {
          collected.push({ text: s.text.trim(), refIds: validIds });
          if (collected.length >= 3) return collected;
        }
      }
    }
    return collected;
  }, [sourceData]);

  useEffect(() => {
    setSelectedCitedIdx(0);
  }, [sourceData?.articleTitle]);

  const activeCitedSentence = citedSentences[selectedCitedIdx] ?? citedSentences[0];
  const primaryRefId = activeCitedSentence?.refIds[0];
  const rawPrimaryRef = primaryRefId ? sourceData?.referencesById[primaryRefId] : undefined;
  const primaryRef: ArticleReference | undefined = rawPrimaryRef
    ? {
        ...rawPrimaryRef,
        text:
          rawPrimaryRef.text.length > 210
            ? clipProseAtWord(rawPrimaryRef.text, 210)
            : rawPrimaryRef.text,
      }
    : undefined;

  // Measure live SVG thread in Act II
  useEffect(() => {
    if (activeAct !== 1 && usePinnedTrack) {
      setAct2Thread(null);
      return;
    }
    const measure = () => {
      const box = act2BoxRef.current;
      const btn = act2BtnRef.current;
      const slip = act2SlipRef.current;
      if (!box || !btn || !slip) return;
      const br = box.getBoundingClientRect();
      const mr = btn.getBoundingClientRect();
      const sr = slip.getBoundingClientRect();
      setAct2Thread({
        x1: mr.left - br.left + mr.width / 2,
        y1: mr.top - br.top + mr.height / 2,
        x2: sr.left - br.left + 8,
        y2: sr.top - br.top + 28,
        w: br.width,
        h: br.height,
      });
    };
    const raf = window.requestAnimationFrame(measure);
    window.addEventListener('resize', measure, { passive: true });
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', measure);
    };
  }, [activeAct, selectedCitedIdx, citedSentences.length, usePinnedTrack]);

  // Check cached Simple rewrite
  useEffect(() => {
    if (!sourceData) return;
    try {
      const hash = computeBlocksContentHash(sourceData.blocks);
      const key = buildTitleDepthCacheKey(sourceData.articleTitle, 'simple', hash);
      const cached = parseCachedDepthEntry(window.localStorage.getItem(key));
      const p = cached?.blocks.find((b) => b.type === 'paragraph');
      setCachedSimpleParagraph(p?.text ?? null);
    } catch {
      setCachedSimpleParagraph(null);
    }
  }, [sourceData]);

  // Fetch up to 3 real Wikipedia entity summaries
  useEffect(() => {
    if (!sourceData) return;
    const entityTargets: string[] = [];
    for (const block of sourceData.blocks) {
      if (block.type !== 'paragraph' || !block.sentences) continue;
      for (const s of block.sentences) {
        for (const ent of s.entities ?? []) {
          if (ent.title && !entityTargets.includes(ent.title)) {
            entityTargets.push(ent.title);
          }
          if (entityTargets.length >= 3) break;
        }
        if (entityTargets.length >= 3) break;
      }
      if (entityTargets.length >= 3) break;
    }

    if (entityTargets.length === 0) {
      setEntityPeeks([]);
      return;
    }

    const controller = new AbortController();
    Promise.all(
      entityTargets.slice(0, 3).map(async (title) => {
        const sum = await fetchWikipediaSummary(title, controller.signal).catch(() => null);
        const summaryText = sum?.blocks?.[0]?.text || sum?.description || '';
        return sum && summaryText
          ? {
              title: sum.title,
              extract: summaryText.slice(0, 150) + (summaryText.length > 150 ? '…' : ''),
            }
          : null;
      }),
    )
      .then((results) => {
        if (controller.signal.aborted) return;
        setEntityPeeks(results.filter((x): x is PeekSnippet => x !== null));
      })
      .catch(() => undefined);

    return () => controller.abort();
  }, [sourceData]);

  const rawActTitleParagraph =
    jugDepth === 'simple' && cachedSimpleParagraph
      ? cachedSimpleParagraph
      : firstParagraph?.text || '';
  const actTitleParagraph = rawActTitleParagraph
    ? clipProseAtWord(rawActTitleParagraph, 420)
    : '';
  const actWords = useMemo(
    () => (actTitleParagraph ? actTitleParagraph.split(/\s+/) : []),
    [actTitleParagraph],
  );

  const renderActI = () => (
    <div className="ds-card-riso min-h-[380px] p-5 sm:p-7 flex flex-col justify-between gap-6">
      <div className="flex flex-wrap items-start justify-between gap-6 lg:gap-10">
        <div className="flex-1 min-w-[260px]">
          <span className="ds-eyebrow text-[var(--plate-ink)]">{ACTS[0].eyebrow}</span>
          <h3 className="ds-section-heading mt-1.5">{ACTS[0].heading}</h3>

          <div
            key={`${jugDepth}-${pourPulseKey}`}
            className="ds-serif mt-4 max-w-[60ch] text-[18.5px] leading-[1.68] text-[var(--ink)]"
          >
            {actWords.length > 0 ? (
              actWords.map((word, wIdx) => (
                <m.span
                  key={`${jugDepth}-${wIdx}`}
                  initial={
                    motionOk && pourPulseKey > 0
                      ? { backgroundColor: 'rgba(240, 138, 44, 0.34)', y: -2 }
                      : false
                  }
                  animate={{ backgroundColor: 'rgba(240, 138, 44, 0)', y: 0 }}
                  transition={{ duration: 0.9, delay: Math.min(0.45, wIdx * 0.012) }}
                  className="inline-block mr-[0.27em] px-[1px]"
                >
                  {word}
                </m.span>
              ))
            ) : loading ? (
              'Pulling real Wikipedia prose…'
            ) : (
              'Open any article to switch reading depth cleanly.'
            )}
          </div>
        </div>

        <div className="relative shrink-0 flex flex-col items-center">
          <DepthJugControl
            depth={jugDepth}
            onSelectDepth={handleManualJugChange}
            isRewriting={false}
            variant="hero"
          />
          {/* Falling amber ink drop stream */}
          {motionOk && (
            <svg
              aria-hidden="true"
              width="32"
              height="36"
              viewBox="0 0 32 36"
              className="pointer-events-none -mt-2"
            >
              {[0, 1].map((d) => (
                <m.circle
                  key={`${pourPulseKey}-${d}`}
                  cx={14 + d * 4}
                  cy={4}
                  r={2.5}
                  fill="var(--plate)"
                  initial={{ y: 0, opacity: 0.95 }}
                  animate={{ y: 26, opacity: [0.95, 0.85, 0] }}
                  transition={{
                    duration: 1.4,
                    delay: d * 0.7,
                    repeat: Infinity,
                    ease: MOTION_EASE_ARRAY.press,
                  }}
                />
              ))}
            </svg>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--rule)] pt-4">
        <span className="ds-mono text-[10.5px] uppercase tracking-[0.08em] text-[var(--ink-3)]">
          {cachedSimpleParagraph
            ? 'Cached Simple edition loaded from this browser'
            : 'Pour between Plain Language, Standard & Expert'}
        </span>

        <button
          type="button"
          data-magnetic
          onClick={(e) => {
            armSharedTransitionSource(e.currentTarget, 'title');
            onNavigate(
              buildArticleHref(sourceData?.articleTitle || 'Photosynthesis', {
                depth: 'simple',
              }),
            );
          }}
          {...bindArticlePrefetch(sourceData?.articleTitle || 'Photosynthesis')}
          className="ds-pill-button primary"
        >
          <Layers className="h-3.5 w-3.5" aria-hidden="true" strokeWidth={1.75} />
          <span>Try Simple &amp; Expert on any article</span>
        </button>
      </div>
    </div>
  );

  const renderActII = () => (
    <div
      ref={act2BoxRef}
      className="relative ds-card-riso min-h-[380px] p-5 sm:p-7 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start"
    >
      {/* Drawn 1.5px orange SVG thread linking [n] mark directly to torn receipt slip */}
      {act2Thread && act2Thread.w > 0 && primaryRef && (
        <svg
          aria-hidden="true"
          width={act2Thread.w}
          height={act2Thread.h}
          className="hidden lg:block pointer-events-none absolute inset-0 z-10 overflow-visible"
        >
          <m.path
            key={`act2-thread-${selectedCitedIdx}`}
            d={`M ${act2Thread.x1} ${act2Thread.y1} C ${act2Thread.x1 + 54} ${
              act2Thread.y1
            }, ${act2Thread.x2 - 54} ${act2Thread.y2}, ${act2Thread.x2} ${act2Thread.y2}`}
            fill="none"
            stroke="var(--plate)"
            strokeWidth="1.75"
            strokeDasharray="4 3"
            initial={motionOk ? { pathLength: 0, opacity: 0.9 } : false}
            animate={{ pathLength: 1, opacity: 0.8 }}
            transition={{ duration: 0.42, ease: MOTION_EASE_ARRAY.out }}
          />
        </svg>
      )}

      <div className="lg:col-span-6 flex flex-col justify-between gap-5 min-h-[260px]">
        <div>
          <span className="ds-eyebrow text-[var(--plate-ink)]">{ACTS[1].eyebrow}</span>
          <h3 className="ds-section-heading mt-1.5 mb-4">{ACTS[1].heading}</h3>

          {citedSentences.length > 0 ? (
            <div className="space-y-3">
              {citedSentences.map((s, idx) => {
                const isSelected =
                  idx === selectedCitedIdx || (selectedCitedIdx >= citedSentences.length && idx === 0);
                return (
                  <m.p
                    key={idx}
                    animate={
                      motionOk
                        ? { y: isSelected ? -2 : 0, x: isSelected ? 4 : 0 }
                        : undefined
                    }
                    transition={MOTION_SPRINGS.press}
                    className={`ds-serif text-[17.5px] leading-[1.65] transition-colors ${
                      isSelected ? 'text-[var(--ink)]' : 'text-[var(--ink-2)]'
                    }`}
                  >
                    <span className={isSelected ? 'ds-sentence-lit' : ''}>{s.text}</span>
                    {s.refIds.slice(0, 1).map((rid) => {
                      const r = sourceData?.referencesById[rid];
                      return (
                        <button
                          key={rid}
                          ref={isSelected ? act2BtnRef : undefined}
                          type="button"
                          data-cursor="loupe"
                          onClick={() => setSelectedCitedIdx(idx)}
                          aria-label={`Inspect citation [${r?.label || rid}]`}
                          className={`ml-1.5 inline-flex min-h-[24px] min-w-[24px] items-center justify-center px-1.5 ds-mono text-[10.5px] font-bold underline decoration-[var(--plate)] underline-offset-2 cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-[var(--plate)] text-[var(--on-plate)] no-underline border border-[var(--ink)]'
                              : 'text-[var(--plate-ink)] hover:bg-[var(--paper-2)]'
                          }`}
                        >
                          [{r?.label || rid}]
                        </button>
                      );
                    })}
                  </m.p>
                );
              })}
            </div>
          ) : (
            <div className="space-y-4 border border-[var(--rule)] bg-[var(--paper-2)] p-5">
              <PressRun caption="Pulling real sentence receipts…" />
              <p className="ds-serif text-[15.5px] leading-relaxed text-[var(--ink-2)]">
                Every cited claim pairs directly with its numbered bibliography slip so you can verify URLs, publication tiers, and source passages inline.
              </p>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--rule)] pt-4">
          <span className="ds-mono text-[10.5px] uppercase tracking-[0.08em] text-[var(--ink-3)]">
            {citedSentences.length > 0
              ? 'Click any numbered mark to tear its slip'
              : 'Live citation slips ready inside every article'}
          </span>
          <button
            type="button"
            onClick={() => onNavigate(buildArticleHref(sourceData?.articleTitle || 'Photosynthesis'))}
            {...bindArticlePrefetch(sourceData?.articleTitle || 'Photosynthesis')}
            className="ds-pill-sm"
          >
            <span>Open full receipts</span>
            <ArrowUpRight className="h-3.5 w-3.5 text-[var(--plate-ink)]" aria-hidden="true" strokeWidth={1.75} />
          </button>
        </div>
      </div>

      <div ref={act2SlipRef} className="lg:col-span-6 space-y-3">
        {primaryRef && activeCitedSentence ? (
          <m.div
            key={`torn-slip-${selectedCitedIdx}`}
            initial={motionOk ? { y: -14, rotate: -1.5, opacity: 0.7 } : false}
            animate={{ y: 0, rotate: 0, opacity: 1 }}
            transition={MOTION_SPRINGS.stamp}
            className="space-y-3"
          >
            <div className="ds-torn-paper pb-2">
              <ReceiptStub
                receipt={{
                  key: `three-pulls-slip-${selectedCitedIdx}`,
                  sentenceText: activeCitedSentence.text,
                  refIds: [primaryRef.id],
                  paragraphIndex: 0,
                }}
                references={[primaryRef]}
                disagreement={null}
                verificationByRefId={{}}
                verifyingRefIds={{}}
                onVerifyRef={() =>
                  onNavigate(buildArticleHref(sourceData?.articleTitle || 'Photosynthesis'))
                }
                onClose={() => undefined}
                isFocused
              />
            </div>
            {primaryRef.url && (
              <div className="flex items-center justify-between border border-[var(--rule)] bg-[var(--paper-3)] px-3.5 py-2.5">
                <span className="ds-mono text-[10.5px] uppercase tracking-[0.08em] text-[var(--ink-2)] flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[var(--sage)]" aria-hidden="true" strokeWidth={1.75} />
                  Cited URL anchored
                </span>
                <Stamp kind="stet" seed="three-pulls-stet" />
              </div>
            )}
          </m.div>
        ) : (
          <div className="min-h-[260px] border border-[var(--rule)] bg-[var(--paper-2)] p-6 flex flex-col justify-between">
            <span className="ds-mono text-[10.5px] uppercase tracking-[0.12em] text-[var(--ink-3)]">
              GALLEY SLIP PREVIEW
            </span>
            <p className="ds-serif text-[16px] leading-relaxed text-[var(--ink-2)]">
              Pulling citation metadata, publication domain, and source excerpt for the featured entry…
            </p>
            <div className="border-t border-[var(--rule)] pt-3">
              <span className="ds-mono text-[10px] uppercase tracking-[0.1em] text-[var(--ink-3)]">
                Zero synthetic links · Live Wikipedia references
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  const renderActIII = () => (
    <m.div
      initial={motionOk ? { x: 0 } : false}
      animate={motionOk ? { x: [0, -3, 3, -1.5, 0] } : undefined}
      transition={{ duration: 0.35, delay: 0.25 }}
      className="ds-card-riso min-h-[380px] p-5 sm:p-7 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start"
    >
      <div className="lg:col-span-6 space-y-5">
        <div>
          <span className="ds-eyebrow text-[var(--plate-ink)]">{ACTS[2].eyebrow}</span>
          <h3 className="ds-section-heading mt-1.5 mb-3">{ACTS[2].heading}</h3>
          <p className="ds-serif text-[17.5px] leading-[1.65] text-[var(--ink-2)]">
            When two cited references disagree on a figure, date, or mechanism, Folio collides them side-by-side and stamps the dispute—while letting you peek linked terms without losing your spot.
          </p>
        </div>

        {/* Source A × Source B collision chamber with Clay-Red CONFLICT Stamp */}
        <div className="relative border-[1.5px] border-[var(--ink)] bg-[var(--paper-2)] p-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <m.div
              initial={motionOk ? { x: -24, opacity: 0.3 } : false}
              animate={{ x: 0, opacity: 1 }}
              transition={MOTION_SPRINGS.press}
              className="border border-[var(--rule)] bg-[var(--paper-3)] p-3"
            >
              <span className="ds-mono text-[9.5px] font-bold uppercase tracking-[0.1em] text-[var(--sage)]">
                SOURCE [1] · PRIMARY
              </span>
              <p className="ds-serif mt-1 text-[14px] leading-snug text-[var(--ink)]">
                Reports earliest documented date in published expedition journal.
              </p>
            </m.div>

            <m.div
              initial={motionOk ? { x: 24, opacity: 0.3 } : false}
              animate={{ x: 0, opacity: 1 }}
              transition={MOTION_SPRINGS.press}
              className="border border-[var(--rule)] bg-[var(--paper-3)] p-3"
            >
              <span className="ds-mono text-[9.5px] font-bold uppercase tracking-[0.1em] text-[var(--plate-ink)]">
                SOURCE [4] · ARCHIVAL
              </span>
              <p className="ds-serif mt-1 text-[14px] leading-snug text-[var(--ink)]">
                Disputes timeline by two decades via radiocarbon revision.
              </p>
            </m.div>
          </div>

          <m.div
            initial={motionOk ? { scale: 1.55, opacity: 0, rotate: -10 } : false}
            animate={{ scale: 1, opacity: 1, rotate: -3 }}
            transition={{ ...MOTION_SPRINGS.stamp, delay: 0.18 }}
            className="mt-3 flex items-center justify-between border-t border-[var(--rule)] pt-2.5"
          >
            <span className="ds-mono text-[10px] uppercase tracking-[0.1em] text-[var(--ink-3)]">
              Margin disagreement surfaced automatically
            </span>
            <Stamp kind="query" label="CONFLICT" seed="three-pulls-conflict" />
          </m.div>
        </div>

        {entityPeeks.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {entityPeeks.map((ent, idx) => (
              <button
                key={ent.title}
                type="button"
                onClick={() => onNavigate(buildArticleHref(ent.title))}
                {...bindArticlePrefetch(ent.title)}
                className="inline-flex items-center gap-1.5 border-b-2 border-[var(--plate)] bg-[var(--paper-3)] px-2.5 py-1.5 ds-ui text-[13px] font-semibold text-[var(--ink)] hover:bg-[var(--tan)] cursor-pointer"
              >
                <span className="ds-mono text-[10px] text-[var(--plate-ink)]">0{idx + 1}</span>
                <span>{ent.title}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="lg:col-span-6 space-y-2.5">
        {entityPeeks.length === 0 ? (
          <div className="min-h-[220px] border border-[var(--rule)] bg-[var(--paper-3)] p-5 flex items-center">
            <p className="ds-mono text-[11px] uppercase tracking-[0.08em] text-[var(--ink-3)]">
              Open any article to peek linked concepts inline
            </p>
          </div>
        ) : (
          entityPeeks.map((ent, idx) => (
            <button
              key={ent.title}
              type="button"
              onClick={() => onNavigate(buildArticleHref(ent.title))}
              {...bindArticlePrefetch(ent.title)}
              className="w-full text-left border-[1.5px] border-[var(--ink)] bg-[var(--paper-3)] p-3.5 transition-colors hover:bg-[var(--paper-2)] cursor-pointer"
              style={{ marginLeft: idx * 8 }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="ds-headline-sm text-[18px] leading-tight text-[var(--ink)]">
                  {ent.title}
                </span>
                <ArrowUpRight className="h-3.5 w-3.5 text-[var(--plate-ink)]" aria-hidden="true" strokeWidth={1.75} />
              </div>
              <p className="ds-serif mt-1 text-[13.5px] leading-snug text-[var(--ink-2)]">
                {ent.extract}
              </p>
            </button>
          ))
        )}
      </div>
    </m.div>
  );

  if (!usePinnedTrack) {
    return (
      <section
        aria-label="How Folio works"
        className="mx-auto w-full max-w-[1320px] px-4 py-12 sm:px-8 sm:py-16"
      >
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-[var(--rule)] pb-4">
          <div>
            <span className="ds-eyebrow">The Three Pulls</span>
            <h2 className="ds-section-heading mt-1">Read, proof, follow</h2>
          </div>
          <a href="#manifesto-band" className="ds-pill-sm">
            Skip the story
          </a>
        </div>

        <div
          onScroll={(e) => {
            const el = e.currentTarget;
            const idx = Math.round(el.scrollLeft / Math.max(el.clientWidth, 1));
            setMobileAct(Math.max(0, Math.min(2, idx)));
          }}
          className="flex md:grid md:grid-cols-1 gap-5 overflow-x-auto md:overflow-visible snap-x snap-mandatory pb-2"
        >
          <div className="min-w-[90%] sm:min-w-[82%] md:min-w-0 snap-start">{renderActI()}</div>
          <div className="min-w-[90%] sm:min-w-[82%] md:min-w-0 snap-start">{renderActII()}</div>
          <div className="min-w-[90%] sm:min-w-[82%] md:min-w-0 snap-start">{renderActIII()}</div>
        </div>

        <div className="mt-4 flex items-center justify-center gap-2 md:hidden" aria-hidden="true">
          {ACTS.map((act) => (
            <span
              key={act.id}
              className={`h-2 transition-all border border-[var(--ink)] ${
                mobileAct === act.id ? 'w-6 bg-[var(--plate)]' : 'w-2 bg-[var(--paper-2)]'
              }`}
            />
          ))}
        </div>
      </section>
    );
  }

  return (
    <PinnedThreePullsStage
      activeAct={activeAct}
      onSyncFromScroll={handleSyncFromScroll}
      onSelectActTab={handleSelectActTab}
      renderContent={() =>
        activeAct === 0 ? renderActI() : activeAct === 1 ? renderActII() : renderActIII()
      }
    />
  );
}
