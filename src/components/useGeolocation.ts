import { useEffect, useSyncExternalStore } from "react";
import { useApp } from "../state/AppStore";
import { DEMO_LOCATION, STORES } from "../core/data/stores";
import { haversineKm } from "../core/engine/geo";

export type GeoStatus = "pending" | "gps" | "denied" | "outside" | "unsupported" | "manual";

/** Neighbourhood presets for manual location (demo coverage is downtown Toronto). */
export const LOCATION_PRESETS = [
  { label: "University of Toronto", lat: DEMO_LOCATION.lat, lng: DEMO_LOCATION.lng },
  { label: "Kensington Market", lat: 43.6546, lng: -79.4006 },
  { label: "Toronto Metropolitan Univ.", lat: 43.6577, lng: -79.3788 },
  { label: "Trinity Bellwoods", lat: 43.6475, lng: -79.4134 },
  { label: "Leslieville", lat: 43.6629, lng: -79.3357 },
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

/** Coverage = within 15 km of any store in the demo directory. */
const COVERAGE_KM = 15;

export function useGeoStatus() {
  const s = useSyncExternalStore(subscribe, snap);
  const [st, ...rest] = s.split("|");
  return { status: st as GeoStatus, detail: rest.join("|") };
}

let requested = false;

export function useGeolocation() {
  const { patch } = useApp();
  useEffect(() => {
    if (requested) return;
    requested = true;
    requestGps(patch);
  }, [patch]);
}

export function requestGps(patch: ReturnType<typeof useApp>["patch"]) {
  if (!("geolocation" in navigator)) {
    set("unsupported", "Location isn't available in this browser — using the demo location.");
    return;
  }
  set("pending");
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const here = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      const nearest = Math.min(...STORES.map((s) => haversineKm(here, s.location)));
      if (nearest > COVERAGE_KM) {
        set("outside", `You're ${Math.round(nearest)} km from our demo stores (downtown Toronto) — showing the demo location.`);
        return;
      }
      patch({ location: { ...here, label: "Your location", source: "gps" } });
      set("gps", `GPS · ±${Math.round(pos.coords.accuracy)} m`);
    },
    (err) => {
      set("denied", err.code === err.PERMISSION_DENIED ? "Location permission denied — using the demo location." : "Couldn't get your location — using the demo location.");
    },
    { enableHighAccuracy: true, timeout: 8000, maximumAge: 60_000 },
  );
}

export function setManualLocation(patch: ReturnType<typeof useApp>["patch"], p: { label: string; lat: number; lng: number }) {
  patch({ location: { lat: p.lat, lng: p.lng, label: p.label, source: "manual" }, forcedStoreId: null });
  set("manual", `Manual · ${p.label}`);
}
