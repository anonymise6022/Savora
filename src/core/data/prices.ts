import type { Ingredient, PriceSource, Store, StorePrice } from "../types";
import { INGREDIENT_BY_ID } from "./ingredients";
import { STORE_BY_ID } from "./stores";
import { KINDS } from "./storeKinds";
import statcan from "./statcan-ontario.json";

/**
 * ESTIMATED price model — not live shelf prices.
 *
 *   pack price at a store ≈ Ontario average × store-type factor × small per-store variation
 *
 * - "Ontario average" is the official Statistics Canada monthly average retail
 *   price (Table 18-10-0245-01) wherever the product is covered; otherwise a
 *   curated reference price.
 * - Store-type factors live in storeKinds.ts (discount vs conventional vs
 *   specialty grocers, per category).
 *
 * Swap in a real feed (retailer API, flyer data partnership) by implementing
 * PriceSource and passing it to the engine.
 */

type StatcanProduct = { value: number; refDate: string; vector: string };
const STATCAN = statcan as { source: string; url: string; refDate: string; products: Record<string, StatcanProduct> };

export const PRICE_DATA = {
  statcanSource: STATCAN.source,
  statcanUrl: STATCAN.url,
  statcanRefDate: STATCAN.refDate,
};

export interface BasePrice {
  price: number;
  source: "statcan" | "estimate";
  /** e.g. "Canned tomatoes, 796 millilitres — Ontario avg Sep 2026" */
  note: string;
}

const monthLabel = (ref: string) => {
  const [y, m] = ref.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleString("en-CA", { month: "short", year: "numeric" });
};

const baseCache = new Map<string, BasePrice>();
/** Provincial reference price for one pack of an ingredient. */
export function basePriceOf(ing: Ingredient): BasePrice {
  const hit = baseCache.get(ing.id);
  if (hit) return hit;
  let out: BasePrice = { price: ing.basePrice, source: "estimate", note: "Reference estimate (no official statistic for this item)" };
  if (ing.statcan) {
    const p = STATCAN.products[ing.statcan.product];
    if (p) {
      out = {
        price: Math.round(p.value * ing.statcan.factor * 100) / 100,
        source: "statcan",
        note: `${ing.statcan.product}${ing.statcan.factor !== 1 ? ` (×${ing.statcan.factor})` : ""} — StatCan Ontario avg ${monthLabel(p.refDate)}`,
      };
    }
  }
  baseCache.set(ing.id, out);
  return out;
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

/** Round to a shelf-looking price ending in 9 (e.g. 2.49). */
function shelfPrice(n: number): number {
  const p = Math.max(0.49, Math.round(n * 10) / 10 - 0.01);
  return Math.round(p * 100) / 100;
}

/** Does this store plausibly stock the item? Deterministic per store+item. */
export function carries(store: Store, ing: Ingredient): boolean {
  const k = KINDS[store.kind];
  if (k.carries !== "all" && !k.carries.includes(ing.category)) return false;
  const r = hash(`carry:${store.id}:${ing.id}`);
  if (ing.niche) {
    if (k.niche === ing.niche) return true;
    if (k.niche) return r < 0.3; // another specialty grocer sometimes has it
    const mainstream = { discount: 0.35, supermarket: 0.55, premium: 0.6, wholesale: 0.25 } as Record<string, number>;
    return r < (mainstream[store.kind] ?? 0);
  }
  // Specialty grocers carry most staples, but not everything.
  if (k.niche) {
    if (ing.category === "dairy") return r < 0.8;
    if (ing.category === "bakery") return r < 0.65;
    if (ing.category === "frozen") return r < 0.7;
    return r < 0.92;
  }
  if (store.kind === "produce" || store.kind === "bulk_health" || store.kind === "butcher") return r < 0.9;
  return r < 0.985; // even big stores are occasionally out of something
}

const cache = new Map<string, StorePrice | null>();

export const ESTIMATED_PRICES: PriceSource = {
  id: "statcan-ontario-x-storetype-v2",
  label: `Estimates: StatCan Ontario averages (${monthLabel(STATCAN.refDate)}) × store type`,
  isSimulated: true,
  getPrice(storeId, ingredientId) {
    const key = `${storeId}:${ingredientId}`;
    if (cache.has(key)) return cache.get(key)!;
    const store = STORE_BY_ID[storeId];
    const ing = INGREDIENT_BY_ID[ingredientId];
    let result: StorePrice | null = null;
    if (store && ing && carries(store, ing)) {
      const k = KINDS[store.kind];
      let factor = k.index[ing.category] ?? k.index.all;
      if (ing.niche) factor *= k.niche === ing.niche ? 0.78 : k.niche ? 0.95 : 1.28;
      // ±6% per store/item so stores of the same type don't tie. No fake "sales":
      // real specials need real flyer data.
      const noise = 0.94 + hash(key) * 0.12;
      result = { storeId, ingredientId, price: shelfPrice(basePriceOf(ing).price * factor * noise) };
    }
    cache.set(key, result);
    return result;
  },
};

/** Clear memoized prices (call after the store directory changes). */
export function resetPriceCache() {
  cache.clear();
}

/** Back-compat name used across the engine. */
export const SIMULATED_PRICES = ESTIMATED_PRICES;
