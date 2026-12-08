import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import type { DepthLevel } from '../utils/depthRewrite';
import { Colophon } from './ds/Colophon';
import { ConflictCard } from './ds/ConflictCard';
import { DepthJugControl } from './ds/DepthJugControl';
import { DiffBlock } from './ds/DiffBlock';
import { FolioLogoMark } from './ds/FolioLogoMark';
import { Headline } from './ds/Headline';
import { KeyFactsTable } from './ds/KeyFactsTable';
import { PillButton } from './ds/PillButton';
import { PlateMark } from './ds/PlateMark';
import { ReceiptStub } from './ds/ReceiptStub';
import { RevealSection } from './ds/RevealSection';
import { SourceTierMeter } from './ds/SourceTierMeter';
import { ThemeToggle } from './ds/ThemeToggle';
import { TimelinePanel } from './ds/TimelinePanel';

interface SpecimensPageProps {
  onBack: () => void;
  onNavigate: (href: string) => void;
}

const SWATCHES = [
  { name: 'Vellum / Obsidian Canvas', varName: '--cream', hexLight: '#F4EFE6', hexDark: '#101113' },
  { name: 'Raised Sheet / Study Slate', varName: '--cream-2', hexLight: '#FAF7F2', hexDark: '#17181C' },
  { name: 'Receipt Paper / Slip', varName: '--cream-3', hexLight: '#FFFFFF', hexDark: '#1E2025' },
  { name: 'Ink / Alabaster Parchment', varName: '--ink', hexLight: '#171614', hexDark: '#ECE7DF' },
  { name: 'Amber / Candlelight', varName: '--orange', hexLight: '#E58D35', hexDark: '#D8964C' },
  { name: 'Amber Ink / Accent Text', varName: '--orange-ink', hexLight: '#9A4204', hexDark: '#E8B77D' },
  { name: 'Clay / Conflict', varName: '--clay', hexLight: '#A33720', hexDark: '#E88B72' },
  { name: 'Sage / Verified', varName: '--sage', hexLight: '#2C5D2A', hexDark: '#8EC583' },
] as const;

export function SpecimensPage({ onBack, onNavigate }: SpecimensPageProps) {
  const [jugDepth, setJugDepth] = useState<DepthLevel>('standard');
  const [showingSource, setShowingSource] = useState(false);

  return (
    <div className="min-h-screen flex flex-col bg-[var(--cream)] text-[var(--ink)]">
      <header className="mx-auto flex w-full max-w-[1040px] flex-wrap items-center justify-between gap-4 border-b border-[var(--rule)] px-4 py-5 sm:px-8">
        <div className="flex items-center gap-6">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2.5 rounded-md cursor-pointer"
          >
            <FolioLogoMark size={22} />
            <span className="ds-headline-sm text-[22px]">Folio</span>
          </button>
          <button type="button" onClick={onBack} className="ds-nav-link">
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Home</span>
          </button>
        </div>
        <div className="flex items-center gap-4">
          <PlateMark label="DESIGN SYSTEM 2.0" className="hidden sm:inline-flex" />
          <ThemeToggle compact />
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1040px] flex-1 space-y-12 px-4 pt-8 pb-16 sm:px-8 sm:pt-10 sm:pb-20">
        <div className="border-b border-[var(--rule-strong)] pb-6">
          <span className="ds-eyebrow">Living Print Specimens</span>
          <Headline className="mt-2">Folio System 2.0</Headline>
          <p className="mt-4 ds-serif text-[19px] text-[var(--ink-2)] max-w-[54ch]">
            Every surface, ink variable, reading measure, torn stub, conflict card, and vessel
            state in Warm Vellum (Light) and Nocturnal Study (Dark).
          </p>
        </div>

        {/* Ink Swatches */}
        <RevealSection>
          <span className="ds-eyebrow block mb-4">01 / Semantic Inks</span>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {SWATCHES.map((s) => (
              <div key={s.name} className="ds-card-riso ds-card-riso-interactive p-4">
                <div
                  className="mb-3 h-12 w-full rounded-lg border border-[var(--rule-strong)]"
                  style={{ backgroundColor: `var(${s.varName})` }}
                />
                <p className="ds-ui text-[12.5px] font-semibold">{s.name}</p>
                <p className="ds-mono mt-0.5 text-[10px] text-[var(--ink-3)]">
                  {s.hexLight} · {s.hexDark}
                </p>
              </div>
            ))}
          </div>
        </RevealSection>

        {/* Typography Hierarchy */}
        <RevealSection className="ds-card-riso p-5 sm:p-7 space-y-5">
          <span className="ds-eyebrow block">02 / 2+1 Typographic Architecture</span>
          <p className="ds-headline text-[36px] sm:text-[44px]">Fraunces Optical Display</p>
          <h2 className="ds-section-heading">Section Heading · Hairline Discipline</h2>
          <p className="ds-article-prose ds-drop-cap">
            Fraunces carries both sculptural display and long-form reading at 19px over 1.70
            leading with a 68ch measure, paired with Plus Jakarta Sans UI controls and JetBrains
            Mono provenance marks.
          </p>
          <div className="flex flex-wrap items-center gap-4 pt-2">
            <PillButton>Plus Jakarta Sans Control</PillButton>
            <span className="ds-mono text-[11px] font-bold text-[var(--orange-ink)]">
              [12] JetBrains Mono Provenance Mark
            </span>
          </div>
        </RevealSection>

        {/* Interactive Components */}
        <RevealSection className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="ds-card-riso p-5 sm:p-6 space-y-4">
            <span className="ds-eyebrow block">03 / Depth Jug &amp; Tier Meter</span>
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
            onJumpToParagraph={() => {}}
          />
        </div>
      </main>

      <Colophon onNavigate={onNavigate} />
    </div>
  );
}
