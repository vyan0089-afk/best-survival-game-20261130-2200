// Every tuning number, palette colour, craft cost and cycle length for Ember Isle.
// Change the feel of the game here; no other file holds a magic number for balance.
export const STEP = 1 / 60;
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const WORLD_W = 2560;
export const WORLD_H = 1600;
export const LAND_MARGIN = 90;
export const BEST_KEY = 'ember-isle-best-nights';

// Day-night cycle: one full day is 150 s, day 100 s then night 50 s.
export const DAY_LENGTH = 150;
export const NIGHT_START = 100;
export const DUSK_START = 88;
export const DAWN_END = 12;
export const NIGHTS_TO_WIN = 3;

// Player
export const PLAYER_SPEED = 175;
export const PLAYER_RADIUS = 16;
export const PLAYER_MAX_HEALTH = 100;
export const PLAYER_MAX_HUNGER = 100;
export const HUNGER_DRAIN = 0.3;
export const STARVE_DAMAGE = 3.0;
export const HEALTH_REGEN = 1.4;
export const COLD_DAMAGE = 2.0;
export const WARM_RADIUS_CAMPFIRE = 240;
export const WARM_RADIUS_TORCH = 130;
export const WARM_RADIUS_SHELTER = 170;
export const BERRY_FOOD = 25;

// Gathering
export const GATHER_RANGE = 150;
export const CLICK_RANGE = 80;
export const TREE_HITS = 3;
export const ROCK_HITS = 3;
export const BUSH_HITS = 2;
export const GRASS_HITS = 1;
export const NODE_RESPAWN = 45;
export const ATTACK_RANGE = 135;
export const SPEAR_DAMAGE = 34;
export const HAND_DAMAGE = 17;

// Wolves
export const WOLF_HEALTH = 50;
export const WOLF_SPEED = 132;
export const WOLF_AGGRO = 720;
export const WOLF_ATTACK = 12;
export const WOLF_ATTACK_COOLDOWN = 1.2;
export const WOLF_FIRE_FEAR = 150;
export const WOLF_CONTACT = 36;

// Island contents
export const COUNT_TREES = 40;
export const COUNT_ROCKS = 18;
export const COUNT_BUSHES = 14;
export const COUNT_GRASS = 24;

// Crafting recipes: key -> { name, cost, kind }.
export const RECIPES = {
  campfire: { name: 'Campfire', cost: { wood: 5, stone: 3 }, kind: 'structure', blurb: 'light + warmth, wolves fear it' },
  shelter: { name: 'Shelter', cost: { wood: 8, fiber: 4 }, kind: 'structure', blurb: 'heal inside, safe from wolves' },
  torch: { name: 'Torch', cost: { wood: 2, fiber: 1 }, kind: 'structure', blurb: 'portable light for the night' },
  spear: { name: 'Spear', cost: { wood: 3, fiber: 2 }, kind: 'item', blurb: 'attack damage x2' },
};
export const RECIPE_ORDER = ['campfire', 'shelter', 'torch', 'spear'];
export const HOTBAR_SLOTS = ['wood', 'stone', 'berry', 'fiber', 'torch', 'spear'];

// Palette
export const PALETTE = {
  sand: '#e8cf9a',
  sandDark: '#d9b978',
  grass: '#5da24a',
  grassDark: '#4a8a3c',
  water: '#2f7fb8',
  waterDeep: '#1f5f92',
  treeTrunk: '#7a5230',
  treeLeaf: '#2f7a33',
  treeLeafLight: '#4da34d',
  rock: '#8d8d94',
  rockDark: '#6e6e75',
  berry: '#c93a4a',
  playerTunic: '#2e8f86',
  playerSkin: '#e8b98a',
  playerHair: '#3a2a1a',
  wolf: '#5b5348',
  wolfDark: '#453e35',
  fire: '#ff9a2a',
  fireCore: '#ffd23e',
  night: 'rgba(6, 8, 34, 0.82)',
  hudPanel: 'rgba(12, 20, 16, 0.72)',
  hudText: '#f4ead2',
  hudAccent: '#ffd23e',
  danger: '#ff5a4a',
};
