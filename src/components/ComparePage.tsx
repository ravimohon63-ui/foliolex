import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowUpRight, GitCompareArrows } from 'lucide-react';
import {
  fetchWikidataKeyFacts,
  fetchWikipediaOutcome,
} from '../services/wikipedia';
import { fetchWikipediaReceipts } from '../services/wikipediaCitations';
import { buildArticleHref, buildCompareHref } from '../utils/routing';
import {
  inferReferenceMetadata,
  type ArticleReference,
} from '../utils/sourceReceipts';
import type {
  ArticleBlock,
  KeyFactRow,
  WikipediaArticle,
} from '../utils/wikipediaParser';
import { Colophon } from './ds/Colophon';
import { FolioLogoMark } from './ds/FolioLogoMark';
import { PressRun } from './ds/PressRun';
import { ReceiptStub } from './ds/ReceiptStub';
import { RevealSection } from './ds/RevealSection';
import { ThemeToggle } from './ds/ThemeToggle';

interface ComparePageProps {
  initialA?: string;
  initialB?: string;
  onBack: () => void;
  onNavigate: (href: string) => void;
  onOpenArticle: (title: string) => void;
}

interface SideBundle {
  article: WikipediaArticle | null;
  facts: KeyFactRow[];
  refsById: Record<string, ArticleReference>;
  blocks: ArticleBlock[];
  loading: boolean;
  error: string | null;
}

interface SharedLinkPair {
  id: string;
  kind: 'fact' | 'source';
  label: string;
  detailA: string;
  detailB: string;
  refA?: ArticleReference;
  refB?: ArticleReference;
}

const EMPTY_SIDE: SideBundle = {
  article: null,
  facts: [],
  refsById: {},
  blocks: [],
  loading: false,
  error: null,
};

async function loadSideBundle(title: string, signal: AbortSignal): Promise<SideBundle> {
  const clean = title.trim();
  if (!clean) return EMPTY_SIDE;
  const outcome = await fetchWikipediaOutcome(clean, signal);
  if (outcome?.kind !== 'article') {
    return { ...EMPTY_SIDE, error: `Could not find "${clean}"` };
  }
  const [facts, receipts] = await Promise.all([
    outcome.article.wikidataId
      ? fetchWikidataKeyFacts(outcome.article.wikidataId, signal).catch(() => [])
      : Promise.resolve([]),
    fetchWikipediaReceipts(outcome.article.pageId, signal).catch(() => null),
  ]);
  return {
    article: outcome.article,
    facts,
    refsById: receipts?.referencesById ?? {},
    blocks: receipts && receipts.blocks.length > 0 ? receipts.blocks : outcome.article.blocks,
    loading: false,
    error: null,
  };
}

