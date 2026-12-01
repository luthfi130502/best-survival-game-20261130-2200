// Ember Isle — all drawing on one 2D canvas.
// The world is painted tile by tile with hand-picked palettes, the castaway and
// the wolves are drawn from simple shapes (cloak, ears, tail, eyes that catch
// the dark), firelight is a soft radial glow cut into the night, and the HUD
// (health, hunger, day dial, hotbar, objective) is drawn in the same palette so
// it reads as part of the island, not pasted on top of it.

import { TILE, TERRAIN } from './island.js';
import { clamp, lerp } from './rng.js';

const PAL = {
  water: ['#1d4e6b', '#17405a', '#22607f'],
  sand: ['#d9c08a', '#cfb47c', '#e2cda0'],
  grass: ['#5d8a4a', '#547f43', '#679654'],
  forest: ['#3f6b35', '#38612f', '#487a3c'],
  rock: ['#8a8d90', '#7d8083', '#95989b'],
  pond: ['#2f7d8f', '#2a7080', '#37909f'],
};

export function makeRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let W = 0, H = 0;
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  function drawWorld(state, cam, time) {
    const is = state.island;
    const x0 = Math.max(0, Math.floor(cam.x / TILE)), x1 = Math.min(is.tiles[0].length - 1, Math.ceil((cam.x + W) / TILE));
    const y0 = Math.max(0, Math.floor(cam.y / TILE)), y1 = Math.min(is.tiles.length - 1, Math.ceil((cam.y + H) / TILE));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const cell = is.tiles[y][x];
        const key = ['water', 'sand', 'grass', 'forest', 'rock', 'pond'][cell.t];
        const cols = PAL[key];
        ctx.fillStyle = cols[Math.floor(cell.v * 3) % 3];
        ctx.fillRect(x * TILE - cam.x, y * TILE - cam.y, TILE + 1, TILE + 1);
        if (cell.t === TERRAIN.WATER) {
          ctx.strokeStyle = 'rgba(255,255,255,0.10)';
          ctx.beginPath();
          const wy = y * TILE + 12 + Math.sin(time * 0.9 + x * 1.7 + y) * 3;
          ctx.moveTo(x * TILE - cam.x + 6, wy - cam.y);
          ctx.lineTo(x * TILE - cam.x + TILE - 6, wy - cam.y);
          ctx.stroke();
        }
        if (cell.t === TERRAIN.POND) {
          ctx.strokeStyle = 'rgba(255,255,255,0.18)';
          ctx.beginPath();
          ctx.ellipse(x * TILE + TILE / 2 - cam.x, y * TILE + TILE / 2 - cam.y, 12 + Math.sin(time + x) * 2, 6, 0, 0, 6.29);
          ctx.stroke();
        }
      }
    }
    // Pond fish: little silver flickers under the surface.
    for (const f of is.fish) {
      if (f.caught) continue;
      const fx = f.x - cam.x + Math.sin(time * 1.4 + f.phase) * 5;
      const fy = f.y - cam.y + Math.cos(time * 1.1 + f.phase) * 3;
      ctx.fillStyle = '#cfe3e8';
      ctx.beginPath(); ctx.ellipse(fx, fy, 5, 2.5, Math.sin(time + f.phase) * 0.4, 0, 6.29); ctx.fill();
    }
    // Berry bushes.
    for (const b of is.bushes) {
      const bx = b.x - cam.x, by = b.y - cam.y;
      ctx.fillStyle = '#2f5c28';
      ctx.beginPath(); ctx.arc(bx, by, 13, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#d94f4f';
      for (let i = 0; i < b.berries; i++) {
        const a = i * 2.1 + 0.5;
        ctx.beginPath(); ctx.arc(bx + Math.cos(a) * 7, by + Math.sin(a) * 6 - 2, 2.6, 0, 6.29); ctx.fill();
      }
    }
    // Stones.
    for (const s of is.stones) {
      if (s.hp <= 0) continue; // mined out: nothing left but dust
      const sx = s.x - cam.x, sy = s.y - cam.y;
      ctx.fillStyle = '#6f7276';
      ctx.beginPath();
      ctx.moveTo(sx - 12, sy + 7); ctx.lineTo(sx - 6, sy - 9); ctx.lineTo(sx + 8, sy - 10); ctx.lineTo(sx + 13, sy + 6);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.beginPath(); ctx.moveTo(sx - 6, sy - 9); ctx.lineTo(sx + 2, sy - 10); ctx.lineTo(sx - 2, sy + 2); ctx.closePath(); ctx.fill();
    }
    // Trees sway a little in the wind; a felled tree leaves only a stump.
    for (const t of is.trees) {
      const tx = t.x - cam.x, ty = t.y - cam.y;
      if (t.hp <= 0) {
        ctx.fillStyle = '#6b4a2a';
        ctx.beginPath(); ctx.arc(tx, ty + 4, 7, 0, 6.29); ctx.fill();
        ctx.fillStyle = '#a8845a';
        ctx.beginPath(); ctx.arc(tx, ty + 4, 4.5, 0, 6.29); ctx.fill();
        continue;
      }
      const sway = Math.sin(time * 0.8 + t.sway) * 2;
      ctx.fillStyle = '#5a3d26';
      ctx.fillRect(tx - 2.5, ty - 2, 5, 16);
      ctx.fillStyle = '#2c5a24';
      ctx.beginPath(); ctx.arc(tx + sway, ty - 12, 14, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#3a7030';
      ctx.beginPath(); ctx.arc(tx + sway - 5, ty - 18, 9, 0, 6.29); ctx.fill();
      ctx.beginPath(); ctx.arc(tx + sway + 6, ty - 17, 8, 0, 6.29); ctx.fill();
    }
    drawStructures(state, cam, time);
    drawWolves(state, cam, time);
    drawPlayer(state, cam, time);
  }

  function drawStructures(state, cam, time) {
    for (const f of state.fires) {
      const fx = f.x - cam.x, fy = f.y - cam.y;
      ctx.fillStyle = '#7a7d80';
      for (let i = 0; i < 6; i++) {
        const a = i * 1.05;
        ctx.beginPath(); ctx.arc(fx + Math.cos(a) * 13, fy + Math.sin(a) * 13, 4, 0, 6.29); ctx.fill();
      }
      ctx.fillStyle = '#4a2f1d';
      ctx.fillRect(fx - 8, fy - 2, 16, 4);
      ctx.fillRect(fx - 3, fy - 8, 6, 16);
      if (f.lit) {
        const fl = 1 + Math.sin(time * 9 + f.x) * 0.15;
        ctx.fillStyle = '#ff9d2e';
        ctx.beginPath(); ctx.moveTo(fx, fy - 26 * fl); ctx.quadraticCurveTo(fx + 9, fy - 8, fx, fy + 2); ctx.quadraticCurveTo(fx - 9, fy - 8, fx, fy - 26 * fl); ctx.fill();
        ctx.fillStyle = '#ffd23e';
        ctx.beginPath(); ctx.moveTo(fx, fy - 15 * fl); ctx.quadraticCurveTo(fx + 5, fy - 4, fx, fy + 2); ctx.quadraticCurveTo(fx - 5, fy - 4, fx, fy - 15 * fl); ctx.fill();
      }
      if (f.kind === 'signal') {
        ctx.fillStyle = '#5a3d26';
        ctx.fillRect(fx - 14, fy - 30, 28, 6);
        ctx.fillRect(fx - 10, fy - 38, 20, 6);
        if (f.lit) {
          ctx.fillStyle = 'rgba(200,200,200,0.35)';
          ctx.beginPath(); ctx.ellipse(fx + Math.sin(time * 0.7) * 6, fy - 70, 10, 26, 0.1, 0, 6.29); ctx.fill();
        }
      }
    }
    if (state.shelter) {
      const sx = state.shelter.x - cam.x, sy = state.shelter.y - cam.y;
      ctx.fillStyle = '#6b4a2a';
      ctx.beginPath(); ctx.moveTo(sx - 24, sy + 14); ctx.lineTo(sx, sy - 22); ctx.lineTo(sx + 24, sy + 14); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#8a6a3a';
      ctx.beginPath(); ctx.moveTo(sx - 18, sy + 12); ctx.lineTo(sx, sy - 16); ctx.lineTo(sx + 18, sy + 12); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#3a2a16';
      ctx.beginPath(); ctx.moveTo(sx - 8, sy + 14); ctx.lineTo(sx, sy - 4); ctx.lineTo(sx + 8, sy + 14); ctx.closePath(); ctx.fill();
    }
  }

  function drawWolves(state, cam, time) {
    for (const w of state.wolves.pack) {
      if (w.dead) continue;
      const wx = w.x - cam.x, wy = w.y - cam.y;
      const bob = Math.sin(time * 10 + w.x) * 1.5;
      const face = w.face || 0;
      ctx.save();
      ctx.translate(wx, wy + bob);
      ctx.rotate(Math.sin(time * 2 + w.y) * 0.06);
      ctx.fillStyle = w.flash > 0 ? '#e8e8e8' : '#5d6066';
      ctx.beginPath(); ctx.ellipse(0, 0, 17, 9, 0, 0, 6.29); ctx.fill(); // body
      const hx = Math.cos(face) * 18, hy = Math.sin(face) * 18;
      ctx.beginPath(); ctx.arc(hx, hy - 3, 8, 0, 6.29); ctx.fill(); // head
      ctx.beginPath(); // ears
      ctx.moveTo(hx - 4, hy - 9); ctx.lineTo(hx - 1, hy - 15); ctx.lineTo(hx + 2, hy - 9); ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(hx + 2, hy - 9); ctx.lineTo(hx + 6, hy - 14); ctx.lineTo(hx + 8, hy - 8); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(hx + 8, hy - 6); ctx.lineTo(hx + 13, hy - 4); ctx.lineTo(hx + 8, hy - 1); ctx.closePath(); ctx.fill(); // snout
      ctx.strokeStyle = '#5d6066'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-16, 2); ctx.quadraticCurveTo(-24, -2, -26, -8 - Math.sin(time * 6) * 2); ctx.stroke(); // tail
      ctx.fillStyle = '#ffd23e'; // eyes that catch the dark
      ctx.beginPath(); ctx.arc(hx + Math.cos(face - 0.5) * 5, hy - 4, 1.6, 0, 6.29); ctx.fill();
      ctx.beginPath(); ctx.arc(hx + Math.cos(face + 0.5) * 5, hy - 2, 1.6, 0, 6.29); ctx.fill();
      ctx.restore();
    }
  }

  function drawPlayer(state, cam, time) {
    const p = state.player;
    const px = p.x - cam.x, py = p.y - cam.y;
    const walking = p.moving ? Math.sin(time * 11) * 2.5 : 0;
    ctx.save();
    ctx.translate(px, py);
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(0, 12, 12, 4.5, 0, 0, 6.29); ctx.fill();
    // Legs.
    ctx.fillStyle = '#3a2f28';
    ctx.fillRect(-7, 4 + walking, 5, 9);
    ctx.fillRect(2, 4 - walking, 5, 9);
    // Hooded cloak — deep ember red, the castaway's own colour.
    ctx.fillStyle = '#a83c2a';
    ctx.beginPath(); ctx.moveTo(0, -16); ctx.quadraticCurveTo(13, -6, 11, 8); ctx.lineTo(-11, 8); ctx.quadraticCurveTo(-13, -6, 0, -16); ctx.fill();
    ctx.fillStyle = '#c65a3a';
    ctx.beginPath(); ctx.arc(0, -13, 7, 0, 6.29); ctx.fill(); // hood
    ctx.fillStyle = '#f2c9a0';
    ctx.beginPath(); ctx.arc(0, -12, 4.5, 0, 6.29); ctx.fill(); // face
    ctx.fillStyle = '#20242a';
    ctx.beginPath(); ctx.arc(-1.8, -12.5, 1, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(1.8, -12.5, 1, 0, 6.29); ctx.fill();
    // The tool in hand swings when the player works.
    if (p.swing > 0) {
      const a = -0.9 + (1 - p.swing / 0.28) * 1.8;
      ctx.save();
      ctx.translate(10, 2); ctx.rotate(a);
      ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(14, -4); ctx.stroke();
      ctx.fillStyle = '#9aa0a6';
      ctx.beginPath(); ctx.arc(16, -5, 4, 0, 6.29); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
    // Interaction reach ring.
    if (state.hoverTarget) {
      ctx.strokeStyle = 'rgba(255,210,62,0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(state.hoverTarget.x - cam.x, state.hoverTarget.y - cam.y, 20 + Math.sin(time * 4) * 2, 0, 6.29); ctx.stroke();
    }
  }

  // The night darkness lives on its own offscreen layer: the firelight holes
  // are punched out of that layer, never out of the world underneath it.
  const darkLayer = document.createElement('canvas');
  const darkCtx = darkLayer.getContext('2d');
  function drawLighting(state, cam) {
    const night = state.nightFactor; // 0 = full day, 1 = deep night
    if (night <= 0.02 && state.fires.every(f => !f.lit)) return;
    if (darkLayer.width !== W || darkLayer.height !== H) { darkLayer.width = W; darkLayer.height = H; }
    darkCtx.clearRect(0, 0, W, H);
    darkCtx.fillStyle = `rgba(8, 14, 42, ${0.55 * night})`;
    darkCtx.fillRect(0, 0, W, H);
    // Firelight pools cut holes in the dark.
    darkCtx.globalCompositeOperation = 'destination-out';
    for (const f of state.fires) {
      if (!f.lit) continue;
      const fx = f.x - cam.x, fy = f.y - cam.y;
      const r = f.kind === 'signal' ? 240 : 150;
      const g = darkCtx.createRadialGradient(fx, fy, 10, fx, fy, r);
      g.addColorStop(0, 'rgba(0,0,0,0.95)');
      g.addColorStop(0.6, 'rgba(0,0,0,0.55)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      darkCtx.fillStyle = g;
      darkCtx.beginPath(); darkCtx.arc(fx, fy, r, 0, 6.29); darkCtx.fill();
    }
    darkCtx.globalCompositeOperation = 'source-over';
    ctx.drawImage(darkLayer, 0, 0);
    // Warm tint around lit fires.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const f of state.fires) {
      if (!f.lit) continue;
      const fx = f.x - cam.x, fy = f.y - cam.y;
      const r = f.kind === 'signal' ? 200 : 120;
      const g = ctx.createRadialGradient(fx, fy, 5, fx, fy, r);
      g.addColorStop(0, 'rgba(255,150,40,0.20)');
      g.addColorStop(1, 'rgba(255,150,40,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(fx, fy, r, 0, 6.29); ctx.fill();
    }
    ctx.restore();
  }

  function bar(x, y, w, h, frac, fill, label) {
    ctx.fillStyle = 'rgba(10,16,24,0.72)';
    ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
    ctx.fillStyle = '#20262e';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w * clamp(frac, 0, 1), h);
    ctx.fillStyle = '#f5efe0';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(label, x + 6, y + h / 2 + 0.5);
  }

  function drawHud(state) {
    const p = state.player;
    // Top-left vitals.
    ctx.fillStyle = 'rgba(10,16,24,0.55)';
    ctx.fillRect(10, 10, 250, 74);
    bar(18, 18, 200, 16, p.hp / 100, p.hp < 30 ? '#d94f4f' : '#5cb85c', `HP ${Math.ceil(p.hp)}`);
    bar(18, 40, 200, 16, p.hunger / 100, p.hunger < 30 ? '#e08a2e' : '#e0b13e', `Hunger ${Math.ceil(p.hunger)}`);
    ctx.fillStyle = '#f5efe0';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(`Day ${state.day}  •  ${state.phaseLabel}`, 18, 72);
    // Sky dial: sun and moon on an arc, a dot marks the hour.
    const dx = 296, dy = 46, r = 26;
    ctx.strokeStyle = 'rgba(245,239,224,0.7)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(dx, dy + 14, r, Math.PI, 0); ctx.stroke();
    const ang = Math.PI + (state.dayFrac * Math.PI);
    const dotX = dx + Math.cos(ang) * r, dotY = dy + 14 + Math.sin(ang) * r;
    ctx.fillStyle = state.isNight ? '#dfe6ff' : '#ffd23e';
    ctx.beginPath(); ctx.arc(dotX, dotY, 7, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#f5efe0'; ctx.font = '11px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('☀', dx - r - 2, dy + 16); ctx.fillText('☾', dx + r + 2, dy + 16);
    ctx.textAlign = 'left';
    // Objective.
    ctx.fillStyle = 'rgba(10,16,24,0.55)';
    const obj = state.won ? 'You did it — the signal fire burns!' : state.objective;
    ctx.font = '13px system-ui, sans-serif';
    const ow = ctx.measureText(obj).width + 20;
    ctx.fillRect(10, 92, ow, 24);
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText('➤ ' + obj, 20, 104);
    // Hotbar — slots read straight from the inventory.
    const slots = [
      { name: 'Wood', icon: '🪵', count: state.inv.wood },
      { name: 'Stone', icon: '🪨', count: state.inv.stone },
      { name: 'Berry', icon: '🫐', count: state.inv.berry },
      { name: 'Fish', icon: '🐟', count: state.inv.fish },
      { name: 'Cooked', icon: '🍖', count: state.inv.cooked },
      { name: 'Meat', icon: '🥩', count: state.inv.meat },
    ];
    const sw = 46, gap = 6, bw = slots.length * (sw + gap) - gap;
    const bx = (W - bw) / 2, by = H - 62;
    ctx.font = 'bold 13px system-ui, sans-serif';
    slots.forEach((s, i) => {
      const x = bx + i * (sw + gap);
      ctx.fillStyle = state.selected === i ? 'rgba(255,210,62,0.9)' : 'rgba(10,16,24,0.72)';
      ctx.fillRect(x, by, sw, 46);
      ctx.fillStyle = i === state.selected ? '#20242a' : '#f5efe0';
      ctx.textAlign = 'center';
      ctx.fillText(s.icon, x + sw / 2, by + 18);
      ctx.font = '10px system-ui, sans-serif';
      ctx.fillText(s.name, x + sw / 2, by + 33);
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.fillText('×' + s.count, x + sw / 2, by + 44);
      ctx.font = 'bold 13px system-ui, sans-serif';
      if (s.count === 0) { ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(x, by, sw, 46); }
    });
    ctx.textAlign = 'left';
    // Toasts.
    ctx.font = '13px system-ui, sans-serif';
    state.toasts.forEach((t, i) => {
      ctx.globalAlpha = clamp(t.life, 0, 1);
      ctx.fillStyle = 'rgba(10,16,24,0.65)';
      const tw = ctx.measureText(t.text).width + 20;
      ctx.fillRect((W - tw) / 2, H - 130 - i * 26, tw, 22);
      ctx.fillStyle = '#f5efe0';
      ctx.fillText(t.text, (W - tw) / 2 + 10, H - 119 - i * 26);
      ctx.globalAlpha = 1;
    });
    // Cold warning at night.
    if (state.cold && !state.won && state.phase === 'play') {
      ctx.fillStyle = '#9fd4ff';
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('❄ You are freezing — get to a campfire or shelter!', W / 2, 130);
      ctx.textAlign = 'left';
    }
  }

  function drawScreen(state, title, lines, accent, footer) {
    ctx.fillStyle = 'rgba(6,12,20,0.78)';
    ctx.fillRect(0, 0, W, H);
    // Stack the block from its own height so nothing ever overlaps.
    const blockH = 60 + lines.length * 28 + (footer ? 46 : 0);
    let y = H / 2 - blockH / 2 + 34;
    ctx.fillStyle = accent;
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(title, W / 2, y);
    y += 46;
    ctx.fillStyle = '#f5efe0';
    ctx.font = '17px system-ui, sans-serif';
    lines.forEach((ln) => { ctx.fillText(ln, W / 2, y); y += 28; });
    if (footer) {
      ctx.fillStyle = '#ffe9a8';
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.fillText(footer, W / 2, y + 18);
    }
    ctx.textAlign = 'left';
  }

  function render(state, time) {
    const p = state.player;
    const cam = {
      x: clamp(p.x - W / 2, 0, Math.max(0, 40 * TILE - W)),
      y: clamp(p.y - H / 2, 0, Math.max(0, 30 * TILE - H)),
    };
    drawWorld(state, cam, time);
    drawLighting(state, cam);
    if (state.phase === 'play' || state.phase === 'won' || state.phase === 'lost') drawHud(state);
    if (state.phase === 'title') {
      drawScreen(state, 'EMBER ISLE', [
        'Cast away on a strange island. Survive 5 days,',
        'build a campfire and a shelter, and light the signal fire.',
        '',
        'WASD / arrows — walk      Click — chop, mine, gather, fish, fight',
        '1–6 — hotbar      E — eat      F — build      C — cook by the fire',
        'Wolves hunt after dark. Firelight keeps them back.',
      ], '#ff9d2e', 'Click to begin');
    } else if (state.phase === 'won') {
      drawScreen(state, 'RESCUED!', [
        `You survived ${state.day - 1} nights and the signal fire was seen.`,
        'A boat is coming for Ember Isle\'s castaway.',
        `Wood ${state.inv.wood}  •  Stone ${state.inv.stone}  •  Days ${state.day - 1}`,
      ], '#7dd87d', 'Press R to play again');
    } else if (state.phase === 'lost') {
      drawScreen(state, 'THE ISLE KEEPS YOU', [
        state.deathCause || 'Your strength gave out on Ember Isle.',
        `You lasted ${state.day - 1} night${state.day - 1 === 1 ? '' : 's'}.`,
      ], '#d94f4f', 'Press R to play again');
    }
  }
  return { render, resize, get W() { return W; }, get H() { return H; } };
}
