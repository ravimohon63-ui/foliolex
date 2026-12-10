import test from 'node:test';
import assert from 'node:assert/strict';
import { buildConstellationGraph } from './constellationLayout.ts';

test('buildConstellationGraph deduplicates center & repeating entities and maintains bounds', () => {
  const graph = buildConstellationGraph('Photosynthesis', [
    { title: 'Photosynthesis', weight: 9 },
    { title: 'Chlorophyll', weight: 6 },
    { title: 'chlorophyll', weight: 3 },
    { title: 'Chloroplast', weight: 4 },
    { title: 'ATP', weight: 5 },
    { title: 'Calvin cycle', weight: 3 },
  ]);

  assert.equal(graph.nodes[0]?.isCenter, true);
  assert.equal(graph.nodes[0]?.title, 'Photosynthesis');
  assert.equal(graph.nodes.length, 5); // center + 4 unique outer entities

  for (const node of graph.nodes) {
    assert.ok(Number.isFinite(node.x) && Number.isFinite(node.y));
    assert.ok(node.x >= 0 && node.x <= graph.width);
    assert.ok(node.y >= 0 && node.y <= graph.height);
  }
  assert.ok(graph.edges.length >= 4);
});

test('buildConstellationGraph keeps outer nodes separated past minimum threshold', () => {
  const list = Array.from({ length: 14 }, (_, i) => ({
    title: `Entity ${i + 1}`,
    weight: 14 - i,
  }));
  const graph = buildConstellationGraph('Root', list);
  const outer = graph.nodes.filter((n) => !n.isCenter);

  assert.equal(outer.length, 14);
  for (let i = 0; i < outer.length; i += 1) {
    const dc = Math.hypot(outer[i].x - graph.nodes[0].x, outer[i].y - graph.nodes[0].y);
    assert.ok(dc >= 70, `node ${outer[i].title} too close to center (${dc})`);
  }
});
