/**
 * Keeps the current session (meal, list, location, preferences) in
 * sessionStorage, so if this tab is reloaded or navigated away and back, Savora
 * picks up exactly where you were — and VoiceOS can keep driving it.
 */
import { initialState, type AppState } from "../core/state";
import type { Ingredient, Recipe } from "../core/types";
import { CURATED_INGREDIENT_IDS, INGREDIENT_BY_ID, registerIngredients } from "../core/data/ingredients";
import { RECIPE_BY_ID, registerRecipes } from "../core/data/recipes";

const KEY = "merket:session:v1";

export function loadSession(): Partial<AppState> | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw) as { state: AppState; ingredients: Ingredient[]; recipes: Recipe[] };
    // Library/custom recipes and their ingredients must exist before state references them.
    registerIngredients(saved.ingredients ?? []);
    registerRecipes(saved.recipes ?? []);
    const ok = (id: string) => !!INGREDIENT_BY_ID[id];
    const st = saved.state;
    return {
      ...st,
      items: (st.items ?? []).filter((i) => ok(i.ingredientId)),
      removed: (st.removed ?? []).filter((i) => ok(i.ingredientId)),
      // Transient things don't survive a reload.
      navRequest: null,
      forcedStoreId: null,
      gpsRequestAt: null,
      pendingRecipe: null,
      directoryVersion: 0,
      libraryVersion: 0,
    };
  } catch {
    return null;
  }
}

export function saveSession(state: AppState) {
  try {
    if (state.phase === "landing" && !state.items.length) {
      sessionStorage.removeItem(KEY);
      return;
    }
    const recipeIds = new Set([state.recipeId, ...(state.mealPlan?.days.map((d) => d.recipeId) ?? []), ...state.suggestions.map((s) => s.recipeId)]);
    const recipes = [...recipeIds].map((id) => (id ? RECIPE_BY_ID[id] : undefined)).filter((r): r is Recipe => !!r && r.origin !== "curated");
    const ingIds = new Set([
      ...state.items.map((i) => i.ingredientId),
      ...state.removed.map((i) => i.ingredientId),
      ...(state.mealPlan?.items.map((i) => i.ingredientId) ?? []),
      ...recipes.flatMap((r) => r.ingredients.map((i) => i.id)),
    ]);
    const ingredients = [...ingIds].map((id) => INGREDIENT_BY_ID[id]).filter((i): i is Ingredient => !!i && !CURATED_INGREDIENT_IDS.has(i.id));
    sessionStorage.setItem(KEY, JSON.stringify({ state, ingredients, recipes }));
  } catch {
    /* storage full / disabled — non-critical */
  }
}

export const sessionDefaults = initialState;

/** "Start over": forget this tab's session. */
export function clearSession() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
