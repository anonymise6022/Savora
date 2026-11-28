import { useApp } from "./state/AppStore";
import { VoiceLanding } from "./components/VoiceLanding";
import { GroceryDashboard } from "./components/GroceryDashboard";
import { useGeolocation } from "./components/useGeolocation";

export default function App() {
  const { state } = useApp();
  useGeolocation();
  return state.phase === "landing" ? <VoiceLanding /> : <GroceryDashboard />;
}
