import type { LatLng, Priority, PriceSource, Store, StoreKind } from "../types";
import { INGREDIENT_BY_ID } from "../data/ingredients";
import { STORES } from "../data/stores";
import { SIMULATED_PRICES } from "../data/prices";
import { haversineKm, ROAD_FACTOR, travelEstimate } from "./geo";
import { KINDS } from "../data/storeKinds";

export interface ShoppingItem {
  ingredientId: string;
  /** Total amount needed, in the ingredient's pack unit. */
  amount: number;
  display: string;
  optional?: boolean;
  checked: boolean;
  packsOverride?: number;
  recipes: string[];
  substitutedFrom?: string;
}

export function packsFor(item: Pick<ShoppingItem, "ingredientId" | "amount" | "packsOverride">): number {
  if (item.packsOverride != null) return Math.max(1, item.packsOverride);
  const ing = INGREDIENT_BY_ID[item.ingredientId];
  // Cap at 6 packs: free-text recipe quantities can be noisy.
  return Math.min(6, Math.max(1, Math.ceil(item.amount / ing.pack.size - 1e-9)));
}

/** Assumptions for valuing a trip. Shown in the UI so the trade-off is transparent. */
export const TRIP_COST = {
  perKm: 0.35, // fuel / transit-equivalent per road km
  perMinute: 0.25, // value of your time ≈ $15/h
  perExtraStop: 2.0, // parking, lines, hassle
};

export interface StoreQuote {
  store: Store;
  distanceKm: number;
  travel: ReturnType<typeof travelEstimate>;
  lines: { ingredientId: string; packs: number; unitPrice: number; total: number; onSale?: boolean }[];
  missing: string[];
  subtotal: number;
  available: number;
  total: number;
  complete: boolean;
  /** Round-trip value of travel to just this store. */
  tripCost: number;
  /** Estimated quality/freshness of this basket, 0–10 (heuristic by store type). */
  quality: number;
  /** Specialty items here that this store specialises in. */
  nicheMatches: number;
}

export interface PlanStop {
  store: Store;
  items: { ingredientId: string; packs: number; unitPrice: number; total: number; onSale?: boolean }[];
  subtotal: number;
}

export interface ShoppingPlan {
  kind: "single" | "split";
  stops: PlanStop[];
  itemsTotal: number;
  routeKm: number;
  routeMinutes: number;
  mode: "walk" | "drive";
  tripCost: number;
  score: number;
  /** Items no store in range carries. */
  unavailable: string[];
  route: LatLng[];
  /** Cost-weighted quality of what you'd buy, 0–10. */
  quality: number;
  /** Share of specialty items bought at a matching specialty grocer, 0–1 (1 if none). */
  authenticity: number;
}

export interface Comparison {
  quotes: StoreQuote[];
  outOfRange: { store: Store; distanceKm: number }[];
  recommended: ShoppingPlan | null;
  bestSingle: ShoppingPlan | null;
  bestSplit: ShoppingPlan | null;
  splitVerdict: { savings: number; extraMinutes: number; worthIt: boolean; text: string } | null;
  cheapestByIngredient: Record<string, { storeId: string; unitPrice: number; onSale?: boolean } | null>;
  priciestCompleteTotal: number | null;
  savingsVsPriciest: number;
  priority: Priority;
  forcedStoreId: string | null;
  source: { id: string; label: string; isSimulated: boolean };
}

const round2 = (n: number) => Math.round(n * 100) / 100;

function routeFor(origin: LatLng, stores: Store[]) {
  // Try every visiting order (≤3 stores ⇒ ≤6 orders) and keep the shortest loop.
  const perms = permutations(stores);
  let best = { km: Infinity, order: stores };
  for (const order of perms) {
    let km = 0;
    let prev = origin;
    for (const s of order) {
      km += haversineKm(prev, s.location);
      prev = s.location;
    }
    km += haversineKm(prev, origin);
    if (km < best.km) best = { km, order };
  }
  const roadKm = best.km * ROAD_FACTOR;
  const mode: "walk" | "drive" = roadKm <= 3.2 ? "walk" : "drive";
  const minutes =
    mode === "walk"
      ? Math.round((roadKm / 4.8) * 60) + 4 * stores.length
      : Math.round((roadKm / 24) * 60) + 6 * stores.length;
  return { order: best.order, roadKm, minutes, mode };
}

