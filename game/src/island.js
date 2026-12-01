// Ember Isle — procedural island generation.
// The island is a tile map carved by a radial falloff plus value noise: deep water
// outside, a sand beach ring, grass inside, forest patches, rock outcrops and one
// freshwater pond. Trees, stones, berry bushes and fish spots are scattered with
// the same seeded random stream, so a seed always grows the same island.

import { makeRng, makeNoise, range, rangeInt, clamp } from './rng.js';

export const TILE = 40;
export const WORLD_W = 40; // tiles
export const WORLD_H = 30; // tiles

export const TERRAIN = { WATER: 0, SAND: 1, GRASS: 2, FOREST: 3, ROCK: 4, POND: 5 };

export function generateIsland(seed) {
  const rand = makeRng(seed);
  const noise = makeNoise(seed);
  const tiles = [];
  const cx = WORLD_W / 2, cy = WORLD_H / 2;
  for (let y = 0; y < WORLD_H; y++) {
    const row = [];
    for (let x = 0; x < WORLD_W; x++) {
      const dx = (x - cx) / cx, dy = (y - cy) / cy;
      const d = Math.sqrt(dx * dx + dy * dy);
      const n = noise(x * 0.22, y * 0.22) * 0.55 + noise(x * 0.07, y * 0.07) * 0.45;
      const h = (1 - d) * 0.85 + (n - 0.5) * 0.9;
      let t;
      if (h < 0.12) t = TERRAIN.WATER;
      else if (h < 0.30) t = TERRAIN.SAND;
      else if (h < 0.78) t = noise(x * 0.35 + 40, y * 0.35 + 40) > 0.62 ? TERRAIN.FOREST : TERRAIN.GRASS;
      else t = TERRAIN.ROCK;
      row.push({ t, v: rand() });
    }
    tiles.push(row);
  }
  // One freshwater pond, placed on grass near the middle.
  const px = rangeInt(rand, 14, 24), py = rangeInt(rand, 10, 18);
  for (let y = py - 2; y <= py + 2; y++) {
    for (let x = px - 3; x <= px + 3; x++) {
      if (x < 1 || y < 1 || x >= WORLD_W - 1 || y >= WORLD_H - 1) continue;
      const dd = Math.hypot(x - px, (y - py) * 1.4);
      if (dd < 3.1 && tiles[y][x].t !== TERRAIN.WATER) tiles[y][x].t = TERRAIN.POND;
    }
  }
  const walkable = (x, y) => {
    const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
    if (tx < 0 || ty < 0 || tx >= WORLD_W || ty >= WORLD_H) return false;
    const t = tiles[ty][tx].t;
    return t !== TERRAIN.WATER && t !== TERRAIN.POND;
  };
  const tileAt = (x, y) => {
    const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
    if (tx < 0 || ty < 0 || tx >= WORLD_W || ty >= WORLD_H) return TERRAIN.WATER;
    return tiles[ty][tx].t;
  };
  // Scatter resources on matching terrain.
  const trees = [], stones = [], bushes = [], fish = [];
  const beachSpots = [];
  for (let y = 0; y < WORLD_H; y++) {
    for (let x = 0; x < WORLD_W; x++) {
      const t = tiles[y][x].t;
      const wx = x * TILE + TILE / 2, wy = y * TILE + TILE / 2;
      if (t === TERRAIN.FOREST && rand() < 0.55) trees.push({ x: wx + range(rand, -9, 9), y: wy + range(rand, -9, 9), hp: 3, sway: rand() * 6.28 });
      if (t === TERRAIN.ROCK && rand() < 0.5) stones.push({ x: wx + range(rand, -8, 8), y: wy + range(rand, -8, 8), hp: 3 });
      if (t === TERRAIN.GRASS && rand() < 0.10) bushes.push({ x: wx + range(rand, -8, 8), y: wy + range(rand, -8, 8), berries: 3 });
      if (t === TERRAIN.SAND) beachSpots.push({ x: wx, y: wy });
      if (t === TERRAIN.POND && rand() < 0.4) fish.push({ x: wx + range(rand, -10, 10), y: wy + range(rand, -8, 8), phase: rand() * 6.28, caught: false });
    }
  }
  // Player starts on a beach at the south edge.
  let start = beachSpots.find(s => s.y > WORLD_H * TILE * 0.6) || beachSpots[0];
  if (!start) start = { x: WORLD_W * TILE / 2, y: WORLD_H * TILE - 80 };
  // A flat clearing near the start for the first campfire.
  const clearing = { x: clamp(start.x, 120, WORLD_W * TILE - 120), y: clamp(start.y - 60, 120, WORLD_H * TILE - 120) };
  return { tiles, trees, stones, bushes, fish, beachSpots, start, clearing, walkable, tileAt, pond: { x: px * TILE + TILE / 2, y: py * TILE + TILE / 2 } };
}
