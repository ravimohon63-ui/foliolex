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
import { SourceTierMeter } from './ds/SourceTierMeter';
import { ThemeToggle } from './ds/ThemeToggle';
import { TimelinePanel } from './ds/TimelinePanel';

interface SpecimensPageProps {
  onBack: () => void;
  onNavigate: (href: string) => void;
}

const SWATCHES = [
  { name: 'Cream / Canvas', varName: '--cream', hexLight: '#EFE4D0', hexDark: '#15110C' },
  { name: 'Cream 2 / Raised', varName: '--cream-2', hexLight: '#F6EEE0', hexDark: '#1E1811' },
  { name: 'Cream 3 / Receipt Paper', varName: '--cream-3', hexLight: '#FAF4E8', hexDark: '#262018' },
  { name: 'Ink / Primary', varName: '--ink', hexLight: '#111111', hexDark: '#F3E9D6' },
  { name: 'Orange / Riso Plate', varName: '--orange', hexLight: '#F4A04A', hexDark: '#F4A04A' },
  { name: 'Tan / Rules & Secondary', varName: '--tan', hexLight: '#D9CBB0', hexDark: '#2E2619' },
  { name: 'Clay / Conflict Semantic', varName: '--clay', hexLight: '#B4442A', hexDark: '#E4795A' },
  { name: 'Sage / Verified Semantic', varName: '--sage', hexLight: '#4B7A47', hexDark: '#8FBE83' },
] as const;

export function SpecimensPage({ onBack, onNavigate }: SpecimensPageProps) {
  const [jugDepth, setJugDepth] = useState<DepthLevel>('standard');
  const [showingSource, setShowingSource] = useState(false);

  return (
    <div className="min-h-screen flex flex-col bg-[var(--cream)] text-[var(--ink)]">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-6 pt-6 pb-4 sm:px-10">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 rounded-md cursor-pointer"
          >
            <FolioLogoMark size={22} />
            <span className="ds-headline-sm text-[22px]">Folio</span>
          </button>
          <PillButton onClick={onBack} className="min-h-[36px] px-3 text-[12px]">
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back</span>
          </PillButton>
        </div>
        <div className="flex items-center gap-3">
          <PlateMark label="DESIGN SYSTEM 2.0" />
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 space-y-14 px-6 pt-6 pb-20 sm:px-10">
        <div className="border-b-2 border-[var(--ink)] pb-6">
          <span className="ds-eyebrow">Living Print Specimens</span>
          <Headline className="mt-2">Folio System 2.0</Headline>
          <p className="mt-3 font-['Newsreader'] text-[19px] text-[var(--ink-2)] max-w-[54ch]">
            Every surface, ink variable, reading measure, torn stub, conflict card, and vessel
            state in Warm Print (Light) and Warm Ink (Dark).
          </p>
        </div>

        {/* Ink Swatches */}
        <section>
          <span className="ds-eyebrow block mb-3">01 / Semantic Inks</span>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {SWATCHES.map((s) => (
              <div key={s.name} className="ds-card-riso rounded-xl p-3">
                <div
                  className="mb-2.5 h-12 w-full rounded-lg border border-[var(--ink)]"
                  style={{ backgroundColor: `var(${s.varName})` }}
                />
                <p className="font-['Archivo'] text-[12px] font-bold">{s.name}</p>
                <p className="ds-mono text-[10px] text-[var(--ink-3)]">
                  {s.hexLight} · {s.hexDark}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Typography Hierarchy */}
        <section className="ds-card-riso rounded-2xl p-6 space-y-4">
          <span className="ds-eyebrow block">02 / Four-Family Typographic Architecture</span>
          <p className="ds-headline text-[42px]">Anton Display Specimen</p>
          <h2 className="ds-section-heading">Newsreader H2 Section Heading (2px offset)</h2>
          <p className="ds-article-prose ds-drop-cap">
            Newsreader carries long-form reading cleanly at 19.5px over 1.68 leading with a 66ch
            measure, paired with Archivo 600 UI pills and JetBrains Mono provenance marks.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <PillButton>Archivo 700 Pill Button</PillButton>
            <span className="ds-mono text-[11px] font-bold text-[var(--orange)]">
              [12] JetBrains Mono Provenance Mark
            </span>
          </div>
        </section>

        {/* Interactive Components */}
        <section className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="ds-card-riso rounded-2xl p-6 space-y-4">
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
        </section>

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
