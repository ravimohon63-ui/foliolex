import { useState } from 'react';
import { ArrowLeft, Check, Copy, Play } from 'lucide-react';
import { m } from 'motion/react';
import { COLOR_SWATCHES, THEME_TOKENS, getContrastRatio } from '../design-system/tokens';
import { MOTION_DURATIONS_S, MOTION_EASE_ARRAY, MOTION_SPRINGS, useMotionOk } from '../motion';
import type { DepthLevel } from '../utils/depthRewrite';
import { Colophon } from './ds/Colophon';
import { ConflictCard } from './ds/ConflictCard';
import { DepthJugControl } from './ds/DepthJugControl';
import { DiffBlock } from './ds/DiffBlock';
import { FolioLogoMark } from './ds/FolioLogoMark';
import { KeyFactsTable } from './ds/KeyFactsTable';
import { PillButton } from './ds/PillButton';
import { PlateMark } from './ds/PlateMark';
import { PressJamIllustration } from './ds/PressJamIllustration';
import { PressRun } from './ds/PressRun';
import { QueryFlag } from './ds/QueryFlag';
import { ReceiptStub } from './ds/ReceiptStub';
import { RevealSection } from './ds/RevealSection';
import { SourceTierMeter } from './ds/SourceTierMeter';
import { Stamp } from './ds/Stamp';
import { ThemeToggle } from './ds/ThemeToggle';
import { TimelinePanel } from './ds/TimelinePanel';

interface SpecimensPageProps {
  onBack: () => void;
  onNavigate: (href: string) => void;
}