function permutations<T>(arr: T[]): T[][] {
  if (arr.length <= 1) return [arr];
  return arr.flatMap((x, i) => permutations([...arr.slice(0, i), ...arr.slice(i + 1)]).map((p) => [x, ...p]));
}

function combinations<T>(arr: T[], k: number): T[][] {
  if (k === 0) return [[]];
  if (arr.length < k) return [];
  const [head, ...rest] = arr;
  return [...combinations(rest, k - 1).map((c) => [head, ...c]), ...combinations(rest, k)];
}

function tripCostOf(routeKm: number, minutes: number, stops: number) {
  return routeKm * TRIP_COST.perKm + minutes * TRIP_COST.perMinute + Math.max(0, stops - 1) * TRIP_COST.perExtraStop;
}

/** Quality (0–1) of buying this ingredient at this store. Heuristic by store type. */
export function qualityOf(store: Store, ingredientId: string): number {
  const ing = INGREDIENT_BY_ID[ingredientId];
  const k = KINDS[store.kind];
  if (!ing) return k.quality.all;
  if (ing.niche) return k.niche === ing.niche ? 1 : k.niche ? 0.62 : store.kind === "premium" ? 0.7 : 0.55;
  return k.quality[ing.category] ?? k.quality.all;
}
const nicheMatch = (store: Store, ingredientId: string) => {
  const n = INGREDIENT_BY_ID[ingredientId]?.niche;
  return !!n && KINDS[store.kind].niche === n;
};

/** Price as the active priority "feels" it, used to decide where each item is bought. */
function effectivePrice(priority: Priority, store: Store, ingredientId: string, price: number) {
  if (priority === "quality") return price * (1.45 - 0.9 * qualityOf(store, ingredientId));
  if (priority === "authentic" && INGREDIENT_BY_ID[ingredientId]?.niche) return price * (nicheMatch(store, ingredientId) ? 0.55 : 1.25);
  return price;
}

function scorePlan(priority: Priority, itemsTotal: number, tripCost: number, minutes: number, routeKm: number, stops = 1, quality = 7, authenticity = 1) {
  switch (priority) {
    case "quality":
      // Willing to pay more for fresher/better food: up to ~45% "discount" for top quality.
      return itemsTotal * (1.45 - 0.9 * (quality / 10)) + 0.5 * tripCost;
    case "one_stop":
      // Fewest stops and least hassle; price only matters a little.
      return (stops - 1) * 30 + minutes * 0.6 + itemsTotal * 0.25;
    case "authentic":
      // Buy specialty ingredients where they're the real thing.
      return itemsTotal + 0.5 * tripCost + (1 - authenticity) * 30 + (10 - quality) * 0.5;
    case "price":
      // Mostly price, but don't send someone across the city to save a dime.
      return itemsTotal + 0.5 * tripCost;
    case "distance":
      // Least travel: shortest loop wins, price only breaks near-ties.
      return routeKm * 10 + itemsTotal * 0.05;
    case "balanced":
    default:
      return itemsTotal + tripCost;
  }
}

/**
 * Choose which stores to try in 1–3 stop combinations: the best single-store
 * baskets, the nearest stores, and the cheapest source of each item.
 */
function pickCandidates(
  quotes: StoreQuote[],
  coverable: ShoppingItem[],
  cheapest: Comparison["cheapestByIngredient"],
  priority: Priority,
  forced: string | null,
): Store[] {
  if (quotes.length <= MAX_TRIP_CANDIDATES) return quotes.map((q) => q.store);
  const missPenalty = (q: StoreQuote) =>
    q.missing.reduce((s, id) => s + (cheapest[id]?.unitPrice ?? 5) * 1.6, 0);
  const single = (q: StoreQuote) =>
    priority === "distance"
      ? q.distanceKm * 10 + missPenalty(q) * 0.2
      : priority === "one_stop"
        ? missPenalty(q) * 3 + q.travel.minutes
        : priority === "quality"
          ? (q.subtotal + missPenalty(q)) * (1.45 - 0.09 * q.quality) + 0.5 * q.tripCost
          : priority === "authentic"
            ? q.subtotal + missPenalty(q) - q.nicheMatches * 8 + 0.5 * q.tripCost
            : q.subtotal + missPenalty(q) + (priority === "price" ? 0.5 : 1) * q.tripCost;
  const picked = new Map<string, Store>();
  const add = (s?: Store) => s && picked.size < MAX_TRIP_CANDIDATES && picked.set(s.id, s);
  if (forced) add(quotes.find((q) => q.store.id === forced)?.store);
  [...quotes].sort((a, b) => single(a) - single(b)).slice(0, 8).forEach((q) => add(q.store));
  quotes.slice(0, 3).forEach((q) => add(q.store)); // quotes arrive sorted by distance
  for (const it of coverable) {
    const best = cheapest[it.ingredientId];
    if (best) add(quotes.find((q) => q.store.id === best.storeId)?.store);
  }
  return [...picked.values()];
}

