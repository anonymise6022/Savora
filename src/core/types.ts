export type LatLng = { lat: number; lng: number };

export type Priority = "price" | "distance" | "balanced";
export const RADIUS_OPTIONS = [1, 3, 5, 10] as const;
export type RadiusKm = (typeof RADIUS_OPTIONS)[number];

export type Unit = "g" | "ml" | "each";

export interface Ingredient {
  id: string;
  name: string;
  /** What you actually buy on the shelf. */
  pack: { label: string; size: number; unit: Unit };
  category: "produce" | "dairy" | "pantry" | "bakery" | "protein" | "frozen" | "spice";
  /** Reference shelf price (CAD) used to seed simulated store prices. */
  basePrice: number;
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
}

export interface Store {
  id: string;
  chain: string;
  name: string;
  address: string;
  location: LatLng;
  /** Overall price index (1 = market average). Used to seed simulated prices. */
  priceIndex: number;
  color: string;
  hours: string;
}

export interface StorePrice {
  storeId: string;
  ingredientId: string;
  price: number;
  onSale?: boolean;
}

/** Abstraction so a live retailer API can replace the simulated catalog later. */
export interface PriceSource {
  id: string;
  label: string;
  isSimulated: boolean;
  getPrice(storeId: string, ingredientId: string): StorePrice | null;
}
