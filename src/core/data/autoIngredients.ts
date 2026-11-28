/**
 * Turns free-text ingredients ("2 large Aubergines", "1 tbs Fish Sauce") from any
 * recipe — TheMealDB or one VoiceOS writes — into priceable Merket ingredients.
 *
 *  1. Known item in the curated catalog → use it.
 *  2. Otherwise create an "auto" ingredient: category + shelf pack by keyword,
 *     linked to a Statistics Canada Ontario average when one fits, else a
 *     category reference price. Specialty items get a `niche` so they're
 *     priced/stocked like they are at Asian, South Asian, … grocers.
 */
import type { Ingredient, Niche, Recipe, RecipeIngredient, Unit } from "../types";
import { INGREDIENTS, INGREDIENT_BY_ID, CURATED_INGREDIENT_IDS, registerIngredients } from "./ingredients";

type Cat = Ingredient["category"];

export const PANTRY_STAPLES = /^(salt|sea salt|kosher salt|pepper|black pepper|ground black pepper|white pepper|salt and pepper|salt & pepper|water|hot water|cold water|boiling water|warm water|ice|ice cubes)$/i;

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
const singular = (w: string) => (w.endsWith("oes") ? w.slice(0, -2) : w.endsWith("ies") ? w.slice(0, -3) + "y" : w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w);
const key = (s: string) => norm(s).split(" ").map(singular).join(" ");
export const slug = (s: string) => key(s).replace(/ /g, "_").slice(0, 48);

// Ingredient names whose obvious catalog match would be wrong.
const OVERRIDES: Record<string, string> = {
  tomato: "fresh_tomatoes",
  "plum tomato": "fresh_tomatoes",
  "chopped tomato": "canned_tomatoes",
  "tinned tomato": "canned_tomatoes",
  "can tomato": "canned_tomatoes",
  "diced tomato": "canned_tomatoes",
  "vegetable stock": "veg_broth",
  "vegetable stock cube": "bouillon",
  "chicken stock cube": "bouillon",
  "stock cube": "bouillon",
  "red onion": "onion",
  "white onion": "onion",
  "brown onion": "onion",
  "spring onion": "green_onion",
  scallion: "green_onion",
  "garlic clove": "garlic",
  "minced garlic": "garlic",
  "vegetable oil": "canola_oil",
  oil: "canola_oil",
  "sunflower oil": "canola_oil",
  "extra virgin olive oil": "olive_oil",
  "plain flour": "x_flour",
  "all purpose flour": "x_flour",
  "egg white": "eggs",
  "egg yolk": "eggs",
  "free range egg": "eggs",
  "cheddar cheese": "cheddar",
  "parmesan cheese": "parmesan",
  "double cream": "heavy_cream",
  "heavy cream": "heavy_cream",
  "single cream": "heavy_cream",
  "unsalted butter": "butter",
  "greek yogurt": "yogurt",
  "natural yogurt": "yogurt",
  "long grain rice": "rice",
  "jasmine rice": "rice",
  "white rice": "rice",
  "basmati rice": "basmati_rice",
  "minced beef": "ground_beef",
  "beef mince": "ground_beef",
  "ground beef": "ground_beef",
  "minced pork": "ground_pork",
  "pork mince": "ground_pork",
  "chicken thigh": "chicken_thighs",
  "chicken leg": "chicken_drumsticks",
  "chicken drumstick": "chicken_drumsticks",
  "kidney bean": "x_kidney_beans",
  chickpea: "chickpeas",
  "frozen pea": "x_frozen_peas",
  pea: "x_frozen_peas",
  "caster sugar": "sugar",
  "granulated sugar": "sugar",
  "white sugar": "sugar",
};

