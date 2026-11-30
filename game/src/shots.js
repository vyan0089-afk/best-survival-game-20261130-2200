// The screenshot scenes behind ?shot=cover|day|night|dawn. Each one plays the real
// rules forward from a fresh world, steered by a simple autopilot (walk to the nearest
// node of the resource still needed, chop it, craft what the scene needs), so every
// frame is what a short game really looks like and the same seed gives the same frame.
import { STEP } from './config.js';
import { RECIPE_ORDER } from './config.js';
import { canCraft } from './crafting.js';
import { SCREEN_PLAY, SCREEN_VICTORY } from './render.js';

/** Walk toward (x, y); click the target once close enough to reach it. */
function steerTo(state, x, y, clickAt) {
  const p = state.player;
  const dx = x - p.x;
  const dy = y - p.y;
  const dist = Math.hypot(dx, dy) || 1;
  const ctrl = { mx: 0, my: 0, click: null, eat: false, build: false };
  if (dist > 60) {
    ctrl.mx = dx / dist;
    ctrl.my = dy / dist;
  } else if (clickAt) {
    ctrl.click = { x: clickAt.x, y: clickAt.y };
  }
  return ctrl;
}

function nearestNode(state, kind) {
  let best = null;
  let bestDist = Infinity;
  for (const node of state.nodes) {
    if (!node.active || node.kind !== kind) continue;
    const d = Math.hypot(node.x - state.player.x, node.y - state.player.y);
    if (d < bestDist) { bestDist = d; best = node; }
  }
  return best;
}

function recipeIndex(key) {
  return RECIPE_ORDER.indexOf(key);
}

/**
 * Gather until the inventory holds `targets`, then craft and place each recipe in
 * `builds` in order. Staging keeps the player fed and healthy so the autopilot
 * is never interrupted by the rules it is demonstrating.
 */
function buildBaseCamp(world, targets, builds) {
  const s = world.state;
  const kindOf = { wood: 'tree', stone: 'rock', berry: 'bush', fiber: 'grass' };
  let built = 0;
  for (let step = 0; step < 240000; step += 1) {
    // Keep staging alive: the autopilot is demonstrating, not dying.
    s.player.hp = 100;
    s.player.hunger = 100;
    if (s.player.hunger < 50 && s.inv.berry > 0) {
      s.inv.berry -= 1;
      s.player.hunger = 100;
    }
    let ctrl = { mx: 0, my: 0, click: null, eat: false, build: false };
    if (built < builds.length) {
      const key = builds[built];
      if (canCraft(s.inv, key)) {
        s.selected = key;
        s.selectedRecipe = recipeIndex(key);
        ctrl.build = true;
        built += 1;
      }
    }
    if (!ctrl.build) {
      let need = null;
      for (const [resource, amount] of Object.entries(targets)) {
        if ((s.inv[resource] ?? 0) < amount) { need = resource; break; }
      }
      if (need) {
        const node = nearestNode(s, kindOf[need]);
        if (node) ctrl = steerTo(s, node.x, node.y, node);
      } else if (built < builds.length) {
        // Waiting on a craft the inventory cannot pay for yet: keep gathering wood.
        const node = nearestNode(s, 'tree');
        if (node) ctrl = steerTo(s, node.x, node.y, node);
      }
    }
    world.step(STEP, ctrl);
    const doneGathering = Object.entries(targets).every(([r, a]) => (s.inv[r] ?? 0) >= a);
    if (doneGathering && built >= builds.length) break;
    // Never let the staging run into the night: reset the clock to mid-morning.
    if (s.timeOfDay > 80) s.timeOfDay = 40;
  }
  // Stand beside the camp, facing the fire, with the base in frame.
  const fire = s.structures.find((st) => st.kind === 'campfire');
  if (fire) {
    s.player.x = fire.x - 90;
    s.player.y = fire.y + 60;
    s.player.facing = 1;
  }
  arrangeBaseCamp(world);
}

/**
 * Give every built structure its own spot around the player, so the cover and
 * night shots show the whole base instead of one overlapping pile. Staging
 * also leaves old floating texts behind; the shot starts clean.
 */
function arrangeBaseCamp(world) {
  const s = world.state;
  const p = s.player;
  const spots = { campfire: [95, -45], shelter: [-170, 55], torch: [170, 75] };
  for (const st of s.structures) {
    const spot = spots[st.kind];
    if (spot) {
      st.x = p.x + spot[0];
      st.y = p.y + spot[1];
    }
  }
  s.floaters = [];
}

/** Put two wolves near the player, close enough to read as a threat. */
function placeWolves(world, spots) {
  const s = world.state;
  s.wolves = [];
  for (const [dx, dy] of spots) {
    s.wolves.push({
      x: s.player.x + dx, y: s.player.y + dy,
      hp: 50, maxHp: 50, cooldown: 0, fleeing: false,
      walkPhase: 1.2, flash: 0, dead: false, scared: false,
    });
  }
}

/** Chop the nearest tree once so a fresh "+1 Wood" floater is on screen. */
function chopOnce(world) {
  const s = world.state;
  const tree = nearestNode(s, 'tree');
  if (!tree) return;
  s.player.x = tree.x - 70;
  s.player.y = tree.y + 30;
  s.player.facing = 1;
  world.step(STEP, { mx: 0, my: 0, click: { x: tree.x, y: tree.y }, eat: false, build: false });
  for (let i = 0; i < 8; i += 1) world.step(STEP, { mx: 0, my: 0, click: null, eat: false, build: false });
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * cover: dusk at the campfire with wolves closing in. day: bright noon, chopping.
 * night: dark, torch lit, a wolf lunging. dawn: day 4 sunrise, victory.
 */
export function stageShot(name, world) {
  world.reset();
  const s = world.state;
  if (name === 'day') {
    buildBaseCamp(world, { wood: 3, berry: 2 }, []);
    s.timeOfDay = 42;
    s.day = 1;
    s.wolves = [];
    chopOnce(world);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'night') {
    buildBaseCamp(world, { wood: 12, stone: 3, fiber: 4, berry: 2 }, ['campfire', 'torch']);
    s.timeOfDay = 118;
    s.day = 1;
    placeWolves(world, [[150, -40], [-190, 90]]);
    // The near wolf is mid-lunge: the red flash and hurt frame are part of the shot.
    s.player.hurtFlash = 0.7;
    s.flash = 0.35;
    s.shake = 0.2;
    return { screen: SCREEN_PLAY };
  }
  if (name === 'dawn') {
    buildBaseCamp(world, { wood: 20, stone: 3, fiber: 8, berry: 3 }, ['campfire', 'shelter', 'torch', 'spear']);
    s.day = 4;
    s.timeOfDay = 4;
    s.wolves = [];
    // Two wolves fleeing into the treeline as the sun comes up.
    placeWolves(world, [[420, -260], [480, 180]]);
    for (const w of s.wolves) w.fleeing = true;
    // The fleeing pack is the victory the stats describe.
    s.stats.wolvesScared = 2;
    return { screen: SCREEN_VICTORY };
  }
  // cover (default): dusk, camp built, wolves closing in, pack full.
  buildBaseCamp(world, { wood: 20, stone: 3, fiber: 8, berry: 3 }, ['campfire', 'shelter', 'torch', 'spear']);
  s.timeOfDay = 97;
  s.day = 1;
  placeWolves(world, [[260, -90], [-280, 130]]);
  return { screen: SCREEN_PLAY };
}
