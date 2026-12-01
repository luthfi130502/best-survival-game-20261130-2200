// Ember Isle — game state, loop and rules.
// One castaway on a procedural island. Days last 100 seconds, nights 55. Hunger
// always falls; eating restores it; starving and freezing both eat health. Wood,
// stone, berries and fish are gathered by clicking what is near; a campfire
// (5 wood + 3 stone) warms and cooks, a shelter (8 wood) shelters, and a signal
// fire (10 wood + 5 stone) lit on the beach ends the game in rescue — but only
// after the castaway has survived five days. Wolves hunt every night.

import { TILE, generateIsland } from './island.js';
import { makeRng, range, clamp, dist } from './rng.js';
import { makeInput } from './input.js';
import { makeAudio } from './audio.js';
import { makeRenderer } from './render.js';
import { makeWolves } from './wolves.js';
import { stageShot } from './shots.js';

const DAY_LEN = 100;   // seconds of daylight
const NIGHT_LEN = 55;  // seconds of night
const WIN_DAY = 5;     // survive to the dawn of day 6 with the signal lit
const REACH = 78;      // how far the castaway's hands reach
const PLAYER_SPEED = 178;

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const renderer = makeRenderer(canvas);
const input = makeInput(canvas);
const audio = makeAudio();

const query = new URLSearchParams(location.search);
const shotName = query.get('shot');
const seed = Number(query.get('seed') || 20261130);

function freshState() {
  const rand = makeRng(seed);
  const island = generateIsland(seed);
  return {
    seed, island, rand,
    phase: 'title', // title | play | won | lost
    day: 1, clock: 8, // clock seconds into the current day/night stretch
    isNight: false, nightFactor: 0, dayFrac: 0.05,
    phaseLabel: 'Morning',
    player: { x: island.start.x, y: island.start.y, hp: 100, hunger: 92, moving: false, swing: 0, face: 0 },
    inv: { wood: 0, stone: 0, berry: 0, fish: 0, cooked: 0, meat: 0 },
    fires: [], shelter: null,
    wolves: makeWolves(rand),
    selected: 0, toasts: [], cold: false, won: false,
    deathCause: '', objective: 'Gather wood and stone — build a campfire before dark',
    hoverTarget: null, signalLit: false, cookedAt: 0, nightSpawned: false,
    time: 0, announced: new Set(),
  };
}

let state = freshState();
if (shotName) stageShot(state, shotName);

const HOTBAR = [
  { key: 'wood', name: 'Wood', icon: '🪵' },
  { key: 'stone', name: 'Stone', icon: '🪨' },
  { key: 'berry', name: 'Berry', icon: '🫐' },
  { key: 'fish', name: 'Fish', icon: '🐟' },
  { key: 'cooked', name: 'Cooked', icon: '🍖' },
  { key: 'meat', name: 'Meat', icon: '🥩' },
];

function toast(text) {
  state.toasts.push({ text, life: 3.2 });
  if (state.toasts.length > 4) state.toasts.shift();
}

function say(text) { statusEl.textContent = text; }

function nearestWorkable() {
  const p = state.player, is = state.island;
  let best = null, bestD = REACH;
  const consider = (x, y, kind, obj) => {
    const d = dist(p.x, p.y, x, y);
    if (d < bestD) { bestD = d; best = { x, y, kind, obj, d }; }
  };
  for (const t of is.trees) if (t.hp > 0) consider(t.x, t.y, 'tree', t);
  for (const s of is.stones) if (s.hp > 0) consider(s.x, s.y, 'stone', s);
  for (const b of is.bushes) if (b.berries > 0) consider(b.x, b.y, 'bush', b);
  for (const f of is.fish) if (!f.caught) consider(f.x, f.y, 'fish', f);
  return best;
}

function workAt(target) {
  const p = state.player;
  p.swing = 0.28;
  if (target.kind === 'tree') {
    target.obj.hp -= 1; audio.chop();
    if (target.obj.hp <= 0) { state.inv.wood += 3; toast('+3 Wood — a tree comes down'); say('Chopped a tree, gained wood'); }
  } else if (target.kind === 'stone') {
    target.obj.hp -= 1; audio.mine();
    if (target.obj.hp <= 0) { state.inv.stone += 3; toast('+3 Stone'); say('Mined stone'); }
  } else if (target.kind === 'bush') {
    target.obj.berries -= 1; state.inv.berry += 2; audio.pickup();
    toast('+2 Berries'); say('Picked berries');
  } else if (target.kind === 'fish') {
    target.obj.caught = true; state.inv.fish += 1; audio.pickup();
    toast('+1 Fish — fresh from the pond'); say('Caught a fish');
  }
}

function nearFire() {
  const p = state.player;
  for (const f of state.fires) if (f.lit && dist(p.x, p.y, f.x, f.y) < 150) return f;
  return null;
}