export function SpecimensPage({ onBack, onNavigate }: SpecimensPageProps) {
  const motionOk = useMotionOk();
  const [jugDepth, setJugDepth] = useState<DepthLevel>('standard');
  const [showingSource, setShowingSource] = useState(false);
  const [stampAnimKey, setStampAnimKey] = useState(0);
  const [motionReplayKey, setMotionReplayKey] = useState(0);
  const [copiedCss, setCopiedCss] = useState(false);

  // Interactive variable font specimen axes
  const [axisWght, setAxisWght] = useState(800);
  const [axisWdth, setAxisWdth] = useState(75);
  const [axisOpsz, setAxisOpsz] = useState(56);

  const fontCssSnippet = `font-family: var(--font-display);\nfont-variation-settings: "wdth" ${axisWdth}, "wght" ${axisWght};\nfont-size: ${axisOpsz}px;`;

  const copySnippet = async () => {
    try {
      await navigator.clipboard.writeText(fontCssSnippet);
      setCopiedCss(true);
      window.setTimeout(() => setCopiedCss(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--paper)] text-[var(--ink)]">
      <header className="mx-auto flex w-full max-w-[1280px] flex-wrap items-center justify-between gap-4 border-b border-[var(--rule)] px-4 py-4 sm:px-8">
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
        <div className="flex items-center gap-4">
          <PlateMark label="PROOF SHEET 2.0" cropMarks className="hidden sm:inline-flex" />
          <ThemeToggle compact />
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1280px] flex-1 space-y-14 px-4 pt-8 pb-16 sm:px-8 sm:pt-10 sm:pb-20">
        <div className="ds-ink-rule pb-6 pt-4">
          <span className="ds-eyebrow">Living Type &amp; Plate Bench</span>
          <div className="relative mt-2 select-none">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-0 left-0 ds-headline ds-overprint-plate text-[clamp(48px,10vw,128px)] leading-[0.86] tracking-[-0.03em]"
              style={{ transform: 'translate3d(4px, 4px, 0)' }}
            >
              Specimens
            </span>
            <h1 className="relative z-[1] ds-headline text-[clamp(48px,10vw,128px)] leading-[0.86] tracking-[-0.03em]">
              Specimens
            </h1>
          </div>
          <p className="mt-5 ds-serif text-[19.5px] leading-[1.6] text-[var(--ink-2)] max-w-[58ch]">
            Every ink token, variable font axis, hard-edged plate, proofreader’s mark, and motion
            spring governing Folio across Proof Paper and Night Press.
          </p>
        </div>

        {/* 01 / Inks & Live WCAG Contrast */}
        <RevealSection>
          <span className="ds-eyebrow block mb-4">01 / Semantic Inks &amp; WCAG Contrast</span>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {COLOR_SWATCHES.map((s) => {
              const lightVal = THEME_TOKENS.light[s.key];
              const darkVal = THEME_TOKENS.dark[s.key];
              const lightRatio = getContrastRatio(lightVal, THEME_TOKENS.light.paper).toFixed(1);
              const darkRatio = getContrastRatio(darkVal, THEME_TOKENS.dark.paper).toFixed(1);
              return (
                <div key={s.key} className="ds-card-riso p-4">
                  <div
                    className="mb-3 h-12 w-full border-[1.5px] border-[var(--ink)]"
                    style={{ backgroundColor: `var(${s.cssVar})` }}
                  />
                  <p className="ds-ui text-[13px] font-bold">{s.name}</p>
                  <p className="ds-ui mt-0.5 text-[11.5px] text-[var(--ink-2)]">{s.role}</p>
                  <p className="ds-mono mt-2 text-[10px] text-[var(--ink-3)]">
                    Light {lightRatio}:1 · Dark {darkRatio}:1
                  </p>
                </div>
              );
            })}
          </div>
        </RevealSection>

        {/* 02 / Interactive Variable Font Axis Tester */}
        <RevealSection className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7 ds-card-riso p-6 flex flex-col justify-between gap-6">
            <div>
              <span className="ds-eyebrow block mb-3">02 / Variable Axes &amp; Copy Snippet</span>
              <p
                style={{
                  fontFamily: 'var(--font-display)',
                  fontVariationSettings: `"wdth" ${axisWdth}, "wght" ${axisWght}`,
                  fontSize: `${axisOpsz}px`,
                  lineHeight: 0.96,
                }}
                className="text-[var(--ink)] break-words"
              >
                Proof Sheet Specimen
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--rule)] pt-4">
              <pre className="ds-mono text-[11px] text-[var(--ink-2)] overflow-x-auto">
                {fontCssSnippet}
              </pre>
              <PillButton size="sm" onClick={() => void copySnippet()}>
                {copiedCss ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedCss ? 'Copied CSS' : 'Copy CSS'}</span>
              </PillButton>
            </div>
          </div>

          <div className="lg:col-span-5 ds-card-riso p-6 space-y-5">
            <span className="ds-eyebrow block">Interactive Font Sliders</span>
            <label className="block space-y-1.5">
              <div className="flex justify-between ds-mono text-[11px]">
                <span>Weight (wght)</span>
                <span className="text-[var(--plate-ink)] font-bold">{axisWght}</span>
              </div>
              <input
                type="range"
                min={300}
                max={800}
                step={50}
                value={axisWght}
                onChange={(e) => setAxisWght(Number(e.target.value))}
                className="w-full accent-[var(--plate)] cursor-pointer"
              />
            </label>

            <label className="block space-y-1.5">
              <div className="flex justify-between ds-mono text-[11px]">
                <span>Width (wdth)</span>
                <span className="text-[var(--plate-ink)] font-bold">{axisWdth}</span>
              </div>
              <input
                type="range"
                min={75}
                max={100}
                step={1}
                value={axisWdth}
                onChange={(e) => setAxisWdth(Number(e.target.value))}
                className="w-full accent-[var(--plate)] cursor-pointer"
              />
            </label>

            <label className="block space-y-1.5">
              <div className="flex justify-between ds-mono text-[11px]">
                <span>Size (opsz)</span>
                <span className="text-[var(--plate-ink)] font-bold">{axisOpsz}px</span>
              </div>
              <input
                type="range"
                min={28}
                max={72}
                step={2}
                value={axisOpsz}
                onChange={(e) => setAxisOpsz(Number(e.target.value))}
                className="w-full accent-[var(--plate)] cursor-pointer"
              />
            </label>
          </div>
        </RevealSection>

        {/* 03 / Plates, Marks & Press-Jam Art */}
        <RevealSection className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="ds-card-riso p-6 space-y-5">
            <span className="ds-eyebrow block">03 / Plates, Controls &amp; Marks</span>
            <div className="flex flex-wrap items-center gap-4">
              <PillButton variant="default">Default Plate</PillButton>
              <PillButton variant="primary">Primary Ink Plate</PillButton>
              <PillButton size="sm">Compact 32px</PillButton>
              <PillButton disabled>Disabled</PillButton>
            </div>

            <div className="ds-search-shell px-4 py-2">
              <input
                type="search"
                readOnly
                value=""
                placeholder="Typesetting stick — 2px ink · 4px plate…"
                aria-label="Typesetting stick specimen"
                className="w-full bg-transparent text-[15px] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-1">
              <Stamp key={`stet-${stampAnimKey}`} kind="stet" animate />
              <Stamp key={`ver-${stampAnimKey}`} kind="verified" animate />
              <Stamp key={`qry-${stampAnimKey}`} kind="query" animate />
              <QueryFlag />
              <PillButton size="sm" onClick={() => setStampAnimKey((k) => k + 1)}>
                Replay Stamp
              </PillButton>
            </div>

            <PressRun caption="Pulling a proof…" />

            <div className="grid grid-cols-3 gap-3 border-t border-[var(--rule)] pt-4 text-center">
              <div>
                <PressJamIllustration kind="tray" />
                <span className="ds-mono mt-1 block text-[10px] text-[var(--ink-3)]">Empty tray</span>
              </div>
              <div>
                <PressJamIllustration kind="crumpled" />
                <span className="ds-mono mt-1 block text-[10px] text-[var(--ink-3)]">Misprint</span>
              </div>
              <div>
                <PressJamIllustration kind="spill" />
                <span className="ds-mono mt-1 block text-[10px] text-[var(--ink-3)]">Ink spill</span>
              </div>
            </div>
          </div>

          {/* 04 / Live Motion Replay Bench */}
          <div className="ds-card-riso p-6 space-y-5">
            <div className="flex items-center justify-between gap-4">
              <span className="ds-eyebrow">04 / Motion Springs &amp; Curves</span>
              <PillButton size="sm" onClick={() => setMotionReplayKey((k) => k + 1)}>
                <Play className="h-3.5 w-3.5" aria-hidden="true" strokeWidth={1.75} />
                <span>Replay Motion</span>
              </PillButton>
            </div>

            <div key={motionReplayKey} className="space-y-4 border-t border-[var(--rule)] pt-4">
              {(
                [
                  ['stamp (520/25)', MOTION_SPRINGS.stamp],
                  ['press (380/32)', MOTION_SPRINGS.press],
                  ['snap (420/34)', MOTION_SPRINGS.snap],
                  ['settle (260/30)', MOTION_SPRINGS.settle],
                  ['pour (120/16/1.2)', MOTION_SPRINGS.pour],
                  ['press ease (320ms)', { duration: MOTION_DURATIONS_S.d320, ease: MOTION_EASE_ARRAY.press }],
                ] as const
              ).map(([label, transition]) => (
                <div key={label} className="space-y-1.5">
                  <div className="flex items-center justify-between ds-mono text-[10.5px] text-[var(--ink-2)]">
                    <span>{label}</span>
                  </div>
                  <div className="relative h-6 border border-[var(--ink)] bg-[var(--paper-3)] overflow-hidden">
                    <m.div
                      initial={motionOk ? { x: 0 } : false}
                      animate={{ x: 220 }}
                      transition={motionOk ? transition : { duration: 0 }}
                      className="h-full w-10 border-r border-[var(--ink)] bg-[var(--plate)]"
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="border-t border-[var(--rule)] pt-4 flex items-center justify-between gap-2">
              <span className="ds-mono text-[10.5px] text-[var(--ink-3)]">
                Contract documented in docs/MOTION.md
              </span>
              <button
                type="button"
                onClick={() => onNavigate('/colophon')}
                className="ds-mono text-[11px] font-bold underline decoration-[var(--plate)] underline-offset-4 cursor-pointer"
              >
                Open Colophon →
              </button>
            </div>
          </div>
        </RevealSection>

        {/* 05 / Interactive Modules */}
        <RevealSection className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="ds-card-riso p-6 space-y-4">
            <span className="ds-eyebrow block">05 / Depth Jug &amp; Tier Meter</span>
            <DepthJugControl
              variant="inline"
              depth={jugDepth}
              onSelectDepth={setJugDepth}
              isRewriting={false}
              showingSourceWording={showingSource}
              onToggleSourceWording={() => setShowingSource((v) => !v)}
              diffCount={2}
            />
            <SourceTierMeter tier="peer-reviewed" tierLabel="Peer-reviewed" reliability={3} />
            <SourceTierMeter tier="primary" tierLabel="Primary source" reliability={3} />
            <SourceTierMeter tier="press" tierLabel="Journalism" reliability={2} />
          </div>

          <div className="space-y-4">
            <ReceiptStub
              receipt={{
                key: 'spec-1',
                sentenceText: 'Chloroplasts contain chlorophylls a and b inside thylakoid membranes.',
                refIds: ['ref-1'],
                paragraphIndex: 0,
              }}
              references={[
                {
                  id: 'ref-1',
                  label: '1',
                  text: 'Blankenship, Robert E. (2014). Molecular Mechanisms of Photosynthesis. Wiley-Blackwell.',
                  url: 'https://en.wikipedia.org/wiki/Photosynthesis',
                },
              ]}
              disagreement={null}
              verificationByRefId={{
                'ref-1': {
                  refId: 'ref-1',
                  verdict: 'supports',
                  matchScore: 92,
                  quotedPassage:
                    'Reaction centers and antenna complexes sit in thylakoid membranes binding chlorophylls a and b.',
                  rationale: 'Direct lexical & structural alignment confirmed in cited reference.',
                  sourceUrl: 'https://en.wikipedia.org/wiki/Photosynthesis',
                },
              }}
              verifyingRefIds={{}}
              onVerifyRef={() => {}}
              onClose={() => {}}
              onFocusSentence={() => {}}
              isFocused
            />
          </div>
        </RevealSection>

        <ConflictCard
          id="specimen-conflict"
          conflict={{
            refIds: ['1'],
            opposingRefIds: ['2'],
            note: 'Primary estimates for the initial dating range vary by two decades across early archival publications.',
            claimA: 'Publication dates the earliest draft of the table to 1842.',
            claimB: 'Annotated correspondence dates final tabular revisions to 1843.',
            verifiedByLlm: true,
          }}
          referencesById={{
            '1': { id: '1', label: '1', text: 'Babbage Archive Letters, 1842.', url: null },
            '2': { id: '2', label: '2', text: 'Scientific Memoirs Vol. 3, 1843.', url: null },
          }}
          onOpenReceiptIds={() => {}}
        />

        <DiffBlock
          level={jugDepth === 'standard' ? 'simple' : jugDepth}
          totalSentences={12}
          showingSourceWording={showingSource}
          onToggleSourceWording={() => setShowingSource((v) => !v)}
          diffs={[
            {
              id: 'spec-diff-1',
              sectionTitle: 'Overview',
              originalText:
                'Oxygenic photosynthesis synthesizes ATP and NADPH through light-dependent thylakoid reactions.',
              rewrittenText:
                'Plants capture sunlight in green leaf structures to build energy-carrying molecules.',
              refIds: ['1'],
              kind: 'modified',
            },
          ]}
        />

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <KeyFactsTable
            wikidataId="Q7259"
            facts={[
              { propertyId: 'P569', label: 'Born', value: '10 Dec 1815' },
              { propertyId: 'P106', label: 'Occupation', value: 'Mathematician · Writer' },
              { propertyId: 'P800', label: 'Notable work', value: 'Notes on the Analytical Engine' },
            ]}
          />
          <TimelinePanel
            events={[
              {
                id: 'spec-t1',
                year: 1833,
                dateLabel: '1833',
                text: 'First met Charles Babbage and examined the Difference Engine prototype.',
                paragraphIndex: 0,
              },
              {
                id: 'spec-t2',
                year: 1843,
                dateLabel: '1843',
                text: 'Published translated Menabrea paper with Algorithm Note G.',
                paragraphIndex: 2,
              },
            ]}
            places={[
              {
                id: 'london',
                name: 'London',
                region: 'United Kingdom',
                lat: 51.51,
                lon: -0.13,
                x: 99.9,
                y: 21.4,
                mentions: 4,
                paragraphIndex: 0,
              },
              {
                id: 'paris',
                name: 'Paris',
                region: 'France',
                lat: 48.86,
                lon: 2.35,
                x: 101.3,
                y: 22.9,
                mentions: 2,
                paragraphIndex: 2,
              },
            ]}
            onJumpToParagraph={() => {}}
          />
        </div>
      </main>

      <Colophon onNavigate={onNavigate} />
    </div>
  );
}
