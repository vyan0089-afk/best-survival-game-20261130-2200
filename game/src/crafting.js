// Crafting: the recipes, whether the inventory can pay for one, and paying for it.
import { RECIPES, RECIPE_ORDER } from './config.js';

export { RECIPES, RECIPE_ORDER };

/** True when the inventory holds every resource the recipe asks for. */
export function canCraft(inventory, recipeKey) {
  const recipe = RECIPES[recipeKey];
  if (!recipe) return false;
  for (const [resource, amount] of Object.entries(recipe.cost)) {
    if ((inventory[resource] ?? 0) < amount) return false;
  }
  return true;
}

/** Spend the recipe's cost from the inventory; returns false when it cannot be paid. */
export function payCraft(inventory, recipeKey) {
  if (!canCraft(inventory, recipeKey)) return false;
  for (const [resource, amount] of Object.entries(RECIPES[recipeKey].cost)) {
    inventory[resource] -= amount;
  }
  return true;
}

/** A short "5 Wood + 3 Stone" line for the HUD. */
export function costText(recipeKey) {
  const recipe = RECIPES[recipeKey];
  if (!recipe) return '';
  return Object.entries(recipe.cost)
    .map(([resource, amount]) => `${amount} ${resource[0].toUpperCase()}${resource.slice(1)}`)
    .join(' + ');
}
