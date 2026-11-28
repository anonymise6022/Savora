/**
 * VoiceOS glance cards (shown natively in the Mac notch). Vocabulary and limits
 * follow the VoiceOS integration contract: ≤3 blocks, titles ≤60 chars,
 * list ≤6 rows, stats ≤3 items, one chart max, icons from the fixed set.
 */
import type { AppState } from "../state";
import type { ToolName } from "../state";
import { derive } from "../state";
import { getIngredient } from "../data/ingredients";
import { RECIPE_BY_ID } from "../data/recipes";
import { packsFor } from "../engine/pricing";

export type GlanceBlock = Record<string, unknown> & { type: string };

const t = (s: string, n = 60) => (s.length > n ? s.slice(0, n - 1) + "…" : s);
const money = (n: number) => `$${n.toFixed(2)}`;

export function buildGlance(tool: ToolName, state: AppState, extra: Record<string, unknown>): GlanceBlock[] {
  const { comparison, recipe, total, perServing } = derive(state);
  const r = comparison.recommended;
  const trail = r ? r.stops.map((s) => s.store.name).join(" → ") : "No stores in range";

  const headerMeal: GlanceBlock = {
    type: "header",
    icon: "dollar",
    title: t(recipe ? `${recipe.name} · ${money(total)}` : `Savora · ${money(total)}`),
    trailing: "Est. prices",
  };

  const statsBlock: GlanceBlock = {
    type: "stats",
    items: [
      { label: "Total", value: money(total) },
      { label: "Per serving", value: money(perServing) },
      { label: "You save", value: money(comparison.savingsVsPriciest), tone: comparison.savingsVsPriciest > 0 ? "good" : "neutral" },
    ],
  };

  const stopsList: GlanceBlock = {
    type: "list",
    header: t(`Best trip · ${r ? `${r.routeMinutes} min ${r.mode}` : ""}`),
    rows: (r?.stops ?? []).slice(0, 3).map((s) => ({
      icon: "pin",
      title: t(s.store.name),
      subtitle: t(s.items.map((i) => getIngredient(i.ingredientId).name).join(", "), 80),
      trailing: money(s.subtotal),
    })),
  };

  switch (tool) {
    case "savora_plan_meal":
    case "savora_shopping_list":
    case "savora_get_status":
      return r ? [headerMeal, statsBlock, stopsList] : [headerMeal, statsBlock];

    case "savora_edit_ingredients": {
      const prev = typeof extra.previous_total === "number" ? extra.previous_total : total;
      const delta = total - prev;
      return [
        { type: "header", icon: "list", title: t(`${state.items.length} ingredients · ${money(total)}`), trailing: recipe?.name ?? "" },
        {
          type: "stats",
          items: [
            { label: "New total", value: money(total), ...(Math.abs(delta) >= 0.01 ? { delta: `${delta < 0 ? "−" : "+"}${money(Math.abs(delta))}`, tone: delta < 0 ? "good" : "bad" } : {}) },
            { label: "Best store", value: t(r?.stops[0]?.store.name ?? "—", 20) },
          ],
        },
        {
          type: "list",
          rows: state.items.slice(0, 6).map((i) => ({
            icon: i.checked ? "check" : "note",
            title: t(getIngredient(i.ingredientId).name),
            trailing: `×${packsFor(i)}`,
          })),
        },
      ];
    }

    case "savora_set_preferences":
      return [
        { type: "header", icon: "pin", title: t(`${comparison.quotes.length} store${comparison.quotes.length === 1 ? "" : "s"} within ${state.radiusKm} km`), trailing: state.priority },
        {
          type: "list",
          rows: comparison.quotes.slice(0, 5).map((q, i) => ({
            icon: "pin",
            title: t(q.store.name),
            subtitle: `${q.distanceKm.toFixed(1)} km · ${q.available}/${q.total} items`,
            trailing: money(q.subtotal),
            ...(i === 0 ? { badge: { text: "Best", tone: "good" } } : {}),
          })),
        },
      ];

    case "savora_cheaper_alternative": {
      const swap = extra.swap as { from: string; to: string; savings: number } | undefined;
      return [
        { type: "header", icon: "sparkle", title: t(swap ? `Swap: ${swap.to}` : "Cheaper swap"), trailing: swap ? `−${money(swap.savings)}` : "" },
        { type: "keyValue", pairs: swap ? [["Instead of", t(swap.from)], ["Use", t(swap.to)], ["New total", money(total)]] : [["Total", money(total)]] },
      ];
    }

    case "savora_another_store":
      return [
        { type: "header", icon: "car", title: t(trail), trailing: money(total) },
        stopsList,
      ];

    case "savora_suggest_meal": {
      const sugg = (state.suggestions ?? []).slice(0, 3);
      return [
        { type: "header", icon: "sparkle", title: "Cook next with what you're buying" },
        {
          type: "list",
          rows: sugg.map((s) => ({
            icon: "heart",
            title: t(s.recipeName),
            subtitle: t(`Reuses ${s.reused.map((id) => getIngredient(id).name.toLowerCase()).join(", ")}`, 80),
            trailing: `+${money(s.extraCost)}`,
          })),
        },
      ];
    }

    case "savora_meal_plan": {
      const p = state.mealPlan;
      if (!p) return [headerMeal];
      return [
        { type: "header", icon: "calendar", title: t(`${p.days.length}-day plan · ${money(p.total)}`), trailing: p.budget != null ? `Budget ${money(p.budget)}` : "" },
        {
          type: "list",
          rows: p.days.map((d) => ({ icon: "calendar", title: t(d.recipeName), subtitle: `Day ${d.day} · serves ${d.servings}` })),
        },
        {
          type: "stats",
          items: [
            { label: "Total", value: money(p.total), tone: p.underBudget ? "good" : "bad" },
            { label: "Per meal", value: money(p.costPerMeal) },
            { label: "Reuse saves", value: money(p.reuseSavings), tone: "good" },
          ],
        },
      ];
    }

    case "savora_set_location": {
      const loc = extra.location as { label: string } | undefined;
      return [
        { type: "header", icon: "pin", title: t(`Shopping near ${loc?.label ?? state.location.label}`), trailing: `${state.radiusKm} km` },
        { type: "stats", items: [{ label: "Stores in range", value: String(comparison.quotes.length) }, ...(state.items.length ? [{ label: "Trip total", value: money(total) }] : [])] },
      ];
    }

    case "savora_go_home":
      return [{ type: "header", icon: "home", title: "Back home — what are you craving?", trailing: "Savora" }];

    case "savora_find_recipes": {
      const list = (extra.recipes as { name: string; cuisine: string; minutes: number }[] | undefined) ?? [];
      return [
        { type: "header", icon: "note", title: t(`${list.length} recipes`), trailing: "Say one to price it" },
        { type: "list", rows: list.slice(0, 6).map((r) => ({ icon: "star", title: t(r.name), subtitle: `${r.cuisine} · ${r.minutes} min` })) },
      ];
    }

    case "savora_navigate": {
      const d = extra.directions as { mode: string; stops: { store: string; address: string }[] } | undefined;
      return [
        { type: "header", icon: "car", title: t(`Directions · ${d?.stops.map((x) => x.store).join(" → ") ?? ""}`), trailing: d?.mode ?? "" },
        { type: "list", rows: (d?.stops ?? []).slice(0, 3).map((x, i) => ({ icon: "pin", title: t(`${i + 1}. ${x.store}`), subtitle: t(x.address, 80) })) },
      ];
    }

    case "savora_show_recipe": {
      const rec = state.recipeId ? RECIPE_BY_ID[state.recipeId] : null;
      if (!rec) return [headerMeal];
      return [
        { type: "header", icon: "note", title: t(rec.name), trailing: `${rec.prepMinutes + rec.cookMinutes} min` },
        { type: "list", rows: rec.steps.slice(0, 6).map((s, i) => ({ title: t(`${i + 1}. ${s.title}`), subtitle: t(s.detail, 80) })) },
      ];
    }
  }
  return [headerMeal];
}
