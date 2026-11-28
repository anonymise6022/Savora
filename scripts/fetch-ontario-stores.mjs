// Downloads every grocery-type shop in Ontario from OpenStreetMap (Overpass API).
// Splits the province into tiles and retries with backoff so it is gentle on
// the public servers. Output: scripts/.cache/ontario-osm.json (raw elements).
//   node scripts/fetch-ontario-stores.mjs
import { mkdirSync, writeFileSync, existsSync, readFileSync } from "node:fs";

const ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
];
const SHOPS = "supermarket|grocery|greengrocer|butcher|deli|seafood|health_food|farm|wholesale|frozen_food|food";
// Southern Ontario is dense → finer tiles; the north is one big tile.
const TILES = [];
for (let lat = 41.6; lat < 46; lat += 0.8) for (let lng = -83.5; lng < -74.3; lng += 1.2) TILES.push([lat, lng, Math.min(lat + 0.8, 46), Math.min(lng + 1.2, -74.3)]);
TILES.push([46, -95.2, 57, -74.3], [41.6, -95.2, 46, -83.5]);

const outDir = new URL("./.cache/", import.meta.url);
mkdirSync(outDir, { recursive: true });
const partPath = new URL("./ontario-osm.partial.json", outDir);
const done = existsSync(partPath) ? JSON.parse(readFileSync(partPath, "utf8")) : { tiles: {}, elements: {} };

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function query(bbox) {
  const q = `[out:json][timeout:180];area["ISO3166-2"="CA-ON"][admin_level=4]->.on;(nwr["shop"~"^(${SHOPS})$"](area.on)(${bbox.join(",")}););out center tags;`;
  let wait = 5000;
  for (let attempt = 0; attempt < 12; attempt++) {
    const url = ENDPOINTS[attempt % ENDPOINTS.length];
    try {
      const res = await fetch(url, { method: "POST", body: new URLSearchParams({ data: q }), headers: { "User-Agent": "merket-hackathon-demo/1.0" }, signal: AbortSignal.timeout(200_000) });
      const text = await res.text();
      if (res.ok && text.startsWith("{")) return JSON.parse(text).elements;
      console.error(`  ${url} → HTTP ${res.status}, retrying in ${wait / 1000}s`);
    } catch (e) {
      console.error(`  ${url} → ${e.message}, retrying in ${wait / 1000}s`);
    }
    await sleep(wait);
    wait = Math.min(wait * 1.6, 60_000);
  }
  throw new Error("gave up on tile " + bbox);
}

for (const [i, t] of TILES.entries()) {
  const key = t.join(",");
  if (done.tiles[key]) continue;
  const els = await query(t);
  for (const e of els) done.elements[`${e.type}/${e.id}`] = e;
  done.tiles[key] = els.length;
  writeFileSync(partPath, JSON.stringify(done));
  console.error(`tile ${i + 1}/${TILES.length} ${key}: ${els.length} (total ${Object.keys(done.elements).length})`);
  await sleep(1500);
}
writeFileSync(new URL("./ontario-osm.json", outDir), JSON.stringify(Object.values(done.elements)));
console.log(`DONE ${Object.keys(done.elements).length} shops`);
