// Turns raw OpenStreetMap shops (scripts/.cache/ontario-osm*.json) into the
// compact store directory the app loads: public/data/ontario-stores.json
//   node scripts/build-stores.mjs
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";

const cache = new URL("./.cache/", import.meta.url);
const read = (name) => (existsSync(new URL(name, cache)) ? JSON.parse(readFileSync(new URL(name, cache), "utf8")) : null);

// Sources: OpenStreetMap (full province, or partial download + Toronto sample) and Overture Maps Places.
const sources = [];
if (process.env.STORES_INPUT) sources.push(["osm", JSON.parse(readFileSync(process.env.STORES_INPUT, "utf8")).elements]);
else {
  const full = read("ontario-osm.json");
  if (full) sources.push(["osm", full]);
  else {
    const part = read("ontario-osm.partial.json");
    if (part) sources.push(["osm", Object.values(part.elements)]);
    const sample = read("toronto-sample.json");
    if (sample) sources.push(["osm", sample.elements]);
  }
}
const overture = read("overture-ontario.json");
if (overture && !process.env.STORES_INPUT) sources.push(["overture", overture.elements]);
const raw = sources.flatMap(([src, els]) => els.map((e) => ({ ...e, _src: src })));
console.log("inputs:", sources.map(([s, e]) => `${s}=${e.length}`).join(" "));