export interface CompareInput {
  items: ShoppingItem[];
  origin: LatLng;
  radiusKm: number;
  priority: Priority;
  forcedStoreId?: string | null;
  source?: PriceSource;
  stores?: Store[];
  /** Only consider these kinds of store (e.g. ["asian"]). Null = all. */
  kinds?: StoreKind[] | null;
}

/** Max stores considered for multi-stop trips (keeps 1–3 store search fast with thousands of stores). */
const MAX_TRIP_CANDIDATES = 16;

export function compareStores(input: CompareInput): Comparison {
  const source = input.source ?? SIMULATED_PRICES;
  const allStores = input.stores ?? STORES;
  const items = input.items;
  const kinds = input.kinds?.length ? new Set(input.kinds) : null;

  const withDist: { store: Store; distanceKm: number }[] = [];
  for (const store of allStores) {
    if (kinds && !kinds.has(store.kind) && store.id !== input.forcedStoreId) continue;
    withDist.push({ store, distanceKm: haversineKm(input.origin, store.location) });
  }
  const inRange = withDist.filter((s) => s.distanceKm <= input.radiusKm).sort((a, b) => a.distanceKm - b.distanceKm);
  const outOfRange = withDist
    .filter((s) => s.distanceKm > input.radiusKm && s.distanceKm < input.radiusKm * 2 + 5)
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, 40);

  const priceOf = (storeId: string, ingredientId: string) => source.getPrice(storeId, ingredientId);

  // Per-store basket quotes.
  const quotes: StoreQuote[] = inRange.map(({ store, distanceKm }) => {
    const lines: StoreQuote["lines"] = [];
    const missing: string[] = [];
    for (const it of items) {
      const p = priceOf(store.id, it.ingredientId);
      const packs = packsFor(it);
      if (p) lines.push({ ingredientId: it.ingredientId, packs, unitPrice: p.price, total: round2(p.price * packs), onSale: p.onSale });
      else missing.push(it.ingredientId);
    }
    const subtotal = round2(lines.reduce((s, l) => s + l.total, 0));
    const travel = travelEstimate(distanceKm);
    const r = routeFor(input.origin, [store]);
    const qSum = lines.reduce((s, l) => s + qualityOf(store, l.ingredientId) * Math.max(0.5, l.total), 0);
    const qW = lines.reduce((s, l) => s + Math.max(0.5, l.total), 0);
    return {
      quality: qW ? Math.round((qSum / qW) * 100) / 10 : 0,
      nicheMatches: lines.filter((l) => nicheMatch(store, l.ingredientId)).length,
      store,
      distanceKm,
      travel,
      lines,
      missing,
      subtotal,
      available: lines.length,
      total: items.length,
      complete: missing.length === 0,
      tripCost: round2(tripCostOf(r.roadKm, r.minutes, 1)),
    };
  });

  // Cheapest individual price per ingredient (within range).
  const cheapestByIngredient: Comparison["cheapestByIngredient"] = {};
  for (const it of items) {
    let best: { storeId: string; unitPrice: number; onSale?: boolean } | null = null;
    for (const q of quotes) {
      const l = q.lines.find((x) => x.ingredientId === it.ingredientId);
      if (l && (!best || l.unitPrice < best.unitPrice)) best = { storeId: q.store.id, unitPrice: l.unitPrice, onSale: l.onSale };
    }
    cheapestByIngredient[it.ingredientId] = best;
  }
  const unavailable = items.filter((it) => !cheapestByIngredient[it.ingredientId]).map((it) => it.ingredientId);
  const coverable = items.filter((it) => cheapestByIngredient[it.ingredientId]);

  // Enumerate 1–3 store combinations, assign each item to the cheapest store in the combo.
  const plans: ShoppingPlan[] = [];
  const forced = input.forcedStoreId ?? null;
  const storesInRange = pickCandidates(quotes, coverable, cheapestByIngredient, input.priority, forced);
  for (let k = 1; k <= Math.min(3, storesInRange.length); k++) {
    for (const combo of combinations(storesInRange, k)) {
      if (forced && !combo.some((s) => s.id === forced)) continue;
      const stops = new Map<string, PlanStop>(combo.map((s) => [s.id, { store: s, items: [], subtotal: 0 }]));
      let ok = true;
      for (const it of coverable) {
        const packs = packsFor(it);
        let choice: { store: Store; price: number; onSale?: boolean } | null = null;
        // With a forced store, buy everything it carries there.
        const forcedPrice = forced ? priceOf(forced, it.ingredientId) : null;
        if (forced && forcedPrice) {
          choice = { store: stops.get(forced)!.store, price: forcedPrice.price, onSale: forcedPrice.onSale };
        } else {
          let bestEff = Infinity;
          for (const s of combo) {
            const p = priceOf(s.id, it.ingredientId);
            if (!p) continue;
            const eff = effectivePrice(input.priority, s, it.ingredientId, p.price);
            if (eff < bestEff) {
              bestEff = eff;
              choice = { store: s, price: p.price, onSale: p.onSale };
            }
          }
        }
        if (!choice) {
          ok = false;
          break;
        }
        const stop = stops.get(choice.store.id)!;
        stop.items.push({ ingredientId: it.ingredientId, packs, unitPrice: choice.price, total: round2(choice.price * packs), onSale: choice.onSale });
      }
      if (!ok) continue;
      const used = [...stops.values()].filter((s) => s.items.length > 0);
      if (used.length !== combo.length) continue; // a store that buys nothing isn't a real stop
      for (const s of used) s.subtotal = round2(s.items.reduce((a, b) => a + b.total, 0));
      const r = routeFor(input.origin, used.map((s) => s.store));
      const orderedStops = r.order.map((st) => used.find((u) => u.store.id === st.id)!);
      const itemsTotal = round2(used.reduce((a, s) => a + s.subtotal, 0));
      const tripCost = round2(tripCostOf(r.roadKm, r.minutes, used.length));
      let qNum = 0, qDen = 0, nicheItems = 0, nicheHits = 0;
      for (const st of used)
        for (const l of st.items) {
          const w = Math.max(0.5, l.total);
          qNum += qualityOf(st.store, l.ingredientId) * w;
          qDen += w;
          if (INGREDIENT_BY_ID[l.ingredientId]?.niche) {
            nicheItems++;
            if (nicheMatch(st.store, l.ingredientId)) nicheHits++;
          }
        }
      const quality = qDen ? Math.round((qNum / qDen) * 100) / 10 : 0;
      const authenticity = nicheItems ? nicheHits / nicheItems : 1;
      plans.push({
        quality,
        authenticity,
        kind: used.length === 1 ? "single" : "split",
        stops: orderedStops,
        itemsTotal,
        routeKm: round2(r.roadKm),
        routeMinutes: r.minutes,
        mode: r.mode,
        tripCost,
        score: scorePlan(input.priority, itemsTotal, tripCost, r.minutes, r.roadKm, used.length, quality, authenticity),
        unavailable,
        route: [input.origin, ...r.order.map((s) => s.location), input.origin],
      });
    }
  }

  plans.sort((a, b) => a.score - b.score);
  const recommended = plans[0] ?? null;
  const bestSingle = plans.find((p) => p.kind === "single") ?? null;
  const bestSplit = plans.find((p) => p.kind === "split") ?? null;

  // Would splitting the trip actually be worth it?
  let splitVerdict: Comparison["splitVerdict"] = null;
  const cheapestSplit = [...plans].filter((p) => p.kind === "split").sort((a, b) => a.itemsTotal - b.itemsTotal)[0];
  if (bestSingle && cheapestSplit) {
    const savings = round2(bestSingle.itemsTotal - cheapestSplit.itemsTotal);
    const extraMinutes = cheapestSplit.routeMinutes - bestSingle.routeMinutes;
    // Judge the extra trip with the same weighting as the active priority.
    const worthIt = savings > 0.01 && cheapestSplit.score < bestSingle.score;
    const lens = ({ price: " on a price-first trip", distance: " when travel time matters most", one_stop: " when you want one stop", quality: " when quality matters", authentic: " for authentic ingredients", balanced: "" } as Record<Priority, string>)[input.priority];
    const names = cheapestSplit.stops.map((s) => s.store.name).join(" + ");
    splitVerdict = {
      savings,
      extraMinutes,
      worthIt,
      text:
        savings <= 0.01
          ? `Splitting stores saves nothing — one stop is best.`
          : worthIt
            ? `Splitting between ${names} saves $${savings.toFixed(2)} for ~${Math.max(0, extraMinutes)} extra min — worth it${lens}.`
            : `Splitting between ${names} saves only $${savings.toFixed(2)} but adds ~${Math.max(0, extraMinutes)} min — not worth the extra trip${lens}.`,
    };
  } else if (!bestSingle && cheapestSplit) {
    splitVerdict = {
      savings: 0,
      extraMinutes: 0,
      worthIt: true,
      text: `No single store nearby carries everything, so this trip needs ${cheapestSplit.stops.length} stops.`,
    };
  }

  // Sort quotes by the active priority for display.
  const sortedQuotes = [...quotes].sort((a, b) => {
    if (input.priority === "distance") return a.distanceKm - b.distanceKm;
    if (a.complete !== b.complete) return a.complete ? -1 : 1;
    if (input.priority === "price") return a.subtotal - b.subtotal;
    if (input.priority === "quality") return b.quality - a.quality || a.subtotal - b.subtotal;
    if (input.priority === "one_stop") return a.travel.minutes - b.travel.minutes;
    if (input.priority === "authentic") return b.nicheMatches - a.nicheMatches || a.subtotal - b.subtotal;
    return a.subtotal + a.tripCost - (b.subtotal + b.tripCost);
  });

  const complete = quotes.filter((q) => q.complete);
  const priciestCompleteTotal = complete.length ? Math.max(...complete.map((q) => q.subtotal)) : null;
  const savingsVsPriciest =
    recommended && priciestCompleteTotal != null ? round2(Math.max(0, priciestCompleteTotal - recommended.itemsTotal)) : 0;

  return {
    quotes: sortedQuotes,
    outOfRange,
    recommended,
    bestSingle,
    bestSplit,
    splitVerdict,
    cheapestByIngredient,
    priciestCompleteTotal,
    savingsVsPriciest,
    priority: input.priority,
    forcedStoreId: forced,
    source: { id: source.id, label: source.label, isSimulated: source.isSimulated },
  };
}

