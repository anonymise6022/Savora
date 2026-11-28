import { Clock, Flame, Minus, Plus, Users } from "lucide-react";
import { useApp } from "../state/AppStore";
import { Badge, EmptyHint, money, Stat } from "./ui";

export function MealOverview() {
  const { state, derived, run } = useApp();
  const { recipe, total, perServing, comparison } = derived;
  if (!recipe) return <EmptyHint>Hold your VoiceOS key and say what you'd like to cook.</EmptyHint>;

  const overBudget = state.budget != null && total > state.budget;
  const setServings = (n: number) => run({ tool: "savora_plan_meal", args: { meal: recipe.name, servings: n } }, "ui");

  return (
    <section
      key={recipe.id}
      className="rise relative overflow-hidden rounded-3xl p-5"
      style={{ background: `linear-gradient(135deg, hsla(${recipe.hue},85%,55%,.20), hsla(${recipe.hue},60%,30%,.06) 55%, rgba(255,255,255,.02))`, border: "1px solid rgba(255,255,255,.07)" }}
    >
      <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full blur-3xl" style={{ background: `hsla(${recipe.hue},90%,60%,.25)` }} />
      <div className="relative">
        <div className="mb-2 flex flex-wrap items-center gap-1.5">
          <Badge tone="good">{recipe.difficulty}</Badge>
          <Badge>{recipe.cuisine}</Badge>
          {recipe.tags.slice(0, 2).map((t) => (
            <Badge key={t}>{t}</Badge>
          ))}
        </div>
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <h1 className="text-[28px] font-semibold leading-tight tracking-tight text-white">{recipe.name}</h1>
            {recipe.nativeName && <div className="text-[14px] text-white/60">{recipe.nativeName}</div>}
          </div>
          {recipe.image && <img src={`${recipe.image}/small`} alt="" className="h-16 w-16 shrink-0 rounded-2xl object-cover ring-1 ring-white/15" />}
        </div>
        <p className="mt-1.5 text-[13.5px] leading-relaxed text-white/60">{recipe.description}</p>

        <div className="mt-4 grid grid-cols-2 gap-2">
          <Stat
            big
            label="Estimated total"
            value={money(total)}
            sub={
              overBudget ? (
                <span className="text-tomato">{money(total - state.budget!)} over {money(state.budget!)} budget</span>
              ) : comparison.savingsVsPriciest > 0.01 ? (
                <span className="text-mint">Saves {money(comparison.savingsVsPriciest)} vs priciest store</span>
              ) : (
                "checkout total"
              )
            }
          />
          <Stat big label="Per serving" value={money(perServing)} sub="ingredients actually used" />
          <Stat
            label="Time"
            value={
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-4 w-4 text-white/40" />
                {recipe.prepMinutes + recipe.cookMinutes} min
              </span>
            }
            sub={`${recipe.prepMinutes} prep · ${recipe.cookMinutes} cook`}
          />
          <div className="rounded-2xl bg-white/[0.035] px-3 py-2.5">
            <div className="text-[11px] font-medium text-white/45">Servings</div>
            <div className="mt-0.5 flex items-center justify-between">
              <button onClick={() => setServings(Math.max(1, state.servings - 1))} className="rounded-lg bg-white/8 p-1 text-white/70 hover:bg-white/15" aria-label="Fewer servings">
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="tabular inline-flex items-center gap-1.5 text-[17px] font-semibold">
                <Users className="h-4 w-4 text-white/40" />
                {state.servings}
              </span>
              <button onClick={() => setServings(Math.min(12, state.servings + 1))} className="rounded-lg bg-white/8 p-1 text-white/70 hover:bg-white/15" aria-label="More servings">
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="text-[11px] text-white/45 inline-flex items-center gap-1">
              <Flame className="h-3 w-3" /> {recipe.difficulty.toLowerCase()} level
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
