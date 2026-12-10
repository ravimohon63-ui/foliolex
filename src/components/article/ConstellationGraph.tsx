import { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, Compass, X } from 'lucide-react';
import { m } from 'motion/react';
import { MOTION_SPRINGS, useMotionOk } from '../../motion';
import {
  buildConstellationGraph,
  type ConstellationInputNode,
  type ConstellationNode,
} from '../../utils/constellationLayout';

interface ConstellationGraphProps {
  open: boolean;
  centerTitle: string;
  entities: readonly ConstellationInputNode[];
  onClose: () => void;
  onPeekEntity: (title: string) => void;
  onOpenFullArticle: (title: string) => void;
}

export function ConstellationGraph({
  open,
  centerTitle,
  entities,
  onClose,
  onPeekEntity,
  onOpenFullArticle,
}: ConstellationGraphProps) {
  const motionOk = useMotionOk();
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [selectedNode, setSelectedNode] = useState<ConstellationNode | null>(null);

  const graph = useMemo(
    () => buildConstellationGraph(centerTitle, entities),
    [centerTitle, entities],
  );

  useEffect(() => {
    if (!open) return;
    setSelectedNode(graph.nodes[1] ?? graph.nodes[0] ?? null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, graph.nodes, onClose]);

  if (!open) return null;

  const activeId = hoveredId ?? selectedNode?.id ?? null;

  return (
    <div
      className="no-print fixed inset-0 z-[var(--z-sheet)] flex items-center justify-center p-3 sm:p-6"
      role="presentation"
    >
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 bg-[var(--ink)]/55"
      />

      <m.section
        role="dialog"
        aria-modal="true"
        aria-label={`Entity constellation for ${centerTitle}`}
        data-testid="constellation-dialog"
        initial={motionOk ? { y: 20, scale: 0.96, opacity: 0 } : false}
        animate={{ y: 0, scale: 1, opacity: 1 }}
        transition={motionOk ? MOTION_SPRINGS.press : { duration: 0 }}
        className="ds-card-riso relative z-10 flex w-full max-w-4xl flex-col overflow-hidden bg-[var(--paper)] text-[var(--ink)]"
      >
        {/* Top Plate Header */}
        <div className="flex items-center justify-between gap-4 border-b-2 border-[var(--ink)] bg-[var(--paper-2)] px-4 py-3.5 sm:px-6">
          <div className="min-w-0">
            <span className="ds-eyebrow flex items-center gap-2">
              <Compass className="h-3.5 w-3.5 text-[var(--plate-ink)]" aria-hidden="true" strokeWidth={1.75} />
              <span>Entity Constellation · {graph.nodes.length - 1} Linked Subjects</span>
            </span>
            <h2 className="ds-headline-sm mt-1 truncate text-[22px] sm:text-[26px]">
              {centerTitle}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close entity constellation"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center border-[1.5px] border-[var(--ink)] bg-[var(--paper-3)] text-[var(--ink)] hover:bg-[var(--tan)] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" strokeWidth={1.75} />
          </button>
        </div>

        {/* Interactive Risograph Vector Canvas */}
        <div className="relative bg-[var(--paper)] p-3 sm:p-6">
          <div className="relative border border-[var(--rule)] bg-[var(--paper-2)]">
            <svg
              viewBox={`0 0 ${graph.width} ${graph.height}`}
              className="block h-auto w-full max-h-[56vh] select-none"
              role="img"
              aria-label={`Interactive node constellation centered on ${centerTitle}`}
            >
              {/* Concentric press guide rings */}
              <circle
                cx={graph.width / 2}
                cy={graph.height / 2}
                r={Math.min(graph.width, graph.height) * 0.28}
                fill="none"
                stroke="var(--rule)"
                strokeDasharray="3 4"
              />
              <circle
                cx={graph.width / 2}
                cy={graph.height / 2}
                r={Math.min(graph.width, graph.height) * 0.42}
                fill="none"
                stroke="var(--rule-2)"
                strokeDasharray="3 4"
              />

              {/* Edges */}
              {graph.edges.map((edge) => {
                const isLit =
                  activeId !== null &&
                  (edge.sourceId === activeId || edge.targetId === activeId);
                return (
                  <line
                    key={edge.id}
                    x1={edge.x1}
                    y1={edge.y1}
                    x2={edge.x2}
                    y2={edge.y2}
                    stroke={isLit ? 'var(--plate)' : 'var(--ink)'}
                    strokeOpacity={isLit ? 0.95 : 0.2}
                    strokeWidth={isLit ? 2.2 : 1.1}
                    strokeDasharray={edge.id.startsWith('cross-') ? '3 3' : undefined}
                  />
                );
              })}

              {/* Nodes */}
              {graph.nodes.map((node) => {
                const isLit = activeId === node.id;
                return (
                  <g
                    key={node.id}
                    transform={`translate(${node.x}, ${node.y})`}
                    data-cursor="loupe"
                    tabIndex={0}
                    role="button"
                    aria-label={
                      node.isCenter
                        ? `Current article: ${node.title}`
                        : `Inspect ${node.title} (${node.weight} mentions)`
                    }
                    onMouseEnter={() => setHoveredId(node.id)}
                    onMouseLeave={() => setHoveredId(null)}
                    onFocus={() => setSelectedNode(node)}
                    onClick={() => {
                      setSelectedNode(node);
                      if (!node.isCenter) {
                        onPeekEntity(node.title);
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedNode(node);
                        if (!node.isCenter) {
                          onPeekEntity(node.title);
                        }
                      }
                    }}
                    className="cursor-pointer focus:outline-none"
                  >
                    {/* Misregistered Amber halo when active/center */}
                    {(node.isCenter || isLit) && (
                      <circle
                        cx={2}
                        cy={2}
                        r={node.radius + 3}
                        fill="var(--plate)"
                      />
                    )}

                    <circle
                      cx={0}
                      cy={0}
                      r={node.radius}
                      fill={
                        node.isCenter
                          ? 'var(--ink)'
                          : isLit
                            ? 'var(--plate)'
                            : 'var(--paper-3)'
                      }
                      stroke="var(--ink)"
                      strokeWidth={node.isCenter ? 2 : 1.5}
                    />

                    {/* Pill label behind outer text for zero overlap muddiness */}
                    <text
                      x={0}
                      y={node.radius + 14}
                      textAnchor="middle"
                      fill="var(--ink)"
                      fontSize={node.isCenter ? 12.5 : 10.5}
                      fontWeight={node.isCenter || isLit ? 700 : 600}
                      fontFamily="var(--font-ui)"
                      className="pointer-events-none"
                    >
                      {node.title.length > 22 ? `${node.title.slice(0, 20)}…` : node.title}
                    </text>

                    {!node.isCenter && (
                      <text
                        x={0}
                        y={3.5}
                        textAnchor="middle"
                        fill={isLit ? 'var(--on-plate)' : 'var(--ink)'}
                        fontSize={9}
                        fontWeight={700}
                        fontFamily="var(--font-mono)"
                        className="pointer-events-none"
                      >
                        {node.weight}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Footer Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--rule)] bg-[var(--paper-2)] px-4 py-3 sm:px-6">
          <div className="min-w-0">
            {selectedNode ? (
              <p className="ds-mono text-[11px] font-semibold text-[var(--ink-2)] truncate">
                SELECTED: <strong className="text-[var(--ink)]">{selectedNode.title}</strong>
                {!selectedNode.isCenter && ` · ${selectedNode.weight} citation mention${selectedNode.weight === 1 ? '' : 's'}`}
              </p>
            ) : (
              <p className="ds-mono text-[11px] text-[var(--ink-3)]">
                Click any node to pull an entity preview card
              </p>
            )}
          </div>

          {selectedNode && !selectedNode.isCenter && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onPeekEntity(selectedNode.title)}
                className="ds-pill-sm"
              >
                Peek card
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenFullArticle(selectedNode.title);
                }}
                className="ds-pill-sm"
              >
                <span>Open edition</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" strokeWidth={1.75} />
              </button>
            </div>
          )}
        </div>
      </m.section>
    </div>
  );
}