/** Statistics Canada Ontario products for auto ingredients: [pattern, product, factor, pack label, size, unit]. */
const STATCAN: [RegExp, string, number, string, number, Unit][] = [
  [/chicken breast/, "Chicken breasts, per kilogram", 0.6, "≈600 g pack", 600, "g"],
  [/^chicken( wing)?$|whole chicken/, "Whole chicken, per kilogram", 1.6, "whole chicken ≈1.6 kg", 1600, "g"],
  [/beef (brisket|chuck|shin|stewing|stew)|stewing beef|braising steak/, "Beef stewing cuts, per kilogram", 0.7, "≈700 g pack", 700, "g"],
  [/sirloin|steak|beef fillet|rump/, "Beef top sirloin cuts, per kilogram", 0.5, "≈500 g", 500, "g"],
  [/^beef$|beef rib/, "Beef rib cuts, per kilogram", 0.7, "≈700 g", 700, "g"],
  [/pork (shoulder|butt)/, "Pork shoulder cuts, per kilogram", 0.9, "≈900 g", 900, "g"],
  [/pork (rib|belly)/, "Pork rib cuts, per kilogram", 0.8, "≈800 g", 800, "g"],
  [/^pork$|pork (loin|chop|tenderloin)/, "Pork loin cuts, per kilogram", 0.6, "≈600 g", 600, "g"],
  [/bacon|pancetta/, "Bacon, 500 grams", 1, "500 g pack", 500, "g"],
  [/sausage|hot dog|wiener|frankfurter/, "Wieners, 400 grams", 1.1, "≈450 g pack", 450, "g"],
  [/^salmon|salmon fillet/, "Salmon, per kilogram", 0.45, "≈450 g", 450, "g"],
  [/prawn|shrimp/, "Shrimp, 300 grams", 1, "300 g bag", 300, "g"],
  [/tuna/, "Canned tuna, 170 grams", 1, "170 g can", 170, "g"],
  [/^potato|baby potato|new potato|maris piper|king edward/, "Potatoes, 4.54 kilograms", 1, "10 lb bag", 4540, "g"],
  [/sweet potato/, "Sweet potatoes, per kilogram", 1, "≈1 kg", 1000, "g"],
  [/^carrot/, "Carrots, 1.36 kilograms", 1, "3 lb bag (≈14)", 14, "each"],
  [/^cabbage|savoy cabbage|red cabbage/, "Cabbage, per kilogram", 1.2, "1 head", 1, "each"],
  [/^celery/, "Celery, unit", 1, "1 bunch", 1, "each"],
  [/cucumber/, "Cucumber, unit", 1, "1 cucumber", 1, "each"],
  [/mushroom/, "Mushrooms, 227 grams", 1, "227 g", 227, "g"],
  [/iceberg|lettuce/, "Iceberg lettuce, unit", 1, "1 head", 1, "each"],
  [/romaine/, "Romaine lettuce, unit", 1, "1 head", 1, "each"],
  [/broccoli/, "Broccoli, unit", 1, "1 head", 1, "each"],
  [/(bell |red |green |yellow )?pepper$|capsicum/, "Peppers, per kilogram", 0.5, "≈2 peppers", 2, "each"],
  [/squash|pumpkin|butternut/, "Squash, per kilogram", 1.2, "1 squash", 1, "each"],
  [/^apple|bramley|granny smith/, "Apples, per kilogram", 1, "≈1 kg (≈6)", 6, "each"],
  [/^banana/, "Bananas, per kilogram", 1, "≈1 kg (≈6)", 6, "each"],
  [/^orange$|oranges/, "Oranges, per kilogram", 1, "≈1 kg (≈5)", 5, "each"],
  [/^pear/, "Pears, per kilogram", 1, "≈1 kg (≈5)", 5, "each"],
  [/^lemon|lemon juice|lemon zest/, "Lemons, unit", 2, "2 lemons", 2, "each"],
  [/^lime|lime juice/, "Limes, unit", 3, "3 limes", 3, "each"],
  [/grape$|grapes/, "Grapes, per kilogram", 1, "≈1 kg", 1000, "g"],
  [/strawberr/, "Strawberries, 454 grams", 1, "1 lb", 454, "g"],
  [/avocado/, "Avocado, unit", 2, "2 avocados", 2, "each"],
  [/frozen pea|^peas?$/, "Frozen peas, 750 grams", 1, "750 g bag", 750, "g"],
  [/frozen corn|sweetcorn|^corn$/, "Frozen corn, 750 grams", 1, "750 g bag", 750, "g"],
  [/green bean/, "Frozen green beans, 750 grams", 1, "750 g bag", 750, "g"],
  [/^flour$|plain flour|all purpose flour|self raising flour|bread flour|wheat flour/, "Wheat flour, 2.5 kilograms", 1, "2.5 kg bag", 2500, "g"],
  [/brown sugar|icing sugar|powdered sugar|demerara|muscovado/, "White sugar, 2 kilograms", 1.2, "1 kg", 1000, "g"],
  [/^milk$|whole milk|semi skimmed/, "Milk, 2 litres", 1, "2 L", 2000, "ml"],
  [/cream$/, "Cream, 1 litre", 0.6, "473 mL", 473, "ml"],
  [/^cheese$|cheddar|mozzarella|gouda|monterey jack|colby|red leicester/, "Block cheese, 500 grams", 1, "500 g block", 500, "g"],
  [/yogh?urt/, "Yogurt, 500 grams", 1, "500 g", 500, "g"],
  [/^rice$|arborio|risotto rice|brown rice/, "White rice, 2 kilograms", 1, "2 kg bag", 2000, "g"],
  [/pasta|penne|spaghetti|fusilli|linguine|tagliatelle|macaroni|farfalle|rigatoni|lasagne|lasagna sheets|fettuccine|orzo/, "Dry or fresh pasta, 500 grams", 1, "500 g", 500, "g"],
  [/kidney bean|cannellini|borlotti|black eyed|butter bean|haricot|pinto/, "Canned beans and lentils, 540 millilitres", 1, "540 mL can", 540, "ml"],
  [/baked bean/, "Canned baked beans, 398 millilitres", 1, "398 mL can", 398, "ml"],
  [/lentil/, "Dried lentils, 900 grams", 1, "900 g bag", 900, "g"],
  [/tofu/, "Tofu, 350 grams", 1, "350 g", 350, "g"],
  [/hummus/, "Hummus, 227 grams", 1, "227 g", 227, "g"],
  [/peanut butter/, "Peanut butter, 1 kilogram", 1, "1 kg jar", 1000, "g"],
  [/mayonnaise|mayo/, "Mayonnaise, 890 millilitres", 1, "890 mL", 890, "ml"],
  [/ketchup/, "Ketchup, 1 litre", 1, "1 L", 1000, "ml"],
  [/olive oil/, "Olive oil, 1 litre", 1, "1 L", 1000, "ml"],
  [/vegetable oil|sunflower oil|rapeseed/, "Vegetable oil, 3 litres", 0.35, "1 L", 1000, "ml"],
  [/almond/, "Almonds, 200 grams", 1, "200 g", 200, "g"],
  [/peanut/, "Peanuts, 450 grams", 1, "450 g", 450, "g"],
  [/sunflower seed/, "Sunflower seeds, 400 grams", 1, "400 g", 400, "g"],
  [/^coffee|espresso/, "Roasted or ground coffee, 340 grams", 1, "340 g", 340, "g"],
  [/^tea|tea bag/, "Tea (20 bags)", 1, "20 bags", 20, "each"],
  [/orange juice/, "Orange juice, 2 litres", 1, "2 L", 2000, "ml"],
  [/apple juice/, "Apple juice, 2 litres", 1, "2 L", 2000, "ml"],
  [/pasta sauce|marinara|passata/, "Pasta sauce, 650 millilitres", 1, "650 mL jar", 650, "ml"],
  [/pita|flatbread|naan/, "Flatbread and pita, 500 grams", 1, "500 g", 500, "g"],
  [/^bread|white bread|breadcrumb|bread roll|baguette|ciabatta|brioche|bun/, "White bread, 675 grams", 1, "1 loaf/pack", 1, "each"],
  [/cracker/, "Crackers and crisp breads, 200 grams", 1, "200 g", 200, "g"],
  [/frozen spinach/, "Frozen spinach, 300 grams", 1, "300 g", 300, "g"],
  [/salad green|rocket|arugula|mixed leaves|watercress/, "Salad greens, 142 grams", 1, "142 g", 142, "g"],
];

