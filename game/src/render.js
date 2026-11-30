// Every pixel the game draws: the island, its creatures and weather, the night
// lighting, the HUD in the same art as the world, and every screen.
import {
  DAWN_END, DAY_LENGTH, DUSK_START, HOTBAR_SLOTS, LAND_MARGIN, NIGHTS_TO_WIN,
  NIGHT_START, PALETTE, RECIPES, RECIPE_ORDER, VIEW_H, VIEW_W, WORLD_H, WORLD_W,
} from './config.js';
import { costText } from './crafting.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_VICTORY = 'victory';

function hash(x, y) {
  const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return h - Math.floor(h);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, frac, fill, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, x, y, w, h, 5);
  ctx.fill();
  ctx.fillStyle = fill;
  roundRect(ctx, x + 2, y + 2, Math.max(0, (w - 4) * Math.min(1, Math.max(0, frac))), h - 4, 4);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 8, y + h / 2 + 0.5);
}

export function createRenderer(canvas) {
  canvas.width = VIEW_W;
  canvas.height = VIEW_H;
  const ctx = canvas.getContext('2d');
  const light = document.createElement('canvas');
  light.width = VIEW_W;
  light.height = VIEW_H;
  const lctx = light.getContext('2d');

  function darknessOf(timeOfDay) {
    if (timeOfDay < DUSK_START) return 0;
    if (timeOfDay < NIGHT_START) return ((timeOfDay - DUSK_START) / (NIGHT_START - DUSK_START)) * 0.55;
    if (timeOfDay < DAY_LENGTH - 6) return 0.82;
    return 0.82 * (1 - (timeOfDay - (DAY_LENGTH - 6)) / 6);
  }

  function phaseName(timeOfDay) {
    if (timeOfDay < DAWN_END) return 'Dawn';
    if (timeOfDay < DUSK_START) return 'Day';
    if (timeOfDay < NIGHT_START) return 'Dusk';
    return 'Night';
  }

  function warmAt(state) {
    const p = state.player;
    for (const s of state.structures) {
      const d = Math.hypot(p.x - s.x, p.y - s.y);
      if (s.kind === 'campfire' && d < 240) return 'campfire';
      if (s.kind === 'torch' && d < 130) return 'torch';
      if (s.kind === 'shelter' && d < 170) return 'shelter';
    }
    return null;
  }

  function camera(state) {
    return {
      x: Math.min(Math.max(state.player.x - VIEW_W / 2, 0), WORLD_W - VIEW_W),
      y: Math.min(Math.max(state.player.y - VIEW_H / 2, 0), WORLD_H - VIEW_H),
    };
  }

  function drawGround(cam, state) {
    const t = state.timeOfDay;
    // Ocean around the island, with a slow swell.
    const water = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    water.addColorStop(0, PALETTE.water);
    water.addColorStop(1, PALETTE.waterDeep);
    ctx.fillStyle = water;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i += 1) {
      const wy = ((state.time * 12 + i * 170) % (VIEW_H + 80)) - 40;
      ctx.beginPath();
      for (let x = -20; x <= VIEW_W + 20; x += 40) {
        ctx.lineTo(x, wy + Math.sin((x + state.time * 30 + i * 90) * 0.02) * 5);
      }
      ctx.stroke();
    }
    // Sand ring, then grass.
    ctx.fillStyle = PALETTE.sand;
    roundRect(ctx, LAND_MARGIN - cam.x, LAND_MARGIN - cam.y, WORLD_W - LAND_MARGIN * 2, WORLD_H - LAND_MARGIN * 2, 90);
    ctx.fill();
    ctx.fillStyle = PALETTE.grass;
    roundRect(ctx, LAND_MARGIN + 55 - cam.x, LAND_MARGIN + 55 - cam.y, WORLD_W - (LAND_MARGIN + 55) * 2, WORLD_H - (LAND_MARGIN + 55) * 2, 70);
    ctx.fill();
    // Grass speckles, deterministic per tile so they never shimmer.
    ctx.fillStyle = PALETTE.grassDark;
    const x0 = Math.floor(cam.x / 90) * 90;
    const y0 = Math.floor(cam.y / 90) * 90;
    for (let gx = x0; gx < cam.x + VIEW_W + 90; gx += 90) {
      for (let gy = y0; gy < cam.y + VIEW_H + 90; gy += 90) {
        const h = hash(gx, gy);
        if (h < 0.45) {
          ctx.globalAlpha = 0.35;
          ctx.beginPath();
          ctx.arc(gx + h * 80 - cam.x, gy + hash(gy, gx) * 80 - cam.y, 12 + h * 22, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.globalAlpha = 1;
    // The pond.
    const pond = state.pond;
    ctx.fillStyle = '#3f9fd0';
    ctx.beginPath();
    ctx.ellipse(pond.x - cam.x, pond.y - cam.y, pond.rx, pond.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.ellipse(pond.x - cam.x - 30, pond.y - cam.y - 18, pond.rx * 0.55, pond.ry * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
    void t;
  }

  function drawNode(ctx2, node, cam, time) {
    const x = node.x - cam.x;
    const y = node.y - cam.y;
    if (x < -80 || x > VIEW_W + 80 || y < -80 || y > VIEW_H + 80) return;
    const sway = Math.sin(time * 1.2 + node.sway) * 2;
    const s = node.size;
    ctx2.save();
    ctx2.globalAlpha = node.active ? 1 : 0.35;
    if (node.kind === 'tree') {
      ctx2.fillStyle = PALETTE.treeTrunk;
      ctx2.fillRect(x - 4 * s, y - 6, 8 * s, 22);
      ctx2.fillStyle = PALETTE.treeLeaf;
      ctx2.beginPath(); ctx2.arc(x + sway, y - 22 * s, 22 * s, 0, Math.PI * 2); ctx2.fill();
      ctx2.fillStyle = PALETTE.treeLeafLight;
      ctx2.beginPath(); ctx2.arc(x - 12 * s + sway, y - 12 * s, 14 * s, 0, Math.PI * 2); ctx2.fill();
      ctx2.beginPath(); ctx2.arc(x + 12 * s + sway, y - 12 * s, 14 * s, 0, Math.PI * 2); ctx2.fill();
      if (node.hp < node.maxHp) drawNodeHp(ctx2, node, x, y - 52 * s);
    } else if (node.kind === 'rock') {
      ctx2.fillStyle = PALETTE.rockDark;
      ctx2.beginPath();
      ctx2.moveTo(x - 22 * s, y + 8); ctx2.lineTo(x - 12 * s, y - 16 * s);
      ctx2.lineTo(x + 10 * s, y - 18 * s); ctx2.lineTo(x + 22 * s, y + 8);
      ctx2.closePath(); ctx2.fill();
      ctx2.fillStyle = PALETTE.rock;
      ctx2.beginPath();
      ctx2.moveTo(x - 16 * s, y + 8); ctx2.lineTo(x - 9 * s, y - 11 * s);
      ctx2.lineTo(x + 8 * s, y - 13 * s); ctx2.lineTo(x + 16 * s, y + 8);
      ctx2.closePath(); ctx2.fill();
      if (node.hp < node.maxHp) drawNodeHp(ctx2, node, x, y - 30 * s);
    } else if (node.kind === 'bush') {
      ctx2.fillStyle = '#3d7a2e';
      ctx2.beginPath(); ctx2.arc(x - 10 * s, y, 13 * s, 0, Math.PI * 2); ctx2.fill();
      ctx2.beginPath(); ctx2.arc(x + 10 * s, y, 13 * s, 0, Math.PI * 2); ctx2.fill();
      ctx2.beginPath(); ctx2.arc(x, y - 10 * s, 14 * s, 0, Math.PI * 2); ctx2.fill();
      ctx2.fillStyle = PALETTE.berry;
      for (let i = 0; i < 5; i += 1) {
        ctx2.beginPath();
        ctx2.arc(x - 12 * s + i * 6 * s, y - 8 * s + (i % 2) * 9 * s, 3.2 * s, 0, Math.PI * 2);
        ctx2.fill();
      }
      if (node.hp < node.maxHp) drawNodeHp(ctx2, node, x, y - 30 * s);
    } else {
      ctx2.strokeStyle = '#7cc24f';
      ctx2.lineWidth = 2.5;
      for (let i = -1; i <= 1; i += 1) {
        ctx2.beginPath();
        ctx2.moveTo(x + i * 7 * s, y + 6);
        ctx2.quadraticCurveTo(x + i * 7 * s + sway, y - 8 * s, x + i * 9 * s + sway, y - 16 * s);
        ctx2.stroke();
      }
    }
    ctx2.restore();
  }

  function drawNodeHp(ctx2, node, x, y) {
    ctx2.fillStyle = 'rgba(0,0,0,0.6)';
    ctx2.fillRect(x - 16, y, 32, 6);
    ctx2.fillStyle = '#ffd23e';
    ctx2.fillRect(x - 15, y + 1, 30 * (node.hp / node.maxHp), 4);
  }

  function drawFlame(ctx2, x, y, size, time, phase) {
    const flick = 1 + Math.sin(time * 9 + phase) * 0.12 + Math.sin(time * 23 + phase * 2) * 0.06;
    ctx2.fillStyle = PALETTE.fire;
    ctx2.beginPath();
    ctx2.moveTo(x - 11 * size * flick, y);
    ctx2.quadraticCurveTo(x - 6 * size, y - 26 * size * flick, x, y - 34 * size * flick);
    ctx2.quadraticCurveTo(x + 6 * size, y - 26 * size * flick, x + 11 * size * flick, y);
    ctx2.closePath();
    ctx2.fill();
    ctx2.fillStyle = PALETTE.fireCore;
    ctx2.beginPath();
    ctx2.moveTo(x - 6 * size, y);
    ctx2.quadraticCurveTo(x - 3 * size, y - 14 * size * flick, x, y - 20 * size * flick);
    ctx2.quadraticCurveTo(x + 3 * size, y - 14 * size * flick, x + 6 * size, y);
    ctx2.closePath();
    ctx2.fill();
  }

  function drawStructure(ctx2, st, cam, time) {
    const x = st.x - cam.x;
    const y = st.y - cam.y;
    if (x < -120 || x > VIEW_W + 120 || y < -120 || y > VIEW_H + 120) return;
    if (st.kind === 'campfire') {
      ctx2.fillStyle = 'rgba(0,0,0,0.25)';
      ctx2.beginPath(); ctx2.ellipse(x, y + 10, 34, 12, 0, 0, Math.PI * 2); ctx2.fill();
      ctx2.fillStyle = PALETTE.rock;
      for (let i = 0; i < 7; i += 1) {
        const a = (i / 7) * Math.PI * 2;
        ctx2.beginPath();
        ctx2.arc(x + Math.cos(a) * 26, y + Math.sin(a) * 12, 6, 0, Math.PI * 2);
        ctx2.fill();
      }
      ctx2.strokeStyle = '#6b4423';
      ctx2.lineWidth = 5;
      ctx2.beginPath(); ctx2.moveTo(x - 14, y + 6); ctx2.lineTo(x + 14, y - 4); ctx2.stroke();
      ctx2.beginPath(); ctx2.moveTo(x + 14, y + 6); ctx2.lineTo(x - 14, y - 4); ctx2.stroke();
      drawFlame(ctx2, x, y - 2, 1, time, st.phase);
    } else if (st.kind === 'shelter') {
      ctx2.fillStyle = 'rgba(0,0,0,0.25)';
      ctx2.beginPath(); ctx2.ellipse(x, y + 16, 46, 12, 0, 0, Math.PI * 2); ctx2.fill();
      ctx2.fillStyle = '#c9a35f';
      ctx2.beginPath();
      ctx2.moveTo(x - 44, y + 14); ctx2.lineTo(x, y - 34); ctx2.lineTo(x + 44, y + 14);
      ctx2.closePath(); ctx2.fill();
      ctx2.fillStyle = '#8a6a35';
      ctx2.beginPath();
      ctx2.moveTo(x - 14, y + 14); ctx2.lineTo(x, y - 12); ctx2.lineTo(x + 14, y + 14);
      ctx2.closePath(); ctx2.fill();
      ctx2.fillStyle = '#5d4420';
      ctx2.fillRect(x - 2, y - 34, 4, 48);
    } else {
      ctx2.strokeStyle = '#6b4423';
      ctx2.lineWidth = 4;
      ctx2.beginPath(); ctx2.moveTo(x, y + 12); ctx2.lineTo(x, y - 14); ctx2.stroke();
      drawFlame(ctx2, x, y - 12, 0.55, time, st.phase);
    }
  }

  function drawPlayer(ctx2, state, cam, time) {
    const p = state.player;
    const x = p.x - cam.x;
    const y = p.y - cam.y;
    const bob = Math.sin(p.walkPhase) * 2;
    ctx2.fillStyle = 'rgba(0,0,0,0.3)';
    ctx2.beginPath(); ctx2.ellipse(x, y + 16, 16, 6, 0, 0, Math.PI * 2); ctx2.fill();
    // Legs.
    ctx2.strokeStyle = '#4a3220';
    ctx2.lineWidth = 5;
    ctx2.beginPath(); ctx2.moveTo(x - 5, y + 6); ctx2.lineTo(x - 5 + bob, y + 16); ctx2.stroke();
    ctx2.beginPath(); ctx2.moveTo(x + 5, y + 6); ctx2.lineTo(x + 5 - bob, y + 16); ctx2.stroke();
    // Body: teal tunic.
    ctx2.fillStyle = PALETTE.playerTunic;
    roundRect(ctx2, x - 12, y - 12, 24, 24, 8);
    ctx2.fill();
    ctx2.fillStyle = '#d9b978';
    ctx2.fillRect(x - 12, y + 8, 24, 3);
    // Head and hair.
    ctx2.fillStyle = PALETTE.playerSkin;
    ctx2.beginPath(); ctx2.arc(x, y - 20, 11, 0, Math.PI * 2); ctx2.fill();
    ctx2.fillStyle = PALETTE.playerHair;
    ctx2.beginPath(); ctx2.arc(x, y - 23, 11, Math.PI, Math.PI * 2); ctx2.fill();
    ctx2.fillRect(x - 11, y - 24, 4, 10);
    ctx2.fillRect(x + 7, y - 24, 4, 10);
    // Spear in hand when one is owned.
    if (state.inv.spear > 0) {
      const sx = x + (p.facing >= 0 ? 14 : -14);
      ctx2.strokeStyle = '#8a6a35';
      ctx2.lineWidth = 3;
      ctx2.beginPath(); ctx2.moveTo(sx, y + 12); ctx2.lineTo(sx + (p.facing >= 0 ? 6 : -6), y - 34); ctx2.stroke();
      ctx2.fillStyle = '#cfd6dd';
      ctx2.beginPath();
      ctx2.moveTo(sx + (p.facing >= 0 ? 6 : -6), y - 34);
      ctx2.lineTo(sx + (p.facing >= 0 ? 12 : -12), y - 22);
      ctx2.lineTo(sx + (p.facing >= 0 ? 0 : 0), y - 22);
      ctx2.closePath(); ctx2.fill();
    }
    if (p.hurtFlash > 0) {
      ctx2.globalAlpha = p.hurtFlash * 0.45;
      ctx2.fillStyle = '#ff3b30';
      ctx2.beginPath(); ctx2.arc(x, y - 6, 24, 0, Math.PI * 2); ctx2.fill();
      ctx2.globalAlpha = 1;
    }
  }

  function drawWolf(ctx2, wolf, cam, time) {
    const x = wolf.x - cam.x;
    const y = wolf.y - cam.y;
    if (x < -80 || x > VIEW_W + 80 || y < -80 || y > VIEW_H + 80) return;
    const dir = wolf.x < statePlayerX ? 1 : -1;
    const legSwing = Math.sin(wolf.walkPhase) * 5;
    ctx2.fillStyle = 'rgba(0,0,0,0.3)';
    ctx2.beginPath(); ctx2.ellipse(x, y + 12, 22, 7, 0, 0, Math.PI * 2); ctx2.fill();
    ctx2.strokeStyle = PALETTE.wolfDark;
    ctx2.lineWidth = 4;
    ctx2.beginPath(); ctx2.moveTo(x - 12, y + 4); ctx2.lineTo(x - 14 + legSwing, y + 12); ctx2.stroke();
    ctx2.beginPath(); ctx2.moveTo(x + 12, y + 4); ctx2.lineTo(x + 14 - legSwing, y + 12); ctx2.stroke();
    // Tail.
    ctx2.beginPath(); ctx2.moveTo(x - dir * 20, y - 2); ctx2.lineTo(x - dir * 32, y - 10 + legSwing * 0.5); ctx2.stroke();
    // Body and head.
    ctx2.fillStyle = wolf.flash > 0 ? '#e8e0d0' : PALETTE.wolf;
    ctx2.beginPath(); ctx2.ellipse(x, y, 24, 12, 0, 0, Math.PI * 2); ctx2.fill();
    ctx2.beginPath(); ctx2.arc(x + dir * 20, y - 6, 11, 0, Math.PI * 2); ctx2.fill();
    ctx2.beginPath();
    ctx2.moveTo(x + dir * 14, y - 14); ctx2.lineTo(x + dir * 18, y - 24); ctx2.lineTo(x + dir * 24, y - 14);
    ctx2.closePath(); ctx2.fill();
    // Snout and glowing red eyes.
    ctx2.fillStyle = PALETTE.wolfDark;
    ctx2.beginPath(); ctx2.ellipse(x + dir * 30, y - 4, 7, 4.5, 0, 0, Math.PI * 2); ctx2.fill();
    ctx2.fillStyle = '#ff3b30';
    ctx2.beginPath(); ctx2.arc(x + dir * 20, y - 9, 2.4, 0, Math.PI * 2); ctx2.fill();
    ctx2.beginPath(); ctx2.arc(x + dir * 14, y - 9, 2.4, 0, Math.PI * 2); ctx2.fill();
    if (wolf.hp < wolf.maxHp) {
      ctx2.fillStyle = 'rgba(0,0,0,0.6)';
      ctx2.fillRect(x - 18, y - 32, 36, 5);
      ctx2.fillStyle = '#ff5a4a';
      ctx2.fillRect(x - 17, y - 31, 34 * (wolf.hp / wolf.maxHp), 3);
    }
  }
  let statePlayerX = 0;

  function drawParticles(ctx2, state, cam) {
    for (const pt of state.particles) {
      const x = pt.x - cam.x;
      const y = pt.y - cam.y;
      if (x < -20 || x > VIEW_W + 20 || y < -20 || y > VIEW_H + 20) continue;
      const alpha = Math.max(0, pt.life / pt.maxLife);
      if (pt.kind === 'ember') {
        ctx2.globalAlpha = alpha;
        ctx2.fillStyle = '#ffb347';
        ctx2.beginPath(); ctx2.arc(x, y, pt.size, 0, Math.PI * 2); ctx2.fill();
      } else {
        ctx2.globalAlpha = alpha * 0.8;
        ctx2.fillStyle = '#8fce62';
        ctx2.save();
        ctx2.translate(x, y);
        ctx2.rotate(pt.sway + state.time * 0.8);
        ctx2.fillRect(-pt.size / 2, -pt.size / 4, pt.size, pt.size / 2);
        ctx2.restore();
      }
    }
    ctx2.globalAlpha = 1;
  }

  function drawFloaters(ctx2, state, cam) {
    ctx2.font = 'bold 15px system-ui, sans-serif';
    ctx2.textAlign = 'center';
    ctx2.textBaseline = 'middle';
    for (const f of state.floaters) {
      ctx2.globalAlpha = Math.min(1, f.life);
      ctx2.fillStyle = 'rgba(0,0,0,0.7)';
      ctx2.fillText(f.text, f.x - cam.x + 1, f.y - cam.y + 1);
      ctx2.fillStyle = f.color;
      ctx2.fillText(f.text, f.x - cam.x, f.y - cam.y);
    }
    ctx2.globalAlpha = 1;
  }

  function drawNightLight(state, cam) {
    const dark = darknessOf(state.timeOfDay);
    if (dark <= 0) return;
    lctx.globalCompositeOperation = 'source-over';
    lctx.clearRect(0, 0, VIEW_W, VIEW_H);
    lctx.fillStyle = `rgba(5, 7, 30, ${dark})`;
    lctx.fillRect(0, 0, VIEW_W, VIEW_H);
    lctx.globalCompositeOperation = 'destination-out';
    function hole(x, y, r, strength) {
      const g = lctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(0,0,0,${strength})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = g;
      lctx.beginPath(); lctx.arc(x, y, r, 0, Math.PI * 2); lctx.fill();
    }
    // The player's own small circle of sight, so the night is never blind.
    hole(state.player.x - cam.x, state.player.y - cam.y, 110, 0.75);
    for (const s of state.structures) {
      if (s.kind === 'campfire') hole(s.x - cam.x, s.y - cam.y, 260, 0.95);
      if (s.kind === 'torch') hole(s.x - cam.x, s.y - cam.y, 150, 0.9);
      if (s.kind === 'shelter') hole(s.x - cam.x, s.y - cam.y, 120, 0.6);
    }
    ctx.drawImage(light, 0, 0);
    // Stars and fireflies shine through the dark.
    if (dark > 0.4) {
      for (let i = 0; i < 70; i += 1) {
        const sx = (hash(i, 7) * 1600 - cam.x * 0.3) % VIEW_W;
        const sy = (hash(i, 13) * 900 - cam.y * 0.3) % VIEW_H;
        const tw = 0.4 + 0.6 * Math.abs(Math.sin(state.time * 1.5 + i));
        ctx.globalAlpha = tw * (dark - 0.3);
        ctx.fillStyle = '#fff';
        ctx.fillRect(((sx % VIEW_W) + VIEW_W) % VIEW_W, ((sy % VIEW_H) + VIEW_H) % VIEW_H, 2, 2);
      }
      ctx.globalAlpha = 1;
      for (let i = 0; i < 14; i += 1) {
        const fx = (hash(i, 21) * WORLD_W + Math.sin(state.time * 0.7 + i * 2) * 40 - cam.x);
        const fy = (hash(i, 29) * WORLD_H + Math.cos(state.time * 0.5 + i) * 30 - cam.y);
        if (fx < 0 || fx > VIEW_W || fy < 0 || fy > VIEW_H) continue;
        ctx.globalAlpha = 0.5 + 0.5 * Math.sin(state.time * 3 + i * 1.7);
        ctx.fillStyle = '#ffe98a';
        ctx.beginPath(); ctx.arc(fx, fy, 2.5, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }

  function drawRain(ctx2, state) {
    if (!state.rain.active) return;
    ctx2.strokeStyle = 'rgba(180, 200, 230, 0.5)';
    ctx2.lineWidth = 1.5;
    ctx2.beginPath();
    for (let i = 0; i < 60; i += 1) {
      const rx = (hash(i, 3) * VIEW_W + state.time * 260) % VIEW_W;
      const ry = (hash(i, 5) * VIEW_H + state.time * 620) % VIEW_H;
      ctx2.moveTo(rx, ry);
      ctx2.lineTo(rx - 6, ry + 16);
    }
    ctx2.stroke();
  }

  function resourceIcon(ctx2, kind, x, y, size) {
    ctx2.save();
    ctx2.translate(x, y);
    if (kind === 'wood') {
      ctx2.fillStyle = '#8a5a2b';
      ctx2.fillRect(-size / 2, -size / 4, size, size / 2);
      ctx2.fillStyle = '#c9a35f';
      ctx2.beginPath(); ctx2.arc(size / 2, 0, size / 4, 0, Math.PI * 2); ctx2.fill();
    } else if (kind === 'stone') {
      ctx2.fillStyle = PALETTE.rock;
      ctx2.beginPath();
      ctx2.moveTo(-size / 2, size / 4); ctx2.lineTo(-size / 4, -size / 3);
      ctx2.lineTo(size / 4, -size / 3); ctx2.lineTo(size / 2, size / 4);
      ctx2.closePath(); ctx2.fill();
    } else if (kind === 'berry') {
      ctx2.fillStyle = PALETTE.berry;
      ctx2.beginPath(); ctx2.arc(-size / 5, 0, size / 4, 0, Math.PI * 2); ctx2.fill();
      ctx2.beginPath(); ctx2.arc(size / 5, -size / 8, size / 4, 0, Math.PI * 2); ctx2.fill();
    } else if (kind === 'fiber') {
      ctx2.strokeStyle = '#7cc24f';
      ctx2.lineWidth = 3;
      for (let i = -1; i <= 1; i += 1) {
        ctx2.beginPath(); ctx2.moveTo(i * size / 4, size / 3); ctx2.lineTo(i * size / 3, -size / 3); ctx2.stroke();
      }
    } else if (kind === 'torch') {
      ctx2.strokeStyle = '#6b4423';
      ctx2.lineWidth = 3;
      ctx2.beginPath(); ctx2.moveTo(0, size / 3); ctx2.lineTo(0, -size / 6); ctx2.stroke();
      drawFlame(ctx2, 0, -size / 6, 0.5, 0, 0);
    } else {
      ctx2.strokeStyle = '#8a6a35';
      ctx2.lineWidth = 3;
      ctx2.beginPath(); ctx2.moveTo(-size / 3, size / 3); ctx2.lineTo(size / 3, -size / 3); ctx2.stroke();
      ctx2.fillStyle = '#cfd6dd';
      ctx2.beginPath();
      ctx2.moveTo(size / 3, -size / 3); ctx2.lineTo(size / 2, -size / 8); ctx2.lineTo(size / 8, -size / 8);
      ctx2.closePath(); ctx2.fill();
    }
    ctx2.restore();
  }

  function drawHud(state, screen) {
    const p = state.player;
    const dark = darknessOf(state.timeOfDay);
    // Top-left vitals.
    ctx.fillStyle = PALETTE.hudPanel;
    roundRect(ctx, 16, 14, 292, 104, 12);
    ctx.fill();
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('RANI — Castaway', 30, 38);
    bar(ctx, 30, 48, 264, 18, p.hp / 100, p.hp > 30 ? '#5ec96a' : '#ff5a4a', `Health ${Math.ceil(p.hp)}`);
    bar(ctx, 30, 72, 264, 18, p.hunger / 100, '#ff9a2a', `Hunger ${Math.ceil(p.hunger)}`);
    const warm = warmAt(state);
    ctx.font = 'bold 13px system-ui, sans-serif';
    if (dark > 0.4 && !warm) {
      ctx.fillStyle = '#7ec8ff';
      ctx.fillText('COLD — find fire or shelter!', 30, 108);
    } else if (warm) {
      ctx.fillStyle = '#ffd23e';
      ctx.fillText(`WARM by the ${warm}`, 30, 108);
    } else {
      ctx.fillStyle = '#c9f2a8';
      ctx.fillText('Gather before dark', 30, 108);
    }

    // Top-right day dial.
    ctx.fillStyle = PALETTE.hudPanel;
    roundRect(ctx, VIEW_W - 236, 14, 220, 104, 12);
    ctx.fill();
    const cx = VIEW_W - 178;
    const cy = 66;
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, cy, 34, 0, Math.PI * 2); ctx.stroke();
    const angle = (state.timeOfDay / DAY_LENGTH) * Math.PI * 2 - Math.PI / 2;
    const isNight = state.timeOfDay >= NIGHT_START;
    const ox = cx + Math.cos(angle) * 34;
    const oy = cy + Math.sin(angle) * 34;
    ctx.fillStyle = isNight ? '#e8ecff' : '#ffd23e';
    ctx.beginPath(); ctx.arc(ox, oy, 11, 0, Math.PI * 2); ctx.fill();
    if (isNight) {
      ctx.fillStyle = PALETTE.hudPanel;
      ctx.beginPath(); ctx.arc(ox - 4, oy - 2, 9, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.fillText(`Day ${state.day}`, VIEW_W - 128, 56);
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillStyle = isNight ? '#aab4ff' : '#ffd23e';
    ctx.fillText(phaseName(state.timeOfDay), VIEW_W - 128, 78);
    ctx.fillStyle = '#d8d2bd';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(`Night ${Math.min(state.day, NIGHTS_TO_WIN)} of ${NIGHTS_TO_WIN}`, VIEW_W - 128, 100);

    // Objective line under the dial.
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fff';
    ctx.fillText('Survive 3 nights on Ember Isle', VIEW_W - 16, 140);
    ctx.textAlign = 'left';

    // Wolf warning + off-screen arrows.
    const near = state.wolves.filter((w) => !w.dead && Math.hypot(w.x - p.x, w.y - p.y) < 560);
    if (near.length > 0 && screen === SCREEN_PLAY) {
      ctx.fillStyle = 'rgba(120,10,10,0.85)';
      roundRect(ctx, VIEW_W / 2 - 110, 14, 220, 34, 8);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 17px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`WOLVES NEAR — ${near.length}`, VIEW_W / 2, 37);
      ctx.textAlign = 'left';
      const cam = camera(state);
      for (const w of near) {
        const sx = w.x - cam.x;
        const sy = w.y - cam.y;
        if (sx < 40 || sx > VIEW_W - 40 || sy < 40 || sy > VIEW_H - 40) {
          const ax = Math.min(Math.max(sx, 40), VIEW_W - 40);
          const ay = Math.min(Math.max(sy, 60), VIEW_H - 40);
          const ang = Math.atan2(sy - ay, sx - ax);
          ctx.fillStyle = '#ff3b30';
          ctx.save();
          ctx.translate(ax, ay);
          ctx.rotate(ang);
          ctx.beginPath();
          ctx.moveTo(16, 0); ctx.lineTo(-8, -9); ctx.lineTo(-8, 9);
          ctx.closePath(); ctx.fill();
          ctx.restore();
        }
      }
    }

    // Bottom-left craft panel.
    const recipeKey = RECIPE_ORDER[state.selectedRecipe ?? 0];
    const recipe = RECIPES[recipeKey];
    const affordable = recipe && Object.entries(recipe.cost).every(([r, a]) => (state.inv[r] ?? 0) >= a);
    ctx.fillStyle = PALETTE.hudPanel;
    roundRect(ctx, 16, VIEW_H - 108, 330, 92, 12);
    ctx.fill();
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText('Build  [1-4]  —  F to build', 30, VIEW_H - 82);
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillStyle = affordable ? '#c9f2a8' : '#ff9a8a';
    ctx.fillText(`${recipe.name}: ${costText(recipeKey)}`, 30, VIEW_H - 56);
    ctx.fillStyle = '#d8d2bd';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(recipe.blurb, 30, VIEW_H - 34);

    // Bottom-centre hotbar: six slots, one clear job each.
    const slot = 62;
    const gap = 8;
    const totalW = HOTBAR_SLOTS.length * slot + (HOTBAR_SLOTS.length - 1) * gap;
    let hx = (VIEW_W - totalW) / 2;
    const hy = VIEW_H - slot - 16;
    ctx.font = 'bold 15px system-ui, sans-serif';
    HOTBAR_SLOTS.forEach((kind, i) => {
      ctx.fillStyle = PALETTE.hudPanel;
      roundRect(ctx, hx, hy, slot, slot, 10);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.25)';
      ctx.lineWidth = 1.5;
      roundRect(ctx, hx, hy, slot, slot, 10);
      ctx.stroke();
      resourceIcon(ctx, kind, hx + slot / 2, hy + slot / 2 - 6, 30);
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.fillText(String(state.inv[kind] ?? 0), hx + slot / 2, hy + slot - 8);
      ctx.fillStyle = '#d8d2bd';
      ctx.font = '11px system-ui, sans-serif';
      ctx.fillText(kind, hx + slot / 2, hy - 6);
      ctx.font = 'bold 15px system-ui, sans-serif';
      hx += slot + gap;
    });

    // Bottom-right controls.
    ctx.fillStyle = 'rgba(12,20,16,0.6)';
    roundRect(ctx, VIEW_W - 316, VIEW_H - 40, 300, 26, 8);
    ctx.fill();
    ctx.fillStyle = '#e8e2cf';
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('WASD move · Click gather / attack · Space eat · P pause · M mute', VIEW_W - 26, VIEW_H - 22);
    ctx.textAlign = 'left';
  }

  function centrePanel(title, lines, accent) {
    ctx.fillStyle = 'rgba(8, 14, 12, 0.62)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = accent;
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(title, VIEW_W / 2, 250);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = '20px system-ui, sans-serif';
    lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 300 + i * 34));
    ctx.textAlign = 'left';
  }

  function drawTitle(state, best) {
    centrePanel('EMBER ISLE', [
      'Survive the Long Night — 3 nights on a wild island.',
      'Gather wood, stone, berries and fiber. Build a campfire',
      'before dark, or the ember wolves will find you cold.',
      '',
      'WASD / Arrows — move      Click — chop, mine, pick, attack',
      'Space — eat a berry      1-4 + F — build      P — pause      M — mute',
      '',
      'Press SPACE or CLICK to start',
    ], PALETTE.hudAccent);
    if (best > 0) {
      ctx.fillStyle = '#ffd23e';
      ctx.font = 'bold 16px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`Best so far: survived ${best} night${best === 1 ? '' : 's'}`, VIEW_W / 2, 560);
      ctx.textAlign = 'left';
    }
  }

  function drawPaused() {
    centrePanel('PAUSED', ['The island waits for you.', 'Press P or SPACE to keep surviving.'], '#e8e2cf');
  }

  function drawOver(state) {
    centrePanel('THE ISLE CLAIMS YOU', [
      `Rani lasted ${state.day - 1} night${state.day - 1 === 1 ? '' : 's'} — gathered ${state.stats.gathered}, built ${state.stats.crafted}.`,
      'The wolves eat well tonight.',
      '',
      'Press SPACE or CLICK to try again',
    ], PALETTE.danger);
  }

  function drawVictory(state) {
    centrePanel('YOU SURVIVED 3 NIGHTS!', [
      'Dawn breaks over Ember Isle. Rani is still standing.',
      `Gathered ${state.stats.gathered} · built ${state.stats.crafted} · wolves scared off ${state.stats.wolvesScared}.`,
      '',
      'Press SPACE or CLICK to play again',
    ], PALETTE.hudAccent);
  }

  function draw(state, screen, best) {
    statePlayerX = state.player.x;
    const cam = camera(state);
    const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 18 : 0;
    const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 18 : 0;
    ctx.save();
    ctx.translate(shakeX, shakeY);
    drawGround(cam, state);
    const sorted = [...state.nodes].sort((a, b) => a.y - b.y);
    for (const node of sorted) drawNode(ctx, node, cam, state.time);
    for (const st of state.structures) drawStructure(ctx, st, cam, state.time);
    const wolvesSorted = [...state.wolves].sort((a, b) => a.y - b.y);
    for (const wolf of wolvesSorted) drawWolf(ctx, wolf, cam, state.time);
    drawPlayer(ctx, state, cam, state.time);
    drawParticles(ctx, state, cam);
    drawFloaters(ctx, state, cam);
    drawNightLight(state, cam);
    // Dusk warms the whole frame orange for a few seconds.
    const t = state.timeOfDay;
    if (t >= DUSK_START && t < NIGHT_START) {
      ctx.fillStyle = `rgba(255, 120, 40, ${0.05 + 0.16 * ((t - DUSK_START) / (NIGHT_START - DUSK_START))})`;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }
    drawRain(ctx, state);
    ctx.restore();
    if (screen !== SCREEN_TITLE) drawHud(state, screen);
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawOver(state);
    else if (screen === SCREEN_VICTORY) drawVictory(state);
    // Red flash on a wolf hit.
    if (state.flash > 0) {
      ctx.fillStyle = `rgba(255, 40, 30, ${state.flash * 0.18})`;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }
    // A cold night tints the frame blue at the edges.
    if (screen === SCREEN_PLAY && state.timeOfDay >= NIGHT_START) {
      const warm = warmAt(state);
      if (!warm) {
        const g = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.4, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.75);
        g.addColorStop(0, 'rgba(40, 90, 180, 0)');
        g.addColorStop(1, 'rgba(40, 90, 180, 0.22)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      }
    }
  }

  return { draw };
}
