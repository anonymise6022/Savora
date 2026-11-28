import type { LatLng } from "../types";

export function haversineKm(a: LatLng, b: LatLng): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const la1 = (a.lat * Math.PI) / 180;
  const la2 = (b.lat * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Straight-line → street distance fudge factor for a city grid. */
export const ROAD_FACTOR = 1.3;

/** Estimated one-way travel in minutes. Walk if close, otherwise drive in city traffic. */
export function travelEstimate(straightKm: number) {
  const roadKm = straightKm * ROAD_FACTOR;
  const walkMin = Math.round((roadKm / 4.8) * 60);
  const driveMin = Math.round((roadKm / 24) * 60 + 3); // ~24 km/h downtown + parking
  const mode: "walk" | "drive" = roadKm <= 1.5 ? "walk" : "drive";
  return { roadKm, walkMin, driveMin, mode, minutes: mode === "walk" ? walkMin : driveMin };
}