const NICHE: [RegExp, Niche][] = [
  [/soy sauce|fish sauce|oyster sauce|hoisin|rice vinegar|sesame|miso|mirin|sake|nori|seaweed|rice noodle|egg noodle|udon|soba|ramen|star anise|five spice|lemongrass|galangal|kaffir|lime leaves|gochujang|gochugaru|kimchi|bok choy|pak choi|shiitake|sriracha|chinese|thai |wonton|glass noodle|vermicelli|bean sprout|shaoxing|doubanjiang|sichuan|szechuan|dashi|bonito|wasabi|pickled ginger|tamari|black bean sauce|rice paper|jasmine|water chestnut|bamboo shoot|tofu skin|curry paste|panko|mung bean|coconut aminos|chilli oil|chili oil|lychee|daikon/, "asian"],
  [/garam masala|cardamom|ghee|paneer|curry leaves|fenugreek|methi|asafoetida|hing|mustard seed|tamarind|biryani|chapati|roti|urad|toor|chana dal|moong|besan|gram flour|jaggery|ajwain|kasuri|kashmiri|amchur|tandoori|tikka|madras|saffron|nigella|kalonji|basmati|poppadom|papad|atta/, "south_asian"],
  [/tahini|sumac|za atar|zaatar|bulgur|bulghur|pomegranate molasses|harissa|halloumi|freekeh|rose ?water|orange blossom|baharat|ras el hanout|preserved lemon|labneh|filo|phyllo|couscous|dates|pistachio|aleppo|urfa|pul biber|lamb mince/, "middle_eastern"],
  [/scotch bonnet|allspice|pimento|ackee|saltfish|salt cod|plantain|callaloo|jerk|cassava|yam|breadfruit|scallion bunch|thyme sprig|coconut cream|okra|egusi|fufu|berbere|injera|teff/, "caribbean_african"],
  [/chipotle|tomatillo|masa|queso fresco|cotija|achiote|annatto|guajillo|ancho|pasilla|poblano|epazote|corn tortilla|chorizo|dulce de leche|yerba|aji|chimichurri/, "latin"],
  [/kielbasa|sauerkraut|pierogi|dill pickle|gherkin|quark|kefir|buckwheat|kasha|caraway|juniper|lingonberr|rye bread|pumpernickel|smetana|sour cream/, "european"],
];

