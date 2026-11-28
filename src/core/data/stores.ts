import type { LatLng, Store } from "../types";

/**
 * Store directory. Starts with a small built-in demo set (used offline and in
 * tests) and is replaced at runtime by every grocery-type shop in Ontario from
 * OpenStreetMap (public/data/ontario-stores.json).
 *
 * `STORES` / `STORE_BY_ID` are live ES-module bindings: importers always see
 * the current directory.
 */
export const DEMO_LOCATION: LatLng & { label: string } = {
  lat: 43.6596,
  lng: -79.3977,
  label: "University of Toronto (demo location)",
};

export const DEMO_STORES: Store[] = [
  { id: "demo_metro_college", chain: "Metro", name: "Metro", address: "College St & Spadina Ave (approx.)", location: { lat: 43.6577, lng: -79.4009 }, kind: "supermarket", color: "#e4002b", hours: "7 AM – 11 PM", source: "demo" },
  { id: "demo_loblaws_carlton", chain: "Loblaws", name: "Loblaws", address: "Carlton St & Church St (approx.)", location: { lat: 43.662, lng: -79.3801 }, kind: "supermarket", color: "#f5a623", hours: "7 AM – 11 PM", source: "demo" },
  { id: "demo_freshco_spadina", chain: "FreshCo", name: "FreshCo", address: "Spadina Ave & Dundas St W (approx.)", location: { lat: 43.6526, lng: -79.3982 }, kind: "discount", color: "#7ac143", hours: "8 AM – 10 PM", source: "demo" },
  { id: "demo_nofrills_bathurst", chain: "No Frills", name: "No Frills", address: "Bathurst St & Dundas St W (approx.)", location: { lat: 43.6522, lng: -79.4092 }, kind: "discount", color: "#ffd200", hours: "8 AM – 10 PM", source: "demo" },
  { id: "demo_tt_chinatown", chain: "Chinatown grocer", name: "Chinatown Supermarket", address: "Spadina Ave & Dundas St W (approx.)", location: { lat: 43.6531, lng: -79.3975 }, kind: "asian", cuisines: ["Chinese"], color: "#ff6a4d", hours: "9 AM – 9 PM", source: "demo" },
  { id: "demo_sobeys_queen", chain: "Sobeys", name: "Sobeys Urban Fresh", address: "Queen St W & John St (approx.)", location: { lat: 43.6494, lng: -79.3905 }, kind: "supermarket", color: "#00a651", hours: "7 AM – 11 PM", source: "demo" },
  { id: "demo_walmart_dufferin", chain: "Walmart", name: "Walmart Supercentre", address: "Dufferin Mall (approx.)", location: { lat: 43.6561, lng: -79.4357 }, kind: "discount", color: "#0071ce", hours: "7 AM – 11 PM", source: "demo" },
  { id: "demo_foodbasics_gerrard", chain: "Food Basics", name: "Food Basics", address: "Gerrard St E & Pape Ave (approx.)", location: { lat: 43.667, lng: -79.342 }, kind: "discount", color: "#f58220", hours: "8 AM – 10 PM", source: "demo" },
  { id: "demo_indian_gerrard", chain: "Gerrard India Bazaar grocer", name: "India Bazaar Grocers", address: "Gerrard St E & Coxwell Ave (approx.)", location: { lat: 43.6725, lng: -79.3215 }, kind: "south_asian", cuisines: ["Indian"], color: "#ff9f1c", hours: "10 AM – 9 PM", source: "demo" },
];

export let STORES: Store[] = DEMO_STORES;
export let STORE_BY_ID: Record<string, Store> = Object.fromEntries(STORES.map((s) => [s.id, s]));
export let DIRECTORY_META: { source: "demo" | "osm"; count: number; label: string } = {
  source: "demo",
  count: DEMO_STORES.length,
  label: "Built-in demo stores",
};

export function setStoreDirectory(list: Store[], meta: typeof DIRECTORY_META) {
  STORES = list;
  STORE_BY_ID = Object.fromEntries(list.map((s) => [s.id, s]));
  DIRECTORY_META = meta;
}
