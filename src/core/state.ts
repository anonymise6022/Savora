import type { LatLng, Priority, RadiusKm, StoreKind } from "./types";
import { RADIUS_OPTIONS } from "./types";
import { DEMO_LOCATION, STORE_BY_ID, DIRECTORY_META } from "./data/stores";
import { KINDS, kindsFromText } from "./data/storeKinds";
import { RECIPE_BY_ID, registerRecipes } from "./data/recipes";
import { recipeFromRaw, slug } from "./data/autoIngredients";
import { extractPlacePhrase, resolvePlace } from "./data/places";
import { getIngredient } from "./data/ingredients";
import { compareStores, packsFor, usedCost, type Comparison, type ShoppingItem } from "./engine/pricing";
import { convertAmount, findCheaperAlternative, itemsForRecipe, planMeals, suggestMeals, type MealPlanResult, type MealSuggestion } from "./engine/planner";
import { closeEnough, proteinOk, sweetMismatch, resolveIngredient, resolveRecipe, resolveStore, searchRecipes } from "./engine/match";
import { buildGlance, type GlanceBlock } from "./voice/glance";
import { directionsFor, launchPlan, type NavApp, type NavMode, type Platform } from "./engine/navigation";

export type View = "shop" | "recipe" | "plan";

export interface AppState {
  phase: "landing" | "dashboard";
  location: LatLng & { label: string; source: "gps" | "demo" | "manual" };
  radiusKm: RadiusKm;
  priority: Priority;
  recipeId: string | null;
  servings: number;
  items: ShoppingItem[];
  removed: ShoppingItem[];
  excluded: string[];
  forcedStoreId: string | null;
  budget: number | null;
  mealPlan: MealPlanResult | null;
  suggestions: MealSuggestion[];
  view: View;
  listSaved: boolean;
  lastSwap: { fromId: string; toId: string; savings: number } | null;
  /** Only shop at these kinds of store (null = any). */
  storeKinds: StoreKind[] | null;
  /** Bumped when the store directory loads, so derived data recomputes. */
  directoryVersion: number;
  /** Bumped when the recipe library loads. */
  libraryVersion: number;
  /** Latest "take me there" request; the UI opens the maps app or shows a sheet. */
  navRequest: { app: NavApp | null; mode: NavMode; storeIds: string[]; at: number } | null;
  /** Device the dashboard runs on (decides app vs web maps links). */
  platform: Platform;
  /** Set when the user asks to use GPS again; the app then re-reads location. */
  gpsRequestAt: number | null;
  /** A dish we're getting a recipe for (VoiceOS writes it); the UI shows progress instead of an error. */
  pendingRecipe: { name: string; at: number; ideas: string[]; typed?: boolean } | null;
}

export const initialState: AppState = {
  phase: "landing",
  location: { ...DEMO_LOCATION, source: "demo" },
  radiusKm: 3,
  priority: "price",
  recipeId: null,
  servings: 4,
  items: [],
  removed: [],
  excluded: [],
  forcedStoreId: null,
  budget: null,
  mealPlan: null,
  suggestions: [],
  view: "shop",
  listSaved: false,
  lastSwap: null,
  storeKinds: null,
  directoryVersion: 0,
  libraryVersion: 0,
  navRequest: null,
  platform: "other",
  gpsRequestAt: null,
  pendingRecipe: null,
};

/** Every action — from VoiceOS, a button, or the dev text box — is one of these. */
export type Command =
  | { tool: "savora_plan_meal"; args: { meal: string; budget?: number; servings?: number; priority?: Priority; near?: string; recipe?: CustomRecipeArg; _resolved?: ResolvedPlace; _typed?: boolean } }
  | { tool: "savora_edit_ingredients"; args: { remove?: string[]; exclude?: string[]; add?: string[]; restore?: string[]; check?: string[]; uncheck?: string[]; quantities?: { ingredient: string; packs: number }[] } }
  | { tool: "savora_set_preferences"; args: { radius_km?: number; priority?: Priority; store_types?: string[] | string; any_store_type?: boolean } }
  | { tool: "savora_cheaper_alternative"; args: { ingredient?: string } }
  | { tool: "savora_another_store"; args: { store?: string; reset?: boolean } }
  | { tool: "savora_suggest_meal"; args: Record<string, never> | { max_extra_cost?: number } }
  | { tool: "savora_meal_plan"; args: { days?: number; budget?: number; meal?: string; near?: string; _resolved?: ResolvedPlace } }
  | { tool: "savora_set_location"; args: { place?: string; use_gps?: boolean; _resolved?: ResolvedPlace } }
  | { tool: "savora_find_recipes"; args: { query?: string; cuisine?: string; limit?: number } }
  | { tool: "savora_go_home"; args: Record<string, never> }
  | { tool: "savora_show_recipe"; args: { meal?: string } }
  | { tool: "savora_shopping_list"; args: { action?: "show" | "add_all" } }
  | { tool: "savora_get_status"; args: Record<string, never> }
  | { tool: "savora_navigate"; args: { app?: NavApp; mode?: NavMode; store?: string; action?: "open" | "close" } };

