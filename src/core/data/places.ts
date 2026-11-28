import type { LatLng } from "../types";

/**
 * Built-in Ontario gazetteer so "I live in Markham" resolves instantly and
 * offline. Anything not here (street addresses, small towns) is geocoded with
 * OpenStreetMap Nominatim by the app before the command runs.
 */
export const ONTARIO_PLACES: { name: string; lat: number; lng: number; aliases?: string[] }[] = [
  // Toronto + districts and neighbourhoods
  { name: "Toronto", lat: 43.6532, lng: -79.3832, aliases: ["downtown toronto", "downtown", "the city"] },
  { name: "North York", lat: 43.7615, lng: -79.4111 },
  { name: "Scarborough", lat: 43.7731, lng: -79.2578 },
  { name: "Etobicoke", lat: 43.6205, lng: -79.5132 },
  { name: "East York", lat: 43.6911, lng: -79.3283 },
  { name: "York (Toronto)", lat: 43.6896, lng: -79.4869, aliases: ["york toronto"] },
  { name: "Chinatown (Toronto)", lat: 43.6529, lng: -79.398, aliases: ["chinatown", "spadina chinatown"] },
  { name: "Kensington Market", lat: 43.6546, lng: -79.4006, aliases: ["kensington"] },
  { name: "Koreatown (Toronto)", lat: 43.664, lng: -79.417, aliases: ["koreatown", "christie pits"] },
  { name: "Little India (Gerrard St)", lat: 43.6728, lng: -79.3226, aliases: ["little india", "gerrard india bazaar"] },
  { name: "Agincourt", lat: 43.7854, lng: -79.2785 },
  { name: "Don Mills", lat: 43.7363, lng: -79.3436 },
  { name: "Willowdale", lat: 43.77, lng: -79.413 },
  { name: "Yorkville", lat: 43.6709, lng: -79.3933 },
  { name: "Liberty Village", lat: 43.6376, lng: -79.4203 },
  { name: "The Annex", lat: 43.6703, lng: -79.4078, aliases: ["annex"] },
  { name: "Leslieville", lat: 43.6629, lng: -79.3357 },
  { name: "The Beaches", lat: 43.671, lng: -79.296, aliases: ["the beach", "beaches"] },
  { name: "The Junction", lat: 43.6655, lng: -79.4691, aliases: ["junction"] },
  { name: "Greektown (Danforth)", lat: 43.678, lng: -79.35, aliases: ["greektown", "the danforth", "danforth"] },
  { name: "Little Italy (Toronto)", lat: 43.6551, lng: -79.414, aliases: ["little italy"] },
  { name: "Little Portugal (Toronto)", lat: 43.6475, lng: -79.43, aliases: ["little portugal"] },
  { name: "Thorncliffe Park", lat: 43.7056, lng: -79.3489, aliases: ["thorncliffe"] },
  { name: "Rexdale", lat: 43.7225, lng: -79.5665 },
  { name: "Malvern", lat: 43.8091, lng: -79.2217 },
  // York Region
  { name: "Markham", lat: 43.8561, lng: -79.337, aliases: ["markham ontario"] },
  { name: "Unionville", lat: 43.8615, lng: -79.3132 },
  { name: "Pacific Mall (Markham)", lat: 43.8255, lng: -79.3069, aliases: ["pacific mall", "milliken"] },
  { name: "Richmond Hill", lat: 43.8828, lng: -79.4403, aliases: ["richmond hil", "rich hill"] },
  { name: "Vaughan", lat: 43.8361, lng: -79.4983 },
  { name: "Thornhill", lat: 43.815, lng: -79.4243 },
  { name: "Woodbridge", lat: 43.7833, lng: -79.6 },
  { name: "Maple", lat: 43.85, lng: -79.51 },
  { name: "Aurora", lat: 44.0065, lng: -79.4504 },
  { name: "Newmarket", lat: 44.0592, lng: -79.4613 },
  { name: "Stouffville", lat: 43.9711, lng: -79.2496, aliases: ["whitchurch stouffville"] },
  { name: "King City", lat: 43.9289, lng: -79.5277 },
  { name: "Keswick", lat: 44.25, lng: -79.4667, aliases: ["georgina"] },
  { name: "Bradford", lat: 44.1145, lng: -79.563 },
  // Peel / Halton
  { name: "Mississauga", lat: 43.589, lng: -79.6441 },
  { name: "Square One (Mississauga)", lat: 43.5931, lng: -79.6424, aliases: ["square one", "mississauga city centre"] },
  { name: "Brampton", lat: 43.7315, lng: -79.7624 },
  { name: "Bolton", lat: 43.875, lng: -79.7333, aliases: ["caledon"] },
  { name: "Oakville", lat: 43.4675, lng: -79.6877 },
  { name: "Burlington", lat: 43.3255, lng: -79.799 },
  { name: "Milton", lat: 43.5183, lng: -79.8774 },
  { name: "Georgetown", lat: 43.6491, lng: -79.9246, aliases: ["halton hills"] },
  // Durham
  { name: "Pickering", lat: 43.8384, lng: -79.0868 },
  { name: "Ajax", lat: 43.8509, lng: -79.0204 },
  { name: "Whitby", lat: 43.8975, lng: -78.9429 },
  { name: "Oshawa", lat: 43.8971, lng: -78.8658 },
  { name: "Bowmanville", lat: 43.9128, lng: -78.6876, aliases: ["clarington"] },
  { name: "Uxbridge", lat: 44.1089, lng: -79.1205 },
  // Golden Horseshoe / southwest
  { name: "Hamilton", lat: 43.2557, lng: -79.8711 },
  { name: "Stoney Creek", lat: 43.2176, lng: -79.7656 },
  { name: "Grimsby", lat: 43.2, lng: -79.5667 },
  { name: "St. Catharines", lat: 43.1594, lng: -79.2469, aliases: ["st catharines", "saint catharines"] },
  { name: "Niagara Falls", lat: 43.0896, lng: -79.0849 },
  { name: "Welland", lat: 42.9922, lng: -79.2483 },
  { name: "Guelph", lat: 43.5448, lng: -80.2482 },
  { name: "Kitchener", lat: 43.4516, lng: -80.4925 },
  { name: "Waterloo", lat: 43.4643, lng: -80.5204 },
  { name: "Cambridge", lat: 43.3616, lng: -80.3144 },
  { name: "Brantford", lat: 43.1394, lng: -80.2644 },
  { name: "Woodstock", lat: 43.1315, lng: -80.7467 },
  { name: "Stratford", lat: 43.37, lng: -80.9822 },
  { name: "London", lat: 42.9849, lng: -81.2453, aliases: ["london ontario", "london on"] },
  { name: "St. Thomas", lat: 42.7792, lng: -81.1927, aliases: ["st thomas"] },
  { name: "Windsor", lat: 42.3149, lng: -83.0364 },
  { name: "Sarnia", lat: 42.9745, lng: -82.4066 },
  { name: "Chatham", lat: 42.4048, lng: -82.191, aliases: ["chatham kent"] },
  // Central / east / north
  { name: "Barrie", lat: 44.3894, lng: -79.6903 },
  { name: "Innisfil", lat: 44.3, lng: -79.6 },
  { name: "Orillia", lat: 44.6087, lng: -79.4207 },
  { name: "Collingwood", lat: 44.5008, lng: -80.2169 },
  { name: "Midland", lat: 44.75, lng: -79.8833 },
  { name: "Owen Sound", lat: 44.569, lng: -80.9406 },
  { name: "Huntsville", lat: 45.3268, lng: -79.2166 },
  { name: "Peterborough", lat: 44.3091, lng: -78.3197 },
  { name: "Cobourg", lat: 43.9593, lng: -78.1677 },
  { name: "Belleville", lat: 44.1628, lng: -77.3832 },
  { name: "Kingston", lat: 44.2312, lng: -76.486 },
  { name: "Brockville", lat: 44.5895, lng: -75.6843 },
  { name: "Cornwall", lat: 45.0213, lng: -74.7303 },
  { name: "Ottawa", lat: 45.4215, lng: -75.6972 },
  { name: "ByWard Market (Ottawa)", lat: 45.4284, lng: -75.6918, aliases: ["byward market"] },
  { name: "Kanata", lat: 45.3088, lng: -75.8987 },
  { name: "Orléans", lat: 45.4723, lng: -75.5138, aliases: ["orleans"] },
  { name: "Nepean", lat: 45.3346, lng: -75.724 },
  { name: "Barrhaven", lat: 45.2733, lng: -75.7364 },
  { name: "North Bay", lat: 46.3091, lng: -79.4608 },
  { name: "Sudbury", lat: 46.4917, lng: -80.993, aliases: ["greater sudbury"] },
  { name: "Sault Ste. Marie", lat: 46.5219, lng: -84.3461, aliases: ["sault ste marie", "the soo"] },
  { name: "Timmins", lat: 48.4758, lng: -81.3305 },
  { name: "Thunder Bay", lat: 48.3809, lng: -89.2477 },
  { name: "Kenora", lat: 49.767, lng: -94.4894 },
  // Campuses
  { name: "University of Toronto", lat: 43.6629, lng: -79.3957, aliases: ["u of t", "uoft", "st george campus"] },
  { name: "UofT Scarborough", lat: 43.7845, lng: -79.1873, aliases: ["utsc", "u of t scarborough"] },
  { name: "UofT Mississauga", lat: 43.548, lng: -79.6626, aliases: ["utm", "u of t mississauga"] },
  { name: "Toronto Metropolitan University", lat: 43.6577, lng: -79.3788, aliases: ["tmu", "ryerson"] },
  { name: "York University", lat: 43.7735, lng: -79.5019, aliases: ["york u", "yorku"] },
  { name: "University of Waterloo", lat: 43.4723, lng: -80.5449, aliases: ["uwaterloo", "uw"] },
  { name: "Wilfrid Laurier University", lat: 43.4733, lng: -80.5264, aliases: ["laurier", "wlu"] },
  { name: "McMaster University", lat: 43.2609, lng: -79.9192, aliases: ["mcmaster", "mac"] },
  { name: "Western University", lat: 43.0096, lng: -81.2737, aliases: ["western", "uwo"] },
  { name: "Queen's University", lat: 44.2253, lng: -76.4951, aliases: ["queens", "queen's"] },
  { name: "University of Ottawa", lat: 45.4231, lng: -75.6831, aliases: ["uottawa"] },
  { name: "Carleton University", lat: 45.3876, lng: -75.696, aliases: ["carleton"] },
  { name: "University of Guelph", lat: 43.5327, lng: -80.2262, aliases: ["uoguelph"] },
  { name: "Seneca Newnham", lat: 43.7955, lng: -79.3496, aliases: ["seneca"] },
  { name: "Humber College", lat: 43.7286, lng: -79.6066, aliases: ["humber"] },
];