type Rule = { re: RegExp; cat: Cat; pack: string; size: number; unit: Unit; price: number };
const CATEGORY_RULES: Rule[] = [
  { re: /cumin|coriander seed|ground |powder|paprika|cinnamon|nutmeg|clove$|cloves$|turmeric|cayenne|chilli flake|chili flake|red pepper flake|oregano|dried|thyme|bay lea|masala|seasoning|spice|allspice|cardamom|fennel seed|seeds$|saffron|vanilla extract|cajun|curry powder|five spice|star anise|sumac|za atar|mixed herbs/, cat: "spice", pack: "jar (≈50 g)", size: 50, unit: "g", price: 3.49 },
  { re: /parsley|coriander|cilantro|basil|mint|dill|rosemary|chive|tarragon|sage|lemongrass|curry leaves|lime leaves/, cat: "produce", pack: "bunch / clamshell", size: 30, unit: "g", price: 2.49 },
  { re: /chicken|beef|lamb|mutton|goat|pork|veal|duck|turkey|venison|ham|bacon|sausage|chorizo|salami|prosciutto|mince|steak|brisket|oxtail|liver|kidney$|meatball/, cat: "protein", pack: "≈500 g pack", size: 500, unit: "g", price: 9.99 },
  { re: /fish|cod|haddock|salmon|tuna|mackerel|sardine|anchov|tilapia|sea bass|trout|prawn|shrimp|crab|lobster|mussel|clam|squid|octopus|scallop|oyster$|monkfish|halibut|saltfish/, cat: "protein", pack: "≈400 g", size: 400, unit: "g", price: 12.99 },
  { re: /egg/, cat: "protein", pack: "dozen", size: 12, unit: "each", price: 5.02 },
  { re: /cheese|cream|milk|butter|yogh?urt|creme|crème|mascarpone|ricotta|feta|halloumi|paneer|ghee|kefir|quark|labneh|custard/, cat: "dairy", pack: "≈250–500 g", size: 300, unit: "g", price: 5.99 },
  { re: /frozen|ice cream|puff pastry|shortcrust|filo|phyllo/, cat: "frozen", pack: "pack", size: 400, unit: "g", price: 4.99 },
  { re: /bread|bun|roll|bagel|tortilla|wrap|pitta|pita|naan|croissant|muffin|brioche|baguette|ciabatta|crumpet|breadcrumb|panko/, cat: "bakery", pack: "pack", size: 1, unit: "each", price: 3.49 },
  { re: /onion|garlic|ginger|shallot|leek|carrot|potato|tomato|pepper|chilli|chili|jalape|aubergine|eggplant|courgette|zucchini|cucumber|lettuce|spinach|kale|cabbage|cauliflower|broccoli|celery|mushroom|corn|pea|bean sprout|beansprout|okra|squash|pumpkin|beetroot|beet|radish|turnip|parsnip|swede|fennel|asparagus|artichoke|avocado|apple|banana|orange|lemon|lime|mango|pineapple|peach|plum|pear|grape|berr|cherr|melon|kiwi|fig|apricot|pomegranate|coconut$|plantain|yam|cassava|bok choy|pak choi|watercress|rocket|herb|sprout|olive$|olives/, cat: "produce", pack: "≈1 lb / unit pack", size: 4, unit: "each", price: 2.99 },
];
const DEFAULT_RULE: Rule = { re: /./, cat: "pantry", pack: "jar / pack", size: 400, unit: "g", price: 3.99 };