function buildMenu() {
  const p = state.player, inv = state.inv;
  const onBeach = state.island.tileAt(p.x, p.y) === 1;
  if (onBeach && inv.wood >= 10 && inv.stone >= 5 && !state.fires.some(f => f.kind === 'signal')) {
    inv.wood -= 10; inv.stone -= 5;
    state.fires.push({ x: p.x, y: p.y - 10, kind: 'signal', lit: false });
    audio.build(); toast('Signal fire built! Light it with wood (press F again).');
    say('Built a signal fire on the beach');
    return;
  }
  const sig = state.fires.find(f => f.kind === 'signal' && !f.lit);
  if (sig && dist(p.x, p.y, sig.x, sig.y) < 90 && inv.wood >= 3) {
    inv.wood -= 3; sig.lit = true; state.signalLit = true;
    audio.build(); toast('The signal fire is lit — smoke rises over the isle!');
    say('Lit the signal fire');
    checkWin();
    return;
  }
  if (inv.wood >= 5 && inv.stone >= 3) {
    inv.wood -= 5; inv.stone -= 3;
    state.fires.push({ x: p.x + 24, y: p.y + 10, kind: 'camp', lit: true });
    audio.build(); toast('Campfire built — warmth, light and a place to cook');
    say('Built a campfire');
    state.objective = state.fires.some(f => f.kind === 'signal') ? 'Keep the signal burning — survive to dawn of day 6' : 'Build a shelter (8 wood), then a signal fire on the beach';
    return;
  }
  if (inv.wood >= 8 && !state.shelter) {
    inv.wood -= 8;
    state.shelter = { x: p.x - 30, y: p.y + 16 };
    audio.build(); toast('Shelter built — the cold cannot reach you here');
    say('Built a shelter');
    return;
  }
  toast('Not enough to build: campfire needs 5 wood + 3 stone');
}

function eatSelected() {
  const inv = state.inv, p = state.player;
  const slot = HOTBAR[state.selected];
  if (!slot || !['berry', 'fish', 'cooked', 'meat'].includes(slot.key)) { toast('Select food in the hotbar (3–6), then press E'); return; }
  if (inv[slot.key] <= 0) { toast('None left of that'); return; }
  inv[slot.key] -= 1;
  const gain = { berry: 14, fish: 16, cooked: 34, meat: 26 }[slot.key];
  p.hunger = clamp(p.hunger + gain, 0, 100);
  if (slot.key === 'cooked') p.hp = clamp(p.hp + 6, 0, 100);
  if (slot.key === 'fish') p.hp = clamp(p.hp - 2, 0, 100);
  audio.eat();
  toast(`Ate ${slot.name} (+${gain} hunger)`);
  say(`Ate ${slot.name}`);
}

function cookFish() {
  const f = nearFire();
  if (!f) { toast('Stand by a lit campfire to cook'); return; }
  if (state.inv.fish <= 0) { toast('No raw fish to cook'); return; }
  state.inv.fish -= 1; state.inv.cooked += 1; audio.cook();
  toast('Cooked fish — warm and filling (+34 hunger)');
  say('Cooked a fish at the campfire');
}

function checkWin() {
  if (state.signalLit && state.day >= WIN_DAY + 1 && state.phase === 'play') {
    state.phase = 'won'; state.won = true;
    audio.win(); say('Rescued! The signal fire was seen.');
  }
}

function die(cause) {
  if (state.phase !== 'play') return;
  state.phase = 'lost';
  state.deathCause = cause;
  audio.lose(); say('You did not survive Ember Isle. ' + cause);
}

function advanceClock(dt) {
  const stretch = state.isNight ? NIGHT_LEN : DAY_LEN;
  state.clock += dt;
  state.dayFrac = clamp(state.clock / stretch, 0, 1);
  const targetNight = state.isNight ? 1 : 0;
  state.nightFactor += (targetNight - state.nightFactor) * Math.min(1, dt * 0.8);
  state.phaseLabel = state.isNight
    ? (state.clock < NIGHT_LEN * 0.5 ? 'Night' : 'Deep night')
    : (state.clock < DAY_LEN * 0.25 ? 'Morning' : state.clock < DAY_LEN * 0.6 ? 'Midday' : state.clock < DAY_LEN * 0.85 ? 'Afternoon' : 'Dusk');
  if (state.clock >= stretch) {
    state.clock = 0;
    if (state.isNight) {
      state.isNight = false;
      state.day += 1;
      state.wolves.fleeAtDawn();
      state.nightSpawned = false;
      toast(`Dawn of day ${state.day} — the wolves are gone`);
      say(`Dawn of day ${state.day}`);
      if (state.signalLit && state.day >= WIN_DAY + 1) checkWin();
    } else {
      state.isNight = true;
      const n = state.wolves.spawnNight(state.day, state.island, state.player);
      state.nightSpawned = true;
      audio.howl();
      toast(`Night falls — ${n} ${n === 1 ? 'wolf' : 'wolves'} come hunting`);
      say('Night falls. Wolves are hunting.');
    }
  }
}

