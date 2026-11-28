import type { Ingredient, Recipe } from "../types";
import { registerIngredients } from "./ingredients";
import { registerRecipes, RECIPES } from "./recipes";

export interface LibraryFile {
  source: string;
  generated: string;
  recipes: Recipe[];
  ingredients: Ingredient[];
}

export let LIBRARY_META = { count: 0, cuisines: 0, source: "" };

export function applyLibrary(file: LibraryFile) {
  registerIngredients(file.ingredients); // ingredients first: recipes reference them
  registerRecipes(file.recipes);
  LIBRARY_META = { count: RECIPES.length, cuisines: new Set(RECIPES.map((r) => r.cuisine)).size, source: file.source };
  return RECIPES.length;
}

/** Browser: load the bundled TheMealDB library (public/data/recipes.json). */
export async function loadRecipeLibrary(): Promise<number> {
  const res = await fetch("/data/recipes.json");
  if (!res.ok) throw new Error(`Recipe library HTTP ${res.status}`);
  return applyLibrary((await res.json()) as LibraryFile);
}
