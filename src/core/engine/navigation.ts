import type { LatLng, Store } from "../types";

export type NavApp = "google" | "apple";
export type NavMode = "driving" | "walking" | "transit";

const ll = (p: LatLng) => `${p.lat.toFixed(6)},${p.lng.toFixed(6)}`;

/**
 * Google Maps directions URL (official "Maps URLs" API). Supports multi-stop
 * trips via waypoints; `dir_action=navigate` starts turn-by-turn on mobile.
 */
export function googleDirectionsUrl(origin: LatLng, stops: Store[], mode: NavMode = "driving") {
  const dest = stops[stops.length - 1];
  // Coordinates (not names) so the pin lands on exactly this store.
  const p = new URLSearchParams({ api: "1", origin: ll(origin), destination: ll(dest.location), travelmode: mode, dir_action: "navigate" });
  if (stops.length > 1) p.set("waypoints", stops.slice(0, -1).map((s) => ll(s.location)).join("|"));
  return `https://www.google.com/maps/dir/?${p.toString()}`;
}

/**
 * Apple Maps directions URL (official map links). Opens the Maps app on
 * macOS/iOS. Apple Maps links take one destination, so multi-stop trips get
 * one link per store, in visiting order.
 */
export function appleDirectionsUrl(origin: LatLng, store: Store, mode: NavMode = "driving") {
  const flag = mode === "walking" ? "w" : mode === "transit" ? "r" : "d";
  const p = new URLSearchParams({ saddr: ll(origin), daddr: ll(store.location), q: store.name, dirflg: flag });
  return `https://maps.apple.com/?${p.toString()}`;
}

export type Platform = "mac" | "ios" | "android" | "windows" | "other";

/** Apple Maps app (Maps.app on macOS / iOS) via the maps:// scheme. */
export function appleAppUrl(origin: LatLng, store: Store, mode: NavMode = "driving") {
  return appleDirectionsUrl(origin, store, mode).replace("https://maps.apple.com/", "maps://");
}

/** Google Maps iOS app scheme; extra stops chain with "+to:". */
export function googleIosAppUrl(origin: LatLng, stops: Store[], mode: NavMode = "driving") {
  const daddr = stops.map((s) => ll(s.location)).join("+to:");
  return `comgooglemaps://?saddr=${ll(origin)}&daddr=${daddr}&directionsmode=${mode}`;
}

/**
 * Best way to open directions on this device: the native app's URL when we
 * can launch one, plus the web URL as the fallback.
 *  - Apple Maps: Maps.app on macOS/iOS (always installed), web elsewhere.
 *  - Google Maps: the iOS app if installed (else web); on Android the https
 *    link itself opens the app; on desktop there's no app, so web.
 */
export function launchPlan(app: NavApp, platform: Platform, origin: LatLng, stops: Store[], mode: NavMode = "driving") {
  if (app === "apple") {
    const web = appleDirectionsUrl(origin, stops[0], mode);
    const native = platform === "mac" || platform === "ios" ? appleAppUrl(origin, stops[0], mode) : null;
    return { native, web, fallbackToWeb: platform === "ios" };
  }
  const web = googleDirectionsUrl(origin, stops, mode);
  const native = platform === "ios" ? googleIosAppUrl(origin, stops, mode) : null;
  return { native, web, fallbackToWeb: true };
}

export function directionsFor(origin: LatLng, stops: Store[], mode: NavMode = "driving") {
  return {
    google: googleDirectionsUrl(origin, stops, mode),
    // First leg from home, later legs from the previous store.
    apple: stops.map((s, i) => ({ store: s.name, url: appleDirectionsUrl(i === 0 ? origin : stops[i - 1].location, s, mode) })),
  };
}