const EMOJI: Record<Cat, string> = { produce: "🥬", dairy: "🧀", pantry: "🫙", bakery: "🍞", protein: "🍗", frozen: "🧊", spice: "🧂" };

const titleCase = (s: string) => s.replace(/\b([a-z])/g, (c) => c.toUpperCase());

let curatedKeyMap: Map<string, string> | null = null;
function curatedKeys() {
  if (curatedKeyMap) return curatedKeyMap;
  curatedKeyMap = new Map();
  for (const ing of INGREDIENTS) {
    if (!CURATED_INGREDIENT_IDS.has(ing.id)) continue;
    for (const n of [ing.name, ing.id.replace(/_/g, " "), ...(ing.aliases ?? [])]) {
      const k = key(n);
      if (k && !curatedKeyMap.has(k)) curatedKeyMap.set(k, ing.id);
    }
  }
  return curatedKeyMap;
}

/** Find or create the Merket ingredient for a free-text name. Returns its id. */
export function ingredientIdFor(rawName: string): string {
  const k = key(rawName);
  if (!k) return "";
  const ov = OVERRIDES[k];
  if (ov && INGREDIENT_BY_ID[ov]) return ov;
  // Exact match on a curated item's name or alias.
  const hit = curatedKeys().get(k);
  if (hit) return hit;
  const id = ov ?? `x_${slug(rawName)}`;
  if (INGREDIENT_BY_ID[id]) return id;
  registerIngredients([makeAuto(id, rawName, k)]);
  return id;
}

