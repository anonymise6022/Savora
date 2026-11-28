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

const STOP = new Set(
  "i im i'm want wanna to make cook cooking the a an some today tonight recipe recipes for me please how with on budget cheap cheapest ingredient ingredients near find where can get my and of in at like would love something dish meal food dinner lunch breakfast easy simple quick it this that do you have show give let lets let's".split(" "),
);
const tokens = (s: string) => singularize(s).split(" ").filter((t) => t.length > 1 && !STOP.has(t));

/** Find the recipe a spoken request names (longest alias inside the request wins). */
function aliasMatch(query: string): Recipe | null {
  const q = norm(query);
  const qs = ` ${singularize(query)} `;
  let best: { r: Recipe; score: number } | null = null;
  for (const r of RECIPES) {
    for (const alias of [r.name, ...r.aliases, r.id.replace(/_/g, " ")]) {
      const a = norm(alias);
      if (a.trim().length < 4) continue;
      const as = ` ${singularize(alias)} `;
      if (q.includes(a) || qs.includes(as)) {
        // Prefer hand-written recipes, then longer (more specific) names.
        const score = a.length + (alias === r.name ? 1 : 0) + (r.origin === "curated" ? 3 : 0);
        if (!best || score > best.score) best = { r, score };
      }
    }
  }
  return best?.r ?? null;
}

export interface RecipeHit {
  recipe: Recipe;
  score: number;
  /** Every word of the request appears in the recipe's name. */
  allInName: boolean;
  /** The request's most distinctive word (e.g. "biryani" in "chicken biryani") is in the name. */
  keyInName: boolean;
  /** Words of the request that are not in the recipe's name. */
  missing: string[];
}

// How rare each name word is across the library: "chicken" is everywhere, "biryani" isn't.
let idfCache: { n: number; df: Map<string, number> } | null = null;
function idf(t: string) {
  if (!idfCache || idfCache.n !== RECIPES.length) {
    const df = new Map<string, number>();
    for (const r of RECIPES) for (const w of new Set(tokens(`${r.name} ${r.nativeName ?? ""} ${r.aliases.join(" ")}`))) df.set(w, (df.get(w) ?? 0) + 1);
    idfCache = { n: RECIPES.length, df };
  }
  const d = idfCache.df.get(t) ?? 0;
  return Math.log((idfCache.n + 1) / (d + 0.5));
}

const SWEET = /\b(cake|pie|tart|cookie|biscuit|brownie|pudding|dessert|sweet|ice cream|crumble|cheesecake|muffin|donut|doughnut|pancake|waffle|crepe|croissant|pastry|fudge|candy|chocolate|custard|trifle|flan|mousse|souffle|baklava|halwa|kheer|mochi|tiramisu|scone|jam|sundae|treat)/i;

/** A dessert can only stand in for a request that's sweet too ("butter chicken" ≠ bread & butter pudding). */
export function sweetMismatch(query: string, r: Recipe) {
  return /dessert/i.test(r.category ?? "") && !SWEET.test(query);
}

const PROTEIN = /\b(chicken|beef|pork|lamb|mutton|goat|fish|salmon|cod|tuna|shrimp|prawn|seafood|tofu|paneer|turkey|duck|egg|eggs|sausage|bacon|ham|steak|meat)\b/i;

/** If the request names a protein, a suggested dish should contain some protein too. */
export function proteinOk(query: string, r: Recipe) {
  if (!PROTEIN.test(query)) return true;
  const askedEgg = /\begg/i.test(query);
  return PROTEIN.test(r.name) || r.ingredients.some((i) => (askedEgg || !/egg/.test(i.id)) && INGREDIENTS.find((x) => x.id === i.id)?.category === "protein");
}

/**
 * Is this a fair stand-in? Only the protein may differ ("chicken biryani" →
 * Lamb Biryani), and the stand-in must name a protein itself. Anything else
 * ("butter chicken" → butter buns) is not "close".
 */
export function closeEnough(h: RecipeHit) {
  if (!h.keyInName) return false;
  if (!h.missing.length) return true;
  return h.missing.every((t) => PROTEIN.test(t)) && PROTEIN.test(h.recipe.name);
}

/** Ranked recipe search by name (rare words count most), cuisine, category and ingredients. */
export function searchRecipes(query: string, opts: { limit?: number; cuisine?: string } = {}): RecipeHit[] {
  const qt = [...new Set(tokens(query))];
  const cuisineQ = opts.cuisine ? singularize(opts.cuisine) : "";
  if (!qt.length && !cuisineQ) return [];
  const weights = qt.map(idf);
  const totalW = weights.reduce((x, y) => x + y, 0) || 1;
  const keyToken = qt[weights.indexOf(Math.max(...weights))];
  const hits: RecipeHit[] = [];
  for (const r of RECIPES) {
    const cui = singularize(r.cuisine);
    if (cuisineQ && !cui.includes(cuisineQ) && !cuisineQ.includes(cui)) continue;
    const nameSet = new Set(tokens(r.name + " " + (r.nativeName ?? "") + " " + r.aliases.join(" ")));
    const meta = new Set(tokens(`${r.cuisine} ${r.category ?? ""} ${r.tags.join(" ")}`));
    const ingr = new Set(r.ingredients.flatMap((i) => tokens(i.id.replace(/^x_/, "").replace(/_/g, " "))));
    let nameW = 0;
    let otherW = 0;
    let nameHits = 0;
    const missing: string[] = [];
    qt.forEach((t, i) => {
      if (!nameSet.has(t)) missing.push(t);
      if (nameSet.has(t)) {
        nameW += weights[i];
        nameHits++;
      } else if (meta.has(t)) otherW += weights[i] * 0.6;
      else if (ingr.has(t)) otherW += weights[i] * 0.35;
    });
    if (!nameW && !otherW && !cuisineQ) continue;
    if (sweetMismatch(query, r)) continue;
    const nameCoverage = nameHits / Math.max(1, new Set(tokens(r.name)).size);
    const score = (nameW / totalW) * 0.65 + (otherW / totalW) * 0.15 + nameCoverage * 0.2 + (r.origin === "curated" ? 0.03 : 0) + (cuisineQ ? 0.1 : 0);
    hits.push({ recipe: r, score, allInName: nameHits === qt.length, keyInName: !!keyToken && nameSet.has(keyToken), missing });
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, opts.limit ?? 8);
}

/** Resolve a request to one recipe: exact name first, then a fuzzy match that contains every word asked for. */
export function resolveRecipe(query: string): Recipe | null {
  const exact = aliasMatch(query);
  if (exact) return exact;
  const best = searchRecipes(query, { limit: 1 })[0];
  return best && best.allInName && best.score >= 0.6 ? best.recipe : null;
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
