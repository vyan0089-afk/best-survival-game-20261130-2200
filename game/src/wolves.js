// Ember wolves: they arrive with the night, hunt the player, fear fire and flee at dawn.
import {
  LAND_MARGIN, WOLF_AGGRO, WOLF_ATTACK, WOLF_ATTACK_COOLDOWN, WOLF_CONTACT,
  WOLF_FIRE_FEAR, WOLF_HEALTH, WOLF_SPEED, WORLD_H, WORLD_W,
} from './config.js';

export function makeWolf(x, y) {
  return {
    x, y, hp: WOLF_HEALTH, maxHp: WOLF_HEALTH,
    cooldown: 0, fleeing: false, walkPhase: Math.random() * 6,
    flash: 0, dead: false, scared: false,
  };
}

/** Spawn the night's pack at the island's edges, away from the player. */
export function spawnNightPack(state, rng) {
  const count = 2 + Math.min(state.day, 2);
  for (let i = 0; i < count; i += 1) {
    const side = rng.int(0, 3);
    let x;
    let y;
    if (side === 0) { x = rng.range(LAND_MARGIN, WORLD_W - LAND_MARGIN); y = LAND_MARGIN + 40; }
    else if (side === 1) { x = rng.range(LAND_MARGIN, WORLD_W - LAND_MARGIN); y = WORLD_H - LAND_MARGIN - 40; }
    else if (side === 2) { x = LAND_MARGIN + 40; y = rng.range(LAND_MARGIN, WORLD_H - LAND_MARGIN); }
    else { x = WORLD_W - LAND_MARGIN - 40; y = rng.range(LAND_MARGIN, WORLD_H - LAND_MARGIN); }
    if (Math.hypot(x - state.player.x, y - state.player.y) < 500) {
      x = WORLD_W - x;
      y = WORLD_H - y;
    }
    state.wolves.push(makeWolf(x, y));
  }
}

/** Is the wolf inside a campfire's fear radius (campfires and lit torches push wolves back)? */
export function wolfNearFire(wolf, structures) {
  for (const s of structures) {
    if (s.kind === 'campfire' || s.kind === 'torch') {
      if (Math.hypot(wolf.x - s.x, wolf.y - s.y) < WOLF_FIRE_FEAR) return true;
    }
  }
  return false;
}

/**
 * Move every wolf one step. Returns true when a wolf landed an attack on the player.
 * `onAttack` is called with the wolf that hit, so the world can knock the player back.
 */
export function updateWolves(state, dt, onAttack) {
  let attacked = false;
  for (const wolf of state.wolves) {
    if (wolf.dead) continue;
    wolf.cooldown = Math.max(0, wolf.cooldown - dt);
    wolf.flash = Math.max(0, wolf.flash - dt * 3);
    const dx = state.player.x - wolf.x;
    const dy = state.player.y - wolf.y;
    const dist = Math.hypot(dx, dy) || 1;
    let moveX = 0;
    let moveY = 0;
    if (wolf.fleeing) {
      moveX = -dx / dist;
      moveY = -dy / dist;
    } else if (wolfNearFire(wolf, state.structures)) {
      // A wolf that blunders into firelight backs off and circles.
      moveX = -dx / dist;
      moveY = -dy / dist;
      if (!wolf.scared) {
        wolf.scared = true;
        state.stats.wolvesScared += 1;
      }
    } else if (dist < WOLF_AGGRO) {
      moveX = dx / dist;
      moveY = dy / dist;
    }
    const speed = wolf.fleeing ? WOLF_SPEED * 1.25 : WOLF_SPEED;
    wolf.x += moveX * speed * dt;
    wolf.y += moveY * speed * dt;
    wolf.walkPhase += dt * (moveX || moveY ? 9 : 2);
    if (dist < WOLF_CONTACT && !wolf.fleeing && wolf.cooldown <= 0) {
      wolf.cooldown = WOLF_ATTACK_COOLDOWN;
      onAttack(wolf, dx / dist, dy / dist);
      attacked = true;
    }
  }
  // Drop wolves that fled far off the island or died.
  state.wolves = state.wolves.filter((w) => !w.dead && Math.hypot(w.x - state.player.x, w.y - state.player.y) < 1600);
  return attacked;
}

/** At dawn every living wolf turns tail and runs for the treeline. */
export function sendWolvesHome(state) {
  for (const wolf of state.wolves) wolf.fleeing = true;
}
