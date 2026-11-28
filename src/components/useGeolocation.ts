import { useEffect, useRef, useSyncExternalStore } from "react";
import { useApp } from "../state/AppStore";
import { DEMO_LOCATION } from "../core/data/stores";

export type GeoStatus = "pending" | "gps" | "denied" | "outside" | "unsupported" | "manual";

/** Neighbourhood presets for manual location (demo coverage is downtown Toronto). */
export const LOCATION_PRESETS = [
  { label: "University of Toronto", lat: DEMO_LOCATION.lat, lng: DEMO_LOCATION.lng },
  { label: "Kensington Market", lat: 43.6546, lng: -79.4006 },
  { label: "Toronto Metropolitan Univ.", lat: 43.6577, lng: -79.3788 },
  { label: "Trinity Bellwoods", lat: 43.6475, lng: -79.4134 },
  { label: "Leslieville", lat: 43.6629, lng: -79.3357 },
  { label: "Markham (Pacific Mall area)", lat: 43.8255, lng: -79.3069 },
  { label: "Brampton (Gore Rd)", lat: 43.7735, lng: -79.6905 },
  { label: "Mississauga City Centre", lat: 43.5931, lng: -79.6424 },
  { label: "Ottawa (ByWard Market)", lat: 45.4284, lng: -75.6918 },
  { label: "Waterloo (University)", lat: 43.4723, lng: -80.5449 },
  { label: "London (Western Univ.)", lat: 43.0096, lng: -81.2737 },
  { label: "Hamilton (McMaster)", lat: 43.2609, lng: -79.9192 },
];

// Tiny external store so landing + dashboard share the same status.
let status: GeoStatus = "pending";
let detail = "";
const subs = new Set<() => void>();
function set(s: GeoStatus, d = "") {
  status = s;
  detail = d;
  subs.forEach((f) => f());
}
const subscribe = (f: () => void) => (subs.add(f), () => subs.delete(f));
const snap = () => `${status}|${detail}`;

/** Coverage: the store directory spans all of Ontario. */
export const inOntario = (lat: number, lng: number) => lat > 41.6 && lat < 57 && lng > -95.2 && lng < -74.3;

export function useGeoStatus() {
  const s = useSyncExternalStore(subscribe, snap);
  const [st, ...rest] = s.split("|");
  return { status: st as GeoStatus, detail: rest.join("|") };
}

let requested = false;

export function useGeolocation() {
  const { patch, state } = useApp();
  const ref = useRef(state);
  ref.current = state;
  useEffect(() => {
    if (requested) return;
    requested = true;
    // Don't override a place the user chose ("I live in Markham") while GPS was pending.
    requestGps(patch, () => ref.current.location.source !== "manual");
  }, [patch]);
}

export function requestGps(patch: ReturnType<typeof useApp>["patch"], shouldApply: () => boolean = () => true) {
  if (!("geolocation" in navigator)) {
    set("unsupported", "Location isn't available in this browser — using the demo location.");
    return;
  }
  set("pending");
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const here = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      if (!inOntario(here.lat, here.lng)) {
        set("outside", "Savora covers Ontario for now — showing a Toronto demo location. Search any Ontario address instead.");
        return;
      }
      if (!shouldApply()) return;
      patch({ location: { ...here, label: "Your location", source: "gps" }, forcedStoreId: null });
      set("gps", `GPS · ±${Math.round(pos.coords.accuracy)} m`);
    },
    (err) => {
      set("denied", err.code === err.PERMISSION_DENIED ? "Location permission denied — using the demo location." : "Couldn't get your location — using the demo location.");
    },
    { enableHighAccuracy: true, timeout: 8000, maximumAge: 60_000 },
  );
}

/** Geocode an Ontario place with OpenStreetMap Nominatim (free, ~1 request/second). */
type Place = { label: string; lat: number; lng: number };

/** Ontario place/address search: OpenStreetMap Nominatim, with Photon (also OSM) as a fallback. */
export async function searchPlaces(q: string): Promise<Place[]> {
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&countrycodes=ca&viewbox=-95.2,57,-74.3,41.6&bounded=1&q=${encodeURIComponent(q)}`;
    const res = await fetch(url, { headers: { "Accept-Language": "en-CA" } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const rows = (await res.json()) as { display_name: string; lat: string; lon: string }[];
    if (rows.length) return rows.map((r) => ({ label: r.display_name.split(", ").slice(0, 3).join(", "), lat: Number(r.lat), lng: Number(r.lon) }));
  } catch {
    /* rate-limited or blocked — try Photon */
  }
  const res = await fetch(`https://photon.komoot.io/api/?limit=6&lang=en&bbox=-95.2,41.6,-74.3,57&q=${encodeURIComponent(q)}`);
  if (!res.ok) throw new Error(`Search failed (HTTP ${res.status})`);
  const j = (await res.json()) as { features: { geometry: { coordinates: [number, number] }; properties: Record<string, string> }[] };
  return j.features
    .filter((f) => !f.properties.state || f.properties.state === "Ontario")
    .map((f) => {
      const p = f.properties;
      const label = [p.name ?? [p.housenumber, p.street].filter(Boolean).join(" "), p.city ?? p.locality ?? p.district].filter(Boolean).join(", ");
      return { label: label || q, lat: f.geometry.coordinates[1], lng: f.geometry.coordinates[0] };
    });
}

export function setManualLocation(patch: ReturnType<typeof useApp>["patch"], p: { label: string; lat: number; lng: number }) {
  patch({ location: { lat: p.lat, lng: p.lng, label: p.label, source: "manual" }, forcedStoreId: null });
  set("manual", `Manual · ${p.label}`);
}