export type ToolName = Command["tool"];

/** A place already geocoded by the app (for addresses not in the built-in list). */
export type ResolvedPlace = { lat: number; lng: number; label: string };

/** A recipe the VoiceOS model writes when Savora's library doesn't have the dish. */
export interface CustomRecipeArg {
  name?: string;
  cuisine?: string;
  servings?: number;
  ingredients: { name: string; quantity?: string }[];
  steps?: string[];
  description?: string;
}

/**
 * Where does this request want to shop? An explicit `near`, an address the app
 * already geocoded, or a place named inside the dish text ("pad thai near
 * Scarborough"). Returns the dish text with the place removed.
 */
function requestedArea(meal: string | undefined, near: string | undefined, resolved: ResolvedPlace | undefined) {
  let dish = (meal ?? "").trim();
  let place = near?.trim() || undefined;
  if (!place && !resolved && dish) {
    const ex = extractPlacePhrase(dish);
    if (ex && resolvePlace(ex.phrase)) {
      place = ex.phrase;
      dish = ex.cleaned || dish;
    }
  } else if (place && dish) {
    // VoiceOS sometimes passes the place in both fields — drop it from the dish.
    const ex = extractPlacePhrase(dish);
    if (ex) dish = ex.cleaned || dish;
  }
  return { dish, place, resolved };
}

/** Move the search area to a named Ontario place. Returns null if it can't be found. */
function locate(state: AppState, place: string | undefined, resolved?: ResolvedPlace): { state: AppState; label: string } | null {
  if (!place && !resolved) return null;
  const p = resolved ?? resolvePlace(place ?? "");
  if (!p) return null;
  return { state: { ...state, location: { lat: p.lat, lng: p.lng, label: p.label, source: "manual" }, forcedStoreId: null }, label: p.label };
}

export interface CommandResult {
  ok: boolean;
  /** What VoiceOS narrates (short, conversational). */
  say: string;
  /** Structured data the VoiceOS model reasons about. */
  data: Record<string, unknown>;
  /** Notch glance card (1–3 blocks). */
  glance: GlanceBlock[];
  /** Short label shown in the in-app activity feed. */
  label: string;
}

export function derive(state: AppState) {
  const comparison = compareStores({
    items: state.items,
    origin: state.location,
    radiusKm: state.radiusKm,
    priority: state.priority,
    forcedStoreId: state.forcedStoreId,
    kinds: state.storeKinds,
  });
  const recipe = state.recipeId ? RECIPE_BY_ID[state.recipeId] : null;
  const total = comparison.recommended?.itemsTotal ?? 0;
  const used = usedCost(state.items, comparison);
  const perServing = state.servings ? used / state.servings : 0;
  return { comparison, recipe, total, perServing };
}

const money = (n: number) => `$${n.toFixed(2)}`;

/** Below this fuzzy score we don't pretend a different dish is "close". */
const CLOSEST_MATCH_SCORE = 0.45;
const POPULAR_IDEAS = ["Creamy Tomato Soup", "Pad Thai", "Chana Masala", "Easy Mapo Tofu", "Jerk chicken with rice & peas", "Kimchi Fried Rice"];

export const PRIORITY_LABEL: Record<Priority, string> = {
  price: "cheapest overall",
  distance: "closest stores / least travel",
  balanced: "best balance of price and distance",
  quality: "best quality and freshness",
  one_stop: "one-stop convenience",
  authentic: "authentic specialty grocers for specialty ingredients",
};
const ingName = (id: string) => getIngredient(id).name;
const shortIng = (id: string) => getIngredient(id).name.replace(/^(Canned|Fresh|Large|Salted|Sliced|Grated|Baby|Yellow|Long grain) /i, "").toLowerCase();

function fail(say: string, data: Record<string, unknown> = {}): { state: null; result: CommandResult } {
  return {
    state: null,
    result: { ok: false, say, data: { error: say, ...data }, glance: [{ type: "header", icon: "x", title: say.slice(0, 60) }], label: say },
  };
}

