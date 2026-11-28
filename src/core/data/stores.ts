import type { LatLng, Store } from "../types";

/**
 * Demo store directory around downtown Toronto. Chains are real Toronto
 * grocers; locations are approximate demo placements (described by nearby
 * intersection), NOT a verified store directory.
 */
export const DEMO_LOCATION: LatLng & { label: string } = {
  lat: 43.6596,
  lng: -79.3977,
  label: "University of Toronto (demo location)",
};

export const STORES: Store[] = [
  { id: "metro_college", chain: "Metro", name: "Metro", address: "College St & Spadina Ave (approx.)", location: { lat: 43.6577, lng: -79.4009 }, priceIndex: 1.1, color: "#e4002b", hours: "7 AM – 11 PM" },
  { id: "loblaws_carlton", chain: "Loblaws", name: "Loblaws", address: "Carlton St & Church St (approx.)", location: { lat: 43.662, lng: -79.3801 }, priceIndex: 1.06, color: "#f5a623", hours: "7 AM – 11 PM" },
  { id: "freshco_spadina", chain: "FreshCo", name: "FreshCo", address: "Spadina Ave & Dundas St W (approx.)", location: { lat: 43.6526, lng: -79.3982 }, priceIndex: 0.92, color: "#7ac143", hours: "8 AM – 10 PM" },
  { id: "nofrills_bathurst", chain: "No Frills", name: "No Frills", address: "Bathurst St & Dundas St W (approx.)", location: { lat: 43.6522, lng: -79.4092 }, priceIndex: 0.89, color: "#ffd200", hours: "8 AM – 10 PM" },
  { id: "sobeys_queen", chain: "Sobeys", name: "Sobeys Urban Fresh", address: "Queen St W & John St (approx.)", location: { lat: 43.6494, lng: -79.3905 }, priceIndex: 1.12, color: "#00a651", hours: "7 AM – 11 PM" },
  { id: "walmart_dufferin", chain: "Walmart", name: "Walmart Supercentre", address: "Dufferin Mall, Dufferin St & Dufferin Park Ave (approx.)", location: { lat: 43.6561, lng: -79.4357 }, priceIndex: 0.93, color: "#0071ce", hours: "7 AM – 11 PM" },
  { id: "foodbasics_gerrard", chain: "Food Basics", name: "Food Basics", address: "Gerrard St E & Pape Ave (approx.)", location: { lat: 43.667, lng: -79.342 }, priceIndex: 0.91, color: "#f58220", hours: "8 AM – 10 PM" },
  { id: "nofrills_eglinton", chain: "No Frills", name: "No Frills", address: "Dufferin St & Eglinton Ave W (approx.)", location: { lat: 43.6958, lng: -79.4508 }, priceIndex: 0.88, color: "#ffd200", hours: "8 AM – 10 PM" },
];

export const STORE_BY_ID: Record<string, Store> = Object.fromEntries(STORES.map((s) => [s.id, s]));
