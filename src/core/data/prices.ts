import type { PriceSource, StorePrice } from "../types";
import { INGREDIENT_BY_ID } from "./ingredients";
import { STORE_BY_ID } from "./stores";

/**
 * SIMULATED price source. Prices are deterministic estimates derived from each
 * store's price index plus per-item variation and a few "weekly specials".
 * They are NOT live retailer prices or verified inventory.
 *
 * To plug in a real feed later, implement PriceSource (e.g. a retailer API
 * adapter) and pass it to the engine instead of SIMULATED_PRICES.
 */

// Per-store weekly specials (simulated).
const SPECIALS: Record<string, Record<string, number>> = {
  freshco_spadina: { canned_tomatoes: 1.49, onion: 1.99, chickpeas: 0.99 },
  walmart_dufferin: { veg_broth: 1.97, butter: 4.97, rice: 3.97, spaghetti: 1.47 },
  nofrills_bathurst: { cheddar: 4.99, bread: 2.29, eggs: 3.79 },
  foodbasics_gerrard: { heavy_cream: 3.49, coconut_milk: 1.49 },
  metro_college: { bread: 2.49, basil: 1.99 },
  loblaws_carlton: { olive_oil: 6.99, parmesan: 4.49 },
  sobeys_queen: { spinach: 2.49 },
  nofrills_eglinton: { heavy_cream: 3.29, garlic: 0.79 },
};

// Items a store doesn't carry in this demo dataset.
const NOT_CARRIED: Record<string, string[]> = {
  freshco_spadina: ["basil", "shallot", "heavy_cream"],
  nofrills_bathurst: ["basil", "passata"],
  walmart_dufferin: ["basil", "green_onion"],
  foodbasics_gerrard: ["shallot"],
  nofrills_eglinton: ["basil"],
};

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
  const p = Math.max(0.79, Math.round(n * 10) / 10 - 0.01);
  return Math.round(p * 100) / 100;
}

const cache = new Map<string, StorePrice | null>();

export const SIMULATED_PRICES: PriceSource = {
  id: "simulated-v1",
  label: "Simulated estimates (demo data)",
  isSimulated: true,
  getPrice(storeId, ingredientId) {
    const key = `${storeId}:${ingredientId}`;
    if (cache.has(key)) return cache.get(key)!;
    const store = STORE_BY_ID[storeId];
    const ing = INGREDIENT_BY_ID[ingredientId];
    let result: StorePrice | null = null;
    if (store && ing && !NOT_CARRIED[storeId]?.includes(ingredientId)) {
      const special = SPECIALS[storeId]?.[ingredientId];
      if (special != null) {
        result = { storeId, ingredientId, price: special, onSale: true };
      } else {
        const noise = 0.92 + hash(key) * 0.16; // ±8%
        result = { storeId, ingredientId, price: shelfPrice(ing.basePrice * store.priceIndex * noise) };
      }
    }
    cache.set(key, result);
    return result;
  },
};