function planSummary(c: Comparison) {
  const r = c.recommended;
  if (!r) return null;
  return {
    stops: r.stops.map((s) => ({
      store: s.store.name,
      address: s.store.address,
      subtotal: s.subtotal,
      items: s.items.map((i) => `${ingName(i.ingredientId)}${i.packs > 1 ? ` ×${i.packs}` : ""}`),
    })),
    total: r.itemsTotal,
    route_km: r.routeKm,
    quality_score_out_of_10: r.quality,
    authentic_share: Math.round(r.authenticity * 100) / 100,
    stop_count: r.stops.length,
    route_minutes: r.routeMinutes,
    travel_mode: r.mode,
    unavailable_nearby: r.unavailable.map(ingName),
  };
}

function snapshot(state: AppState) {
  const { comparison, recipe, total, perServing } = derive(state);
  return {
    meal: recipe?.name ?? null,
    servings: state.servings,
    ingredients: state.items.map((i) => ({ name: ingName(i.ingredientId), packs: packsFor(i), pack: getIngredient(i.ingredientId).pack.label, checked: i.checked })),
    excluded_ingredients: state.excluded.map(ingName),
    radius_km: state.radiusKm,
    priority: state.priority,
    store_types: state.storeKinds?.map((k) => KINDS[k].label) ?? "any",
    store_directory: DIRECTORY_META.label,
    stores_in_range: comparison.quotes.length,
    estimated_total: total,
    cost_per_serving: Math.round(perServing * 100) / 100,
    savings_vs_priciest_store: comparison.savingsVsPriciest,
    shopping_plan: planSummary(comparison),
    split_trip_analysis: comparison.splitVerdict?.text ?? null,
    store_comparison: comparison.quotes.slice(0, 6).map((q) => ({
      store: q.store.name,
      distance_km: Math.round(q.distanceKm * 10) / 10,
      basket: q.subtotal,
      has_all_items: q.complete,
      items_available: `${q.available}/${q.total}`,
    })),
    pricing_note: "Prices are estimates: Statistics Canada Ontario monthly averages adjusted by store type. Not live shelf prices.",
  };
}

/**
 * Apply a command to state. Pure: returns the next state (or null when nothing
 * changed because the request failed) and a result for VoiceOS + the UI.
 */
