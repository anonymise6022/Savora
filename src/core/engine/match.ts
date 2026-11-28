import { INGREDIENTS } from "../data/ingredients";
import { RECIPES } from "../data/recipes";
import { STORES } from "../data/stores";
import type { Recipe, Store } from "../types";

export function norm(s: string): string {
  return ` ${s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()} `;
}

function singular(w: string) {
  if (w.endsWith("oes")) return w.slice(0, -2);
  if (w.endsWith("ies")) return w.slice(0, -3) + "y";
  if (w.endsWith("s") && !w.endsWith("ss")) return w.slice(0, -1);
  return w;
}
const singularize = (s: string) => norm(s).trim().split(" ").map(singular).join(" ");

/** Find the recipe a spoken request refers to (longest alias match wins). */
export function resolveRecipe(query: string): Recipe | null {
  const q = norm(query);
  const qs = ` ${singularize(query)} `;
  let best: { r: Recipe; score: number } | null = null;
  for (const r of RECIPES) {
    for (const alias of [r.name, ...r.aliases, r.id.replace(/_/g, " ")]) {
      const a = norm(alias);
      const as = ` ${singularize(alias)} `;
      if (q.includes(a) || qs.includes(as)) {
        const score = a.length + (alias === r.name ? 1 : 0);
        if (!best || score > best.score) best = { r, score };
      }
    }
  }
  return best?.r ?? null;
}

/** Resolve a spoken ingredient ("onions", "the cream") to an id, preferring items in `pool`. */
export function resolveIngredient(query: string, pool?: string[]): string | null {
  if (INGREDIENTS.some((i) => i.id === query) && (!pool || pool.includes(query))) return query;
  const q = ` ${singularize(query)} `;
  const candidates = INGREDIENTS.filter((i) => !pool || pool.includes(i.id));
  let best: { id: string; score: number } | null = null;
  for (const ing of candidates) {
    const names = [ing.name, ing.id.replace(/_/g, " "), ...(ing.aliases ?? [])];
    for (const n of names) {
      const ns = ` ${singularize(n)} `;
      let score = 0;
      if (q === ns) score = 100 + ns.length;
      else if (q.includes(ns)) score = 50 + ns.length;
      else if (ns.includes(q) && q.trim().length >= 3) score = 20 + q.length;
      if (score && (!best || score > best.score)) best = { id: ing.id, score };
    }
  }
  if (best) return best.id;
  if (pool) return resolveIngredient(query); // fall back to whole catalog
  return null;
}

export function resolveStore(query: string, pool: Store[] = STORES): Store | null {
  const exact = pool.find((s) => s.id === query);
  if (exact) return exact;
  const q = norm(query);
  let best: { s: Store; score: number } | null = null;
  for (const s of pool) {
    for (const n of [s.name, s.chain, s.id.replace(/_/g, " ")]) {
      const a = norm(n);
      if (q.includes(a) || a.includes(q)) {
        const score = a.length;
        if (!best || score > best.score) best = { s, score };
      }
    }
  }
  return best?.s ?? null;
}
