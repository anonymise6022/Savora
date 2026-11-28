export type LatLng = { lat: number; lng: number };

export type Priority = "price" | "distance" | "balanced" | "quality" | "one_stop" | "authentic";
export const RADIUS_OPTIONS = [1, 3, 5, 10, 25, 50] as const;
export type RadiusKm = (typeof RADIUS_OPTIONS)[number];

export type Unit = "g" | "ml" | "each";

/**
 * What kind of shop a store is. Drives which items it carries and how its
 * prices compare with the provincial average.
 */
export type StoreKind =
  | "discount"
  | "supermarket"
  | "premium"
  | "wholesale"
  | "asian"
  | "south_asian"
  | "middle_eastern"
  | "caribbean_african"
  | "latin"
  | "european"
  | "produce"
  | "butcher"
  | "seafood"
  | "bulk_health";

/** Specialty groups an ingredient is "best found" at. */
export type Niche = "asian" | "south_asian" | "middle_eastern" | "caribbean_african" | "latin" | "european";

export interface Ingredient {
  id: string;
  name: string;
  /** What you actually buy on the shelf. */
  pack: { label: string; size: number; unit: Unit };
  category: "produce" | "dairy" | "pantry" | "bakery" | "protein" | "frozen" | "spice";
  /** Fallback reference price (CAD) when no official statistic covers the item. */
  basePrice: number;
  /**
   * Official Ontario average from Statistics Canada (Table 18-10-0245-01):
   * pack price = product value × factor.
   */
  statcan?: { product: string; factor: number };
  /** Specialty item usually cheapest/most available at these stores. */
  niche?: Niche;
  /** Created automatically from a recipe's ingredient name (price is a category estimate unless `statcan` is set). */
  auto?: boolean;
  /** Cheaper or dietary substitutes, best first. */
  alternatives?: string[];
  aliases?: string[];
  emoji: string;
}

export interface RecipeIngredient {
  id: string;
  /** Amount used by the recipe at its default servings, in the ingredient's pack unit. */
  amount: number;
  /** Human display of the amount, e.g. "2 cans". */
  display: string;
  optional?: boolean;
}

export interface Recipe {
  id: string;
  name: string;
  /** Native name, e.g. 番茄炒蛋. */
  nativeName?: string;
  cuisine: string;
  aliases: string[];
  description: string;
  servings: number;
  prepMinutes: number;
  cookMinutes: number;
  difficulty: "Beginner" | "Easy" | "Intermediate";
  tags: string[];
  ingredients: RecipeIngredient[];
  steps: { title: string; detail: string; minutes?: number }[];
  tips?: string[];
  /** Staples we assume you already have (not priced). */
  pantry?: string[];
  hue: number; // accent for cards
  /** Where the recipe comes from. */
  origin?: "curated" | "mealdb" | "custom";
  category?: string;
  image?: string;
  sourceUrl?: string;
  videoUrl?: string;
}

export interface Store {
  id: string;
  chain: string;
  name: string;
  address: string;
  location: LatLng;
  kind: StoreKind;
  /** e.g. ["Chinese"], ["Korean"], ["Indian", "Halal"]. */
  cuisines?: string[];
  color: string;
  hours: string;
  source: "osm" | "overture" | "demo";
  /** OpenStreetMap object, e.g. "node/123". */
  osmRef?: string;
}

export interface StorePrice {
  storeId: string;
  ingredientId: string;
  price: number;
  onSale?: boolean;
}

/** Abstraction so a live retailer feed can replace the estimate model later. */
export interface PriceSource {
  id: string;
  label: string;
  isSimulated: boolean;
  getPrice(storeId: string, ingredientId: string): StorePrice | null;
}
