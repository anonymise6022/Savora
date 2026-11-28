# 8 more days until the pirate token disappears

**Eat better. Spend less. Shop smarter.**

Merket is a voice-first grocery assistant. You tell VoiceOS what you'd like to cook, and Merket turns that into a cheap, location-aware shopping trip:

- a beginner-friendly recipe
- the ingredients and quantities to buy
- basket prices compared across nearby grocery stores
- the cheapest trip, including whether splitting stores is worth it
- the route shown on a live map

> "Hey VoiceOS, I want to make tomato soup but I don't really know how. I don't want to spend a lot. Where can I find the ingredients nearby?"

---

## Quick start

```bash
npm install
npm run voiceos:install     # installs the MCP SDK for the VoiceOS integration
npm run dev                 # http://localhost:5173  (also hosts the VoiceOS bridge)
```

Then connect VoiceOS (one time):

1. In the main VoiceOS window, open **Apps → Custom → Create**.
2. Paste the server address `http://127.0.0.1:5173/mcp` into the text box and click **Generate**. VoiceOS connects to Merket's tools over MCP.
3. Open http://localhost:5173 and keep the tab open. The status chip changes to **VoiceOS linked**.
4. Hold your VoiceOS Agent key (default **⌥ Option + ⌃ Control**) and speak.

Some VoiceOS versions also offer **Install from folder**. If yours does, you can choose `merket/voiceos-integration` instead; it runs the same tools through a stdio MCP server. Either way, the dev server must be running.

Check the integration with VoiceOS's own test harness. Keep the app open in a browser while it runs:

```bash
npm run voiceos:verify      # runs the VoiceOS Integration Studio verify.ts → all ✓
npm run test:engine         # runs the demo scenario through the pricing engine
```

---

## Deploy (Render, free)

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/anonymise6022/merket/tree/render-deploy)

`render.yaml` defines one **free** Node web service: `npm ci --include=dev && npm run build`, then `npm start` (`server/index.ts` serves the app, the VoiceOS bridge and `/mcp`).

- Each browser gets its own pairing code. Open the site, click **Connect VoiceOS** and paste the link it shows (`https://<your-app>.onrender.com/mcp/<code>`) into VoiceOS → Apps → Custom → Create. That link only controls your own tab.
- Free plan limits: the service sleeps after about 15 minutes idle, and the first visit after that takes about a minute to wake. 750 free instance-hours per month.

## How the VoiceOS integration works

VoiceOS is the only voice interface. Merket doesn't use browser speech recognition. VoiceOS listens, transcribes, understands the request, and decides which Merket tool to call. Merket ships a VoiceOS integration built to the official contract: the `voiceos.integration.json` manifest plus a local MCP server, matching what VoiceOS's Integration Studio scaffolds.

```
 You speak
   │
   ▼
 VoiceOS agent ──(MCP over stdio)──▶ voiceos-integration/server.ts
   ▲                                       │  POST /api/voiceos/command
   │                                       ▼
   │                              Vite bridge (bridge/voiceosBridge.ts)
   │                                       │  Server-Sent Events
   │                                       ▼
   │                              Merket web app (live dashboard updates)
   │                                       │  POST /api/voiceos/result
   └── narrated answer + notch glance card ◀┘
```

| Tool | You might say |
| --- | --- |
| `merket_plan_meal` | "I want to make tomato soup, cheapest ingredients near me" |
| `merket_edit_ingredients` | "I hate onions. Remove them." · "I already have garlic" · "Make it 3 cans" |
| `merket_set_preferences` | "Only show stores within 3 km" · "Prioritize the cheapest trip" · "I'd rather spend less time driving" |
| `merket_cheaper_alternative` | "Show me a cheaper alternative to the cream" |
| `merket_another_store` | "Find another grocery store" · "What about Loblaws?" |
| `merket_suggest_meal` | "Find me another cheap meal using these ingredients" |
| `merket_meal_plan` | "Make me a meal plan for the next three days under $30" |
| `merket_show_recipe` | "Show me how to make this" |
| `merket_shopping_list` | "Add everything to my shopping list" |
| `merket_get_status` | "How much is it?" · "Which store is cheapest?" |

Each tool call returns two things:

- **Data** for the VoiceOS model to narrate.
- A **glance card** for the Mac notch: 1–3 native blocks such as totals, stops, and swaps.

Tool definitions live only in the manifest; `server.ts` serves them straight from it, so the two can't drift apart.

**Text fallback (not VoiceOS).** A keyboard button in the voice dock opens a typed input. It's clearly labelled as a fallback and uses a simple keyword parser that feeds the same command pipeline. It exists for testing and accessibility, not as a substitute for VoiceOS.

---

## Demo script (≈2 minutes)

1. Open the landing page. Point out the blurred city map, the pulsing orb, "Tell us what you're craving.", and **VoiceOS linked**.
2. Hold ⌃⌥ and say: *"I want to make tomato soup. I'm on a budget, and I want to find the cheapest ingredients near me."*
   - The dashboard opens with the recipe, ingredients, and five nearby stores.
   - The best trip is **FreshCo → No Frills, $21.42**, with "splitting saves $3.10, worth it on a price-first trip".
   - VoiceOS reads out the result and shows the glance card in the notch.
3. *"I hate onions. Remove them."* Onions are crossed off and stay excluded from future meals. The plan recalculates to a single stop at No Frills.
4. *"Can you find me another cheap meal using some of these ingredients?"* Merket suggests Golden Grilled Cheese, which reuses your bread and butter for $4.99 more.
5. *"Actually, I'd rather spend less time driving."* The priority switches to closest stores.
6. *"Make me a meal plan for the next three days under $30."* You get Tomato Soup, Grilled Cheese and Shakshuka for about $29. It shows the shared ingredients and the swaps it made to fit the budget.
7. *"Show me how to make this."* The step-by-step beginner recipe opens.

