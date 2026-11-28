import { useEffect } from "react";
import { useApp } from "./state/AppStore";
import { VoiceLanding } from "./components/VoiceLanding";
import { GroceryDashboard } from "./components/GroceryDashboard";
import { requestGps, useGeolocation } from "./components/useGeolocation";
import { loadOntarioDirectory } from "./core/data/directory";
import { loadRecipeLibrary } from "./core/data/library";

export default function App() {
  const { state, patch } = useApp();
  useGeolocation();

  // Swap the built-in demo stores for every grocery store in Ontario (OpenStreetMap).
  useEffect(() => {
    loadOntarioDirectory()
      .then((n) => patch({ directoryVersion: n }))
      .catch((e) => console.warn("Store directory unavailable, using demo stores:", e));
    // 800+ recipes from TheMealDB, on top of the hand-written ones.
    loadRecipeLibrary()
      .then((n) => patch({ libraryVersion: n }))
      .catch((e) => console.warn("Recipe library unavailable:", e));
  }, [patch]);

  // "Use my current location again" (voice or button) → re-read GPS.
  useEffect(() => {
    if (state.gpsRequestAt) requestGps(patch);
  }, [state.gpsRequestAt, patch]);

  return state.phase === "landing" ? <VoiceLanding /> : <GroceryDashboard />;
}
