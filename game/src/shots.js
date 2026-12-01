// Ember Isle — staged scenes for the entry's screenshots.
// `?shot=<name>` opens the game straight into a real, playable state: the same
// simulation, the same renderer, only the clock, the inventory and the built
// things are set ahead so each shot shows a different moment of survival.
// Nothing here is drawn for the camera — every pixel is the game itself.

export function stageShot(state, name) {
  const p = state.player, is = state.island;
  state.phase = 'play';
  if (name === 'start') {
    // Morning of day 1: the castaway on the beach, the whole island ahead.
    state.day = 1; state.clock = 6; state.isNight = false;
    p.x = is.start.x; p.y = is.start.y;
    p.hp = 100; p.hunger = 92;
    state.objective = 'Gather wood and stone — build a campfire before dark';
  } else if (name === 'day') {
    // Midday, day 2: a campfire burns, a shelter stands, the pack is filling.
    state.day = 2; state.clock = 45; state.isNight = false;
    state.inv = { wood: 7, stone: 4, berry: 5, fish: 2, cooked: 1, meat: 0 };
    p.x = is.clearing.x; p.y = is.clearing.y;
    p.hp = 88; p.hunger = 74;
    state.fires.push({ x: p.x + 60, y: p.y + 30, kind: 'camp', lit: true });
    state.shelter = { x: p.x - 70, y: p.y + 44 };
    // A few trees already felled near camp, berries picked.
    is.trees.slice(0, 2).forEach(t => { t.hp = 0; });
    state.objective = 'Build a shelter (8 wood), then a signal fire on the beach';
    state.toasts.push({ text: '+3 Wood — a tree comes down', life: 3.2 });
  } else if (name === 'night') {
    // Night 3: wolves close in around the campfire's glow.
    state.day = 3; state.clock = 12; state.isNight = true; state.nightFactor = 1;
    state.inv = { wood: 4, stone: 2, berry: 3, fish: 1, cooked: 2, meat: 1 };
    p.x = is.clearing.x; p.y = is.clearing.y;
    p.hp = 71; p.hunger = 58;
    const fire = { x: p.x + 60, y: p.y + 30, kind: 'camp', lit: true };
    state.fires.push(fire);
    state.shelter = { x: p.x - 70, y: p.y + 44 };
    state.wolves.spawnNight(3, is, p);
    // Bring two wolves close enough to read as a threat on screen.
    const pack = state.wolves.pack;
    if (pack[0]) { pack[0].x = p.x + 150; pack[0].y = p.y - 90; pack[0].face = Math.atan2(p.y - (p.y - 90), p.x - (p.x + 150)); }
    if (pack[1]) { pack[1].x = p.x - 170; pack[1].y = p.y + 60; pack[1].face = Math.atan2(p.y - (p.y + 60), p.x - (p.x - 170)); }
    state.objective = 'Hold the fire — the wolves are hunting';
    state.cold = false;
    state.toasts.push({ text: 'Night falls — 4 wolves come hunting', life: 3.2 });
  } else if (name === 'signal') {
    // Dawn of day 6: the signal fire burns on the beach, rescue on its way.
    state.day = 6; state.clock = 4; state.isNight = false;
    state.inv = { wood: 2, stone: 1, berry: 4, fish: 0, cooked: 3, meat: 2 };
    p.x = is.start.x; p.y = is.start.y - 40;
    p.hp = 82; p.hunger = 66;
    state.fires.push({ x: p.x + 30, y: p.y - 60, kind: 'signal', lit: true });
    state.signalLit = true;
    state.shelter = { x: p.x - 90, y: p.y + 60 };
    // Stay in play so the burning signal fire and its smoke stay visible;
    // the win screen itself is the same game one dawn later.
    state.phase = 'play';
    state.objective = 'Signal lit! Survive to dawn — rescue is coming';
  }
  // Keep the frame deterministic: no drifting toasts or wandering wolves in a shot.
  state.toasts.forEach(t => { t.life = 99; });
}
