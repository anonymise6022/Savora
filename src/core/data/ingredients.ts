import type { Ingredient } from "../types";

/**
 * Ingredient catalog. Where Statistics Canada publishes an Ontario average
 * retail price for the product, `statcan` links to it (pack price = value ×
 * factor); `basePrice` is only the fallback reference estimate.
 * `niche` marks specialty items usually found (and cheapest) at Asian, South
 * Asian, Middle Eastern, … grocers.
 */
export const INGREDIENTS: Ingredient[] = [
  // --- Tomatoes & produce ---
  { id: "canned_tomatoes", name: "Canned diced tomatoes", pack: { label: "796 mL can", size: 796, unit: "ml" }, category: "pantry", basePrice: 2.49, statcan: { product: "Canned tomatoes, 796 millilitres", factor: 1 }, alternatives: ["passata", "fresh_tomatoes"], aliases: ["canned tomato", "diced tomatoes", "tinned tomatoes", "tomatoes", "tomato"], emoji: "🥫" },
  { id: "fresh_tomatoes", name: "Fresh tomatoes", pack: { label: "1 lb (≈4)", size: 4, unit: "each" }, category: "produce", basePrice: 2.99, statcan: { product: "Tomatoes, per kilogram", factor: 0.454 }, alternatives: ["canned_tomatoes"], aliases: ["fresh tomato", "roma tomato", "roma tomatoes", "vine tomatoes"], emoji: "🍅" },
  { id: "passata", name: "Tomato passata", pack: { label: "680 mL jar", size: 680, unit: "ml" }, category: "pantry", basePrice: 2.29, alternatives: ["canned_tomatoes"], aliases: ["tomato puree", "strained tomatoes", "tomato sauce"], emoji: "🫙" },
  { id: "onion", name: "Yellow onions", pack: { label: "3 lb bag (≈7)", size: 7, unit: "each" }, category: "produce", basePrice: 3.49, statcan: { product: "Onions, 1.36 kilograms", factor: 1 }, alternatives: ["shallot"], aliases: ["onions", "yellow onion", "white onion"], emoji: "🧅" },
  { id: "shallot", name: "Shallots", pack: { label: "8 oz bag (≈5)", size: 5, unit: "each" }, category: "produce", basePrice: 3.29, aliases: ["shallots"], emoji: "🧅" },
  { id: "garlic", name: "Garlic", pack: { label: "3-bulb pack", size: 30, unit: "each" }, category: "produce", basePrice: 1.29, alternatives: ["garlic_powder"], aliases: ["garlic cloves", "clove", "cloves"], emoji: "🧄" },
  { id: "ginger", name: "Fresh ginger", pack: { label: "≈200 g knob", size: 200, unit: "g" }, category: "produce", basePrice: 1.49, aliases: ["ginger root", "ginger"], emoji: "🫚" },
  { id: "carrots", name: "Carrots", pack: { label: "3 lb bag (≈14)", size: 14, unit: "each" }, category: "produce", basePrice: 2.99, statcan: { product: "Carrots, 1.36 kilograms", factor: 1 }, aliases: ["carrot"], emoji: "🥕" },
  { id: "spinach", name: "Baby spinach", pack: { label: "142 g clamshell", size: 142, unit: "g" }, category: "produce", basePrice: 3.49, statcan: { product: "Salad greens, 142 grams", factor: 1 }, alternatives: ["frozen_spinach"], aliases: ["spinach", "greens"], emoji: "🥬" },
  { id: "green_onion", name: "Green onions", pack: { label: "bunch", size: 6, unit: "each" }, category: "produce", basePrice: 0.99, aliases: ["scallions", "spring onions", "green onion"], emoji: "🌱" },
  { id: "basil", name: "Fresh basil", pack: { label: "21 g clamshell", size: 21, unit: "g" }, category: "produce", basePrice: 2.99, alternatives: ["dried_basil"], aliases: ["basil"], emoji: "🌿" },
  { id: "bok_choy", name: "Shanghai bok choy", pack: { label: "1 lb", size: 454, unit: "g" }, category: "produce", basePrice: 2.99, niche: "asian", alternatives: ["spinach"], aliases: ["bok choy", "pak choi", "baby bok choy", "青菜"], emoji: "🥬" },
  { id: "potatoes", name: "Potatoes", pack: { label: "10 lb bag", size: 4540, unit: "g" }, category: "produce", basePrice: 4.49, statcan: { product: "Potatoes, 4.54 kilograms", factor: 1 }, aliases: ["potato", "aloo"], emoji: "🥔" },

  // --- Pantry ---
  { id: "veg_broth", name: "Vegetable broth", pack: { label: "900 mL carton", size: 900, unit: "ml" }, category: "pantry", basePrice: 2.99, alternatives: ["bouillon"], aliases: ["broth", "stock", "vegetable stock", "veggie broth"], emoji: "🥣" },
  { id: "bouillon", name: "Vegetable bouillon cubes", pack: { label: "8 cubes (= 4 L)", size: 4000, unit: "ml" }, category: "pantry", basePrice: 1.99, aliases: ["bouillon", "stock cubes", "oxo"], emoji: "🧊" },
  { id: "olive_oil", name: "Olive oil", pack: { label: "1 L", size: 1000, unit: "ml" }, category: "pantry", basePrice: 10.99, statcan: { product: "Olive oil, 1 litre", factor: 1 }, alternatives: ["canola_oil"], aliases: ["oil", "extra virgin olive oil", "evoo"], emoji: "🫒" },
  { id: "canola_oil", name: "Canola oil", pack: { label: "946 mL", size: 946, unit: "ml" }, category: "pantry", basePrice: 3.99, statcan: { product: "Canola oil, 3 litres", factor: 0.4 }, aliases: ["vegetable oil", "cooking oil"], emoji: "🛢️" },
  { id: "spaghetti", name: "Spaghetti", pack: { label: "500 g box", size: 500, unit: "g" }, category: "pantry", basePrice: 2.49, statcan: { product: "Dry or fresh pasta, 500 grams", factor: 1 }, aliases: ["pasta", "noodles", "spaghetti"], emoji: "🍝" },
  { id: "rice", name: "Long grain white rice", pack: { label: "2 kg bag", size: 2000, unit: "g" }, category: "pantry", basePrice: 4.99, statcan: { product: "White rice, 2 kilograms", factor: 1 }, alternatives: ["basmati_rice"], aliases: ["rice", "white rice", "jasmine rice"], emoji: "🍚" },
  { id: "basmati_rice", name: "Basmati rice", pack: { label: "2 kg bag", size: 2000, unit: "g" }, category: "pantry", basePrice: 8.99, niche: "south_asian", alternatives: ["rice"], aliases: ["basmati"], emoji: "🍚" },
  { id: "chickpeas", name: "Chickpeas", pack: { label: "540 mL can", size: 540, unit: "ml" }, category: "pantry", basePrice: 1.49, statcan: { product: "Canned beans and lentils, 540 millilitres", factor: 1 }, aliases: ["garbanzo", "chickpea", "garbanzo beans", "chana"], emoji: "🫘" },
  { id: "black_beans", name: "Black beans", pack: { label: "540 mL can", size: 540, unit: "ml" }, category: "pantry", basePrice: 1.49, statcan: { product: "Canned beans and lentils, 540 millilitres", factor: 1 }, aliases: ["beans", "black bean"], emoji: "🫘" },
  { id: "red_lentils", name: "Red lentils (masoor dal)", pack: { label: "900 g bag", size: 900, unit: "g" }, category: "pantry", basePrice: 3.99, statcan: { product: "Dried lentils, 900 grams", factor: 1 }, aliases: ["lentils", "lentil", "red lentil", "masoor", "dal"], emoji: "🫘" },
  { id: "coconut_milk", name: "Coconut milk", pack: { label: "400 mL can", size: 400, unit: "ml" }, category: "pantry", basePrice: 2.29, alternatives: ["milk"], aliases: ["coconut milk", "coconut"], emoji: "🥥" },
  { id: "salsa", name: "Medium salsa", pack: { label: "418 mL jar", size: 418, unit: "ml" }, category: "pantry", basePrice: 3.99, statcan: { product: "Salsa, 418 millilitres", factor: 1 }, alternatives: ["canned_tomatoes"], aliases: ["salsa"], emoji: "🌶️" },
  { id: "sugar", name: "White sugar", pack: { label: "2 kg", size: 2000, unit: "g" }, category: "pantry", basePrice: 3.49, statcan: { product: "White sugar, 2 kilograms", factor: 1 }, aliases: ["sugar"], emoji: "🍬" },
  { id: "soy_sauce", name: "Soy sauce", pack: { label: "500 mL", size: 500, unit: "ml" }, category: "pantry", basePrice: 3.49, aliases: ["soy", "soya sauce", "light soy sauce"], emoji: "🍶" },
  { id: "sesame_oil", name: "Toasted sesame oil", pack: { label: "207 mL", size: 207, unit: "ml" }, category: "pantry", basePrice: 4.29, niche: "asian", aliases: ["sesame oil"], emoji: "🫙" },
  { id: "doubanjiang", name: "Chili bean paste (doubanjiang)", pack: { label: "500 g jar", size: 500, unit: "g" }, category: "pantry", basePrice: 4.49, niche: "asian", aliases: ["doubanjiang", "toban djan", "chili bean paste", "豆瓣酱", "bean paste"], emoji: "🌶️" },
  { id: "gochujang", name: "Gochujang", pack: { label: "500 g tub", size: 500, unit: "g" }, category: "pantry", basePrice: 6.99, niche: "asian", aliases: ["gochujang", "korean chili paste", "고추장"], emoji: "🌶️" },
  { id: "kimchi", name: "Napa cabbage kimchi", pack: { label: "500 g jar", size: 500, unit: "g" }, category: "pantry", basePrice: 6.49, niche: "asian", aliases: ["kimchi", "김치"], emoji: "🥬" },
  { id: "tortillas", name: "Flour tortillas", pack: { label: "10 × 10\"", size: 10, unit: "each" }, category: "bakery", basePrice: 3.99, aliases: ["tortilla", "wraps", "wrap"], emoji: "🫓" },

  // --- Spices ---
  { id: "garlic_powder", name: "Garlic powder", pack: { label: "90 g jar", size: 90, unit: "g" }, category: "spice", basePrice: 2.49, aliases: [], emoji: "🧂" },
  { id: "dried_basil", name: "Dried basil", pack: { label: "12 g jar", size: 12, unit: "g" }, category: "spice", basePrice: 1.99, aliases: ["dried basil"], emoji: "🌿" },
  { id: "curry_powder", name: "Curry powder", pack: { label: "45 g jar", size: 45, unit: "g" }, category: "spice", basePrice: 2.99, alternatives: ["garam_masala"], aliases: ["curry", "curry powder"], emoji: "🌶️" },
  { id: "garam_masala", name: "Garam masala", pack: { label: "100 g box", size: 100, unit: "g" }, category: "spice", basePrice: 3.49, niche: "south_asian", aliases: ["garam masala", "masala"], emoji: "🌶️" },
  { id: "cumin_seeds", name: "Cumin seeds (jeera)", pack: { label: "200 g bag", size: 200, unit: "g" }, category: "spice", basePrice: 3.49, niche: "south_asian", aliases: ["cumin", "jeera", "cumin seed"], emoji: "🌰" },
  { id: "turmeric", name: "Turmeric powder (haldi)", pack: { label: "200 g bag", size: 200, unit: "g" }, category: "spice", basePrice: 2.99, niche: "south_asian", aliases: ["turmeric", "haldi"], emoji: "🟡" },
  { id: "salt_pepper", name: "Salt & pepper set", pack: { label: "shaker set", size: 100, unit: "g" }, category: "spice", basePrice: 2.49, aliases: ["salt", "pepper", "salt and pepper"], emoji: "🧂" },

  // --- Dairy & eggs ---
  { id: "butter", name: "Salted butter", pack: { label: "454 g", size: 454, unit: "g" }, category: "dairy", basePrice: 6.49, statcan: { product: "Butter, 454 grams", factor: 1 }, alternatives: ["margarine"], aliases: ["butter"], emoji: "🧈" },
  { id: "margarine", name: "Margarine", pack: { label: "907 g tub", size: 907, unit: "g" }, category: "dairy", basePrice: 4.49, statcan: { product: "Margarine, 907 grams", factor: 1 }, aliases: [], emoji: "🧈" },
  { id: "ghee", name: "Pure ghee", pack: { label: "400 g jar", size: 400, unit: "g" }, category: "dairy", basePrice: 8.99, niche: "south_asian", alternatives: ["butter"], aliases: ["ghee", "clarified butter"], emoji: "🫙" },
  { id: "heavy_cream", name: "Whipping cream 35%", pack: { label: "473 mL", size: 473, unit: "ml" }, category: "dairy", basePrice: 4.79, alternatives: ["milk"], aliases: ["cream", "heavy cream", "whipping cream"], emoji: "🥛" },
  { id: "milk", name: "Milk 2%", pack: { label: "1 L", size: 1000, unit: "ml" }, category: "dairy", basePrice: 2.79, statcan: { product: "Milk, 1 litre", factor: 1 }, aliases: ["milk"], emoji: "🥛" },
  { id: "yogurt", name: "Plain yogurt", pack: { label: "500 g", size: 500, unit: "g" }, category: "dairy", basePrice: 3.49, statcan: { product: "Yogurt, 500 grams", factor: 1 }, aliases: ["yogurt", "yoghurt", "dahi", "curd"], emoji: "🥣" },
  { id: "cheddar", name: "Cheddar cheese", pack: { label: "500 g block", size: 500, unit: "g" }, category: "dairy", basePrice: 6.99, statcan: { product: "Block cheese, 500 grams", factor: 1 }, alternatives: ["cheese_slices"], aliases: ["cheese", "cheddar"], emoji: "🧀" },
  { id: "cheese_slices", name: "Processed cheese slices", pack: { label: "24 slices (500 g)", size: 500, unit: "g" }, category: "dairy", basePrice: 4.99, aliases: ["cheese slices", "kraft singles", "singles"], emoji: "🧀" },
  { id: "parmesan", name: "Grated parmesan", pack: { label: "250 g", size: 250, unit: "g" }, category: "dairy", basePrice: 5.99, alternatives: ["cheddar"], aliases: ["parmesan", "parm", "parmigiano"], emoji: "🧀" },
  { id: "eggs", name: "Large eggs", pack: { label: "dozen", size: 12, unit: "each" }, category: "protein", basePrice: 4.29, statcan: { product: "Eggs, 1 dozen", factor: 1 }, aliases: ["egg", "eggs"], emoji: "🥚" },

  // --- Protein ---
  { id: "tofu", name: "Medium-firm tofu", pack: { label: "350 g", size: 350, unit: "g" }, category: "protein", basePrice: 2.79, statcan: { product: "Tofu, 350 grams", factor: 1 }, aliases: ["tofu", "bean curd", "豆腐"], emoji: "🧊" },
  { id: "ground_pork", name: "Lean ground pork", pack: { label: "≈450 g", size: 450, unit: "g" }, category: "protein", basePrice: 4.99, alternatives: ["ground_beef"], aliases: ["ground pork", "minced pork", "pork mince"], emoji: "🥩" },
  { id: "ground_beef", name: "Lean ground beef", pack: { label: "≈450 g", size: 450, unit: "g" }, category: "protein", basePrice: 7.99, statcan: { product: "Ground beef, per kilogram", factor: 0.45 }, aliases: ["ground beef", "minced beef", "beef mince"], emoji: "🥩" },
  { id: "chicken_thighs", name: "Chicken thighs", pack: { label: "≈1 kg", size: 1000, unit: "g" }, category: "protein", basePrice: 12.99, statcan: { product: "Chicken thigh, per kilogram", factor: 1 }, alternatives: ["chicken_drumsticks"], aliases: ["chicken", "chicken thigh", "thighs"], emoji: "🍗" },
  { id: "chicken_drumsticks", name: "Chicken drumsticks", pack: { label: "≈1 kg", size: 1000, unit: "g" }, category: "protein", basePrice: 7.99, statcan: { product: "Chicken drumsticks, per kilogram", factor: 1 }, aliases: ["drumsticks"], emoji: "🍗" },

  // --- Bakery & frozen ---
  { id: "bread", name: "Sliced white bread", pack: { label: "675 g loaf (≈20 slices)", size: 20, unit: "each" }, category: "bakery", basePrice: 2.99, statcan: { product: "White bread, 675 grams", factor: 1 }, aliases: ["bread", "loaf", "toast"], emoji: "🍞" },
  { id: "pita", name: "Pita bread", pack: { label: "500 g (≈6)", size: 6, unit: "each" }, category: "bakery", basePrice: 3.29, statcan: { product: "Flatbread and pita, 500 grams", factor: 1 }, aliases: ["pita", "flatbread", "naan"], emoji: "🫓" },
  { id: "frozen_veg", name: "Frozen mixed vegetables", pack: { label: "750 g bag", size: 750, unit: "g" }, category: "frozen", basePrice: 2.99, statcan: { product: "Frozen mixed vegetables, 750 grams", factor: 1 }, aliases: ["frozen vegetables", "mixed vegetables", "peas and carrots", "veggies"], emoji: "🥦" },
  { id: "frozen_spinach", name: "Frozen spinach", pack: { label: "300 g", size: 300, unit: "g" }, category: "frozen", basePrice: 2.29, statcan: { product: "Frozen spinach, 300 grams", factor: 1 }, aliases: ["frozen spinach"], emoji: "🥬" },
];

export const INGREDIENT_BY_ID: Record<string, Ingredient> = Object.fromEntries(INGREDIENTS.map((i) => [i.id, i]));

/** Hand-curated catalog (before auto-created ingredients are added). */
export const CURATED_INGREDIENT_IDS = new Set(INGREDIENTS.map((i) => i.id));

export function registerIngredients(list: Ingredient[]) {
  for (const ing of list) {
    if (INGREDIENT_BY_ID[ing.id]) continue;
    INGREDIENTS.push(ing);
    INGREDIENT_BY_ID[ing.id] = ing;
  }
}

export function getIngredient(id: string): Ingredient {
  const ing = INGREDIENT_BY_ID[id];
  if (!ing) throw new Error(`Unknown ingredient ${id}`);
  return ing;
}