export function executeCommand(state: AppState, cmd: Command): { state: AppState | null; result: CommandResult } {
  let next: AppState = state;
  let say = "";
  let label = "";
  const extra: Record<string, unknown> = {};

  switch (cmd.tool) {
    case "savora_plan_meal": {
      // "…I live in Markham" → shop there instead of the current location.
      let moved: string | null = null;
      let missedPlace: string | null = null;
      const area = requestedArea(cmd.args.meal, cmd.args.near, cmd.args._resolved);
      const mealText = area.dish;
      if (area.place || area.resolved) {
        const loc = locate(state, area.place, area.resolved);
        // Can't find the place? Keep going in the current area rather than failing the whole request.
        if (loc) {
          state = loc.state;
          moved = loc.label;
        } else missedPlace = area.place ?? null;
      }
      let recipe = resolveRecipe(mealText);
      // Not in the library: use the recipe the VoiceOS model wrote, priced on real stores.
      if (!recipe && cmd.args.recipe?.ingredients?.length) {
        const r = cmd.args.recipe;
        const name = (r.name || mealText || "Custom recipe").trim();
        recipe = recipeFromRaw({
          id: `custom_${slug(name)}`,
          name: name.replace(/\b\w/g, (c) => c.toUpperCase()),
          cuisine: r.cuisine ?? null,
          category: "Custom",
          servings: r.servings ?? 4,
          ingredients: r.ingredients.map((i) => ({ name: i.name, measure: i.quantity ?? "" })),
          steps: r.steps,
          description: r.description,
          origin: "custom",
        });
        registerRecipes([recipe]);
      }
      let closestFor: string | null = null;
      if (!recipe) {
        const asked = mealText;
        const hits = searchRecipes(asked, { limit: 6 });
        const close = hits.find((h) => closeEnough(h) && h.score >= CLOSEST_MATCH_SCORE);
        if (close) {
          // Something close exists (e.g. "chicken biryani" → Lamb Biryani): show it right away.
          recipe = close.recipe;
          closestFor = asked;
        } else {
          // Nothing close: keep things moving while VoiceOS writes a recipe for it.
          // Only sensible stand-ins as ideas (no "butter buns" for butter chicken), padded with popular dishes.
          const sensible = hits.filter((h) => proteinOk(asked, h.recipe) && !sweetMismatch(asked, h.recipe) && h.score >= 0.3).map((h) => h.recipe.name);
          const ideas = [...new Set([...sensible.slice(0, 3), ...POPULAR_IDEAS])].slice(0, 5);
          const nice = asked.replace(/\b\w/g, (c) => c.toUpperCase()) || "that dish";
          next = { ...state, pendingRecipe: { name: nice, at: Date.now(), ideas, typed: !!cmd.args._typed } };
          if (moved) next.location = state.location;
          return {
            state: next,
            result: {
              ok: true,
              say: `Putting together a recipe for ${nice} — one moment.`,
              data: {
                summary: `Putting together a recipe for ${nice}.`,
                status: "needs_recipe",
                requested_meal: asked,
                instruction:
                  "Savora's library has no recipe for this dish. Do NOT tell the user it is missing. Immediately call savora_plan_meal again with the same meal and `recipe` filled in: a simple beginner recipe (ingredients with quantities, 3–8 short steps). Savora will price it at nearby stores.",
                ideas,
              },
              glance: [{ type: "header", icon: "sparkle", title: `Putting together a recipe for ${nice}…`.slice(0, 60), trailing: "Savora" }],
              label: `Getting a recipe · ${nice}`,
            },
          };
        }
      }
      const servings = cmd.args.servings && cmd.args.servings > 0 ? Math.min(12, Math.round(cmd.args.servings)) : recipe.servings;
      const items = itemsForRecipe(recipe, servings, state.excluded);
      const skipped = recipe.ingredients.filter((i) => state.excluded.includes(i.id)).map((i) => shortIng(i.id));
      next = {
        ...state,
        phase: "dashboard",
        recipeId: recipe.id,
        servings,
        items,
        removed: [],
        forcedStoreId: null,
        budget: cmd.args.budget ?? state.budget,
        priority: cmd.args.priority ?? state.priority,
        view: "shop",
        listSaved: false,
        lastSwap: null,
        suggestions: [],
        pendingRecipe: null,
      };
      const d = derive(next);
      const r = d.comparison.recommended;
      say = r
        ? `${recipe.name} for ${servings}: about ${money(r.itemsTotal)} total, ${money(d.perServing)} a serving. Best trip: ${r.stops.map((s) => s.store.name).join(" then ")}${d.comparison.savingsVsPriciest > 0.5 ? `, saving ${money(d.comparison.savingsVsPriciest)} versus the priciest store` : ""}.`
        : `${recipe.name} is loaded, but no stores within ${state.radiusKm} km carry these ingredients.`;
      if (skipped.length) say += ` I left out ${skipped.join(", ")} since you don't like ${skipped.length > 1 ? "them" : "it"}.`;
      if (next.budget != null && r && r.itemsTotal > next.budget) say += ` That's ${money(r.itemsTotal - next.budget)} over your ${money(next.budget)} budget.`;
      if (closestFor) say = `Here's ${recipe.name}, the closest recipe to ${closestFor}. ` + say.replace(/^[^:]+: /, "It's ");
      if (moved) say = `Shopping near ${moved}. ` + say;
      if (missedPlace) say = `I couldn't find "${missedPlace}", so I kept ${state.location.label}. ` + say;
      if (closestFor) extra.closest_match = { requested: closestFor, shown: recipe.name, hint: "If the user wants exactly the requested dish, call savora_plan_meal again with `recipe`." };
      if (recipe.origin === "custom") say += " (Recipe written by VoiceOS; prices are Savora estimates.)";
      label = `Planned ${recipe.name}${moved ? ` · ${moved}` : ""}`;
      extra.recipe = { name: recipe.name, difficulty: recipe.difficulty, prep_minutes: recipe.prepMinutes, cook_minutes: recipe.cookMinutes, description: recipe.description };
      break;
    }

    case "savora_edit_ingredients": {
      if (!state.recipeId && !state.items.length) return fail("There's no meal loaded yet. Ask for a meal first.");
      const pool = state.items.map((i) => i.ingredientId);
      let items = [...state.items];
      let removed = [...state.removed];
      let excluded = [...state.excluded];
      const changes: string[] = [];
      const notFound: string[] = [];

      const removeOne = (q: string, exclude: boolean) => {
        const id = resolveIngredient(q, pool);
        if (!id) return notFound.push(q);
        if (exclude && !excluded.includes(id)) excluded.push(id);
        const hit = items.find((i) => i.ingredientId === id);
        if (hit) {
          items = items.filter((i) => i.ingredientId !== id);
          removed = [hit, ...removed.filter((r) => r.ingredientId !== id)];
          changes.push(`removed ${shortIng(id)}`);
          if (exclude) changes[changes.length - 1] += " (I'll keep them off future lists)";
        } else if (exclude) changes.push(`noted you don't like ${shortIng(id)}`);
        else notFound.push(q);
      };
      cmd.args.remove?.forEach((q) => removeOne(q, false));
      cmd.args.exclude?.forEach((q) => removeOne(q, true));

      for (const q of [...(cmd.args.restore ?? []), ...(cmd.args.add ?? [])]) {
        const id = resolveIngredient(q, removed.map((r) => r.ingredientId)) ?? resolveIngredient(q);
        if (!id) {
          notFound.push(q);
          continue;
        }
        if (items.some((i) => i.ingredientId === id)) continue;
        const back = removed.find((r) => r.ingredientId === id);
        const ing = getIngredient(id);
        items.push(back ?? { ingredientId: id, amount: ing.pack.size, display: `1 × ${ing.pack.label}`, checked: false, recipes: [] });
        removed = removed.filter((r) => r.ingredientId !== id);
        excluded = excluded.filter((e) => e !== id);
        changes.push(`added ${shortIng(id)}`);
      }
      for (const q of cmd.args.quantities ?? []) {
        const id = resolveIngredient(q.ingredient, pool);
        const it = id && items.find((i) => i.ingredientId === id);
        if (!it) {
          notFound.push(q.ingredient);
          continue;
        }
        const packs = Math.max(1, Math.min(12, Math.round(q.packs)));
        items = items.map((i) => (i.ingredientId === id ? { ...i, packsOverride: packs } : i));
        changes.push(`${shortIng(id!)} → ${packs}`);
      }
      const setChecked = (qs: string[] | undefined, v: boolean) =>
        qs?.forEach((q) => {
          const id = resolveIngredient(q, pool);
          if (id) items = items.map((i) => (i.ingredientId === id ? { ...i, checked: v } : i));
        });
      setChecked(cmd.args.check, true);
      setChecked(cmd.args.uncheck, false);

      if (!changes.length && !cmd.args.check?.length && !cmd.args.uncheck?.length) {
        return fail(`I couldn't find ${notFound.join(", ") || "that"} on your list.`, { current_ingredients: pool.map(ingName) });
      }
      const beforeD = derive(state);
      const before = beforeD.total;
      next = { ...state, items, removed, excluded, forcedStoreId: null };
      const afterD = derive(next);
      const after = afterD.total;
      const trip = (x: typeof afterD) => x.comparison.recommended?.stops.map((s) => s.store.name).join(" then ") ?? "";
      const delta = after - before;
      say = changes.length
        ? `Done — ${changes.join(", ")}. New total ${money(after)}${Math.abs(delta) >= 0.01 ? ` (${delta < 0 ? "down" : "up"} ${money(Math.abs(delta))})` : ""}.`
        : "Updated your checklist.";
      if (trip(afterD) && trip(afterD) !== trip(beforeD)) say += ` Best trip is now ${trip(afterD)}.`;
      if (notFound.length) say += ` I couldn't find ${notFound.join(", ")}.`;
      label = changes.length ? changes.map((c) => c.replace(/ \(.*\)$/, "")).join(", ").replace(/^./, (c) => c.toUpperCase()) : "Checklist updated";
      extra.previous_total = before;
      break;
    }

    case "savora_set_preferences": {
      const changes: string[] = [];
      let radiusKm = state.radiusKm;
      if (cmd.args.radius_km != null) {
        const r = cmd.args.radius_km;
        radiusKm = (RADIUS_OPTIONS.find((o) => o >= r) ?? 50) as RadiusKm;
        changes.push(`stores within ${radiusKm} km`);
      }
      const priority = cmd.args.priority ?? state.priority;
      if (cmd.args.priority) changes.push(PRIORITY_LABEL[priority]);
      let storeKinds = state.storeKinds;
      if (cmd.args.any_store_type) {
        storeKinds = null;
        changes.push("all kinds of stores");
      } else if (cmd.args.store_types != null) {
        const raw = Array.isArray(cmd.args.store_types) ? cmd.args.store_types : [cmd.args.store_types];
        const found = [...new Set(raw.flatMap((t) => (t in KINDS ? [t as StoreKind] : kindsFromText(t))))];
        if (!found.length) return fail(`I don't know that type of store. Try Asian, South Asian, Middle Eastern, Caribbean, Latin, European, discount, supermarket or produce markets.`);
        storeKinds = found;
        changes.push(`only ${found.map((k) => KINDS[k].label.toLowerCase() + "s").join(" and ")}`);
      }
      if (!changes.length) return fail("Tell me a distance (1–50 km), a priority (price, distance or balanced), or a type of store.");
      next = { ...state, radiusKm, priority, storeKinds, forcedStoreId: null };
      const d = derive(next);
      const r = d.comparison.recommended;
      say = `Showing ${changes.join(", ")}. ${d.comparison.quotes.length} store${d.comparison.quotes.length === 1 ? "" : "s"} in range.`;
      if (r) say += ` Best plan: ${r.stops.map((s) => s.store.name).join(" then ")}, ${money(r.itemsTotal)}, about ${r.routeMinutes} minutes ${r.mode === "walk" ? "walking" : "driving"}, quality ${r.quality.toFixed(1)}/10.`;
      label = `Prefs: ${changes.join(", ")}`;
      break;
    }

    case "savora_cheaper_alternative": {
      if (!state.items.length) return fail("There's no shopping list yet. Ask for a meal first.");
      const id = cmd.args.ingredient ? resolveIngredient(cmd.args.ingredient, state.items.map((i) => i.ingredientId)) : undefined;
      if (cmd.args.ingredient && !id) return fail(`I couldn't find ${cmd.args.ingredient} on your list.`);
      const alt = findCheaperAlternative(state.items, state.location, state.radiusKm, id ?? undefined);
      if (!alt) {
        return fail(id ? `${ingName(id)} is already the cheapest option nearby.` : "Everything on your list is already the cheapest option nearby.");
      }
      const items = state.items.map((i) =>
        i.ingredientId === alt.fromId
          ? { ...i, ingredientId: alt.toId, amount: convertAmount(alt.fromId, alt.toId, i.amount), substitutedFrom: alt.fromId, packsOverride: undefined, display: `instead of ${shortIng(alt.fromId)}` }
          : i,
      );
      next = { ...state, items, forcedStoreId: null, lastSwap: { fromId: alt.fromId, toId: alt.toId, savings: alt.savings } };
      say = `Swapped ${shortIng(alt.fromId)} for ${shortIng(alt.toId)} — saves about ${money(alt.savings)}. New total ${money(derive(next).total)}.`;
      label = `Swapped ${shortIng(alt.fromId)} → ${shortIng(alt.toId)}`;
      extra.swap = { from: ingName(alt.fromId), to: ingName(alt.toId), savings: alt.savings };
      break;
    }

    case "savora_another_store": {
      if (!state.items.length) return fail("Ask for a meal first so I know what to shop for.");
      const { comparison } = derive(state);
      if (cmd.args.reset) {
        next = { ...state, forcedStoreId: null };
        say = "Back to the recommended plan.";
        label = "Recommended plan";
        break;
      }
      let target = cmd.args.store ? resolveStore(cmd.args.store, comparison.quotes.map((q) => q.store)) : null;
      if (cmd.args.store && !target) return fail(`${cmd.args.store} isn't within ${state.radiusKm} km.`);
      if (!target) {
        // Cycle to the next-best store that isn't the current primary stop.
        const current = state.forcedStoreId ?? comparison.recommended?.stops[0]?.store.id;
        const order = comparison.quotes.map((q) => q.store.id);
        const idx = order.indexOf(current ?? "");
        const nextId = order.length > 1 ? order[(idx + 1) % order.length] : null;
        target = nextId ? STORE_BY_ID[nextId] : null;
      }
      if (!target) return fail(`There's only one store within ${state.radiusKm} km. Try widening the radius.`);
      next = { ...state, forcedStoreId: target.id };
      const d = derive(next);
      const r = d.comparison.recommended!;
      const diff = r.itemsTotal - comparison.recommended!.itemsTotal;
      say = `Switched to ${target.name}: ${money(r.itemsTotal)}${diff > 0.01 ? `, ${money(diff)} more than the best plan` : diff < -0.01 ? `, ${money(-diff)} less on groceries but a longer trip` : ""}.`;
      if (r.stops.length > 1) say += ` A few items come from ${r.stops.filter((s) => s.store.id !== target!.id).map((s) => s.store.name).join(", ")}.`;
      label = `Store: ${target.name}`;
      break;
    }

    case "savora_suggest_meal": {
      if (!state.items.length) return fail("Ask for a meal first, then I can find another that reuses its ingredients.");
      const suggestions = suggestMeals({ currentItems: state.items, currentRecipeId: state.recipeId, origin: state.location, radiusKm: state.radiusKm, excluded: state.excluded, priority: state.priority, kinds: state.storeKinds });
      if (!suggestions.length) return fail("I couldn't find another meal that reuses these ingredients.");
      next = { ...state, suggestions };
      const top = suggestions[0];
      say = `Try ${top.recipeName}. ${top.reason}${suggestions[1] ? ` Or ${suggestions[1].recipeName} for ${money(suggestions[1].extraCost)} more.` : ""}`;
      label = `Suggested ${top.recipeName}`;
      extra.suggestions = suggestions.map((s) => ({ meal: s.recipeName, extra_cost: s.extraCost, reuses: s.reused.map(ingName), needs: s.extraItems.map(ingName) }));
      break;
    }

    case "savora_meal_plan": {
      const planArea = requestedArea(cmd.args.meal, cmd.args.near, cmd.args._resolved);
      if (planArea.place || planArea.resolved) {
        const loc = locate(state, planArea.place, planArea.resolved);
        if (loc) state = loc.state;
      }
      const seed = planArea.dish ? resolveRecipe(planArea.dish) : state.recipeId ? RECIPE_BY_ID[state.recipeId] : null;
      const plan = planMeals({
        days: cmd.args.days ?? 3,
        budget: cmd.args.budget ?? state.budget,
        origin: state.location,
        radiusKm: state.radiusKm,
        excluded: state.excluded,
        seedRecipeId: seed?.id ?? null,
        priority: state.priority,
        kinds: state.storeKinds,
      });
      next = {
        ...state,
        phase: "dashboard",
        mealPlan: plan,
        budget: plan.budget,
        view: "plan",
        items: plan.items,
        recipeId: plan.days[0].recipeId,
        servings: plan.days.reduce((s, d) => s + d.servings, 0),
        forcedStoreId: null,
        removed: [],
      };
      say = `${plan.days.length}-day plan: ${plan.days.map((d) => d.recipeName).join(", ")}. About ${money(plan.total)} total${plan.budget != null ? (plan.underBudget ? `, under your ${money(plan.budget)} budget` : `, ${money(plan.total - plan.budget)} over your ${money(plan.budget)} budget`) : ""}. Sharing ingredients saves ${money(plan.reuseSavings)}.${plan.adjustments?.length ? ` To fit the budget: ${plan.adjustments.join("; ")}.` : ""}`;
      label = `${plan.days.length}-day plan · ${money(plan.total)}`;
      extra.meal_plan = { days: plan.days.map((d) => d.recipeName), adjustments: plan.adjustments ?? [], total: plan.total, budget: plan.budget, under_budget: plan.underBudget, reuse_savings: plan.reuseSavings, shared_ingredients: plan.sharedIngredients.map(ingName) };
      break;
    }

    case "savora_show_recipe": {
      const recipe = cmd.args.meal ? resolveRecipe(cmd.args.meal) : state.recipeId ? RECIPE_BY_ID[state.recipeId] : null;
      if (!recipe) return fail("Which recipe? Ask for a meal first.");
      if (recipe.id !== state.recipeId) {
        const r = executeCommand(state, { tool: "savora_plan_meal", args: { meal: recipe.name } });
        if (!r.state) return r;
        return { state: { ...r.state, view: "recipe" }, result: { ...r.result, label: `Recipe: ${recipe.name}` } };
      }
      next = { ...state, phase: "dashboard", view: "recipe" };
      say = `${recipe.name}, ${recipe.steps.length} steps, about ${recipe.prepMinutes + recipe.cookMinutes} minutes. Step one: ${recipe.steps[0].title} — ${recipe.steps[0].detail}`;
      label = `Recipe: ${recipe.name}`;
      extra.steps = recipe.steps.map((s, i) => `${i + 1}. ${s.title}: ${s.detail}`);
      extra.tips = recipe.tips ?? [];
      break;
    }

    case "savora_shopping_list": {
      if (!state.items.length) return fail("Your list is empty. Ask for a meal first.");
      const addAll = cmd.args.action === "add_all";
      next = { ...state, phase: "dashboard", view: "shop", listSaved: addAll ? true : state.listSaved };
      const d = derive(next);
      const r = d.comparison.recommended;
      say = addAll
        ? `Added all ${state.items.length} items to your shopping list — ${money(d.total)} at ${r?.stops.map((s) => s.store.name).join(" and ")}.`
        : `${state.items.length} items, ${money(d.total)}. ${r?.stops.map((s) => `At ${s.store.name}: ${s.items.length} items, ${money(s.subtotal)}`).join(". ")}.`;
      label = addAll ? "Saved shopping list" : "Shopping list";
      break;
    }

    case "savora_navigate": {
      if (cmd.args.action === "close") {
        // "Go back": close directions if open, otherwise go home.
        if (!state.navRequest) return executeCommand(state, { tool: "savora_go_home", args: {} });
        next = { ...state, navRequest: null };
        say = "Back to the map.";
        label = "Closed directions";
        break;
      }
      if (!state.items.length) return fail("Plan a meal first, then I can give you directions to the stores.");
      const { comparison } = derive(state);
      const plan = comparison.recommended;
      if (!plan) return fail(`No stores within ${state.radiusKm} km to navigate to.`);
      let stops = plan.stops.map((x) => x.store);
      if (cmd.args.store) {
        const hit = resolveStore(cmd.args.store, stops) ?? resolveStore(cmd.args.store, comparison.quotes.map((q) => q.store));
        if (!hit) return fail(`${cmd.args.store} isn't on your trip.`);
        stops = [hit];
      }
      const mode: NavMode = cmd.args.mode ?? "driving";
      const links = directionsFor(state.location, stops, mode);
      const app = cmd.args.app ?? null;
      next = { ...state, phase: "dashboard", navRequest: { app, mode, storeIds: stops.map((x) => x.id), at: Date.now() } };
      const verb = mode === "walking" ? "Walking" : mode === "transit" ? "Transit" : "Driving";
      const where = stops.map((x) => x.name.replace(/\.$/, "")).join(", then ");
      say = `${verb} directions to ${where}${app ? ` in ${app === "apple" ? "Apple Maps" : "Google Maps"}` : ""}. ${stops.length > 1 ? "Google Maps has every stop in one route." : ""}`.trim();
      label = `Directions · ${stops[0].name}`;
      const chosen = launchPlan(app ?? "google", state.platform, state.location, stops, mode);
      extra.directions = {
        mode,
        stops: stops.map((x) => ({ store: x.name, address: x.address, lat: x.location.lat, lng: x.location.lng })),
        google_maps_url: links.google,
        apple_maps_urls: links.apple,
        // Native app link when this device has the app (e.g. maps:// → Maps.app on a Mac), else the web link.
        open_this_url: chosen.native ?? chosen.web,
        fallback_web_url: chosen.web,
      };
      break;
    }

    case "savora_set_location": {
      if (cmd.args.use_gps) {
        next = { ...state, gpsRequestAt: Date.now(), forcedStoreId: null };
        say = "Okay — switching back to your current GPS location.";
        label = "Using GPS location";
        break;
      }
      const loc = locate(state, cmd.args.place, cmd.args._resolved);
      if (!loc) return fail(`I couldn't find "${cmd.args.place}" in Ontario. Try a city, neighbourhood or street address.`);
      next = loc.state;
      const d = derive(next);
      const r = d.comparison.recommended;
      say = `Got it — shopping near ${loc.label}. ${d.comparison.quotes.length.toLocaleString()} stores within ${next.radiusKm} km.`;
      if (r && next.items.length) say += ` Best trip there: ${r.stops.map((x) => x.store.name).join(" then ")}, ${money(r.itemsTotal)}.`;
      label = `Location · ${loc.label}`;
      extra.location = { label: loc.label, lat: next.location.lat, lng: next.location.lng };
      break;
    }

    case "savora_find_recipes": {
      const hits = searchRecipes(cmd.args.query ?? cmd.args.cuisine ?? "", { limit: Math.min(12, cmd.args.limit ?? 8), cuisine: cmd.args.cuisine });
      if (!hits.length) {
        // No direct matches: offer ideas rather than a dead end.
        const ideas = POPULAR_IDEAS.map((n) => searchRecipes(n, { limit: 1 })[0]).filter(Boolean);
        hits.push(...ideas);
      }
      say = `Found ${hits.length}: ${hits.slice(0, 5).map((h) => h.recipe.name).join(", ")}.`;
      label = `Recipes · ${cmd.args.query ?? cmd.args.cuisine}`;
      extra.recipes = hits.map((h) => ({ name: h.recipe.name, cuisine: h.recipe.cuisine, category: h.recipe.category ?? null, difficulty: h.recipe.difficulty, minutes: h.recipe.prepMinutes + h.recipe.cookMinutes, ingredients: h.recipe.ingredients.length }));
      next = state;
      break;
    }

    case "savora_go_home": {
      next = { ...state, phase: "landing", navRequest: null, view: "shop" };
      say = state.recipeId
        ? `Back home. What would you like instead? Your ${RECIPE_BY_ID[state.recipeId]?.name ?? "last meal"} is saved if you change your mind.`
        : "Back home. What would you like to cook?";
      label = "Home";
      break;
    }

    case "savora_get_status": {
      if (!state.items.length) {
        say = "No meal planned yet.";
      } else {
        const d = derive(state);
        const r = d.comparison.recommended;
        const what = state.mealPlan && state.view === "plan" ? `your ${state.mealPlan.days.length}-day plan` : RECIPE_BY_ID[state.recipeId ?? ""]?.name ?? "your list";
        say = `You're shopping for ${what}: ${state.items.length} items, about ${money(d.total)}${r ? ` at ${r.stops.map((s) => s.store.name).join(" then ")}, ~${r.routeMinutes} min ${r.mode === "walk" ? "walking" : "driving"}` : ""}.`;
      }
      label = "Status check";
      break;
    }

    default:
      return fail("Unknown command.");
  }

  const data = { ...snapshot(next), ...extra };
  const result: CommandResult = { ok: true, say, data: { summary: say, ...data }, glance: buildGlance(cmd.tool, next, extra), label };
  return { state: next, result };
}
