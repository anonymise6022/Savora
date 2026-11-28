import { useMemo, useState } from "react";
import clsx from "clsx";
import { Search } from "lucide-react";
import { useApp } from "../state/AppStore";
import { RECIPES } from "../core/data/recipes";
import { searchRecipes } from "../core/engine/match";
import { Section } from "./ui";

/** Browse/search every recipe (hand-written + TheMealDB + ones VoiceOS created). */
export function RecipeBrowser() {
  const { state, run } = useApp();
  const [q, setQ] = useState("");
  const [cuisine, setCuisine] = useState<string | null>(null);

  const cuisines = useMemo(() => {
    const m = new Map<string, number>();
    RECIPES.forEach((r) => m.set(r.cuisine, (m.get(r.cuisine) ?? 0) + 1));
    return [...m.entries()].filter(([c]) => c !== "International").sort((a, b) => b[1] - a[1]).slice(0, 18);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.libraryVersion]);

  const results = useMemo(() => {
    if (q.trim()) return searchRecipes(q, { limit: 12, cuisine: cuisine ?? undefined }).map((h) => h.recipe);
    const pool = cuisine ? RECIPES.filter((r) => r.cuisine === cuisine) : RECIPES.filter((r) => r.origin === "curated");
    return pool.slice(0, 12);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, cuisine, state.libraryVersion]);

  return (
    <Section title={`Find a recipe · ${RECIPES.length.toLocaleString()} dishes`} icon={<Search className="h-3.5 w-3.5" />}>
      <div className="flex items-center gap-2 rounded-xl bg-white/[0.07] px-3 py-2 ring-1 ring-white/10">
        <Search className="h-4 w-4 text-white/40" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Biryani, jerk chicken, pho, pierogi…"
          className="min-w-0 flex-1 bg-transparent text-[13px] text-white placeholder:text-white/35 outline-none"
        />
      </div>
      <div className="-mx-1 mt-2 flex gap-1.5 overflow-x-auto px-1 pb-1 scroll-thin">
        {cuisines.map(([c, n]) => (
          <button
            key={c}
            onClick={() => setCuisine((x) => (x === c ? null : c))}
            className={clsx("shrink-0 rounded-full px-2.5 py-1 text-[11.5px] font-medium transition", cuisine === c ? "bg-white/20 text-white ring-1 ring-white/30" : "bg-white/[0.06] text-white/65 hover:bg-white/10")}
          >
            {c} <span className="text-white/35">{n}</span>
          </button>
        ))}
      </div>
      <ul className="mt-2 space-y-1.5">
        {results.map((r) => (
          <li key={r.id}>
            <button
              onClick={() => run({ tool: "merket_plan_meal", args: { meal: r.name } }, "ui")}
              className="flex w-full items-center gap-3 rounded-2xl bg-white/[0.04] p-2 text-left ring-1 ring-white/[0.06] transition hover:bg-white/[0.09]"
            >
              {r.image ? (
                <img src={`${r.image}/small`} alt="" loading="lazy" className="h-11 w-11 shrink-0 rounded-xl object-cover" />
              ) : (
                <span className="h-11 w-11 shrink-0 rounded-xl" style={{ background: `linear-gradient(135deg, hsla(${r.hue},80%,55%,.6), hsla(${r.hue},60%,25%,.5))` }} />
              )}
              <div className="min-w-0 flex-1">
                <div className="truncate text-[13.5px] font-semibold text-white">{r.name}</div>
                <div className="truncate text-[11.5px] text-white/50">
                  {r.cuisine} · {r.prepMinutes + r.cookMinutes} min · {r.difficulty} · {r.ingredients.length} ingredients
                </div>
              </div>
              <span className="shrink-0 text-[11.5px] text-mint/80">Price it →</span>
            </button>
          </li>
        ))}
        {!results.length && <li className="py-3 text-center text-[12.5px] text-white/45">No match — just ask VoiceOS for the dish and it'll write a recipe Merket can price.</li>}
      </ul>
    </Section>
  );
}