// --- Known banners → kind ----------------------------------------------------
const CHAINS = [
  [/^(no ?frills|freshco|food ?basics|walmart|giant tiger|real canadian superstore|superstore|price ?chopper|maxi|basics|value ?mart)\b/i, "discount"],
  [/^(costco|wholesale club|the wholesale club)\b/i, "wholesale"],
  [/^(loblaws?|metro|sobeys|zehrs|fortinos|valu-?mart|your independent grocer|independent( city ?market)?|foodland|freshmart|food town|sobeys urban fresh|foodsmart|marché|marche|iga|provigo|safeway|longo'?s|the market by longo'?s|vince'?s|county market)\b/i, "supermarket"],
  [/^(farm boy|whole foods|pusateri|summerhill market|mcewan|eataly|nature'?s emporium|the big carrot|rowe farms|organic garage|healthy planet|ambrosia|qi natural)\b/i, "premium"],
  [/^(t ?& ?t|galaxy t&t|h ?mart|galleria|p\.?a\.?t\.?|btrust|oceans?( fresh)?|foody ?(world|mart)|nations fresh|bestco|tone tai|sunny (food|supermarket)|lucky (moose|supermarket)|hua sheng|kai wei|yao hua|sun ming hong|wan ?2|jlt|seasons foodmart|al premium|winco food mart|grand fortune|ample food|first choice|smart choice|nofrills asian|kim'?s|pat mart|ichiban|famima|sanko|daiso|seoul|arirang|philippine|seafood city|pinoy|tutti frutti|kim phat|dong thai|t-? ?mart)/i, "asian"],
  [/^(iqbal|kabul farms|subzi mandi|sabzi mandi|apna|desi|india bazaar|singh farm|ambal|kohinoor|sunny'?s|punjab|lahore|karachi|shan foods|sri lanka|lanka|patel brothers|nanak|swagat|al-?madina|mumbai|bombay|delhi|kerala|thattukada|sapna)/i, "south_asian"],
  [/^(adonis|arz|parsian|laz bakkal|khorak|super ?khorak|tavazo|bakkal|anatolia|marrakech|galaxy sweets|kabayan|nasr|al ?baraka|baraka|halal|al ?yassin|damascus|aleppo|middle east|lebanese|persian|iranian|turkish|afghan)/i, "middle_eastern"],
  [/^(caribbean|jamaica|patty king|african|west indian|trini|islands|island foods|mother africa|ethio|abyssinia|naija)/i, "caribbean_african"],
  [/^(la ?tortilleria|el ?(sol|gordo|mercado)|latin|mexican|tienda|bodega|sao miguel|tavora|távora|portuguese|brazil|nova era|caldense)/i, "latin"],
  [/^(starsky|yummy market|european|euro ?food|polish|pol-?mart|ukrain|russian|greek|grecian|italian|domino'?s fine|cheese boutique|leslieville cheese|good cheese|serbian|hungarian|deli|delicatessen|schnitzel)/i, "european"],
];

// Keywords anywhere in the name → specialty grocer kind + cuisine label.
const KEYWORDS = [
  [/(chinese|china|chinatown|hong kong|cantonese|szechuan|sichuan|中|華|超市|asian|oriental|asia\b)/i, "asian", "Chinese"],
  [/(korean|korea|seoul|k-?mart|한)/i, "asian", "Korean"],
  [/(japanese|japan|tokyo|nippon)/i, "asian", "Japanese"],
  [/(filipino|philippine|pinoy|manila|sari-?sari)/i, "asian", "Filipino"],
  [/(vietnam|saigon|\bpho\b|hanoi)/i, "asian", "Vietnamese"],
  [/(thai|bangkok)/i, "asian", "Thai"],
  [/(indian|india|desi|punjab|gujarat|bombay|mumbai|delhi|masala|spice bazaar|sabzi|subzi)/i, "south_asian", "Indian"],
  [/(pakistan|lahore|karachi)/i, "south_asian", "Pakistani"],
  [/(sri lanka|lanka|tamil|jaffna)/i, "south_asian", "Sri Lankan"],
  [/(bangla|dhaka)/i, "south_asian", "Bangladeshi"],
  [/(afghan|kabul)/i, "middle_eastern", "Afghan"],
  [/(persian|iran|tehran)/i, "middle_eastern", "Persian"],
  [/(turkish|turk|istanbul|anatolia)/i, "middle_eastern", "Turkish"],
  [/(lebanese|lebanon|beirut|syrian|damascus|aleppo|arab|middle east|mediterran)/i, "middle_eastern", "Middle Eastern"],
  [/(halal)/i, "middle_eastern", "Halal"],
  [/(caribbean|jamaica|trini|west indian|island)/i, "caribbean_african", "Caribbean"],
  [/(african|africa|ethiopian|ethio|nigerian|naija|ghana|somali|eritrea)/i, "caribbean_african", "African"],
  [/(mexican|mexico|latin|latino|tienda|el salvador|colombia|peru)/i, "latin", "Latin American"],
  [/(portuguese|portugal|brazil|azores)/i, "latin", "Portuguese"],
  [/(polish|poland|ukrain|russian|european|euro|serbian|hungarian|romanian|balkan)/i, "european", "European"],
  [/(italian|italia|greek|grecian)/i, "european", "Mediterranean"],
];
const ORIGIN_TAG = { chinese: ["asian", "Chinese"], korean: ["asian", "Korean"], japanese: ["asian", "Japanese"], filipino: ["asian", "Filipino"], vietnamese: ["asian", "Vietnamese"], indian: ["south_asian", "Indian"], pakistani: ["south_asian", "Pakistani"], persian: ["middle_eastern", "Persian"], iranian: ["middle_eastern", "Persian"], turkish: ["middle_eastern", "Turkish"], lebanese: ["middle_eastern", "Middle Eastern"], arab: ["middle_eastern", "Middle Eastern"], caribbean: ["caribbean_african", "Caribbean"], jamaican: ["caribbean_african", "Caribbean"], african: ["caribbean_african", "African"], mexican: ["latin", "Latin American"], latin_american: ["latin", "Latin American"], portuguese: ["latin", "Portuguese"], polish: ["european", "European"], italian: ["european", "Mediterranean"], greek: ["european", "Mediterranean"] };
const CHAIN_CUISINE = [
  [/^(t ?& ?t|galaxy t&t|btrust|oceans?|foody|bestco|tone tai|hua sheng|kai wei|yao hua|sun ming hong|wan ?2)/i, "Chinese"],
  [/^(h ?mart|galleria|p\.?a\.?t|seoul|arirang)/i, "Korean"],
  [/^(seafood city|philippine|pinoy|kabayan)/i, "Filipino"],
  [/^(iqbal|kabul)/i, "Halal"],
  [/^(adonis|arz)/i, "Middle Eastern"],
  [/^(parsian|tavazo|khorak)/i, "Persian"],
  [/^(laz bakkal|anatolia)/i, "Turkish"],
  [/^(sao miguel|tavora|távora)/i, "Portuguese"],
  [/^(nations fresh)/i, "International"],
];

const SHOP_KIND = { greengrocer: "produce", farm: "produce", butcher: "butcher", seafood: "seafood", health_food: "bulk_health", wholesale: "wholesale" };
const HEALTH = /(natural foods?|health|nutrition|bulk|vitamin|organics?\b)/i;
const NOT_GROCERY = /(restaurant|kitchen\b|café|cafe|bakery|photo|pizza|sandwich|catering)/i;
// Pickup points, offices and distributors aren't places you can shop.
const NOT_A_STORE = /(pick ?up|penguin|click ?(&|and) ?collect|delivery|distribut|head office|region office|corporate|headquarters|\boffice\b|warehouse(?! club)|wholesale ltd|import(ers|ing)? (inc|ltd)|\binc\.?$|\bltd\.?$|\bcorp\.?$|online)/i;

function classify(tags) {
  const name = (tags.name || "").trim();
  const brand = (tags.brand || "").trim();
  const label = brand || name;
  let kind = null;
  const cuisines = new Set();
  for (const [re, k] of CHAINS) if (re.test(label) || re.test(name)) { kind = k; break; }
  for (const [re, c] of CHAIN_CUISINE) if (re.test(label) || re.test(name)) cuisines.add(c);
  for (const key of ["origin", "cuisine"]) {
    for (const v of (tags[key] || "").toLowerCase().split(/[;,]/).map((x) => x.trim())) {
      const hit = ORIGIN_TAG[v];
      if (hit) { kind ??= hit[0]; cuisines.add(hit[1]); }
    }
  }
  if (!kind || kind === "supermarket") {
    for (const [re, k, c] of KEYWORDS) {
      if (re.test(name)) {
        if (!kind || kind === "supermarket") kind = k;
        cuisines.add(c);
        break;
      }
    }
  }
  if (tags["diet:halal"] === "yes") cuisines.add("Halal");
  if ((!kind || kind === "supermarket") && HEALTH.test(name)) kind = "bulk_health";
  if (!kind && (tags.shop === "deli" || tags.shop === "food")) return { kind: null, cuisines: [] }; // generic delis/food shops: only when a cuisine signal exists
  if (!kind) kind = SHOP_KIND[tags.shop] || (tags.shop === "supermarket" ? "supermarket" : tags.shop === "grocery" || tags.shop === "food" ? "supermarket" : null);
  // An unbranded small "grocery" with no other signal is usually an independent; treat as supermarket-priced.
  return { kind, cuisines: [...cuisines] };
}

const COLORS = { "no frills": "#ffd200", freshco: "#7ac143", "food basics": "#f58220", walmart: "#0071ce", metro: "#e4002b", loblaws: "#f5a623", sobeys: "#00a651", costco: "#e31837", "farm boy": "#00a3e0", "longo's": "#7a9a01" };
const KIND_COLORS = { discount: "#ffd200", supermarket: "#e4002b", premium: "#c9a7ff", wholesale: "#5ab0ff", asian: "#ff6a4d", south_asian: "#ff9f1c", middle_eastern: "#2ec4b6", caribbean_african: "#9bdc5a", latin: "#f15bb5", european: "#8ecae6", produce: "#7cf29c", butcher: "#e07a5f", seafood: "#48cae4", bulk_health: "#b5838d" };

const out = [];
const seen = new Set();
for (const e of raw) {
  const t = e.tags || {};
  const name = (t.name || t.brand || "").trim();
  if (!name) continue; // unnamed shops aren't useful to recommend
  const lat = e.lat ?? e.center?.lat;
  const lng = e.lon ?? e.center?.lon;
  if (lat == null || lng == null) continue;
  if (NOT_GROCERY.test(name) && !/market|grocer|supermarket|foods\b/i.test(name)) continue;
  if (NOT_A_STORE.test(name)) continue;
  const { kind, cuisines } = classify(t);
  if (!kind) continue;
  // De-duplicate: same store as node + building outline, or in both OSM and Overture.
  const norm = name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9\u4e00-\u9fff]/g, "").slice(0, 10);
  const gx = Math.round(lat / 0.0015), gy = Math.round(lng / 0.002);
  let dup = false;
  for (let dx = -1; dx <= 1 && !dup; dx++) for (let dy = -1; dy <= 1 && !dup; dy++) if (seen.has(`${norm}@${gx + dx},${gy + dy}`)) dup = true;
  if (dup) continue;
  seen.add(`${norm}@${gx},${gy}`);
  const addr = [[t["addr:housenumber"], t["addr:street"]].filter(Boolean).join(" "), t["addr:city"]].filter(Boolean).join(", ");
  const brandKey = (t.brand || name).toLowerCase();
  out.push([
    e._src === "overture" ? `v${e.id}` : `${e.type[0]}${e.id}`,
    name,
    t.brand || "",
    kind,
    cuisines.join("|"),
    Math.round(lat * 1e5) / 1e5,
    Math.round(lng * 1e5) / 1e5,
    addr,
    (t.opening_hours || "").slice(0, 60),
    COLORS[brandKey] || KIND_COLORS[kind],
  ]);
}

const counts = out.reduce((m, r) => ((m[r[3]] = (m[r[3]] || 0) + 1), m), {});
mkdirSync(new URL("../public/data/", import.meta.url), { recursive: true });
writeFileSync(
  new URL("../public/data/ontario-stores.json", import.meta.url),
  JSON.stringify({
    source: "© OpenStreetMap contributors (ODbL) · Overture Maps Places (CDLA-Permissive-2.0)",
    counts: { osm: out.filter((r) => !r[0].startsWith("v")).length, overture: out.filter((r) => r[0].startsWith("v")).length },
    generated: new Date().toISOString().slice(0, 10),
    fields: ["id", "name", "brand", "kind", "cuisines", "lat", "lng", "address", "hours", "color"],
    stores: out,
  }),
);
console.log(`${out.length} stores`, counts);
