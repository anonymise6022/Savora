/**
 * TEXT FALLBACK — NOT VoiceOS.
 *
 * A tiny keyword parser so the app can still be driven by typing when VoiceOS
 * isn't available (e.g. on a machine without it, or for debugging). It maps
 * text onto the SAME commands the VoiceOS integration exposes. In real use the
 * VoiceOS agent does this routing with far better language understanding.
 */
import type { Command } from "../core/state";
import { resolveRecipe } from "../core/engine/match";
import { kindsFromText } from "../core/data/storeKinds";

export function parseTypedRequest(text: string, hasMeal: boolean): Command | null {
  const t = text.toLowerCase().trim();
  if (!t) return null;
  // "I live in Markham", "I'm in Richmond Hill", "near Scarborough"
  const placeMatch = t.match(/(?:i live in|i'm in|im in|i am in|i'm at|i am at|i'm near|near|around|move to|set my location to|my location is|shop in|stores in)\s+([a-z0-9 .,'-]+?)(?:[.!?]|$| and | but |,\s*(?:i |find|make|show))/);
  const near = placeMatch?.[1]?.trim();
  if (/(current|my) (gps|location)|where i am( now)?|use gps/.test(t) && !/live in|i'm in|near/.test(t)) return { tool: "merket_set_location", args: { use_gps: true } };
  if (/^(find|show|search|list|what are some|any) .*recipes?|recipes? (for|with)|what can i (make|cook) with/.test(t)) {
    const q = t.replace(/^(find|show|search|list|what are some|any)( me)?( some)?/, "").replace(/recipes?( for| with)?|what can i (make|cook) with/g, "").trim();
    return { tool: "merket_find_recipes", args: { query: q || t } };
  }
  const money = t.match(/\$\s?(\d+(?:\.\d+)?)|(\d+(?:\.\d+)?)\s*(?:dollars|bucks)/);
  const budget = money ? Number(money[1] ?? money[2]) : undefined;
  const km = t.match(/(\d+(?:\.\d+)?)\s*(?:km|kilomet)/);

  if (/meal plan|(next )?(three|3|few|two|2|four|4|five|5) days|for the week|days? under/.test(t)) {
    const dm = t.match(/(\d|three|two|four|five)\s*days?/);
    const words: Record<string, number> = { two: 2, three: 3, four: 4, five: 5 };
    const days = dm ? Number(dm[1]) || words[dm[1]] : 3;
    return { tool: "merket_meal_plan", args: { days, budget } };
  }
  if (/(only|just|show|find|prefer).*(stores?|grocers?|groceries|markets?|supermarkets?)/.test(t) && kindsFromText(t).length && !/another|different/.test(t)) {
    return { tool: "merket_set_preferences", args: { store_types: [t] } };
  }
  if (/any (kind of |type of )?store|all stores/.test(t)) return { tool: "merket_set_preferences", args: { any_store_type: true } };
  if (km || /priorit|cheapest overall|less (time )?driving|closer|closest|less travel|balance|quality|fresh|one stop|one-stop|single store|fewest stops|convenien|authentic|specialty/.test(t)) {
    const priority = /less (time )?driving|closer|closest|less travel|quick/.test(t)
      ? "distance"
      : /balance/.test(t)
        ? "balanced"
        : /quality|fresh|best ingredients|premium|organic/.test(t)
          ? "quality"
          : /one stop|one-stop|single store|fewest stops|convenien|one store/.test(t)
            ? "one_stop"
            : /authentic|specialty|proper|real (ingredients|thing)/.test(t)
              ? "authentic"
              : /cheap/.test(t)
                ? "price"
                : undefined;
    if (km || priority) return { tool: "merket_set_preferences", args: { radius_km: km ? Number(km[1]) : undefined, priority } };
  }
  if (hasMeal && /(another|different|other|new) (grocery )?store|try (loblaws|metro|no frills|freshco|sobeys|walmart|food basics)/.test(t)) {
    const named = t.match(/(loblaws|metro|no frills|freshco|sobeys|walmart|food basics)/);
    return { tool: "merket_another_store", args: { store: named?.[1] } };
  }
  if (hasMeal && /cheaper (alternative|option|substitute|swap)|substitute|swap/.test(t)) {
    const m = t.match(/(?:to|for) (?:the )?([a-z ]+?)(?:\?|$|\.)/);
    return { tool: "merket_cheaper_alternative", args: { ingredient: m?.[1] && !/this ingredient/.test(m[1]) ? m[1] : undefined } };
  }
  if (hasMeal && /(hate|don.?t like|dislike|allergic|remove|without|no more|take out|drop)/.test(t)) {
    const m = t.match(/(?:hate|don.?t like|dislike|allergic to|remove|without|take out|drop)\s+(?:the\s+)?([a-z ]+?)(?:[.,!?]|$| from| please)/);
    const thing = m?.[1]?.replace(/\b(them|it)\b/g, "").trim();
    if (thing) {
      const exclude = /(hate|don.?t like|dislike|allergic)/.test(t);
      return { tool: "merket_edit_ingredients", args: exclude ? { exclude: [thing] } : { remove: [thing] } };
    }
  }
  if (/^(go home|home|start over|new search|search (for )?something else|something else|i changed my mind|change of plan)\b/.test(t)) return { tool: "merket_go_home", args: {} };
  if (/^(go back|back|back to (the )?map|close (the )?(directions|route|map)|exit directions)\b/.test(t)) return { tool: "merket_navigate", args: { action: "close" } };
  if (hasMeal && /(take me|directions|navigate|drive (me )?(there|to)|get me there|how do i get|walk (me )?there|route)/.test(t)) {
    const app = /apple/.test(t) ? "apple" : /google/.test(t) ? "google" : undefined;
    const mode = /walk/.test(t) ? "walking" : /transit|bus|subway|ttc/.test(t) ? "transit" : "driving";
    return { tool: "merket_navigate", args: { app, mode } };
  }
  if (hasMeal && /add everything|add all|shopping list/.test(t)) {
    return { tool: "merket_shopping_list", args: { action: /add/.test(t) ? "add_all" : "show" } };
  }
  if (hasMeal && /(another|other|different) (cheap )?(meal|recipe|dish)|what else|leftover|using (some of )?these/.test(t)) {
    return { tool: "merket_suggest_meal", args: {} };
  }
  if (/how to make|recipe|steps|instructions|show me how/.test(t) && (hasMeal || resolveRecipe(t))) {
    const r = resolveRecipe(t);
    return { tool: "merket_show_recipe", args: r ? { meal: r.name } : {} };
  }
  const dishText = near ? t.replace(placeMatch![0], " ") : t;
  const recipe = resolveRecipe(dishText);
  if (recipe || /make|cook|craving|want/.test(dishText)) {
    return {
      tool: "merket_plan_meal",
      args: { meal: recipe?.name ?? dishText, budget, near, priority: /budget|cheap|cheapest|afford|save/.test(t) ? "price" : undefined },
    };
  }
  if (near) return { tool: "merket_set_location", args: { place: near } };
  if (hasMeal && /total|status|how much/.test(t)) return { tool: "merket_get_status", args: {} };
  return null;
}
