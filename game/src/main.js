// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between five screens: title, play, paused, game over, victory.
//
// ?seed=N fixes the island. ?shot=cover|day|night|dawn (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady.
import { BEST_KEY, STEP, RECIPE_ORDER } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_CRAFT, EVENT_EAT, EVENT_HIT, EVENT_OVER, EVENT_PICKUP, EVENT_WIN } from './world.js';
import { ACTION_BUILD, ACTION_CONFIRM, ACTION_EAT, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_VICTORY } from './render.js';
import { stageShot } from './shots.js';
import {
  isMuted, playChop, playCraft, playEat, playHurt, playPickup, playSnarl, playVictory, setMuted, unlockAudio,
} from './audio.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed), seed);
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, 3);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, 1280, 720);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    unlockAudio();
    announce('Playing. Survive 3 nights on Ember Isle.');
  }

  function endGame(won) {
    screen = won ? SCREEN_VICTORY : SCREEN_OVER;
    const nights = Math.min(world.state.day - 1, 3);
    if (nights > best) {
      best = nights;
      saveBest(best);
    }
    if (won) {
      playVictory();
      announce(`You survived 3 nights on Ember Isle. Gathered ${world.state.stats.gathered}, built ${world.state.stats.crafted}.`);
    } else {
      announce(`Game over on day ${world.state.day}. Gathered ${world.state.stats.gathered}, built ${world.state.stats.crafted}.`);
    }
  }

  function handleActions(actions) {
    if (actions & ACTION_MUTE) setMuted(!isMuted());
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_VICTORY)) {
      startGame();
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function step(actions) {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { mx: 0, my: 0, click: null, eat: false, build: false });
      return;
    }
    const dir = input.direction();
    const click = input.takeClick();
    const wasNight = world.isNight();
    const ctrl = {
      mx: dir.x,
      my: dir.y,
      click: click ? { x: click.x + cameraX(), y: click.y + cameraY() } : null,
      eat: Boolean(actions & ACTION_EAT),
      build: Boolean(actions & ACTION_BUILD),
    };
    // The recipe keys 1-4 pick what F builds.
    world.state.selectedRecipe = input.selectedRecipe();
    world.state.selected = RECIPE_ORDER[input.selectedRecipe()];
    const events = world.step(STEP, ctrl);
    if (!wasNight && world.isNight()) {
      playSnarl();
      announce('Night falls. The ember wolves are out.');
    }
    if (events & EVENT_PICKUP) playChop();
    if (events & EVENT_CRAFT) playCraft();
    if (events & EVENT_EAT) playEat();
    if (events & EVENT_HIT) {
      playHurt();
      announce(`A wolf hit Rani. Health ${Math.ceil(world.state.player.hp)}.`);
    }
    if (events & EVENT_WIN) endGame(true);
    else if (events & EVENT_OVER) endGame(false);
  }

  function cameraX() {
    return Math.min(Math.max(world.state.player.x - 640, 0), 2560 - 1280);
  }

  function cameraY() {
    return Math.min(Math.max(world.state.player.y - 360, 0), 1600 - 720);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = input.takeActions();
    handleActions(actions);
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      let firstStep = true;
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step(firstStep ? actions : 0);
        firstStep = false;
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Ember Isle. Press Space or click to start. Survive 3 nights.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
