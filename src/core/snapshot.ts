/**
 * A portable copy of a session: app state plus the recipe/ingredient
 * definitions it depends on that aren't built in (TheMealDB recipes, recipes
 * VoiceOS wrote, auto-created ingredients). Used for sessionStorage, and for
 * syncing between the browser and the server so VoiceOS keeps working even
 * when the Savora tab is asleep or closed.
 */
import type { AppState } from "./state";
import type { Ingredient, Recipe } from "./types";
import { CURATED_INGREDIENT_IDS, INGREDIENT_BY_ID, registerIngredients } from "./data/ingredients";
import { RECIPE_BY_ID, registerRecipes } from "./data/recipes";

export interface Snapshot {
  state: AppState;
  ingredients: Ingredient[];
  recipes: Recipe[];
}

export function makeSnapshot(state: AppState): Snapshot {
  const recipeIds = new Set([state.recipeId, ...(state.mealPlan?.days.map((d) => d.recipeId) ?? []), ...state.suggestions.map((s) => s.recipeId)]);
  const recipes = [...recipeIds].map((id) => (id ? RECIPE_BY_ID[id] : undefined)).filter((r): r is Recipe => !!r && r.origin !== "curated");
  const ingIds = new Set([
    ...state.items.map((i) => i.ingredientId),
    ...state.removed.map((i) => i.ingredientId),
    ...(state.mealPlan?.items.map((i) => i.ingredientId) ?? []),
    ...recipes.flatMap((r) => r.ingredients.map((i) => i.id)),
  ]);
  const ingredients = [...ingIds].map((id) => INGREDIENT_BY_ID[id]).filter((i): i is Ingredient => !!i && !CURATED_INGREDIENT_IDS.has(i.id));
  return { state, ingredients, recipes };
}

/** Register what the snapshot needs, then return its state (dropping anything unknown). */
export function applySnapshot(snap: Snapshot): AppState {
  registerIngredients(snap.ingredients ?? []);
  registerRecipes(snap.recipes ?? []);
  const ok = (id: string) => !!INGREDIENT_BY_ID[id];
  const st = snap.state;
  return {
    ...st,
    items: (st.items ?? []).filter((i) => ok(i.ingredientId)),
    removed: (st.removed ?? []).filter((i) => ok(i.ingredientId)),
  };
}
