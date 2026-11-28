import type { LatLng, Priority, RadiusKm, StoreKind } from "./types";
import { RADIUS_OPTIONS } from "./types";
import { DEMO_LOCATION, STORE_BY_ID, DIRECTORY_META } from "./data/stores";
import { KINDS, kindsFromText } from "./data/storeKinds";
import { RECIPE_BY_ID, RECIPES } from "./data/recipes";
import { getIngredient } from "./data/ingredients";
import { compareStores, packsFor, usedCost, type Comparison, type ShoppingItem } from "./engine/pricing";
import { convertAmount, findCheaperAlternative, itemsForRecipe, planMeals, suggestMeals, type MealPlanResult, type MealSuggestion } from "./engine/planner";
import { resolveIngredient, resolveRecipe, resolveStore } from "./engine/match";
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
  /** Latest "take me there" request; the UI opens the maps app or shows a sheet. */
  navRequest: { app: NavApp | null; mode: NavMode; storeIds: string[]; at: number } | null;
  /** Device the dashboard runs on (decides app vs web maps links). */
  platform: Platform;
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
  navRequest: null,
  platform: "other",
};

/** Every action — from VoiceOS, a button, or the dev text box — is one of these. */
export type Command =
  | { tool: "merket_plan_meal"; args: { meal: string; budget?: number; servings?: number; priority?: Priority } }
  | { tool: "merket_edit_ingredients"; args: { remove?: string[]; exclude?: string[]; add?: string[]; restore?: string[]; check?: string[]; uncheck?: string[]; quantities?: { ingredient: string; packs: number }[] } }
  | { tool: "merket_set_preferences"; args: { radius_km?: number; priority?: Priority; store_types?: string[] | string; any_store_type?: boolean } }
  | { tool: "merket_cheaper_alternative"; args: { ingredient?: string } }
  | { tool: "merket_another_store"; args: { store?: string; reset?: boolean } }
  | { tool: "merket_suggest_meal"; args: Record<string, never> | { max_extra_cost?: number } }
  | { tool: "merket_meal_plan"; args: { days?: number; budget?: number; meal?: string } }
  | { tool: "merket_show_recipe"; args: { meal?: string } }
  | { tool: "merket_shopping_list"; args: { action?: "show" | "add_all" } }
  | { tool: "merket_get_status"; args: Record<string, never> }
  | { tool: "merket_navigate"; args: { app?: NavApp; mode?: NavMode; store?: string } };

export type ToolName = Command["tool"];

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
    case "merket_plan_meal": {
      const recipe = resolveRecipe(cmd.args.meal ?? "");
      if (!recipe) {
        return fail(`I don't have a recipe for "${cmd.args.meal}" yet.`, {
          available_meals: RECIPES.map((r) => r.name),
          hint: "Ask for one of the available meals.",
        });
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
      };
      const d = derive(next);
      const r = d.comparison.recommended;
      say = r
        ? `${recipe.name} for ${servings}: about ${money(r.itemsTotal)} total, ${money(d.perServing)} a serving. Best trip: ${r.stops.map((s) => s.store.name).join(" then ")}${d.comparison.savingsVsPriciest > 0.5 ? `, saving ${money(d.comparison.savingsVsPriciest)} versus the priciest store` : ""}.`
        : `${recipe.name} is loaded, but no stores within ${state.radiusKm} km carry these ingredients.`;
      if (skipped.length) say += ` I left out ${skipped.join(", ")} since you don't like ${skipped.length > 1 ? "them" : "it"}.`;
      if (next.budget != null && r && r.itemsTotal > next.budget) say += ` That's ${money(r.itemsTotal - next.budget)} over your ${money(next.budget)} budget.`;
      label = `Planned ${recipe.name}`;
      extra.recipe = { name: recipe.name, difficulty: recipe.difficulty, prep_minutes: recipe.prepMinutes, cook_minutes: recipe.cookMinutes, description: recipe.description };
      break;
    }

    case "merket_edit_ingredients": {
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

    case "merket_set_preferences": {
      const changes: string[] = [];
      let radiusKm = state.radiusKm;
      if (cmd.args.radius_km != null) {
        const r = cmd.args.radius_km;
        radiusKm = (RADIUS_OPTIONS.find((o) => o >= r) ?? 50) as RadiusKm;
        changes.push(`stores within ${radiusKm} km`);
      }
      const priority = cmd.args.priority ?? state.priority;
      if (cmd.args.priority) changes.push(priority === "price" ? "cheapest overall" : priority === "distance" ? "closest stores / least travel" : "best balance of price and distance");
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
      if (r) say += ` Best plan: ${r.stops.map((s) => s.store.name).join(" then ")}, ${money(r.itemsTotal)}, about ${r.routeMinutes} minutes ${r.mode === "walk" ? "walking" : "driving"}.`;
      label = `Prefs: ${changes.join(", ")}`;
      break;
    }

    case "merket_cheaper_alternative": {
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

    case "merket_another_store": {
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

    case "merket_suggest_meal": {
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

    case "merket_meal_plan": {
      const seed = cmd.args.meal ? resolveRecipe(cmd.args.meal) : state.recipeId ? RECIPE_BY_ID[state.recipeId] : null;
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

    case "merket_show_recipe": {
      const recipe = cmd.args.meal ? resolveRecipe(cmd.args.meal) : state.recipeId ? RECIPE_BY_ID[state.recipeId] : null;
      if (!recipe) return fail("Which recipe? Ask for a meal first.");
      if (recipe.id !== state.recipeId) {
        const r = executeCommand(state, { tool: "merket_plan_meal", args: { meal: recipe.name } });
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

    case "merket_shopping_list": {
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

    case "merket_navigate": {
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
      const where = stops.map((x) => x.name).join(", then ");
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

    case "merket_get_status": {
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
