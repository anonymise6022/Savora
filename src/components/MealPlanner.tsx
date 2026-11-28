import { useState } from "react";
import clsx from "clsx";
import { CalendarDays, Recycle, Sparkles, Wallet } from "lucide-react";
import { useApp } from "../state/AppStore";
import { getIngredient } from "../core/data/ingredients";
import { RECIPE_BY_ID } from "../core/data/recipes";
import { packsFor } from "../core/engine/pricing";
import { Badge, money, Section, Segmented, Stat } from "./ui";

export function MealPlanner() {
  const { state, run, setView } = useApp();
  const plan = state.mealPlan;
  const [days, setDays] = useState(plan?.days.length ?? 3);
  const [budget, setBudget] = useState(plan?.budget ?? state.budget ?? 30);

  const generate = () => run({ tool: "merket_meal_plan", args: { days, budget } }, "ui");
  const pct = plan?.budget ? Math.min(100, (plan.total / plan.budget) * 100) : 0;

  return (
    <>
      <Section title="Plan a few days" icon={<CalendarDays className="h-3.5 w-3.5" />}>
        <p className="mb-3 text-[13px] leading-relaxed text-white/55">Dinners that share ingredients, so you buy fewer packs and waste less. Try saying “make me a meal plan for 3 days under $30”.</p>
        <div className="flex flex-wrap items-center gap-3">
          <Segmented<number> value={days} onChange={setDays} options={[2, 3, 4, 5].map((d) => ({ value: d, label: `${d} days` }))} />
          <label className="flex flex-1 items-center gap-2 rounded-xl bg-white/[0.05] px-3 py-1.5 text-[13px] text-white/70">
            <Wallet className="h-4 w-4 text-white/40" />
            <span className="text-white/45">Budget</span>
            <span className="text-white/45">$</span>
            <input
              type="number"
              min={5}
              max={300}
              value={budget}
              onChange={(e) => setBudget(Math.max(1, Number(e.target.value) || 0))}
              className="tabular w-14 bg-transparent font-semibold text-white outline-none"
            />
          </label>
        </div>
        <button onClick={generate} className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-mint py-2.5 text-[13.5px] font-semibold text-ink hover:brightness-110">
          <Sparkles className="h-4 w-4" /> {plan ? "Regenerate plan" : "Generate plan"}
        </button>
      </Section>

      {plan && (
        <>
          <Section title={`${plan.days.length}-day plan`} action={<Badge tone={plan.underBudget ? "good" : "bad"}>{plan.underBudget ? "Under budget" : "Over budget"}</Badge>}>
            <div className="grid grid-cols-3 gap-2">
              <Stat label="Total" value={money(plan.total)} />
              <Stat label="Per dinner" value={money(plan.costPerMeal)} />
              <Stat label="Reuse saves" value={<span className="text-mint">{money(plan.reuseSavings)}</span>} />
            </div>
            {plan.budget != null && (
              <div className="mt-3">
                <div className="mb-1 flex justify-between text-[11.5px] text-white/45">
                  <span>{money(plan.total)} of {money(plan.budget)}</span>
                  <span>{plan.underBudget ? `${money(plan.budget - plan.total)} left` : `${money(plan.total - plan.budget)} over`}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-white/10">
                  <div className={clsx("h-full rounded-full transition-all", plan.underBudget ? "bg-mint" : "bg-tomato")} style={{ width: `${pct}%` }} />
                </div>
              </div>
            )}
            <ol className="mt-3 space-y-2">
              {plan.days.map((d) => {
                const r = RECIPE_BY_ID[d.recipeId];
                return (
                  <li key={d.day} className="flex items-center gap-3 rounded-2xl bg-white/[0.03] p-3">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-[12px] font-bold text-white" style={{ background: `linear-gradient(135deg, hsla(${r.hue},85%,55%,.6), hsla(${r.hue},60%,25%,.5))` }}>
                      D{d.day}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-[14px] font-semibold text-white">{d.recipeName}</div>
                      <div className="text-[11.5px] text-white/45">
                        Serves {d.servings} · {r.prepMinutes + r.cookMinutes} min · {r.difficulty}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
            {plan.sharedIngredients.length > 0 && (
              <p className="mt-3 flex gap-2 text-[12.5px] leading-snug text-white/60">
                <Recycle className="mt-0.5 h-4 w-4 shrink-0 text-mint" />
                Shared across meals: {plan.sharedIngredients.map((id) => getIngredient(id).name.toLowerCase()).join(", ")}.
              </p>
            )}
            {plan.adjustments?.length ? <p className="mt-2 text-[12px] text-amber/90">To fit your budget: {plan.adjustments.join("; ")}.</p> : null}
          </Section>

          <Section title="Combined shopping list" action={<button onClick={() => setView("shop")} className="text-[12px] text-mint hover:text-mint/80">See stores →</button>}>
            <ul className="grid grid-cols-1 gap-1 text-[13px]">
              {plan.items.map((it) => (
                <li key={it.ingredientId} className="flex items-center gap-2 text-white/75">
                  <span>{getIngredient(it.ingredientId).emoji}</span>
                  <span className="flex-1 truncate">{getIngredient(it.ingredientId).name}</span>
                  <span className="text-[11.5px] text-white/40">
                    {packsFor(it)} × {getIngredient(it.ingredientId).pack.label}
                  </span>
                  {it.recipes.length > 1 && <Badge tone="good">×{it.recipes.length} meals</Badge>}
                </li>
              ))}
            </ul>
          </Section>
        </>
      )}
    </>
  );
}
