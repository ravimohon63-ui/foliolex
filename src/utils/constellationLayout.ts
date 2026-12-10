export interface ConstellationInputNode {
  title: string;
  weight?: number;
}

export interface ConstellationNode {
  id: string;
  title: string;
  x: number;
  y: number;
  radius: number;
  weight: number;
  isCenter: boolean;
  ring: number;
}

export interface ConstellationEdge {
  id: string;
  sourceId: string;
  targetId: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  weight: number;
}

export interface ConstellationGraphData {
  width: number;
  height: number;
  nodes: ConstellationNode[];
  edges: ConstellationEdge[];
}

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

export function buildConstellationGraph(
  centerTitle: string,
  entities: readonly ConstellationInputNode[],
  options: { width?: number; height?: number; maxNodes?: number } = {},
): ConstellationGraphData {
  const width = options.width ?? 680;
  const height = options.height ?? 460;
  const maxNodes = options.maxNodes ?? 14;
  const cx = width / 2;
  const cy = height / 2;

  const seen = new Set<string>([centerTitle.trim().toLowerCase()]);
  const uniqueEntities: ConstellationInputNode[] = [];
  for (const ent of entities) {
    const clean = ent.title.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    uniqueEntities.push({ title: clean, weight: Math.max(1, ent.weight ?? 1) });
    if (uniqueEntities.length >= maxNodes) break;
  }

  const centerNode: ConstellationNode = {
    id: 'center',
    title: centerTitle.trim() || 'Article',
    x: cx,
    y: cy,
    radius: 26,
    weight: Math.max(3, uniqueEntities.length),
    isCenter: true,
    ring: 0,
  };

  const outerNodes: ConstellationNode[] = uniqueEntities.map((ent, idx) => {
    const ring = idx < 6 ? 1 : 2;
    const baseDist = ring === 1 ? Math.min(width, height) * 0.28 : Math.min(width, height) * 0.42;
    const angle = idx * GOLDEN_ANGLE - Math.PI / 2;
    const wobble = ((idx % 3) - 1) * 10;
    const dist = baseDist + wobble;
    const r = Math.min(18, 10 + Math.min(6, ent.weight ?? 1));
    return {
      id: `ent-${idx}`,
      title: ent.title,
      x: cx + Math.cos(angle) * dist * 1.15,
      y: cy + Math.sin(angle) * dist * 0.92,
      radius: r,
      weight: ent.weight ?? 1,
      isCenter: false,
      ring,
    };
  });

  // Deterministic collision relaxation (8 passes) so labels/circles never bunch
  const padX = 76;
  const padY = 44;
  for (let pass = 0; pass < 8; pass += 1) {
    for (let i = 0; i < outerNodes.length; i += 1) {
      const a = outerNodes[i];
      // Keep away from center
      const dcx = a.x - centerNode.x;
      const dcy = a.y - centerNode.y;
      const distC = Math.hypot(dcx, dcy) || 1;
      const minCenterDist = 92;
      if (distC < minCenterDist) {
        const push = minCenterDist - distC;
        a.x += (dcx / distC) * push;
        a.y += (dcy / distC) * push;
      }

      // Repel sibling outer nodes
      for (let j = i + 1; j < outerNodes.length; j += 1) {
        const b = outerNodes[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 1;
        const minSep = 74;
        if (dist < minSep) {
          const force = (minSep - dist) * 0.48;
          const nx = (dx / dist) * force;
          const ny = (dy / dist) * force;
          a.x -= nx;
          a.y -= ny;
          b.x += nx;
          b.y += ny;
        }
      }

      a.x = Math.max(padX, Math.min(width - padX, a.x));
      a.y = Math.max(padY, Math.min(height - padY, a.y));
    }
  }

  const nodes = [centerNode, ...outerNodes];
  const edges: ConstellationEdge[] = outerNodes.map((n) => ({
    id: `edge-${n.id}`,
    sourceId: centerNode.id,
    targetId: n.id,
    x1: centerNode.x,
    y1: centerNode.y,
    x2: n.x,
    y2: n.y,
    weight: n.weight,
  }));

  // Connect adjacent ring-1 entities gently if fewer than 10 nodes to show dense web
  for (let i = 0; i < Math.min(outerNodes.length - 1, 5); i += 1) {
    const a = outerNodes[i];
    const b = outerNodes[i + 1];
    if (a.ring === 1 && b.ring === 1 && Math.hypot(a.x - b.x, a.y - b.y) < 190) {
      edges.push({
        id: `cross-${a.id}-${b.id}`,
        sourceId: a.id,
        targetId: b.id,
        x1: a.x,
        y1: a.y,
        x2: b.x,
        y2: b.y,
        weight: 0.5,
      });
    }
  }

  return { width, height, nodes, edges };
}
