import type { LatLng, Store } from "../core/types";
import { launchPlan, type NavApp, type NavMode, type Platform } from "../core/engine/navigation";

export function detectPlatform(): Platform {
  const ua = navigator.userAgent;
  const touchMac = /Macintosh/.test(ua) && navigator.maxTouchPoints > 1; // iPadOS reports as Mac
  if (/iPhone|iPad|iPod/.test(ua) || touchMac) return "ios";
  if (/Android/.test(ua)) return "android";
  if (/Macintosh|Mac OS X/.test(ua)) return "mac";
  if (/Windows/.test(ua)) return "windows";
  return "other";
}

/**
 * Open turn-by-turn directions: in the maps APP when the device has it,
 * otherwise in the browser. Call from a click so pop-up blockers allow the
 * web fallback.
 */
export function launchMaps(app: NavApp, origin: LatLng, stops: Store[], mode: NavMode = "driving"): Promise<"app" | "web"> {
  const plan = launchPlan(app, detectPlatform(), origin, stops, mode);
  if (!plan.native) {
    window.open(plan.web, "_blank", "noopener");
    return Promise.resolve("web");
  }
  return new Promise((resolve) => {
    let left = false;
    const mark = () => (left = true);
    const onVis = () => document.hidden && mark();
    window.addEventListener("blur", mark, { once: true });
    document.addEventListener("visibilitychange", onVis);
    // Launch the app via its URL scheme (no page navigation if it isn't handled).
    const a = document.createElement("a");
    a.href = plan.native!;
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => {
      window.removeEventListener("blur", mark);
      document.removeEventListener("visibilitychange", onVis);
      if (!left && plan.fallbackToWeb) {
        // App didn't take over (not installed) → open it in the browser.
        window.open(plan.web, "_blank", "noopener");
        resolve("web");
      } else resolve("app");
    }, 1400);
  });
}
