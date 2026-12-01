// Ember Isle — the night wolves.
// Wolves only hunt after dark. Each night a few more arrive at the island's edge,
// lope toward the castaway, and circle just outside a lit campfire's glow. A wolf
// bites when it gets close, can be driven off with three good hits, and drops a
// cut of meat when it falls. At dawn the survivors slink back into the trees.

import { range, clamp, dist } from './rng.js';

export function makeWolves(rand) {
  const pack = [];
  function spawnNight(night, island, player) {
    const count = Math.min(1 + night, 4);
    for (let i = 0; i < count; i++) {
      // Arrive from a random beach spot far from the player.
      let spot = null;
      for (let tries = 0; tries < 20 && !spot; tries++) {
        const s = island.beachSpots[Math.floor(rand() * island.beachSpots.length)];
        if (s && dist(s.x, s.y, player.x, player.y) > 500) spot = s;
      }
      if (!spot) spot = island.beachSpots[0];
      pack.push({
        x: spot.x, y: spot.y, hp: 50, speed: 118 + night * 6 + rand() * 14,
        biteCd: 0, state: 'hunt', wanderA: rand() * 6.28, howled: false,
        flash: 0, dead: false,
      });
    }
    return count;
  }
  function update(dt, player, fires, shelter, island, onBite, onKill) {
    for (const w of pack) {
      if (w.dead) continue;
      w.biteCd = Math.max(0, w.biteCd - dt);
      w.flash = Math.max(0, w.flash - dt);
      const d = dist(w.x, w.y, player.x, player.y);
      // A lit fire's glow holds wolves at bay: they pace around its edge.
      let nearestFire = null, fireD = Infinity;
      for (const f of fires) {
        if (!f.lit) continue;
        const fd = dist(w.x, w.y, f.x, f.y);
        if (fd < fireD) { fireD = fd; nearestFire = f; }
      }
      if (nearestFire && fireD < 130 && d > 90) {
        // Circle the fire instead of charging through it.
        w.wanderA += dt * 0.9;
        const tx = nearestFire.x + Math.cos(w.wanderA) * 150;
        const ty = nearestFire.y + Math.sin(w.wanderA) * 150;
        moveToward(w, tx, ty, w.speed * 0.7, dt, island);
        continue;
      }
      if (d > 34) {
        const sp = d < 220 ? w.speed * 1.25 : w.speed; // a wolf quickens when it smells you
        moveToward(w, player.x, player.y, sp, dt, island);
      } else if (w.biteCd <= 0) {
        w.biteCd = 1.1;
        onBite(w);
      }
      // A shelter's walls keep a wolf from finishing the job: it paces outside.
      if (shelter && dist(w.x, w.y, shelter.x, shelter.y) < 46 && d < 60) {
        w.x += (w.x - shelter.x) * 0.02; w.y += (w.y - shelter.y) * 0.02;
      }
    }
  }
  function moveToward(w, tx, ty, sp, dt, island) {
    const dx = tx - w.x, dy = ty - w.y, len = Math.hypot(dx, dy) || 1;
    const nx = w.x + (dx / len) * sp * dt, ny = w.y + (dy / len) * sp * dt;
    if (island.walkable(nx, w.y)) w.x = nx;
    if (island.walkable(w.x, ny)) w.y = ny;
    w.face = Math.atan2(dy, dx);
  }
  function hitAt(wx, wy, radius) {
    // A swing at world point (wx, wy): returns wolves struck.
    const struck = [];
    for (const w of pack) {
      if (w.dead) continue;
      if (dist(w.x, w.y, wx, wy) < radius + 18) {
        w.hp -= 25; w.flash = 0.15;
        // A hurt wolf flinches away from the blow.
        const dx = w.x - wx, dy = w.y - wy, len = Math.hypot(dx, dy) || 1;
        w.x += (dx / len) * 26; w.y += (dy / len) * 26;
        struck.push(w);
        if (w.hp <= 0) { w.dead = true; }
      }
    }
    return struck;
  }
  function clearDead() {
    for (let i = pack.length - 1; i >= 0; i--) if (pack[i].dead) pack.splice(i, 1);
  }
  function fleeAtDawn() { pack.length = 0; }
  return { pack, spawnNight, update, hitAt, clearDead, fleeAtDawn };
}