/** Quick per-item cheapest-in-range estimate (used by the meal planner & suggestions). */
let rangeCache: { key: string; stores: Store[] } | null = null;
/** Stores within a radius (memoized for the last origin/radius/directory). */
export function storesWithin(origin: LatLng, radiusKm: number): Store[] {
  const key = `${origin.lat},${origin.lng},${radiusKm},${STORES.length},${STORES[0]?.id}`;
  if (rangeCache?.key !== key) rangeCache = { key, stores: STORES.filter((s) => haversineKm(origin, s.location) <= radiusKm) };
  return rangeCache.stores;
}

export function quickBasketCost(items: ShoppingItem[], origin: LatLng, radiusKm: number, source: PriceSource = SIMULATED_PRICES) {
  const stores = storesWithin(origin, radiusKm);
  let total = 0;
  let missing = 0;
  for (const it of items) {
    const prices = stores.map((s) => source.getPrice(s.id, it.ingredientId)?.price).filter((p): p is number => p != null);
    if (!prices.length) {
      missing++;
      continue;
    }
    total += Math.min(...prices) * packsFor(it);
  }
  return { total: round2(total), missing };
}

/** Cost of what the recipe actually uses (fraction of each pack), for cost-per-serving. */
export function usedCost(items: ShoppingItem[], comparison: Comparison) {
  let total = 0;
  for (const it of items) {
    const best = comparison.cheapestByIngredient[it.ingredientId];
    if (!best) continue;
    const ing = INGREDIENT_BY_ID[it.ingredientId];
    total += best.unitPrice * (it.amount / ing.pack.size);
  }
  return round2(total);
}
