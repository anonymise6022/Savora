import type { LatLng, Recipe } from "../types";
import { RECIPES, RECIPE_BY_ID, CURATED_RECIPES } from "../data/recipes";
import { INGREDIENT_BY_ID, getIngredient } from "../data/ingredients";
import { SIMULATED_PRICES } from "../data/prices";
import { compareStores, packsFor, quickBasketCost, storesWithin, type ShoppingItem } from "./pricing";
import type { Priority, StoreKind } from "../types";

/** Cost of the actual recommended trip (same engine as the dashboard). */
function tripTotal(items: ShoppingItem[], o: { origin: LatLng; radiusKm: number; priority?: Priority; kinds?: StoreKind[] | null }) {
  if (!items.length) return 0;
  const c = compareStores({ items, origin: o.origin, radiusKm: o.radiusKm, priority: o.priority ?? "price", kinds: o.kinds });
  return c.recommended?.itemsTotal ?? quickBasketCost(items, o.origin, o.radiusKm).total;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Build a shopping list for one recipe, scaled to servings, skipping excluded ingredients. */
export function itemsForRecipe(recipe: Recipe, servings = recipe.servings, excluded: string[] = []): ShoppingItem[] {
  const scale = servings / recipe.servings;
  return recipe.ingredients
    .filter((ri) => !excluded.includes(ri.id))
    .map((ri) => ({
      ingredientId: ri.id,
      amount: ri.amount * scale,
      display: scale === 1 ? ri.display : `${ri.display} ×${round2(scale)}`,
      optional: ri.optional,
      checked: false,
      recipes: [recipe.id],
    }));
}

/** Merge lists, summing amounts so shared ingredients are bought once. */
export function mergeItems(...lists: ShoppingItem[][]): ShoppingItem[] {
  const map = new Map<string, ShoppingItem>();
  for (const list of lists) {
    for (const it of list) {
      const prev = map.get(it.ingredientId);
      if (!prev) map.set(it.ingredientId, { ...it, recipes: [...it.recipes] });
      else {
        prev.amount += it.amount;
        prev.recipes = [...new Set([...prev.recipes, ...it.recipes])];
        prev.optional = prev.optional && it.optional;
        prev.display = `${prev.recipes.length} recipes`;
        prev.packsOverride = undefined;
      }
    }
  }
  return [...map.values()];
}

export interface MealPlanResult {
  days: { day: number; recipeId: string; recipeName: string; servings: number }[];
  items: ShoppingItem[];
  total: number;
  budget: number | null;
  underBudget: boolean;
  separateTotal: number;
  reuseSavings: number;
  sharedIngredients: string[];
  costPerMeal: number;
  /** Changes made to fit the budget (swaps, skipped optional items). */
  adjustments?: string[];
}

function combos<T>(arr: T[], k: number): T[][] {
  if (k === 0) return [[]];
  if (arr.length < k) return [];
  const [h, ...t] = arr;
  return [...combos(t, k - 1).map((c) => [h, ...c]), ...combos(t, k)];
}

/**
 * Pick `days` distinct dinners that fit the budget and share as many ingredients as
 * possible (less waste, fewer packs). Optionally anchored on a seed recipe.
 */
export function planMeals(opts: PlanOpts): MealPlanResult {
  const pick = (o: PlanOpts) => {
    // Try budget-fitting on the most promising combos and keep the best result.
    const fitted = planCandidates(o).slice(0, 4).map((p) => fitToBudget(p, o));
    const under = fitted.filter((p) => p.underBudget).sort((a, b) => b.sharedIngredients.length - a.sharedIngredients.length || a.total - b.total);
    return under[0] ?? fitted.sort((a, b) => a.total - b.total)[0];
  };
  const anchored = pick(opts);
  // If anchoring on the current meal blows the budget, try the best plan without it.
  if (opts.seedRecipeId && !anchored.underBudget) {
    const free = pick({ ...opts, seedRecipeId: null });
    if (free.underBudget) return free;
  }
  return anchored;
}

/** Over budget? Drop optional extras, then apply cheaper swaps until it fits. */
function fitToBudget(plan: MealPlanResult, opts: PlanOpts): MealPlanResult {
  if (plan.budget == null || plan.underBudget) return plan;
  let items = plan.items;
  const adjustments: string[] = [];
  const cost = () => tripTotal(items, opts);
  const optional = items.filter((i) => i.optional);
  if (optional.length) {
    items = items.filter((i) => !i.optional);
    adjustments.push(`skipped optional ${optional.map((i) => getIngredient(i.ingredientId).name.toLowerCase()).join(", ")}`);
  }
  for (let guard = 0; guard < 6 && cost() > plan.budget; guard++) {
    const alt = findCheaperAlternative(items, opts.origin, opts.radiusKm);
    if (!alt) break;
    items = items.map((i) =>
      i.ingredientId === alt.fromId ? { ...i, ingredientId: alt.toId, amount: alt.amount, substitutedFrom: alt.fromId, packsOverride: undefined } : i,
    );
    adjustments.push(`${getIngredient(alt.fromId).name.toLowerCase()} → ${getIngredient(alt.toId).name.toLowerCase()}`);
  }
  const total = cost();
  return {
    ...plan,
    items,
    total,
    underBudget: total <= plan.budget,
    costPerMeal: round2(total / plan.days.length),
    adjustments,
  };
}

type PlanOpts = {
  days: number;
  budget: number | null;
  origin: LatLng;
  radiusKm: number;
  excluded: string[];
  seedRecipeId?: string | null;
  priority?: Priority;
  kinds?: StoreKind[] | null;
  /** Servings per meal; default 2 (dinner + a leftover lunch for one person). */
  servingsPerMeal?: number;
};

/** All day-combinations, scored and sorted best-first. */
function planCandidates(opts: PlanOpts): MealPlanResult[] {
  const days = Math.max(1, Math.min(5, Math.round(opts.days)));
  const servings = opts.servingsPerMeal ?? 2;
  // Plans use the hand-written budget recipes (combinations of 800+ would explode).
  const pool = CURATED_RECIPES.filter((r) => r.id !== opts.seedRecipeId);
  const seed = opts.seedRecipeId ? RECIPE_BY_ID[opts.seedRecipeId] : null;
  const k = seed ? days - 1 : days;
  const combosList = combos(pool, Math.min(k, pool.length)).map((c) => (seed ? [seed, ...c] : c));

  // Pass 1: rank every combination with a fast best-price estimate.
  const quick = combosList
    .map((combo) => {
      const lists = combo.map((r) => itemsForRecipe(r, servings, opts.excluded));
      const items = mergeItems(...lists);
      const est = quickBasketCost(items, opts.origin, opts.radiusKm).total;
      const counts = new Map<string, number>();
      lists.flat().forEach((i) => counts.set(i.ingredientId, (counts.get(i.ingredientId) ?? 0) + 1));
      const shared = [...counts.entries()].filter(([, n]) => n > 1).map(([id]) => id);
      return { combo, lists, items, shared, est: est - shared.length * 0.75 };
    })
    .sort((a, b) => a.est - b.est)
    .slice(0, 6);

  // Pass 2: price the finalists on the real trip engine (same numbers as the map).
  const scored = quick.map(({ combo, lists, items, shared }) => {
    const total = tripTotal(items, opts);
    const separateTotal = round2(lists.reduce((s, l) => s + tripTotal(l, opts), 0));
    const over = opts.budget != null ? Math.max(0, total - opts.budget) : 0;
    // Lower is better: stay under budget, then cheapest, then most shared ingredients.
    const score = over * 10 + total - shared.length * 0.75;
    const plan: MealPlanResult = {
      days: combo.map((r, i) => ({ day: i + 1, recipeId: r.id, recipeName: r.name, servings })),
      items,
      total,
      budget: opts.budget,
      underBudget: opts.budget == null || total <= opts.budget,
      separateTotal,
      reuseSavings: round2(Math.max(0, separateTotal - total)),
      sharedIngredients: shared,
      costPerMeal: round2(total / combo.length),
    };
    return { plan, score };
  });
  return scored.sort((a, b) => a.score - b.score).map((s) => s.plan);
}

export interface MealSuggestion {
  recipeId: string;
  recipeName: string;
  reused: string[];
  extraCost: number;
  extraItems: string[];
  reason: string;
}

/** Find other meals that reuse what's already on the list, ranked by extra spend. */
export function suggestMeals(opts: {
  currentItems: ShoppingItem[];
  currentRecipeId: string | null;
  origin: LatLng;
  radiusKm: number;
  excluded: string[];
  limit?: number;
  priority?: Priority;
  kinds?: StoreKind[] | null;
}): MealSuggestion[] {
  const base = tripTotal(opts.currentItems, opts);
  const have = new Set(opts.currentItems.map((i) => i.ingredientId));
  const out: (MealSuggestion & { rank: number })[] = [];
  // Shortlist by ingredient overlap first (cheap), then price only the best few.
  const shortlist = RECIPES.filter((r) => r.id !== opts.currentRecipeId && !/dessert/i.test(r.category ?? ""))
    .map((r) => {
      const ids = r.ingredients.map((i) => i.id);
      const overlap = ids.filter((id) => have.has(id)).length;
      return { r, overlap, extra: ids.length - overlap };
    })
    .filter((x) => x.overlap > 0)
    .sort((a, b) => b.overlap - a.overlap || a.extra - b.extra || (a.r.origin === "curated" ? -1 : 1))
    .slice(0, 14)
    .map((x) => x.r);
  for (const r of shortlist) {
    const add = itemsForRecipe(r, r.servings, opts.excluded);
    const merged = mergeItems(opts.currentItems, add);
    const extraCost = round2(Math.max(0, tripTotal(merged, opts) - base));
    const reused = add.filter((i) => have.has(i.ingredientId)).map((i) => i.ingredientId);
    const extraItems = add.filter((i) => !have.has(i.ingredientId)).map((i) => i.ingredientId);
    if (!reused.length) continue;
    const names = reused.slice(0, 3).map((id) => getIngredient(id).name.toLowerCase());
    out.push({
      recipeId: r.id,
      recipeName: r.name,
      reused,
      extraCost,
      extraItems,
      reason: `Reuses your ${names.join(", ")}${reused.length > 3 ? ` +${reused.length - 3} more` : ""} — about $${extraCost.toFixed(2)} extra.`,
      rank: extraCost / r.servings - reused.length * 0.4,
    });
  }
  return out.sort((a, b) => a.rank - b.rank).slice(0, opts.limit ?? 3).map(({ rank: _r, ...s }) => (void _r, s));
}

export interface AlternativeOption {
  fromId: string;
  toId: string;
  fromCost: number;
  toCost: number;
  savings: number;
  amount: number;
}

/** Convert an amount between an ingredient and its substitute. */
export function convertAmount(fromId: string, toId: string, amount: number) {
  const a = getIngredient(fromId);
  const b = getIngredient(toId);
  if (a.pack.unit === b.pack.unit) return amount;
  return (amount / a.pack.size) * b.pack.size;
}

function cheapestInRange(ingredientId: string, origin: LatLng, radiusKm: number) {
  let best: number | null = null;
  for (const s of storesWithin(origin, radiusKm)) {
    const p = SIMULATED_PRICES.getPrice(s.id, ingredientId);
    if (p && (best == null || p.price < best)) best = p.price;
  }
  return best;
}

/** Best cheaper substitute for an item (or for the whole list when no item is given). */
export function findCheaperAlternative(items: ShoppingItem[], origin: LatLng, radiusKm: number, onlyId?: string): AlternativeOption | null {
  const options: AlternativeOption[] = [];
  for (const it of items) {
    if (onlyId && it.ingredientId !== onlyId) continue;
    const ing = INGREDIENT_BY_ID[it.ingredientId];
    const fromUnit = cheapestInRange(it.ingredientId, origin, radiusKm);
    if (fromUnit == null) continue;
    const fromCost = fromUnit * packsFor(it);
    for (const altId of ing.alternatives ?? []) {
      if (items.some((x) => x.ingredientId === altId)) continue;
      const amount = convertAmount(it.ingredientId, altId, it.amount);
      const toUnit = cheapestInRange(altId, origin, radiusKm);
      if (toUnit == null) continue;
      const toCost = toUnit * packsFor({ ingredientId: altId, amount });
      if (toCost < fromCost - 0.05) {
        options.push({ fromId: it.ingredientId, toId: altId, fromCost: round2(fromCost), toCost: round2(toCost), savings: round2(fromCost - toCost), amount });
      }
    }
  }
  return options.sort((a, b) => b.savings - a.savings)[0] ?? null;
}