function makeAuto(id: string, rawName: string, k: string): Ingredient {
  const name = titleCase(rawName.trim().replace(/\s+/g, " ")).replace(/\bAnd\b/g, "and");
  const sc = STATCAN.find(([re]) => re.test(k));
  const rule = CATEGORY_RULES.find((r) => r.re.test(k)) ?? DEFAULT_RULE;
  const niche = NICHE.find(([re]) => re.test(k))?.[1];
  const base: Ingredient = {
    id,
    name,
    category: rule.cat,
    pack: { label: rule.pack, size: rule.size, unit: rule.unit },
    basePrice: rule.price,
    emoji: EMOJI[rule.cat],
    aliases: [k],
    auto: true,
    ...(niche ? { niche } : {}),
  };
  if (sc) {
    const [, product, factor, label, size, unit] = sc;
    base.statcan = { product, factor };
    base.pack = { label, size, unit };
  }
  if (niche && !sc) base.basePrice = Math.round(base.basePrice * 1.1 * 100) / 100;
  return base;
}

// --- Measures ---------------------------------------------------------------
const FRACTIONS: Record<string, number> = { "½": 0.5, "¼": 0.25, "¾": 0.75, "⅓": 1 / 3, "⅔": 2 / 3, "⅛": 0.125 };
function parseQty(s: string): number | null {
  const t = s.replace(/[½¼¾⅓⅔⅛]/g, (c) => ` ${FRACTIONS[c]}`).trim();
  const m = t.match(/^(\d+(?:\.\d+)?)(?:\s*[-–]\s*\d+(?:\.\d+)?)?(?:\s+(\d+)\/(\d+)|\/(\d+)|\s+(0?\.\d+))?/);
  if (!m) return null;
  let q = Number(m[1]);
  if (m[2] && m[3]) q += Number(m[2]) / Number(m[3]);
  else if (m[4]) q = q / Number(m[4]);
  else if (m[5]) q += Number(m[5]);
  return q;
}
const UNIT_G: [RegExp, number, "mass" | "vol" | "count"][] = [
  [/^(kg|kilo)/, 1000, "mass"],
  [/^(g|gr|gram)/, 1, "mass"],
  [/^(lb|pound)/, 454, "mass"],
  [/^oz|ounce/, 28, "mass"],
  [/^(l|litre|liter)s?\b/, 1000, "vol"],
  [/^ml|millilit/, 1, "vol"],
  [/^(cup)/, 240, "vol"],
  [/^(tbsp|tbs|tablespoon|tblsp|tbl)/, 15, "vol"],
  [/^(tsp|teaspoon)/, 5, "vol"],
  [/^(pint)/, 568, "vol"],
  [/^(dash|pinch|sprinkle|splash)/, 1, "vol"],
];

/** Convert a free-text measure to an amount in the ingredient's pack unit. */
export function amountFor(ing: Ingredient, measure: string): { amount: number; display: string; optional: boolean } {
  const m = (measure || "").toLowerCase().trim();
  const optional = /garnish|to serve|optional|to taste|for serving|dusting|drizzle/.test(m);
  const display = measure?.trim() || "as needed";
  const q = parseQty(m);
  const rest = m.replace(/^[\d\s./½¼¾⅓⅔⅛–-]+/, "").trim();
  const unit = UNIT_G.find(([re]) => re.test(rest));
  let amount: number;
  if (q != null && unit) {
    const grams = q * unit[1];
    if (ing.pack.unit === "each") amount = Math.max(0.2, grams / 150); // ≈150 g per piece
    else amount = grams;
  } else if (q != null) {
    // A count ("2", "1 large", "3 cloves", "24 leaves").
    if (ing.pack.unit === "each") amount = q;
    else if (/clove|leaf|leaves|sprig|stalk|slice|sheet|piece|strip|pod|chilli|chili|cube/.test(rest) || /mushroom|leaf|leaves|olive|date|prune|chilli|chili|anchov|clove|pod/i.test(ing.name)) amount = q * 12;
    else if (ing.category === "produce" || ing.category === "protein") amount = q * 120;
    else amount = Math.min(q, 4) * ing.pack.size * 0.15; // "2 packets" of something → a fraction of a pack each
  } else {
    amount = ing.pack.size * 0.25; // "to taste", "garnish", …
  }
  return { amount: Math.max(0.01, amount), display, optional };
}

