import { useEffect } from "react";
import { useApp } from "./state/AppStore";
import { VoiceLanding } from "./components/VoiceLanding";
import { GroceryDashboard } from "./components/GroceryDashboard";
import { useGeolocation } from "./components/useGeolocation";
import { loadOntarioDirectory } from "./core/data/directory";

export default function App() {
  const { state, patch } = useApp();
  useGeolocation();

  // Swap the built-in demo stores for every grocery store in Ontario (OpenStreetMap).
  useEffect(() => {
    loadOntarioDirectory()
      .then((n) => patch({ directoryVersion: n }))
      .catch((e) => console.warn("Store directory unavailable, using demo stores:", e));
  }, [patch]);

  return state.phase === "landing" ? <VoiceLanding /> : <GroceryDashboard />;
}