const norm = (s: string) =>
  ` ${s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9' ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()} `;

/**
 * Pull a location out of a free-text request ("pad thai near Scarborough",
 * "I live in Markham and want biryani"). Only phrases introduced by a location
 * word count, so dishes like "chicken in coconut sauce" or "New York
 * cheesecake" aren't mistaken for places.
 *  - strong: "near / around / by / close to / I live in / I'm in / shop in …"
 *  - weak:   plain "in / at …" — only trusted if it names a known Ontario place
 */
export function extractPlacePhrase(text: string): { phrase: string; strong: boolean; cleaned: string } | null {
  const t = ` ${text.replace(/\s+/g, " ").trim()} `;
  const re =
    /\s(near|around|by|close to|next to|i live in|i'm in|im in|i am in|i'm at|i am at|i'm near|i live near|i live by|shop in|shopping in|stores in|groceries in|over in|living in|based in|in|at)\s+(.+?)(?=$|\s*[,.!?;]|\s+(?:and|but|for|with|under|today|tonight|please|cheap|cheaply|on a budget|i want|i wanna|i'd like|make|cook)\b)/gi;
  let best: { phrase: string; strong: boolean; start: number; end: number } | null = null;
  for (const m of t.matchAll(re)) {
    const prep = m[1].toLowerCase();
    const phrase = m[2].trim();
    if (!phrase || phrase.length < 2) continue;
    const strong = !/^(in|at)$/.test(prep);
    // Weak "in X" only counts when X is a known place.
    if (!strong && !resolvePlace(phrase)) continue;
    if (!best || strong) best = { phrase, strong, start: m.index!, end: m.index! + m[0].length };
  }
  if (!best) return null;
  // "100 Queen St W, Toronto" / "Unionville, Markham, ON": keep the city/province that follows a comma.
  const tail = t.slice(best.end).match(/^\s*,\s*([A-Za-z][\w.'-]*(?:\s+[A-Za-z][\w.'-]*){0,2})(?:\s*,\s*(?:on|ontario|canada))?(?=\s*(?:$|[,.!?;]|\s+(?:and|but|for|with)\b))/i);
  if (tail && (resolvePlace(tail[1]) || /^(on|ontario|canada)$/i.test(tail[1]))) {
    best.phrase = `${best.phrase}, ${tail[1]}`;
    best.end += tail[0].length;
  }
  const cleaned = (t.slice(0, best.start) + " " + t.slice(best.end))
    .replace(/\b(i live|i'm|im|i am)\s*$/i, "")
    .replace(/\s+/g, " ")
    .replace(/\s+,/g, ",")
    .replace(/^[\s,]+|[\s,]+$/g, "");
  return { phrase: best.phrase, strong: best.strong, cleaned };
}

/** Find a known Ontario place mentioned in text ("I live in Richmond Hill"). Longest match wins. */
export function resolvePlace(text: string): (LatLng & { label: string }) | null {
  const q = norm(text);
  let best: { p: (typeof ONTARIO_PLACES)[number]; len: number } | null = null;
  for (const p of ONTARIO_PLACES) {
    for (const n of [p.name, p.name.replace(/\s*\(.*\)/, ""), ...(p.aliases ?? [])]) {
      const k = norm(n);
      if (k.trim().length < 3) continue;
      if (q.includes(k) && (!best || k.length > best.len)) best = { p, len: k.length };
    }
  }
  return best ? { lat: best.p.lat, lng: best.p.lng, label: best.p.name } : null;
}