export function ComparePage({
  initialA = 'Quantum computing',
  initialB = 'Artificial intelligence',
  onBack,
  onNavigate,
  onOpenArticle,
}: ComparePageProps) {
  const [inputA, setInputA] = useState(initialA || 'Quantum computing');
  const [inputB, setInputB] = useState(initialB || 'Artificial intelligence');
  const [sideA, setSideA] = useState<SideBundle>(EMPTY_SIDE);
  const [sideB, setSideB] = useState<SideBundle>(EMPTY_SIDE);
  const [registerRatio, setRegisterRatio] = useState(0); // 0 = side by side, 100 = tight optical register overlap
  const [plateMode, setPlateMode] = useState<'split' | 'wipe'>('split');
  const [wipePercent, setWipePercent] = useState(50);
  const [mobileTab, setMobileTab] = useState<'a' | 'b' | 'shared'>('a');
  const [hoveredSharedId, setHoveredSharedId] = useState<string | null>(null);
  const [activeStub, setActiveStub] = useState<{
    sentence: string;
    refs: ArticleReference[];
  } | null>(null);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const wipeStageRef = useRef<HTMLDivElement | null>(null);
  const rowRefsA = useRef<Record<string, HTMLElement | null>>({});
  const rowRefsB = useRef<Record<string, HTMLElement | null>>({});
  const [threadCoords, setThreadCoords] = useState<
    Array<{ id: string; x1: number; y1: number; x2: number; y2: number }>
  >([]);

  const runCompare = (a: string, b: string) => {
    const controller = new AbortController();
    setActiveStub(null);

    if (a.trim()) {
      setSideA((prev) => ({ ...prev, loading: true, error: null }));
      loadSideBundle(a, controller.signal)
        .then((res) => !controller.signal.aborted && setSideA(res))
        .catch(() => !controller.signal.aborted && setSideA({ ...EMPTY_SIDE, error: 'Load failed' }));
    }
    if (b.trim()) {
      setSideB((prev) => ({ ...prev, loading: true, error: null }));
      loadSideBundle(b, controller.signal)
        .then((res) => !controller.signal.aborted && setSideB(res))
        .catch(() => !controller.signal.aborted && setSideB({ ...EMPTY_SIDE, error: 'Load failed' }));
    }
    return () => controller.abort();
  };

  useEffect(() => {
    const a = initialA || 'Quantum computing';
    const b = initialB || 'Artificial intelligence';
    setInputA(a);
    setInputB(b);
    return runCompare(a, b);
  }, [initialA, initialB]);

  // Compute ONLY genuine shared Wikidata facts (matching propertyId/label) and shared cited domains
  const sharedPairs = useMemo<SharedLinkPair[]>(() => {
    if (!sideA.article || !sideB.article) return [];
    const pairs: SharedLinkPair[] = [];

    const factsBByProp = new Map<string, KeyFactRow>();
    for (const f of sideB.facts) {
      factsBByProp.set(f.propertyId || f.label.toLowerCase(), f);
    }

    for (const fa of sideA.facts) {
      const key = fa.propertyId || fa.label.toLowerCase();
      const fb = factsBByProp.get(key);
      if (fb) {
        pairs.push({
          id: `fact-${key}`,
          kind: 'fact',
          label: fa.label,
          detailA: fa.value,
          detailB: fb.value,
        });
      }
    }

    const refsBByDomain = new Map<string, ArticleReference>();
    for (const r of Object.values(sideB.refsById)) {
      const domain = inferReferenceMetadata(r).domain;
      if (domain && !refsBByDomain.has(domain)) {
        refsBByDomain.set(domain, r);
      }
    }

    const seenDomains = new Set<string>();
    for (const ra of Object.values(sideA.refsById)) {
      const domain = inferReferenceMetadata(ra).domain;
      if (!domain || seenDomains.has(domain)) continue;
      const rb = refsBByDomain.get(domain);
      if (rb) {
        seenDomains.add(domain);
        pairs.push({
          id: `src-${domain}`,
          kind: 'source',
          label: `Shared source: ${domain}`,
          detailA: ra.text.slice(0, 72),
          detailB: rb.text.slice(0, 72),
          refA: ra,
          refB: rb,
        });
      }
      if (seenDomains.size >= 4) break;
    }

    return pairs.slice(0, 8);
  }, [sideA, sideB]);

  // Measure real screen coordinates for SVG registration threads on lg+ desktop
  useEffect(() => {
    if (sharedPairs.length === 0 || registerRatio > 20 || plateMode === 'wipe') {
      setThreadCoords([]);
      return;
    }

    const measure = () => {
      const stage = stageRef.current;
      if (!stage || window.innerWidth < 1024) {
        setThreadCoords([]);
        return;
      }
      const sr = stage.getBoundingClientRect();
      const coords: Array<{ id: string; x1: number; y1: number; x2: number; y2: number }> = [];
      for (const pair of sharedPairs) {
        const elA = rowRefsA.current[pair.id];
        const elB = rowRefsB.current[pair.id];
        if (!elA || !elB) continue;
        const ra = elA.getBoundingClientRect();
        const rb = elB.getBoundingClientRect();
        coords.push({
          id: pair.id,
          x1: ra.right - sr.left,
          y1: ra.top + ra.height / 2 - sr.top,
          x2: rb.left - sr.left,
          y2: rb.top + rb.height / 2 - sr.top,
        });
      }
      setThreadCoords(coords);
    };

    const raf = window.requestAnimationFrame(measure);
    window.addEventListener('resize', measure);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', measure);
    };
  }, [sharedPairs, registerRatio, plateMode]);

  const sharedById = useMemo(() => {
    const map = new Map<string, SharedLinkPair>();
    for (const p of sharedPairs) map.set(p.id, p);
    return map;
  }, [sharedPairs]);

  const renderSide = (side: SideBundle, docRole: 'a' | 'b', label: string) => {
    const accentBorder = docRole === 'a' ? 'border-[var(--ink)]' : 'border-[var(--plate)]';
    const accentLabel = docRole === 'a' ? 'text-[var(--ink)]' : 'text-[var(--plate-ink)]';
    const rowStore = docRole === 'a' ? rowRefsA : rowRefsB;

    if (side.loading) {
      return (
        <div className={`ds-card-riso p-5 sm:p-6 space-y-4 border-2 ${accentBorder}`} aria-busy="true">
          <PressRun caption={`Pulling ${label}…`} />
          <div className="h-4 w-full bg-[var(--tan)]" />
          <div className="h-4 w-5/6 bg-[var(--tan)]" />
          <div className="h-24 w-full bg-[var(--tan)]" />
        </div>
      );
    }

    if (side.error || !side.article) {
      return (
        <div className={`ds-card-riso p-5 sm:p-6 border-2 ${accentBorder}`}>
          <p className={`ds-eyebrow mb-2 ${accentLabel}`}>{label}</p>
          <p className="ds-body text-[var(--ink-2)]">{side.error || 'Enter a topic to compare.'}</p>
        </div>
      );
    }

    const citedParagraphs = side.blocks
      .filter((b) => b.type === 'paragraph' && b.sentences && b.sentences.length > 0)
      .slice(0, 3);

    return (
      <section className={`ds-card-riso p-5 sm:p-6 space-y-5 border-2 ${accentBorder}`}>
        <div className="border-b border-[var(--rule)] pb-4 flex items-baseline justify-between gap-2">
          <div className="min-w-0">
            <span className={`ds-eyebrow ${accentLabel}`}>{label}</span>
            <h2 className="ds-section-heading mt-1.5">{side.article.title}</h2>
          </div>
          <a
            href={buildArticleHref(side.article.title)}
            onClick={(e) => {
              e.preventDefault();
              onOpenArticle(side.article!.title);
            }}
            className="inline-flex items-center gap-1.5 ds-mono text-[11px] font-bold underline decoration-[var(--plate)] decoration-2 underline-offset-4 shrink-0"
          >
            <span>Open</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" strokeWidth={1.75} />
          </a>
        </div>

        {/* Key Facts (top 4, tagging shared rows for SVG threads) */}
        {side.facts.length > 0 && (
          <div className="border border-[var(--rule)] bg-[var(--paper-2)] p-3">
            <p className="ds-mono mb-2 text-[10px] font-bold uppercase tracking-[0.1em] text-[var(--ink-3)]">
              Ledger Facts {side.article.wikidataId ? `(${side.article.wikidataId})` : ''}
            </p>
            <dl className="space-y-1.5">
              {side.facts.slice(0, 4).map((row) => {
                const pairId = `fact-${row.propertyId || row.label.toLowerCase()}`;
                const isShared = sharedById.has(pairId);
                const isHovered = hoveredSharedId === pairId;
                return (
                  <div
                    key={pairId}
                    ref={(el) => {
                      if (isShared) rowStore.current[pairId] = el;
                    }}
                    onMouseEnter={() => isShared && setHoveredSharedId(pairId)}
                    onMouseLeave={() => setHoveredSharedId(null)}
                    className={`flex items-baseline justify-between gap-3 px-2 py-1 text-[12.5px] transition-colors ${
                      isHovered
                        ? 'bg-[var(--plate-soft)] border border-[var(--plate)]'
                        : isShared
                          ? 'border-l-2 border-[var(--plate)] bg-[var(--paper-3)]'
                          : ''
                    }`}
                  >
                    <dt className="ds-mono text-[10.5px] font-bold uppercase text-[var(--ink-3)] shrink-0">
                      {row.label}
                    </dt>
                    <dd className="ds-ui font-medium text-[var(--ink)] text-right truncate">
                      {row.value}
                    </dd>
                  </div>
                );
              })}
            </dl>
          </div>
        )}

        {/* Shared Sources Pins inside this document */}
        {sharedPairs.some((p) => p.kind === 'source') && (
          <div className="space-y-1.5">
            <p className="ds-mono text-[10px] font-bold uppercase tracking-[0.1em] text-[var(--plate-ink)]">
              Shared Reference Domains
            </p>
            {sharedPairs
              .filter((p) => p.kind === 'source')
              .map((p) => {
                const refObj = docRole === 'a' ? p.refA : p.refB;
                const isHovered = hoveredSharedId === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    ref={(el) => {
                      rowStore.current[p.id] = el;
                    }}
                    onMouseEnter={() => setHoveredSharedId(p.id)}
                    onMouseLeave={() => setHoveredSharedId(null)}
                    onClick={() =>
                      refObj &&
                      setActiveStub({
                        sentence: `${side.article!.title} cites ${p.label.replace('Shared source: ', '')}`,
                        refs: [refObj],
                      })
                    }
                    className={`flex w-full items-center justify-between gap-2 border px-2.5 py-1.5 text-left ds-mono text-[11px] cursor-pointer transition-colors ${
                      isHovered
                        ? 'border-[var(--ink)] bg-[var(--plate-soft)]'
                        : 'border-[var(--rule)] bg-[var(--paper-3)] hover:border-[var(--ink)]'
                    }`}
                  >
                    <span className="font-bold truncate">{p.label.replace('Shared source: ', '')}</span>
                    {refObj && <span className="text-[var(--plate-ink)] shrink-0">[{refObj.label}]</span>}
                  </button>
                );
              })}
          </div>
        )}

        <div className="space-y-4">
          <p className="ds-eyebrow">Lead Claims &amp; Receipts</p>
          {citedParagraphs.map((para, pIdx) => (
            <p key={pIdx} className="ds-serif text-[16.5px] leading-[1.6] text-[var(--ink)]">
              {(para.sentences ?? []).slice(0, 2).map((s, sIdx) => {
                const refs = s.refIds
                  .map((id) => side.refsById[id])
                  .filter((r): r is ArticleReference => Boolean(r));
                return (
                  <span key={`${pIdx}-${sIdx}`}>
                    {sIdx > 0 ? ' ' : ''}
                    {s.text}
                    {refs.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setActiveStub({ sentence: s.text, refs })}
                        className="ml-1 inline-flex items-center border-[1.5px] border-[var(--ink)] bg-[var(--plate)] px-1 py-[1px] ds-mono text-[10px] font-bold text-[var(--on-plate)] align-super cursor-pointer"
                      >
                        [{refs[0].label}]
                      </button>
                    )}
                  </span>
                );
              })}
            </p>
          ))}
        </div>
      </section>
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--paper)] text-[var(--ink)]">
      <header className="mx-auto flex w-full max-w-[1280px] items-center justify-between gap-4 border-b border-[var(--rule)] px-4 py-4 sm:px-8">
        <div className="flex items-center gap-6">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2.5 cursor-pointer"
          >
            <FolioLogoMark size={20} />
            <span className="ds-headline-sm text-[20px]">Folio</span>
          </button>
          <button type="button" onClick={onBack} className="ds-nav-link">
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" strokeWidth={1.75} />
            <span>Home</span>
          </button>
        </div>
        <ThemeToggle compact />
      </header>

      <main className="mx-auto w-full max-w-[1240px] flex-1 px-4 pt-8 pb-16 sm:px-8 sm:pt-10 sm:pb-20">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-6 border-b-2 border-[var(--ink)] pb-6">
          <div>
            <span className="ds-eyebrow flex items-center gap-2">
              <GitCompareArrows className="h-3.5 w-3.5" aria-hidden="true" strokeWidth={1.75} />
              <span>Two-Plate Optical Registration</span>
            </span>
            <div className="relative mt-2 select-none">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-0 left-0 ds-headline ds-overprint-plate text-[clamp(48px,9.5vw,124px)] leading-[0.86] tracking-[-0.03em]"
                style={{ transform: 'translate3d(4px, 4px, 0)' }}
              >
                Compare
              </span>
              <h1 className="relative z-[1] ds-headline text-[clamp(48px,9.5vw,124px)] leading-[0.86] tracking-[-0.03em]">
                Compare
              </h1>
            </div>
          </div>

          {/* Desktop Plate Mode + Register Controls */}
          <div className="hidden lg:flex flex-wrap items-center gap-3">
            <div className="inline-flex border-[1.5px] border-[var(--ink)] bg-[var(--paper-2)] p-0.5">
              <button
                type="button"
                onClick={() => setPlateMode('split')}
                className={`px-3 py-1.5 ds-mono text-[10.5px] font-bold uppercase tracking-[0.08em] cursor-pointer transition-colors ${
                  plateMode === 'split'
                    ? 'bg-[var(--ink)] text-[var(--paper)]'
                    : 'text-[var(--ink-2)] hover:text-[var(--ink)]'
                }`}
              >
                Split Plates
              </button>
              <button
                type="button"
                onClick={() => setPlateMode('wipe')}
                className={`px-3 py-1.5 ds-mono text-[10.5px] font-bold uppercase tracking-[0.08em] cursor-pointer transition-colors ${
                  plateMode === 'wipe'
                    ? 'bg-[var(--plate)] text-[var(--on-plate)]'
                    : 'text-[var(--ink-2)] hover:text-[var(--ink)]'
                }`}
              >
                Overprint Loupe
              </button>
            </div>

            {plateMode === 'split' ? (
              <label className="flex items-center gap-3 border-[1.5px] border-[var(--ink)] bg-[var(--paper-2)] px-4 py-2">
                <span className="ds-mono text-[10.5px] font-bold uppercase tracking-[0.08em]">
                  Register
                </span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={registerRatio}
                  onChange={(e) => setRegisterRatio(Number(e.target.value))}
                  aria-label="Overlap Document B plate onto Document A"
                  className="w-28 accent-[var(--plate)] cursor-pointer"
                />
                <span className="ds-mono w-8 text-right text-[10.5px] tabular-nums text-[var(--plate-ink)]">
                  {registerRatio}%
                </span>
              </label>
            ) : (
              <label className="flex items-center gap-3 border-[1.5px] border-[var(--ink)] bg-[var(--paper-2)] px-4 py-2">
                <span className="ds-mono text-[10.5px] font-bold uppercase tracking-[0.08em]">
                  Wipe Split
                </span>
                <input
                  type="range"
                  min={5}
                  max={95}
                  value={wipePercent}
                  onChange={(e) => setWipePercent(Number(e.target.value))}
                  aria-label="Drag overprint registration split"
                  className="w-28 accent-[var(--plate)] cursor-pointer"
                />
                <span className="ds-mono w-8 text-right text-[10.5px] tabular-nums text-[var(--plate-ink)]">
                  {wipePercent}%
                </span>
              </label>
            )}
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            onNavigate(buildCompareHref(inputA, inputB));
          }}
          className="mb-8 grid grid-cols-1 gap-3 sm:grid-cols-12 items-center"
        >
          <input
            type="text"
            value={inputA}
            onChange={(e) => setInputA(e.target.value)}
            placeholder="First topic (Ink plate)…"
            aria-label="First comparison topic"
            className="sm:col-span-5 w-full min-w-0 border-[1.5px] border-[var(--ink)] bg-[var(--paper-3)] px-4 py-2.5 ds-ui text-[14px] font-medium text-[var(--ink)] placeholder:text-[var(--ink-3)]"
          />
          <input
            type="text"
            value={inputB}
            onChange={(e) => setInputB(e.target.value)}
            placeholder="Second topic (Orange plate)…"
            aria-label="Second comparison topic"
            className="sm:col-span-5 w-full min-w-0 border-[1.5px] border-[var(--ink)] bg-[var(--paper-3)] px-4 py-2.5 ds-ui text-[14px] font-medium text-[var(--ink)] placeholder:text-[var(--ink-3)]"
          />
          <button type="submit" className="sm:col-span-2 ds-pill-button primary w-full">
            Compare
          </button>
        </form>

        {/* Mobile Tabs (A | B | Shared) */}
        <div className="mb-6 flex gap-1.5 border-b border-[var(--rule)] pb-3 lg:hidden" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === 'a'}
            data-active={mobileTab === 'a'}
            onClick={() => setMobileTab('a')}
            className="ds-pill-sm"
          >
            Document A
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === 'b'}
            data-active={mobileTab === 'b'}
            onClick={() => setMobileTab('b')}
            className="ds-pill-sm"
          >
            Document B
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === 'shared'}
            data-active={mobileTab === 'shared'}
            onClick={() => setMobileTab('shared')}
            className="ds-pill-sm"
          >
            Shared ({sharedPairs.length})
          </button>
        </div>

        {activeStub && (
          <div className="mb-6">
            <ReceiptStub
              receipt={{
                key: 'compare-stub',
                sentenceText: activeStub.sentence,
                refIds: activeStub.refs.map((r) => r.id),
                paragraphIndex: 0,
              }}
              references={activeStub.refs}
              disagreement={null}
              verificationByRefId={{}}
              verifyingRefIds={{}}
              onVerifyRef={() => {}}
              onClose={() => setActiveStub(null)}
              onFocusSentence={() => {}}
              isFocused
            />
          </div>
        )}

        {/* Mobile Shared view */}
        {mobileTab === 'shared' && (
          <div className="mb-6 space-y-3 lg:hidden">
            {sharedPairs.length === 0 ? (
              <p className="ds-body text-[var(--ink-2)]">
                No overlapping Wikidata properties or shared source domains found between these two articles.
              </p>
            ) : (
              sharedPairs.map((pair) => (
                <div key={pair.id} className="ds-card-riso p-4">
                  <p className="ds-eyebrow mb-2">{pair.label}</p>
                  <p className="ds-ui text-[12.5px] text-[var(--ink)]">A: {pair.detailA}</p>
                  <p className="ds-ui text-[12.5px] text-[var(--plate-ink)] mt-1">B: {pair.detailB}</p>
                </div>
              ))
            )}
          </div>
        )}

        <RevealSection className="relative">
          {plateMode === 'wipe' && (
            <div
              ref={wipeStageRef}
              data-cursor="drag"
              onPointerMove={(e) => {
                if ((e.buttons & 1) === 0 || !wipeStageRef.current) return;
                const rect = wipeStageRef.current.getBoundingClientRect();
                const pct = ((e.clientX - rect.left) / Math.max(rect.width, 1)) * 100;
                setWipePercent(Math.max(5, Math.min(95, Math.round(pct))));
              }}
              onPointerDown={(e) => {
                if (!wipeStageRef.current) return;
                const rect = wipeStageRef.current.getBoundingClientRect();
                const pct = ((e.clientX - rect.left) / Math.max(rect.width, 1)) * 100;
                setWipePercent(Math.max(5, Math.min(95, Math.round(pct))));
              }}
              className="relative hidden lg:block select-none overflow-hidden border-2 border-[var(--ink)] bg-[var(--paper-2)]"
            >
              {/* Ink Plate A base */}
              <div className="w-full">{renderSide(sideA, 'a', 'Document A · Ink Plate')}</div>

              {/* Amber Plate B clipped by split hairline */}
              <div
                className="absolute inset-0 bg-[var(--paper)]"
                style={{ clipPath: `inset(0 0 0 ${wipePercent}%)` }}
              >
                {renderSide(sideB, 'b', 'Document B · Orange Plate')}
              </div>

              {/* Draggable brass registration rule */}
              <div
                aria-hidden="true"
                style={{ left: `${wipePercent}%` }}
                className="pointer-events-none absolute top-0 bottom-0 z-20 w-[2px] -translate-x-1/2 bg-[var(--plate)]"
              >
                <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 border-[1.5px] border-[var(--ink)] bg-[var(--plate)] px-2 py-1 ds-mono text-[9.5px] font-bold uppercase tracking-[0.1em] text-[var(--on-plate)] whitespace-nowrap">
                  ⌖ {wipePercent}%
                </span>
              </div>
            </div>
          )}

          <div
            ref={stageRef}
            className={`relative grid grid-cols-1 gap-8 lg:grid-cols-2 lg:gap-12 ${
              plateMode === 'wipe' ? 'lg:hidden' : ''
            }`}
          >
            {/* Curved Registration SVG Threads between genuine shared pairs on lg+ */}
            {threadCoords.length > 0 && (
              <svg
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-10 hidden h-full w-full lg:block overflow-visible"
              >
                {threadCoords.map((c) => {
                  const midX = (c.x1 + c.x2) / 2;
                  const active = hoveredSharedId === c.id;
                  return (
                    <path
                      key={c.id}
                      d={`M ${c.x1} ${c.y1} C ${midX} ${c.y1}, ${midX} ${c.y2}, ${c.x2} ${c.y2}`}
                      fill="none"
                      stroke="var(--plate)"
                      strokeWidth={active ? '2.5' : '1.5'}
                      strokeOpacity={active ? '1' : '0.65'}
                      strokeDasharray={active ? undefined : '4 3'}
                    />
                  );
                })}
              </svg>
            )}

            <div className={mobileTab === 'a' ? 'block' : 'hidden lg:block'}>
              {renderSide(sideA, 'a', 'Document A · Ink Plate')}
            </div>

            <div
              className={`${mobileTab === 'b' ? 'block' : 'hidden lg:block'} transition-transform duration-150 ${
                registerRatio > 25 ? 'mix-blend-multiply dark:mix-blend-normal' : ''
              }`}
              style={{
                transform:
                  registerRatio > 0
                    ? `translate3d(-${(registerRatio / 100) * 46}%, 0, 0)`
                    : undefined,
              }}
            >
              {renderSide(sideB, 'b', 'Document B · Orange Plate')}
            </div>
          </div>
        </RevealSection>
      </main>

      <Colophon onNavigate={onNavigate} />
    </div>
  );
}