// --- Recipes -------------------------------------------------------------------
const AREA_NAMES: Record<string, string> = {
  India: "Indian", France: "French", Netherlands: "Dutch", Norway: "Norwegian", Argentina: "Argentine", Venezuela: "Venezuelan", "United States": "American", Slovakia: "Slovak",
};

function hashHue(s: string) {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h % 360;
}

export function splitSteps(instructions: string): { title: string; detail: string }[] {
  const parts = instructions
    .replace(/\r/g, "")
    .split(/\n+|(?=step \d+)/i)
    .map((s) => s.replace(/^\s*(step\s*\d+[:.)]?|\d+[.)])\s*/i, "").trim())
    .filter((s) => s.length > 3);
  const steps = (parts.length > 1 ? parts : instructions.split(/(?<=\.)\s+(?=[A-Z])/)).filter((s) => s.trim().length > 3);
  return steps.slice(0, 14).map((detail) => {
    const words = detail.replace(/[^\p{L}\p{N}\s'-]/gu, "").split(/\s+/).slice(0, 4).join(" ");
    return { title: words.charAt(0).toUpperCase() + words.slice(1), detail: detail.trim() };
  });
}

export interface RawRecipe {
  id: string;
  name: string;
  cuisine?: string | null;
  category?: string | null;
  servings?: number;
  ingredients: { name: string; measure?: string }[];
  instructions?: string;
  steps?: string[];
  image?: string | null;
  sourceUrl?: string | null;
  videoUrl?: string | null;
  tags?: string[];
  origin: "mealdb" | "custom";
  description?: string;
}

export function recipeFromRaw(r: RawRecipe): Recipe {
  const ingredients: RecipeIngredient[] = [];
  const pantry: string[] = [];
  for (const it of r.ingredients) {
    const n = (it.name || "").trim();
    if (!n) continue;
    if (PANTRY_STAPLES.test(n.trim())) {
      pantry.push(n.toLowerCase());
      continue;
    }
    const id = ingredientIdFor(n);
    if (!id || ingredients.some((x) => x.id === id)) continue;
    const ing = INGREDIENT_BY_ID[id];
    const a = amountFor(ing, it.measure ?? "");
    ingredients.push({ id, amount: a.amount, display: a.display, optional: a.optional });
  }
  const steps = r.steps?.length ? r.steps.map((d) => ({ title: d.split(/\s+/).slice(0, 4).join(" "), detail: d })) : splitSteps(r.instructions ?? "");
  const n = ingredients.length;
  const difficulty: Recipe["difficulty"] = steps.length <= 5 && n <= 8 ? "Beginner" : steps.length <= 9 && n <= 13 ? "Easy" : "Intermediate";
  const totalMin = Math.min(150, Math.max(15, Math.round((steps.length * 7 + n * 1.5) / 5) * 5));
  const cuisine = (r.cuisine && (AREA_NAMES[r.cuisine] ?? r.cuisine)) || "International";
  const first = (r.description ?? steps[0]?.detail ?? "").split(/(?<=\.)\s/)[0];
  return {
    id: r.id,
    name: r.name.trim(),
    cuisine,
    aliases: [r.name.toLowerCase()],
    description: r.description ?? `${cuisine} ${(r.category ?? "dish").toLowerCase()}. ${first.length < 140 ? first : first.slice(0, 137) + "…"}`,
    servings: r.servings ?? 4,
    prepMinutes: Math.round((totalMin * 0.35) / 5) * 5 || 5,
    cookMinutes: Math.round((totalMin * 0.65) / 5) * 5 || 10,
    difficulty,
    tags: [r.category, ...(r.tags ?? [])].filter((x): x is string => !!x).map((x) => x.toLowerCase()).slice(0, 3),
    ingredients,
    steps,
    pantry: pantry.length ? [...new Set(pantry)] : undefined,
    hue: hashHue(r.name),
    origin: r.origin,
    category: r.category ?? undefined,
    image: r.image ?? undefined,
    sourceUrl: r.sourceUrl ?? undefined,
    videoUrl: r.videoUrl ?? undefined,
  };
}
