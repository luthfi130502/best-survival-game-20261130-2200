// Ember Isle — seeded random numbers.
// One small deterministic generator (mulberry32) plus a value-noise field, so the
// island, the resource scatter and the wolf spawns are the same for a given seed.

export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeNoise(seed) {
  const rand = makeRng(seed * 7919 + 13);
  const grid = [];
  const size = 64;
  for (let i = 0; i < size * size; i++) grid.push(rand());
  function smooth(t) { return t * t * (3 - 2 * t); }
  return function noise(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = smooth(x - xi), yf = smooth(y - yi);
    const s = (gx, gy) => grid[((gy % size + size) % size) * size + ((gx % size + size) % size)];
    const a = s(xi, yi), b = s(xi + 1, yi), c = s(xi, yi + 1), d = s(xi + 1, yi + 1);
    return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf;
  };
}

export function pick(rand, list) { return list[Math.floor(rand() * list.length)]; }
export function range(rand, lo, hi) { return lo + rand() * (hi - lo); }
export function rangeInt(rand, lo, hi) { return lo + Math.floor(rand() * (hi - lo + 1)); }
export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }
