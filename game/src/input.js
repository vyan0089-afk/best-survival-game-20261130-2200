// Keyboard + mouse input, turned into a small set of game actions each frame.
import { RECIPE_ORDER } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_EAT = 4;
export const ACTION_BUILD = 8;
export const ACTION_MUTE = 16;
export const ACTION_INTERACT = 32;

const KEY_ACTIONS = {
  Space: ACTION_CONFIRM,
  Enter: ACTION_CONFIRM,
  KeyP: ACTION_PAUSE,
  Escape: ACTION_PAUSE,
  KeyF: ACTION_BUILD,
  KeyM: ACTION_MUTE,
  KeyE: ACTION_INTERACT,
};

/** Logical canvas size the mouse coordinates are scaled into. */
export function createInput(canvas, viewW, viewH) {
  const keys = new Set();
  let queued = 0;
  let mouseX = viewW / 2;
  let mouseY = viewH / 2;
  let click = null;
  let selectedRecipe = 0;

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * viewW,
      y: ((event.clientY - rect.top) / rect.height) * viewH,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    keys.add(event.code);
    const action = KEY_ACTIONS[event.code];
    if (action !== undefined) queued |= action;
    if (event.code === 'Space') queued |= ACTION_EAT;
    if (event.code.startsWith('Digit')) {
      const n = Number(event.code.slice(5));
      if (n >= 1 && n <= RECIPE_ORDER.length) selectedRecipe = n - 1;
    }
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) event.preventDefault();
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => keys.clear());
  canvas.addEventListener('mousemove', (event) => {
    const p = toLogical(event);
    mouseX = p.x;
    mouseY = p.y;
  });
  canvas.addEventListener('mousedown', (event) => {
    const p = toLogical(event);
    mouseX = p.x;
    mouseY = p.y;
    click = { x: p.x, y: p.y };
    queued |= ACTION_CONFIRM;
  });

  return {
    /** Movement vector from WASD / arrow keys, each component -1, 0 or 1. */
    direction() {
      const left = keys.has('KeyA') || keys.has('ArrowLeft');
      const right = keys.has('KeyD') || keys.has('ArrowRight');
      const up = keys.has('KeyW') || keys.has('ArrowUp');
      const down = keys.has('KeyS') || keys.has('ArrowDown');
      return { x: (right ? 1 : 0) - (left ? 1 : 0), y: (down ? 1 : 0) - (up ? 1 : 0) };
    },
    /** One-shot actions queued since the last call; the bits are consumed here. */
    takeActions() {
      const actions = queued;
      queued = 0;
      return actions;
    },
    /** The latest mouse click (logical canvas coords), consumed on read. */
    takeClick() {
      const c = click;
      click = null;
      return c;
    },
    mouse() {
      return { x: mouseX, y: mouseY };
    },
    selectedRecipe() {
      return selectedRecipe;
    },
    setSelectedRecipe(index) {
      selectedRecipe = index;
    },
  };
}