---

## Data: what's real and what's estimated

| | Source | Status |
| --- | --- | --- |
| **Stores** | Every grocery-type shop in Ontario from **OpenStreetMap** (ODbL) merged with **Overture Maps Places** (CDLA-Permissive-2.0): ≈6,000 stores, de-duplicated | Real places |
| **Store types** | Classified from brand, name and tags: discount, supermarket, premium, warehouse, Asian (Chinese, Korean, Japanese, Filipino, Vietnamese), South Asian, Middle Eastern (Persian, Turkish, Arab, halal), Caribbean and African, Latin, European, produce markets, butchers, bulk and health | Heuristic |
| **Reference prices** | **Statistics Canada Table 18-10-0245-01**: monthly average retail prices, Ontario (latest month shipped: Sep 2026), for 29 of the 58 ingredients; curated reference estimates for the rest | Official averages |
| **Per-store prices** | Ontario average × store-type factor (e.g. discount ≈ −10%; South Asian grocers ≈ −38% on spices; Asian grocers ≈ −20% on produce and their specialties) × a small per-store variation | **Estimate, not shelf price** |
| **Recipes** | 13 hand-written beginner recipes + **791 from TheMealDB** (38 cuisines; free test API, non-commercial/educational use). Anything else: VoiceOS writes a simple recipe and Merket prices it | Real recipes |
| **Places** | Built-in list of ~120 Ontario cities, towns, Toronto neighbourhoods and campuses ("I live in Markham"), plus OpenStreetMap Nominatim for addresses | Live |
| **Map** | MapLibre GL + OpenFreeMap vector tiles (2D/3D with extruded buildings), OSRM routing, Nominatim place search, Google Maps and Street View links per store | Live |

Every screen and every voice answer says prices are estimates. Real per-store shelf prices need retailer or flyer-data partnerships. The engine reads prices through a `PriceSource` interface (`src/core/types.ts`), so a feed like that drops in without other changes.

Refresh the data:

```bash
npm run data:prices          # after downloading the StatCan CSV to scripts/.cache (see script header)
npm run data:stores:osm      # OpenStreetMap via Overpass (slow; retries politely)
npm run data:stores:overture # Overture Maps via DuckDB (needs: pip install duckdb)
npm run data:stores          # merge + classify → public/data/ontario-stores.json
npm run data:recipes:fetch   # TheMealDB → scripts/.cache/mealdb.json
npm run data:recipes         # map ingredients to prices → public/data/recipes.json
npm run test:directory       # sanity + speed check against the real directory
```

### The comparison engine (`src/core/engine/pricing.ts`)

- Compares **whole baskets**, not single items. Every 1-, 2- and 3-store combination within range is evaluated. Each item is assigned to the cheapest store in the combination, and the shortest visiting order is found.
- Trips are valued transparently at $0.35/km, $15/h of your time, and $2 per extra stop. These values are shown in the UI.
- **Priorities:**
  - Cheapest: price, with a light travel penalty.
  - Closest: shortest loop.
  - Balanced: price plus full trip cost.
- **Split-trip verdict:** reports whether the savings from shopping at several stores justify the extra stops.
- **Cost per serving:** counts only the ingredients the recipe uses. The checkout total counts whole packs, which is what you actually pay.
- **Meal planner:**
  - Picks dinners that share ingredients and costs them on the same trip engine.
  - If over budget, it drops optional extras and applies cheaper swaps, and tells you what it changed.

---

## Business case

**Problem.** Grocery decisions are fragmented. You have to decide what to cook, work out the ingredients, compare prices across chains, and plan where to go. Budget-conscious students and young professionals who are still learning to cook feel this most, and they won't spend 30 minutes researching flyers.

**Solution.** A voice-first assistant that turns a meal idea into a cost-optimized, location-aware shopping plan in one sentence.

**Differentiation.**
- Recipe apps stop at the ingredient list. Merket connects meal discovery to local prices and the trip itself.
- Price-comparison tools start from a product search. Merket starts from what you want to *eat*.
- Voice makes it work in the kitchen or on the go.

**Business model (not built in the MVP).**
- Retailer affiliate commissions where available.
- Clearly disclosed sponsored placements.
- A premium tier: household budgets, weekly plans, dietary profiles.
- B2B data and partnership deals with grocers.

---

## Project structure

```
bridge/voiceosBridge.ts        VoiceOS ⇄ browser relay (Vite middleware, SSE)
voiceos-integration/           The VoiceOS integration (manifest, MCP server, verify, preview fixtures)
src/core/                      Framework-free domain logic (also used by the engine smoke test)
  data/                        stores, ingredients, recipes, simulated price source
  engine/                      pricing/comparison, planner, geo, text→entity matching
  state.ts                     single command pipeline (VoiceOS, buttons and text fallback all use it)
  voice/glance.ts              VoiceOS notch glance cards
src/voiceos/                   VoiceOS client provider + clearly separated text fallback
src/components/                VoiceLanding, GroceryDashboard, GroceryMap, MealOverview,
                               IngredientList, StoreComparison, ShoppingPlan, MealPlanner, …
```

Stack: React 19, TypeScript, Vite, Tailwind CSS v4, MapLibre GL, Lucide, and the MCP TypeScript SDK.

**Map tiles.** OpenFreeMap needs no API key on any domain. A Google Maps Platform layer (Photorealistic 3D Tiles) could be added, but it needs an API key with billing.
