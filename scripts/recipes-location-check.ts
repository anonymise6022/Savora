// npx tsx scripts/recipes-location-check.ts — recipe library + "I live in …" checks on real data.
import { readFileSync } from "node:fs";
import { applyDirectory, type DirectoryFile } from "../src/core/data/directory";
import { applyLibrary, type LibraryFile } from "../src/core/data/library";
import { executeCommand, initialState, type AppState, type Command } from "../src/core/state";
import { parseTypedRequest } from "../src/voiceos/textFallback";

applyDirectory(JSON.parse(readFileSync(new URL("../public/data/ontario-stores.json", import.meta.url), "utf8")) as DirectoryFile);
console.log("recipes:", applyLibrary(JSON.parse(readFileSync(new URL("../public/data/recipes.json", import.meta.url), "utf8")) as LibraryFile));

let s: AppState = initialState;
let fails = 0;
const go = (cmd: Command, expectOk = true) => {
  const t = performance.now();
  const { state, result } = executeCommand(s, cmd);
  if (state) s = state;
  const ok = result.ok === expectOk;
  if (!ok) fails++;
  console.log(`${ok ? "✓" : "✗"} ${cmd.tool} ${JSON.stringify(cmd.args).slice(0, 90)} (${(performance.now() - t).toFixed(0)} ms)\n   → ${result.say.slice(0, 220)}`);
  return result;
};

go({ tool: "savora_set_location", args: { place: "I live in Markham" } });
console.log("   location:", s.location.label, s.location.lat, s.location.lng);
go({ tool: "savora_plan_meal", args: { meal: "jerk chicken", near: "Richmond Hill" } });
console.log("   location:", s.location.label);
go({ tool: "savora_plan_meal", args: { meal: "pad thai" } });
const bir = go({ tool: "savora_plan_meal", args: { meal: "chicken biryani" } }); // only Lamb Biryani in the library → shown as the closest match
console.log("   closest:", JSON.stringify((bir.data as { closest_match?: unknown }).closest_match));
go({ tool: "savora_plan_meal", args: { meal: "beef pho" } });
go({ tool: "savora_plan_meal", args: { meal: "pierogi" } });
go({ tool: "savora_find_recipes", args: { query: "chicken", cuisine: "Jamaican" } });
const miss = go({ tool: "savora_plan_meal", args: { meal: "zongzi sticky rice dumplings" } }); // nothing close → "putting together a recipe", VoiceOS sends one
console.log("   status:", (miss.data as { status?: string }).status, "ideas:", (miss.data as { ideas?: string[] }).ideas);
go({
  tool: "savora_plan_meal",
  args: {
    meal: "zongzi",
    recipe: {
      name: "Zongzi (sticky rice dumplings)",
      cuisine: "Chinese",
      servings: 6,
      ingredients: [
        { name: "glutinous rice", quantity: "1 kg" },
        { name: "dried bamboo leaves", quantity: "24 leaves" },
        { name: "pork belly", quantity: "500 g" },
        { name: "dried shiitake mushrooms", quantity: "8" },
        { name: "salted egg yolks", quantity: "6" },
        { name: "soy sauce", quantity: "3 tbsp" },
        { name: "five spice powder", quantity: "1 tsp" },
      ],
      steps: ["Soak rice and leaves overnight.", "Marinate pork with soy sauce and five spice.", "Fold leaves into cones, fill, tie and boil 3 hours."],
    },
  },
});
go({ tool: "savora_set_location", args: { place: "Atlantis" } }, false);
go({ tool: "savora_set_location", args: { use_gps: true } });

console.log("\nTyped phrases:");
for (const t of ["I live in Markham", "make pad thai near richmond hill", "Jamaican jerk chicken, I live in Markham", "find recipes with chickpeas", "use my current location", "I'm in Scarborough and want biryani"]) {
  console.log(`  "${t}" →`, JSON.stringify(parseTypedRequest(t, true)));
}
console.log(fails ? `\n${fails} unexpected result(s)` : "\nAll checks behaved as expected.");
process.exit(fails ? 1 : 0);
