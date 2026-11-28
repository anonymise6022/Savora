/**
 * Engine smoke test: runs the hackathon demo scenario through the same
 * command pipeline VoiceOS uses. `npm run test:engine`
 */
import { executeCommand, initialState, derive, type Command, type AppState } from "../src/core/state";

let s: AppState = initialState;
let failures = 0;
const run = (cmd: Command, expectOk = true) => {
  const { state, result } = executeCommand(s, cmd);
  const okMark = result.ok === expectOk ? "✓" : "✗";
  if (result.ok !== expectOk) failures++;
  if (result.glance.length < 1 || result.glance.length > 3) {
    failures++;
    console.log(`✗ glance has ${result.glance.length} blocks`);
  }
  console.log(`\n${okMark} ${cmd.tool} ${JSON.stringify(cmd.args)}\n  say: ${result.say}`);
  if (state) s = state;
  return result;
};

run({ tool: "merket_plan_meal", args: { meal: "I want to make tomato soup. I'm on a budget" } });
const d = derive(s);
console.log("  quotes:", d.comparison.quotes.map((q) => `${q.store.name} ${q.distanceKm.toFixed(2)}km $${q.subtotal} ${q.available}/${q.total}`));
console.log("  split:", d.comparison.splitVerdict?.text);
run({ tool: "merket_edit_ingredients", args: { exclude: ["onions"] } });
run({ tool: "merket_suggest_meal", args: {} });
run({ tool: "merket_set_preferences", args: { radius_km: 1 } });
run({ tool: "merket_set_preferences", args: { radius_km: 5, priority: "distance" } });
run({ tool: "merket_set_preferences", args: { priority: "balanced" } });
run({ tool: "merket_cheaper_alternative", args: {} });
run({ tool: "merket_cheaper_alternative", args: { ingredient: "cream" } });
run({ tool: "merket_another_store", args: {} });
run({ tool: "merket_another_store", args: {} });
run({ tool: "merket_shopping_list", args: { action: "add_all" } });
run({ tool: "merket_show_recipe", args: {} });
run({ tool: "merket_meal_plan", args: { days: 3, budget: 30 } });
run({ tool: "merket_plan_meal", args: { meal: "lasagna" } }); // unknown dish → "putting together a recipe" (no dead end)
run({ tool: "merket_edit_ingredients", args: { add: ["onion"] } });

console.log(failures ? `\n${failures} failure(s)` : "\nAll scenario steps behaved as expected.");
process.exit(failures ? 1 : 0);
