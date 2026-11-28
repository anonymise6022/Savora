import clsx from "clsx";
import { ArrowLeft, CalendarDays, ChefHat, ShoppingBasket } from "lucide-react";
import { useApp } from "../state/AppStore";
import type { View } from "../core/state";
import { GroceryMap } from "./GroceryMap";
import { Logo } from "./Logo";
import { MealOverview } from "./MealOverview";
import { IngredientList } from "./IngredientList";
import { StoreComparison } from "./StoreComparison";
import { ShoppingPlan } from "./ShoppingPlan";
import { MealSuggestions } from "./MealSuggestions";
import { RecipeView } from "./RecipeView";
import { MealPlanner } from "./MealPlanner";
import { UserPreferences } from "./UserPreferences";
import { VoiceDock } from "./VoiceDock";
import { VoiceStatusChip } from "./VoiceStatus";
import { NavigateSheet } from "./NavigateSheet";
import { clearSession } from "../state/session";
import { PendingRecipe } from "./PendingRecipe";

const TABS: { id: View; label: string; icon: typeof ShoppingBasket }[] = [
  { id: "shop", label: "Shop", icon: ShoppingBasket },
  { id: "recipe", label: "Recipe", icon: ChefHat },
  { id: "plan", label: "3-day plan", icon: CalendarDays },
];

export function GroceryDashboard() {
  const { state, setView, run } = useApp();

  return (
    <div className="fade-in relative h-full w-full overflow-hidden bg-ink">
      {/* Map dominates the screen */}
      <div className="absolute inset-0">
        <GroceryMap />
      </div>

      {/* Sidebar */}
      <aside className="rise absolute bottom-4 left-4 top-4 z-[500] flex w-[clamp(400px,31vw,500px)] flex-col overflow-hidden rounded-[28px] glass">
        <div className="flex items-center justify-between px-5 pb-3 pt-4">
          <div className="flex items-center gap-2">
            <button
              onClick={() => run({ tool: "merket_go_home", args: {} }, "ui")}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-2.5 py-1.5 text-[12.5px] font-semibold text-white ring-1 ring-white/15 transition hover:bg-white/20"
              title="Back to the homepage to search for something else"
            >
              <ArrowLeft className="h-4 w-4" /> Home
            </button>
            <button onClick={() => { clearSession(); window.location.reload(); }} title="Start over (clears everything)">
              <Logo small />
            </button>
          </div>
          <VoiceStatusChip />
        </div>
        <nav className="mx-4 mb-2 grid grid-cols-3 gap-1 rounded-2xl bg-white/[0.04] p-1">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setView(t.id)}
              className={clsx(
                "flex items-center justify-center gap-1.5 rounded-xl py-2 text-[13px] font-medium transition",
                state.view === t.id ? "bg-white/10 text-white shadow-sm" : "text-white/50 hover:text-white/80",
              )}
            >
              <t.icon className="h-4 w-4" />
              {t.label}
            </button>
          ))}
        </nav>
        <div key={state.view} className="scroll-thin flex-1 space-y-3 overflow-y-auto px-4 pb-28 pt-1">
          <PendingRecipe />
          {state.view === "shop" && (
            <>
              <MealOverview />
              <IngredientList />
              <StoreComparison />
              <ShoppingPlan />
              <MealSuggestions />
            </>
          )}
          {state.view === "recipe" && <RecipeView />}
          {state.view === "plan" && <MealPlanner />}
        </div>
      </aside>

      {/* Map overlays (in the area right of the sidebar) */}
      <div className="pointer-events-none absolute inset-y-0 right-0 z-[500] left-[calc(clamp(400px,31vw,500px)+2rem)]">
        <div className="pointer-events-auto absolute right-4 top-4">
          <UserPreferences />
        </div>
        <NavigateSheet />
        <div className="pointer-events-auto absolute bottom-5 left-1/2 w-[min(640px,92%)] -translate-x-1/2">
          <VoiceDock />
        </div>
        <div className="absolute bottom-6 right-5 hidden text-[10px] text-white/35 xl:block">Estimated prices (StatCan Ontario avg × store type) · not live inventory</div>
      </div>
    </div>
  );
}
