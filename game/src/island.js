// The island: where the land, the pond and every gatherable node sits, from one seed.
import {
  COUNT_BUSHES, COUNT_GRASS, COUNT_ROCKS, COUNT_TREES, LAND_MARGIN,
  WORLD_H, WORLD_W, BUSH_HITS, GRASS_HITS, ROCK_HITS, TREE_HITS,
} from './config.js';

export const KIND_TREE = 'tree';
export const KIND_ROCK = 'rock';
export const KIND_BUSH = 'bush';
export const KIND_GRASS = 'grass';

const HITS = { [KIND_TREE]: TREE_HITS, [KIND_ROCK]: ROCK_HITS, [KIND_BUSH]: BUSH_HITS, [KIND_GRASS]: GRASS_HITS };
const YIELDS = { [KIND_TREE]: 'wood', [KIND_ROCK]: 'stone', [KIND_BUSH]: 'berry', [KIND_GRASS]: 'fiber' };

function insideLand(x, y) {
  return x > LAND_MARGIN + 30 && x < WORLD_W - LAND_MARGIN - 30 && y > LAND_MARGIN + 30 && y < WORLD_H - LAND_MARGIN - 30;
}

function scatter(rng, count, placed, pond, minSpawnDist) {
  const nodes = [];
  let guard = 0;
  while (nodes.length < count && guard < count * 40) {
    guard += 1;
    const x = rng.range(LAND_MARGIN + 40, WORLD_W - LAND_MARGIN - 40);
    const y = rng.range(LAND_MARGIN + 40, WORLD_H - LAND_MARGIN - 40);
    if (!insideLand(x, y)) continue;
    const dx = x - WORLD_W / 2;
    const dy = y - WORLD_H / 2;
    if (Math.hypot(dx, dy) < minSpawnDist) continue;
    const pdx = (x - pond.x) / pond.rx;
    const pdy = (y - pond.y) / pond.ry;
    if (pdx * pdx + pdy * pdy < 1.3) continue;
    let crowded = false;
    for (const other of placed) {
      if (Math.hypot(other.x - x, other.y - y) < 46) { crowded = true; break; }
    }
    if (crowded) continue;
    nodes.push({ x, y });
  }
  return nodes;
}

/** Build the island's nodes from the seeded rng; every node carries its hit points. */
export function generateIsland(rng) {
  const pond = { x: WORLD_W * 0.68, y: WORLD_H * 0.3, rx: 190, ry: 120 };
  const placed = [];
  const nodes = [];
  const kinds = [
    [KIND_TREE, COUNT_TREES], [KIND_ROCK, COUNT_ROCKS],
    [KIND_BUSH, COUNT_BUSHES], [KIND_GRASS, COUNT_GRASS],
  ];
  for (const [kind, count] of kinds) {
    for (const spot of scatter(rng, count, placed, pond, 170)) {
      const node = {
        kind, x: spot.x, y: spot.y,
        hp: HITS[kind], maxHp: HITS[kind],
        active: true, respawnIn: 0,
        yield: YIELDS[kind],
        sway: rng.range(0, Math.PI * 2),
        size: rng.range(0.85, 1.2),
      };
      nodes.push(node);
      placed.push(node);
    }
  }
  return { nodes, pond };
}
