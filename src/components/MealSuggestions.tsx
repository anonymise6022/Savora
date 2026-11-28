import { ArrowRight, Sparkles } from "lucide-react";
import { useApp } from "../state/AppStore";
import { RECIPE_BY_ID } from "../core/data/recipes";
import { getIngredient } from "../core/data/ingredients";
import { money, Section } from "./ui";

export function MealSuggestions() {
  const { state, run } = useApp();
  if (!state.items.length) return null;

  return (
    <Section title="Cook next with these" icon={<Sparkles className="h-3.5 w-3.5" />}>
      {state.suggestions.length === 0 ? (
        <button
          onClick={() => run({ tool: "merket_suggest_meal", args: {} }, "ui")}
          className="flex w-full items-center justify-between rounded-2xl bg-white/[0.03] px-3 py-3 text-left text-[13px] text-white/70 hover:bg-white/[0.06]"
        >
          Find another cheap meal that reuses these ingredients
          <ArrowRight className="h-4 w-4" />
        </button>
      ) : (
        <ul className="space-y-2">
          {state.suggestions.map((s, i) => {
            const r = RECIPE_BY_ID[s.recipeId];
            return (
              <li key={s.recipeId} className="rise flex items-center gap-3 rounded-2xl bg-white/[0.03] p-3" style={{ animationDelay: `${i * 70}ms` }}>
                <span className="h-10 w-10 shrink-0 rounded-xl" style={{ background: `linear-gradient(135deg, hsla(${r.hue},85%,58%,.55), hsla(${r.hue},60%,28%,.4))` }} />
                <div className="min-w-0 flex-1">
                  <div className="text-[14px] font-semibold text-white">{s.recipeName}</div>
                  <div className="truncate text-[11.5px] text-white/50">
                    Reuses {s.reused.map((id) => getIngredient(id).name.toLowerCase()).join(", ")}
                  </div>
                </div>
                <div className="text-right">
                  <div className="tabular text-[14px] font-semibold text-mint">+{money(s.extraCost)}</div>
                  <button onClick={() => run({ tool: "merket_plan_meal", args: { meal: s.recipeName } }, "ui")} className="text-[11.5px] text-white/55 hover:text-white">
                    Cook this →
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Section>
  );
}
