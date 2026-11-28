import { useState } from "react";
import clsx from "clsx";
import { Check, ChefHat, Clock, Lightbulb } from "lucide-react";
import { useApp } from "../state/AppStore";
import { getIngredient } from "../core/data/ingredients";
import { Section } from "./ui";
import { RecipeBrowser } from "./RecipeBrowser";
import { ExternalLink, PlayCircle } from "lucide-react";

export function RecipeView() {
  const { state, derived } = useApp();
  const recipe = derived.recipe;
  const [done, setDone] = useState<Record<string, boolean>>({});
  if (!recipe) return <RecipeBrowser />;

  const key = (i: number) => `${recipe.id}:${i}`;
  const progress = recipe.steps.filter((_, i) => done[key(i)]).length;

  return (
    <>
      <section className="rise rounded-3xl p-5" style={{ background: `linear-gradient(135deg, hsla(${recipe.hue},85%,55%,.18), rgba(255,255,255,.02))`, border: "1px solid rgba(255,255,255,.07)" }}>
        <div className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.12em] text-white/45">
          <ChefHat className="h-3.5 w-3.5" /> Beginner recipe
        </div>
        {recipe.image && <img src={recipe.image} alt="" className="mb-3 mt-2 h-40 w-full rounded-2xl object-cover ring-1 ring-white/10" />}
        <h1 className="mt-1 text-[26px] font-semibold tracking-tight text-white">{recipe.name}</h1>
        {recipe.nativeName && <div className="text-[14px] text-white/55">{recipe.nativeName}</div>}
        <div className="mt-1 flex items-center gap-3 text-[13px] text-white/55">
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" /> {recipe.prepMinutes + recipe.cookMinutes} min
          </span>
          <span>Serves {state.servings}</span>
          <span>{recipe.difficulty}</span>
          <span>{recipe.cuisine}</span>
        </div>
        {(recipe.sourceUrl || recipe.videoUrl || recipe.origin !== "curated") && (
          <div className="mt-2 flex flex-wrap items-center gap-3 text-[12px] text-white/50">
            {recipe.origin === "mealdb" && <span>Recipe: TheMealDB</span>}
            {recipe.origin === "custom" && <span>Recipe written by VoiceOS</span>}
            {recipe.sourceUrl && (
              <a href={recipe.sourceUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-white">
                <ExternalLink className="h-3 w-3" /> Original
              </a>
            )}
            {recipe.videoUrl && (
              <a href={recipe.videoUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-white">
                <PlayCircle className="h-3 w-3" /> Video
              </a>
            )}
          </div>
        )}
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
          <div className="h-full rounded-full bg-mint transition-all" style={{ width: `${(progress / recipe.steps.length) * 100}%` }} />
        </div>
      </section>

      <Section title="You'll need">
        <ul className="grid grid-cols-1 gap-1.5 text-[13px]">
          {state.items.map((it) => (
            <li key={it.ingredientId} className="flex items-center gap-2 text-white/75">
              <span>{getIngredient(it.ingredientId).emoji}</span>
              <span className="flex-1">{getIngredient(it.ingredientId).name}</span>
              <span className="text-white/45">{it.display}</span>
            </li>
          ))}
        </ul>
        {recipe.pantry?.length ? <p className="mt-2 text-[12px] text-white/40">From your pantry: {recipe.pantry.join(", ")}</p> : null}
        {recipe.ingredients.some((ri) => !state.items.some((i) => i.ingredientId === ri.id || i.substitutedFrom === ri.id)) && (
          <p className="mt-1 text-[12px] text-amber/80">
            Leaving out:{" "}
            {recipe.ingredients
              .filter((ri) => !state.items.some((i) => i.ingredientId === ri.id || i.substitutedFrom === ri.id))
              .map((ri) => getIngredient(ri.id).name.toLowerCase())
              .join(", ")}{" "}
            — just skip it in the steps below.
          </p>
        )}
      </Section>

      <Section title={`Steps · ${progress}/${recipe.steps.length}`}>
        <ol className="space-y-2">
          {recipe.steps.map((s, i) => {
            const isDone = !!done[key(i)];
            return (
              <li key={i}>
                <button
                  onClick={() => setDone((d) => ({ ...d, [key(i)]: !isDone }))}
                  className={clsx("flex w-full gap-3 rounded-2xl p-3 text-left transition", isDone ? "bg-mint/[0.06]" : "bg-white/[0.03] hover:bg-white/[0.05]")}
                >
                  <span className={clsx("grid h-7 w-7 shrink-0 place-items-center rounded-full text-[13px] font-bold", isDone ? "bg-mint text-ink" : "bg-white/10 text-white/80")}>
                    {isDone ? <Check className="h-4 w-4" strokeWidth={3} /> : i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className={clsx("text-[14.5px] font-semibold", isDone ? "text-white/50 line-through" : "text-white")}>{s.title}</span>
                      {s.minutes ? <span className="tabular shrink-0 text-[11.5px] text-white/40">{s.minutes} min</span> : null}
                    </div>
                    <p className={clsx("mt-1 text-[13px] leading-relaxed", isDone ? "text-white/35" : "text-white/65")}>{s.detail}</p>
                  </div>
                </button>
              </li>
            );
          })}
        </ol>
      </Section>

      <RecipeBrowser />
      {recipe.tips?.length ? (
        <Section title="Tips" icon={<Lightbulb className="h-3.5 w-3.5" />}>
          <ul className="space-y-1.5 text-[13px] text-white/65">
            {recipe.tips.map((t) => (
              <li key={t}>• {t}</li>
            ))}
          </ul>
        </Section>
      ) : null}
    </>
  );
}
