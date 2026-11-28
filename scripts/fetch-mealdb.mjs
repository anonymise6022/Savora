// Downloads every recipe from TheMealDB (free test API key "1"; non-commercial /
// educational use — a supporter key is required for production).
//   node scripts/fetch-mealdb.mjs   → scripts/.cache/mealdb.json
import { mkdirSync, writeFileSync } from "node:fs";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const all = new Map();
for (const ch of "abcdefghijklmnopqrstuvwxyz0123456789") {
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const res = await fetch(`https://www.themealdb.com/api/json/v1/1/search.php?f=${ch}`, { signal: AbortSignal.timeout(20000) });
      const j = await res.json();
      for (const m of j.meals ?? []) all.set(m.idMeal, m);
      console.error(`${ch}: ${(j.meals ?? []).length} (total ${all.size})`);
      break;
    } catch (e) {
      console.error(`${ch}: ${e.message}, retrying`);
      await sleep(2000 * (attempt + 1));
    }
  }
  await sleep(350);
}
mkdirSync(new URL("./.cache/", import.meta.url), { recursive: true });
writeFileSync(new URL("./.cache/mealdb.json", import.meta.url), JSON.stringify([...all.values()]));
console.log(`DONE ${all.size} recipes`);
