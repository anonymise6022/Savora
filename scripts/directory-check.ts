// Sanity + performance check against the real Ontario directory.  npx tsx scripts/directory-check.ts
import { readFileSync } from "node:fs";
import { applyDirectory, type DirectoryFile } from "../src/core/data/directory";
import { STORES } from "../src/core/data/stores";
import { haversineKm } from "../src/core/engine/geo";
import { executeCommand, initialState, derive, type AppState } from "../src/core/state";

const n = applyDirectory(JSON.parse(readFileSync(new URL("../public/data/ontario-stores.json", import.meta.url), "utf8")) as DirectoryFile);
console.log("directory:", n);

const near = (lat: number, lng: number, km: number, kinds: string[]) =>
  STORES.filter((s) => kinds.includes(s.kind) && haversineKm({ lat, lng }, s.location) <= km).map((s) => `${s.name}${s.cuisines ? ` [${s.cuisines.join(",")}]` : ""}`);
console.log("\nMarkham asian (5 km):", near(43.8255, -79.3069, 5, ["asian"]).slice(0, 25).join(" | "));
console.log("\nBrampton south asian (6 km):", near(43.7735, -79.6905, 6, ["south_asian", "middle_eastern"]).slice(0, 25).join(" | "));
console.log("\nOttawa (5 km) kinds:", Object.entries(STORES.filter((s) => haversineKm({ lat: 45.4284, lng: -75.6918 }, s.location) <= 5).reduce((m, s) => ((m[s.kind] = (m[s.kind] ?? 0) + 1), m), {} as Record<string, number>)));

const timed = <T>(label: string, f: () => T) => {
  const t = performance.now();
  const r = f();
  console.log(`${label}: ${(performance.now() - t).toFixed(0)} ms`);
  return r;
};
let s: AppState = { ...initialState, location: { lat: 43.6596, lng: -79.3977, label: "UofT", source: "manual" } };
const go = (cmd: Parameters<typeof executeCommand>[1]) => {
  const r = timed(`  ${cmd.tool} ${JSON.stringify(cmd.args)}`, () => executeCommand(s, cmd));
  if (r.state) s = r.state;
  console.log("   →", r.result.say);
};
console.log("\nDowntown Toronto scenario:");
go({ tool: "savora_plan_meal", args: { meal: "tomato soup", priority: "price" } });
go({ tool: "savora_edit_ingredients", args: { exclude: ["onions"] } });
go({ tool: "savora_set_preferences", args: { radius_km: 25 } });
go({ tool: "savora_set_preferences", args: { radius_km: 3 } });
go({ tool: "savora_plan_meal", args: { meal: "mapo tofu" } });
go({ tool: "savora_set_preferences", args: { store_types: ["Chinese grocery stores"] } });
go({ tool: "savora_set_preferences", args: { any_store_type: true } });
go({ tool: "savora_plan_meal", args: { meal: "chana masala" } });
go({ tool: "savora_suggest_meal", args: {} });
go({ tool: "savora_meal_plan", args: { days: 3, budget: 30 } });
s = { ...s, location: { lat: 43.7735, lng: -79.6905, label: "Brampton", source: "manual" } };
go({ tool: "savora_plan_meal", args: { meal: "dal tadka" } });
console.log("  quotes in range:", derive(s).comparison.quotes.length);
