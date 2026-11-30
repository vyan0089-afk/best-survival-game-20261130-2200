// The game state and its rules: the day-night clock, health and hunger, warmth,
// gathering, building, eating, wolves, weather, winning and losing.
import {
  ATTACK_RANGE, BERRY_FOOD, CLICK_RANGE, COLD_DAMAGE, DAWN_END, DAY_LENGTH,
  DUSK_START, GATHER_RANGE, HAND_DAMAGE, HEALTH_REGEN, HUNGER_DRAIN,
  LAND_MARGIN, NIGHTS_TO_WIN, NIGHT_START, NODE_RESPAWN, PLAYER_MAX_HEALTH,
  PLAYER_MAX_HUNGER, PLAYER_RADIUS, PLAYER_SPEED, SPEAR_DAMAGE, STARVE_DAMAGE,
  STEP, WARM_RADIUS_CAMPFIRE, WARM_RADIUS_SHELTER, WARM_RADIUS_TORCH,
  WORLD_H, WORLD_W,
} from './config.js';
import { generateIsland } from './island.js';
import { RECIPES } from './crafting.js';
import { canCraft, payCraft } from './crafting.js';
import { sendWolvesHome, spawnNightPack, updateWolves } from './wolves.js';

export const EVENT_NONE = 0;
export const EVENT_PICKUP = 1;
export const EVENT_HIT = 2;
export const EVENT_OVER = 4;
export const EVENT_WIN = 8;
export const EVENT_CRAFT = 16;
export const EVENT_EAT = 32;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function createWorld(rng, seed) {
  const world = {
    rng,
    seed,
    state: null,
    reset() {
      const island = generateIsland(this.rng);
      this.state = {
        day: 1,
        timeOfDay: 30,
        time: 0,
        player: {
          x: WORLD_W / 2, y: WORLD_H / 2 + 60,
          hp: PLAYER_MAX_HEALTH, hunger: 82,
          facing: 1, walkPhase: 0, hurtFlash: 0,
          knockX: 0, knockY: 0,
        },
        inv: { wood: 0, stone: 0, berry: 0, fiber: 0, torch: 0, spear: 0 },
        selected: 'campfire',
        nodes: island.nodes,
        pond: island.pond,
        structures: [],
        wolves: [],
        floaters: [],
        particles: [],
        rain: { active: false, until: 0, next: 45 },
        stats: { gathered: 0, crafted: 0, wolvesScared: 0, nights: 0 },
        shake: 0,
        flash: 0,
        over: false,
        won: false,
        nightSpawned: false,
        wasNight: false,
      };
    },
    /** True while the sun is down. */
    isNight() {
      return this.state.timeOfDay >= NIGHT_START;
    },
    /** 0 at noon, 1 at the darkest hour; drives sky colour and the night overlay. */
    darkness() {
      const t = this.state.timeOfDay;
      if (t < DUSK_START) return 0;
      if (t < NIGHT_START) return (t - DUSK_START) / (NIGHT_START - DUSK_START) * 0.55;
      if (t < DAY_LENGTH - 6) return 0.82;
      return 0.82 * (1 - (t - (DAY_LENGTH - 6)) / 6);
    },
    /** Warmth sources around the player: campfire, torch, or being inside a shelter. */
    isWarm() {
      const p = this.state.player;
      for (const s of this.state.structures) {
        const d = Math.hypot(p.x - s.x, p.y - s.y);
        if (s.kind === 'campfire' && d < WARM_RADIUS_CAMPFIRE) return true;
        if (s.kind === 'torch' && d < WARM_RADIUS_TORCH) return true;
        if (s.kind === 'shelter' && d < WARM_RADIUS_SHELTER) return true;
      }
      return false;
    },
    isCold() {
      return this.isNight() && !this.isWarm();
    },
    addFloater(x, y, text, color) {
      this.state.floaters.push({ x, y, text, color, life: 1.3 });
    },
    spawnEmber(x, y) {
      this.state.particles.push({
        kind: 'ember', x, y, vx: (this.rng.next() - 0.5) * 14, vy: -28 - this.rng.next() * 22,
        life: 0.9 + this.rng.next() * 0.5, maxLife: 1.4, size: 2 + this.rng.next() * 2,
      });
    },
    spawnLeaf() {
      this.state.particles.push({
        kind: 'leaf',
        x: this.state.player.x + (this.rng.next() - 0.5) * 1300,
        y: this.state.player.y + (this.rng.next() - 0.5) * 760,
        vx: -18 - this.rng.next() * 22, vy: 12 + this.rng.next() * 14,
        life: 6, maxLife: 6, size: 3 + this.rng.next() * 3, sway: this.rng.next() * 6,
      });
    },
    /** A click in world coordinates: gather a node, strike a wolf, or nothing. */
    handleClick(worldX, worldY) {
      const s = this.state;
      const p = s.player;
      let events = EVENT_NONE;
      // Strike a wolf first: the threat answers before the trees do.
      let wolf = null;
      let wolfDist = Infinity;
      for (const w of s.wolves) {
        const d = Math.hypot(w.x - worldX, w.y - worldY);
        if (d < wolfDist) { wolfDist = d; wolf = w; }
      }
      if (wolf && wolfDist < 60 && Math.hypot(wolf.x - p.x, wolf.y - p.y) < ATTACK_RANGE) {
        const damage = s.inv.spear > 0 ? SPEAR_DAMAGE : HAND_DAMAGE;
        wolf.hp -= damage;
        wolf.flash = 0.25;
        const dx = wolf.x - p.x;
        const dy = wolf.y - p.y;
        const d = Math.hypot(dx, dy) || 1;
        wolf.x += (dx / d) * 26;
        wolf.y += (dy / d) * 26;
        this.addFloater(wolf.x, wolf.y - 30, `-${damage}`, '#ff8a7a');
        if (wolf.hp <= 0) {
          wolf.dead = true;
          this.addFloater(wolf.x, wolf.y - 46, 'Wolf driven off!', '#ffd23e');
        }
        return events;
      }
      // Gather the nearest node under the click, if the player can reach it.
      let node = null;
      let nodeDist = Infinity;
      for (const n of s.nodes) {
        if (!n.active) continue;
        const d = Math.hypot(n.x - worldX, n.y - worldY);
        if (d < nodeDist) { nodeDist = d; node = n; }
      }
      if (node && nodeDist < CLICK_RANGE && Math.hypot(node.x - p.x, node.y - p.y) < GATHER_RANGE) {
        node.hp -= 1;
        s.inv[node.yield] += 1;
        s.stats.gathered += 1;
        const label = node.yield[0].toUpperCase() + node.yield.slice(1);
        this.addFloater(node.x, node.y - 34, `+1 ${label}`, '#c9f2a8');
        events |= EVENT_PICKUP;
        if (node.hp <= 0) {
          node.active = false;
          node.respawnIn = NODE_RESPAWN;
          this.addFloater(node.x, node.y - 54, 'Depleted — regrows', '#e8d9a0');
        }
      }
      return events;
    },
    /** Build the selected recipe at the player's feet, or craft the spear. */
    buildSelected() {
      const s = this.state;
      const key = s.selected;
      const recipe = RECIPES[key];
      if (!recipe || !canCraft(s.inv, key)) return EVENT_NONE;
      if (!payCraft(s.inv, key)) return EVENT_NONE;
      const p = s.player;
      if (recipe.kind === 'item') {
        s.inv.spear += 1;
      } else {
        const angle = p.facing >= 0 ? 0 : Math.PI;
        const placeX = clamp(p.x + Math.cos(angle) * 64, LAND_MARGIN + 40, WORLD_W - LAND_MARGIN - 40);
        const placeY = clamp(p.y + 26, LAND_MARGIN + 40, WORLD_H - LAND_MARGIN - 40);
        s.structures.push({ kind: key, x: placeX, y: placeY, lit: true, phase: this.rng.next() * 6 });
      }
      s.stats.crafted += 1;
      this.addFloater(p.x, p.y - 44, `${recipe.name} built!`, '#ffd23e');
      return EVENT_CRAFT;
    },
    /** One fixed step of the game. `ctrl` carries movement, a click, eat and build. */
    step(dt, ctrl) {
      const s = this.state;
      if (s.over || s.won) return EVENT_NONE;
      let events = EVENT_NONE;
      s.time += dt;
      s.timeOfDay += dt;
      if (s.timeOfDay >= DAY_LENGTH) {
        s.timeOfDay -= DAY_LENGTH;
        s.day += 1;
        s.nightSpawned = false;
        if (s.day > NIGHTS_TO_WIN) {
          s.won = true;
          return EVENT_WIN;
        }
      }
      const night = this.isNight();
      if (night && !s.nightSpawned) {
        s.nightSpawned = true;
        s.stats.nights += 1;
        spawnNightPack(s, this.rng);
      }
      if (s.wasNight && !night && s.timeOfDay < DAWN_END) sendWolvesHome(s);
      s.wasNight = night;

      // Movement, with knockback from wolf hits decaying away.
      const p = s.player;
      const len = Math.hypot(ctrl.mx, ctrl.my) || 1;
      const nx = ctrl.mx / len;
      const ny = ctrl.my / len;
      const moving = ctrl.mx !== 0 || ctrl.my !== 0;
      if (moving) {
        p.x += nx * PLAYER_SPEED * dt;
        p.y += ny * PLAYER_SPEED * dt;
        p.walkPhase += dt * 10;
        p.facing = nx !== 0 ? Math.sign(nx) : p.facing;
      }
      p.x += p.knockX * dt;
      p.y += p.knockY * dt;
      p.knockX *= Math.max(0, 1 - dt * 8);
      p.knockY *= Math.max(0, 1 - dt * 8);
      p.x = clamp(p.x, LAND_MARGIN + 20, WORLD_W - LAND_MARGIN - 20);
      p.y = clamp(p.y, LAND_MARGIN + 20, WORLD_H - LAND_MARGIN - 20);
      p.hurtFlash = Math.max(0, p.hurtFlash - dt * 2);

      if (ctrl.click) events |= this.handleClick(ctrl.click.x, ctrl.click.y);
      if (ctrl.eat && s.inv.berry > 0 && p.hunger < PLAYER_MAX_HUNGER) {
        s.inv.berry -= 1;
        p.hunger = Math.min(PLAYER_MAX_HUNGER, p.hunger + BERRY_FOOD);
        this.addFloater(p.x, p.y - 44, `+${BERRY_FOOD} Hunger`, '#ffb36b');
        events |= EVENT_EAT;
      }
      if (ctrl.build) events |= this.buildSelected();

      // Hunger, starvation, cold and slow recovery.
      p.hunger = Math.max(0, p.hunger - HUNGER_DRAIN * dt);
      const cold = this.isCold();
      if (p.hunger <= 0) p.hp -= STARVE_DAMAGE * dt;
      if (cold) p.hp -= COLD_DAMAGE * dt;
      else if (p.hunger > 60 && p.hp < PLAYER_MAX_HEALTH) p.hp += HEALTH_REGEN * dt;
      p.hp = clamp(p.hp, 0, PLAYER_MAX_HEALTH);

      // Wolves hunt, and a hit knocks the player back with a shake and a red flash.
      const hit = updateWolves(s, dt, (wolf, kx, ky) => {
        p.hp = Math.max(0, p.hp - 12);
        p.knockX = kx * 260;
        p.knockY = ky * 260;
        p.hurtFlash = 1;
        s.shake = 0.5;
        s.flash = 0.5;
        this.addFloater(p.x, p.y - 44, '-12 HP', '#ff5a4a');
      });
      if (hit) events |= EVENT_HIT;

      // Nodes regrow, embers rise, leaves drift, rain comes and goes.
      for (const n of s.nodes) {
        if (!n.active) {
          n.respawnIn -= dt;
          if (n.respawnIn <= 0) {
            n.active = true;
            n.hp = n.maxHp;
          }
        }
      }
      for (const st of s.structures) {
        if (st.kind === 'campfire' && this.rng.next() < dt * 22) this.spawnEmber(st.x, st.y - 8);
      }
      if (this.rng.next() < dt * 0.9) this.spawnLeaf();
      if (!s.rain.active && s.time > s.rain.next) {
        s.rain.active = true;
        s.rain.until = s.time + 8 + this.rng.next() * 10;
      }
      if (s.rain.active && s.time > s.rain.until) {
        s.rain.active = false;
        s.rain.next = s.time + 40 + this.rng.next() * 50;
      }
      for (const f of s.floaters) {
        f.life -= dt;
        f.y -= 22 * dt;
      }
      s.floaters = s.floaters.filter((f) => f.life > 0);
      for (const pt of s.particles) {
        pt.life -= dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        if (pt.kind === 'leaf') pt.x += Math.sin(s.time * 2 + pt.sway) * 12 * dt;
      }
      s.particles = s.particles.filter((pt) => pt.life > 0);
      s.shake = Math.max(0, s.shake - dt * 1.6);
      s.flash = Math.max(0, s.flash - dt * 1.8);

      if (p.hp <= 0) {
        s.over = true;
        return events | EVENT_OVER;
      }
      return events;
    },
  };
  world.reset();
  return world;
}
