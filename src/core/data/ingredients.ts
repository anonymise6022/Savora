import type { Ingredient } from "../types";

/**
 * Demo ingredient catalog. basePrice is a realistic Toronto-area shelf price
 * (CAD, late 2026) used only to seed SIMULATED per-store prices.
 */
export const INGREDIENTS: Ingredient[] = [
  { id: "canned_tomatoes", name: "Canned diced tomatoes", pack: { label: "796 mL can", size: 796, unit: "ml" }, category: "pantry", basePrice: 2.49, alternatives: ["passata", "fresh_tomatoes"], aliases: ["canned tomato", "diced tomatoes", "tinned tomatoes", "tomatoes", "tomato"], emoji: "🥫" },
  { id: "fresh_tomatoes", name: "Roma tomatoes", pack: { label: "1 lb (≈5)", size: 5, unit: "each" }, category: "produce", basePrice: 2.99, alternatives: ["canned_tomatoes"], aliases: ["fresh tomato", "roma tomato", "roma tomatoes"], emoji: "🍅" },
  { id: "passata", name: "Tomato passata", pack: { label: "680 mL jar", size: 680, unit: "ml" }, category: "pantry", basePrice: 2.29, alternatives: ["canned_tomatoes"], aliases: ["tomato puree", "strained tomatoes", "tomato sauce"], emoji: "🫙" },
  { id: "onion", name: "Yellow onions", pack: { label: "3 lb bag (≈7)", size: 7, unit: "each" }, category: "produce", basePrice: 3.49, alternatives: ["shallot"], aliases: ["onions", "yellow onion", "white onion"], emoji: "🧅" },
  { id: "shallot", name: "Shallots", pack: { label: "8 oz bag (≈5)", size: 5, unit: "each" }, category: "produce", basePrice: 3.29, aliases: ["shallots"], emoji: "🧅" },
  { id: "garlic", name: "Garlic", pack: { label: "3-bulb pack", size: 30, unit: "each" }, category: "produce", basePrice: 1.29, alternatives: ["garlic_powder"], aliases: ["garlic cloves", "clove", "cloves"], emoji: "🧄" },
  { id: "garlic_powder", name: "Garlic powder", pack: { label: "90 g jar", size: 90, unit: "g" }, category: "spice", basePrice: 2.49, aliases: [], emoji: "🧂" },
  { id: "veg_broth", name: "Vegetable broth", pack: { label: "900 mL carton", size: 900, unit: "ml" }, category: "pantry", basePrice: 2.99, alternatives: ["bouillon"], aliases: ["broth", "stock", "vegetable stock", "veggie broth"], emoji: "🥣" },
  { id: "bouillon", name: "Vegetable bouillon cubes", pack: { label: "8 cubes (= 4 L)", size: 4000, unit: "ml" }, category: "pantry", basePrice: 1.99, aliases: ["bouillon", "stock cubes", "oxo"], emoji: "🧊" },
  { id: "butter", name: "Salted butter", pack: { label: "454 g", size: 454, unit: "g" }, category: "dairy", basePrice: 6.49, alternatives: ["margarine"], aliases: ["butter"], emoji: "🧈" },
  { id: "margarine", name: "Margarine", pack: { label: "850 g tub", size: 850, unit: "g" }, category: "dairy", basePrice: 4.49, aliases: [], emoji: "🧈" },
  { id: "olive_oil", name: "Olive oil", pack: { label: "500 mL", size: 500, unit: "ml" }, category: "pantry", basePrice: 8.99, alternatives: ["canola_oil"], aliases: ["oil", "extra virgin olive oil", "evoo"], emoji: "🫒" },
  { id: "canola_oil", name: "Canola oil", pack: { label: "946 mL", size: 946, unit: "ml" }, category: "pantry", basePrice: 3.99, aliases: ["vegetable oil", "cooking oil"], emoji: "🛢️" },
  { id: "heavy_cream", name: "Whipping cream 35%", pack: { label: "473 mL", size: 473, unit: "ml" }, category: "dairy", basePrice: 4.79, alternatives: ["milk"], aliases: ["cream", "heavy cream", "whipping cream"], emoji: "🥛" },
  { id: "milk", name: "Milk 2%", pack: { label: "1 L", size: 1000, unit: "ml" }, category: "dairy", basePrice: 2.79, aliases: ["milk"], emoji: "🥛" },
  { id: "bread", name: "Sliced white bread", pack: { label: "675 g loaf (≈20 slices)", size: 20, unit: "each" }, category: "bakery", basePrice: 2.99, aliases: ["bread", "loaf", "toast"], emoji: "🍞" },
  { id: "cheddar", name: "Cheddar cheese", pack: { label: "400 g block", size: 400, unit: "g" }, category: "dairy", basePrice: 6.99, alternatives: ["cheese_slices"], aliases: ["cheese", "cheddar"], emoji: "🧀" },
  { id: "cheese_slices", name: "Processed cheese slices", pack: { label: "24 slices (500 g)", size: 500, unit: "g" }, category: "dairy", basePrice: 4.99, aliases: ["cheese slices", "kraft singles", "singles"], emoji: "🧀" },
  { id: "spaghetti", name: "Spaghetti", pack: { label: "900 g box", size: 900, unit: "g" }, category: "pantry", basePrice: 2.49, aliases: ["pasta", "noodles", "spaghetti"], emoji: "🍝" },
  { id: "parmesan", name: "Grated parmesan", pack: { label: "250 g", size: 250, unit: "g" }, category: "dairy", basePrice: 5.99, alternatives: ["cheddar"], aliases: ["parmesan", "parm", "parmigiano"], emoji: "🧀" },
  { id: "basil", name: "Fresh basil", pack: { label: "21 g clamshell", size: 21, unit: "g" }, category: "produce", basePrice: 2.99, alternatives: ["dried_basil"], aliases: ["basil"], emoji: "🌿" },
  { id: "dried_basil", name: "Dried basil", pack: { label: "12 g jar", size: 12, unit: "g" }, category: "spice", basePrice: 1.99, aliases: ["dried basil"], emoji: "🌿" },
  { id: "rice", name: "Long grain white rice", pack: { label: "2 kg bag", size: 2000, unit: "g" }, category: "pantry", basePrice: 4.99, aliases: ["rice", "white rice"], emoji: "🍚" },
  { id: "eggs", name: "Large eggs", pack: { label: "dozen", size: 12, unit: "each" }, category: "protein", basePrice: 4.29, aliases: ["egg", "eggs"], emoji: "🥚" },
  { id: "frozen_veg", name: "Frozen mixed vegetables", pack: { label: "750 g bag", size: 750, unit: "g" }, category: "frozen", basePrice: 2.99, aliases: ["frozen vegetables", "mixed vegetables", "peas and carrots", "veggies"], emoji: "🥦" },
  { id: "soy_sauce", name: "Soy sauce", pack: { label: "500 mL", size: 500, unit: "ml" }, category: "pantry", basePrice: 3.49, aliases: ["soy", "soya sauce"], emoji: "🍶" },
  { id: "green_onion", name: "Green onions", pack: { label: "bunch", size: 6, unit: "each" }, category: "produce", basePrice: 0.99, aliases: ["scallions", "spring onions", "green onion"], emoji: "🌱" },
  { id: "chickpeas", name: "Chickpeas", pack: { label: "540 mL can", size: 540, unit: "ml" }, category: "pantry", basePrice: 1.49, aliases: ["garbanzo", "chickpea", "garbanzo beans"], emoji: "🫘" },
  { id: "coconut_milk", name: "Coconut milk", pack: { label: "400 mL can", size: 400, unit: "ml" }, category: "pantry", basePrice: 2.29, alternatives: ["milk"], aliases: ["coconut milk", "coconut"], emoji: "🥥" },
  { id: "curry_powder", name: "Curry powder", pack: { label: "45 g jar", size: 45, unit: "g" }, category: "spice", basePrice: 2.99, aliases: ["curry", "curry powder"], emoji: "🌶️" },
  { id: "red_lentils", name: "Red lentils", pack: { label: "900 g bag", size: 900, unit: "g" }, category: "pantry", basePrice: 3.99, aliases: ["lentils", "lentil", "red lentil"], emoji: "🫘" },
  { id: "carrots", name: "Carrots", pack: { label: "2 lb bag (≈10)", size: 10, unit: "each" }, category: "produce", basePrice: 1.99, aliases: ["carrot"], emoji: "🥕" },
  { id: "spinach", name: "Baby spinach", pack: { label: "142 g clamshell", size: 142, unit: "g" }, category: "produce", basePrice: 3.49, alternatives: ["frozen_veg"], aliases: ["spinach", "greens"], emoji: "🥬" },
  { id: "black_beans", name: "Black beans", pack: { label: "540 mL can", size: 540, unit: "ml" }, category: "pantry", basePrice: 1.49, aliases: ["beans", "black bean"], emoji: "🫘" },
  { id: "tortillas", name: "Flour tortillas", pack: { label: "10 × 10\"", size: 10, unit: "each" }, category: "bakery", basePrice: 3.99, aliases: ["tortilla", "wraps", "wrap"], emoji: "🫓" },
  { id: "salsa", name: "Medium salsa", pack: { label: "650 mL jar", size: 650, unit: "ml" }, category: "pantry", basePrice: 3.99, alternatives: ["canned_tomatoes"], aliases: ["salsa"], emoji: "🌶️" },
  { id: "salt_pepper", name: "Salt & pepper set", pack: { label: "shaker set", size: 100, unit: "g" }, category: "spice", basePrice: 2.49, aliases: ["salt", "pepper", "salt and pepper"], emoji: "🧂" },
  { id: "sugar", name: "White sugar", pack: { label: "2 kg", size: 2000, unit: "g" }, category: "pantry", basePrice: 3.49, aliases: ["sugar"], emoji: "🍬" },
];

export const INGREDIENT_BY_ID: Record<string, Ingredient> = Object.fromEntries(
  INGREDIENTS.map((i) => [i.id, i]),
);

export function getIngredient(id: string): Ingredient {
  const ing = INGREDIENT_BY_ID[id];
  if (!ing) throw new Error(`Unknown ingredient ${id}`);
  return ing;
}
