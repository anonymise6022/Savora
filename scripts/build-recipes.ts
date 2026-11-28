// Converts TheMealDB recipes (scripts/.cache/mealdb.json) into Merket's recipe
// library with priceable ingredients: public/data/recipes.json
//   npx tsx scripts/build-recipes.ts
import { readFileSync, writeFileSync } from "node:fs";
import { recipeFromRaw, type RawRecipe } from "../src/core/data/autoIngredients";
import { INGREDIENTS, CURATED_INGREDIENT_IDS } from "../src/core/data/ingredients";
import { basePriceOf } from "../src/core/data/prices";

type Meal = Record<string, string | null>;
const meals = JSON.parse(readFileSync(new URL("./.cache/mealdb.json", import.meta.url), "utf8")) as Meal[];

const recipes = meals.map((m) => {
  const ingredients: RawRecipe["ingredients"] = [];
  for (let i = 1; i <= 20; i++) {
    const name = m[`strIngredient${i}`]?.trim();
    if (name) ingredients.push({ name, measure: m[`strMeasure${i}`]?.trim() ?? "" });
  }
  return recipeFromRaw({
    id: `mdb_${m.idMeal}`,
    name: m.strMeal ?? "Recipe",
    cuisine: m.strArea,
    category: m.strCategory,
    ingredients,
    instructions: m.strInstructions ?? "",
    image: m.strMealThumb,
    sourceUrl: m.strSource,
    videoUrl: m.strYoutube,
    tags: (m.strTags ?? "").split(",").map((t) => t.trim()).filter(Boolean),
    origin: "mealdb",
  });
});

const autos = INGREDIENTS.filter((i) => !CURATED_INGREDIENT_IDS.has(i.id));
const statcanAutos = autos.filter((i) => basePriceOf(i).source === "statcan").length;
const out = {
  source: "TheMealDB (themealdb.com) — free test API, non-commercial/educational use",
  generated: new Date().toISOString().slice(0, 10),
  recipes,
  ingredients: autos,
};
writeFileSync(new URL("../public/data/recipes.json", import.meta.url), JSON.stringify(out));
const cuisines = new Set(recipes.map((r) => r.cuisine));
console.log(`${recipes.length} recipes · ${cuisines.size} cuisines · ${autos.length} auto ingredients (${statcanAutos} on StatCan prices) · niche ${autos.filter((a) => a.niche).length}`);
console.log("sample:", recipes.slice(0, 3).map((r) => `${r.name} [${r.cuisine}] ${r.ingredients.length} ingr, ${r.steps.length} steps, ${r.difficulty}`));