function update(dt) {
  const p = state.player;
  if (state.phase === 'title') {
    if (input.takeClick() || input.takePressed('Enter') || input.takePressed('Space')) {
      state.phase = 'play';
      audio.unlock();
      toast('Day 1 — gather wood and stone before dark');
      say('The game begins. Gather wood and stone.');
    }
    return;
  }
  if (state.phase === 'won' || state.phase === 'lost') {
    if (input.takePressed('KeyR')) { state = freshState(); if (shotName) stageShot(state, shotName); }
    return;
  }
  state.time += dt;
  advanceClock(dt);

  // Movement with simple collision against water and pond.
  const ax = input.axis();
  p.moving = ax.moving;
  const nx = p.x + ax.x * PLAYER_SPEED * dt;
  const ny = p.y + ax.y * PLAYER_SPEED * dt;
  if (state.island.walkable(nx, p.y)) p.x = nx;
  if (state.island.walkable(p.x, ny)) p.y = ny;
  p.x = clamp(p.x, 20, 40 * TILE - 20);
  p.y = clamp(p.y, 20, 30 * TILE - 20);
  if (ax.moving) p.face = Math.atan2(ax.y, ax.x);
  p.swing = Math.max(0, p.swing - dt);

  // Mouse: world position + hover target.
  const camX = clamp(p.x - renderer.W / 2, 0, Math.max(0, 40 * TILE - renderer.W));
  const camY = clamp(p.y - renderer.H / 2, 0, Math.max(0, 30 * TILE - renderer.H));
  input.mouse.worldX = input.mouse.x + camX;
  input.mouse.worldY = input.mouse.y + camY;
  const hover = nearestWorkable();
  state.hoverTarget = hover && dist(input.mouse.worldX, input.mouse.worldY, hover.x, hover.y) < 30 ? hover : null;
  if (input.takeClick()) {
    if (state.hoverTarget) workAt(state.hoverTarget);
    else {
      // A swing at empty air can still drive a wolf off.
      const struck = state.wolves.hitAt(input.mouse.worldX, input.mouse.worldY, 40);
      if (struck.length) { p.swing = 0.28; audio.chop(); }
      for (const w of struck) if (w.hp <= 0) { state.inv.meat += 1; toast('Wolf driven off — +1 Meat'); state.wolves.clearDead(); }
    }
  }
  // Hotbar keys.
  for (let i = 0; i < 6; i++) if (input.takePressed('Digit' + (i + 1))) state.selected = i;
  if (input.takePressed('KeyE')) eatSelected();
  if (input.takePressed('KeyF')) buildMenu();
  if (input.takePressed('KeyC')) cookFish();

  // Hunger always falls; faster while walking.
  p.hunger -= dt * (p.moving ? 0.55 : 0.38);
  if (p.hunger <= 0) {
    p.hunger = 0;
    p.hp -= dt * 2.2;
    if (!state.announced.has('starve')) { state.announced.add('starve'); toast('Starving! Eat something, quickly'); }
  } else if (p.hunger > 55 && p.hp < 100) {
    p.hp = Math.min(100, p.hp + dt * 0.9);
    state.announced.delete('starve');
  }
  // Cold: at night, away from fire and shelter, health slips away.
  const warm = nearFire() || (state.shelter && dist(p.x, p.y, state.shelter.x, state.shelter.y) < 60);
  state.cold = state.isNight && !warm;
  if (state.cold) {
    p.hp -= dt * 1.6;
    if (!state.announced.has('cold')) { state.announced.add('cold'); toast('Freezing! Get to firelight'); }
  } else state.announced.delete('cold');
  // A lit campfire nearby slowly mends the castaway.
  if (nearFire() && p.hp < 100) p.hp = Math.min(100, p.hp + dt * 0.5);

  // Wolves hunt.
  state.wolves.update(dt, p, state.fires, state.shelter, state.island, (w) => {
    p.hp -= 9; audio.wolfBite();
    toast('A wolf bites you! (−9 HP)');
    say('A wolf bit you');
  }, null);
  // Fire crackle volume follows the nearest lit fire.
  let fireLevel = 0;
  for (const f of state.fires) if (f.lit) fireLevel = Math.max(fireLevel, 0.16 * (1 - clamp(dist(p.x, p.y, f.x, f.y) / 260, 0, 1)));
  audio.setFire(fireLevel);

  if (p.hp <= 0) {
    p.hp = 0;
    die(state.cold ? 'The cold night took you.' : p.hunger <= 0 ? 'Hunger took you in the end.' : 'The wolves of Ember Isle took you.');
  }
  // Toast lifetimes.
  for (const t of state.toasts) t.life -= dt;
  state.toasts = state.toasts.filter(t => t.life > 0);
  // Objective line follows progress.
  if (!state.signalLit) {
    if (state.fires.length === 0 && state.inv.wood + state.inv.stone < 8) state.objective = 'Gather wood and stone — build a campfire before dark';
    else if (!state.shelter) state.objective = 'Build a campfire (F), then a shelter (8 wood)';
    else state.objective = 'Build a signal fire on the beach (10 wood + 5 stone)';
  } else if (state.day < WIN_DAY + 1) state.objective = `Signal lit! Survive to dawn of day ${WIN_DAY + 1} (now day ${state.day})`;
  else state.objective = 'Hold on until dawn — rescue is coming';
  input.endFrame();
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  renderer.render(state, state.time);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
