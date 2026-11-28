import { useState } from "react";
import { Car, Check, Copy, Footprints, ListPlus, RotateCcw, Route } from "lucide-react";
import { directionsFor } from "../core/engine/navigation";
import { AppleMark, GoogleMark } from "./NavigateSheet";
import { launchMaps } from "./launchMaps";
import { useApp } from "../state/AppStore";
import { getIngredient } from "../core/data/ingredients";
import { Badge, money, Section } from "./ui";

export function ShoppingPlan() {
  const { state, derived, run } = useApp();
  const plan = derived.comparison.recommended;
  const [copied, setCopied] = useState(false);
  if (!state.items.length || !plan) return null;

  const links = directionsFor(state.location, plan.stops.map((s) => s.store), "driving");

  const copyList = async () => {
    const text = [
      `${derived.recipe?.name ?? "Shopping list"} — ${money(plan.itemsTotal)} (estimate — StatCan Ontario avg × store type)`,
      ...plan.stops.flatMap((s) => [``, `${s.store.name} — ${s.store.address}`, ...s.items.map((i) => `☐ ${getIngredient(i.ingredientId).name} ×${i.packs}  ${money(i.total)}`)]),
    ].join("\n");
    await navigator.clipboard.writeText(text).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <Section
      title="Shopping plan"
      icon={<Route className="h-3.5 w-3.5" />}
      action={
        state.forcedStoreId ? (
          <button onClick={() => run({ tool: "savora_another_store", args: { reset: true } }, "ui")} className="inline-flex items-center gap-1 text-[11.5px] text-amber hover:text-amber/80">
            <RotateCcw className="h-3 w-3" /> Back to recommended
          </button>
        ) : (
          <Badge tone="good">Recommended</Badge>
        )
      }
    >
      <ol className="space-y-3">
        {plan.stops.map((s, i) => (
          <li key={s.store.id} className="rounded-2xl bg-white/[0.03] p-3">
            <div className="flex items-start gap-3">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-mint text-[13px] font-bold text-ink">{i + 1}</span>
              <div className="min-w-0 flex-1">
                <div className="text-[14.5px] font-semibold text-white">{s.store.name}</div>
                <div className="truncate text-[11.5px] text-white/45">{s.store.address}</div>
              </div>
              <div className="tabular text-[15px] font-semibold text-white">{money(s.subtotal)}</div>
            </div>
            <ul className="mt-2 grid grid-cols-1 gap-x-3 gap-y-1 pl-10 text-[12.5px] text-white/65">
              {s.items.map((it) => (
                <li key={it.ingredientId} className="flex items-center justify-between gap-2">
                  <span className="truncate">
                    {getIngredient(it.ingredientId).name}
                    {it.packs > 1 && <span className="text-white/40"> ×{it.packs}</span>}
                    {it.onSale && <span className="ml-1 text-[10.5px] text-amber">sale</span>}
                  </span>
                  <span className="tabular text-white/50">{money(it.total)}</span>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>

      {plan.unavailable.length > 0 && (
        <p className="mt-2 text-[12px] text-amber">Not available within {state.radiusKm} km: {plan.unavailable.map((id) => getIngredient(id).name).join(", ")}</p>
      )}

      <div className="mt-3 flex items-end justify-between rounded-2xl bg-white/[0.04] px-4 py-3">
        <div>
          <div className="text-[11px] font-medium text-white/45">Total estimated spend</div>
          <div className="tabular text-[28px] font-semibold leading-8 tracking-tight text-white">{money(plan.itemsTotal)}</div>
        </div>
        <div className="text-right text-[12px] text-white/55">
          <div className="inline-flex items-center gap-1.5">
            {plan.mode === "walk" ? <Footprints className="h-3.5 w-3.5" /> : <Car className="h-3.5 w-3.5" />}
            ~{plan.routeMinutes} min {plan.mode === "walk" ? "walk" : "drive"}
          </div>
          <div className="tabular">{plan.routeKm.toFixed(1)} km round trip</div>
          <div className="tabular">
            {plan.stops.length} stop{plan.stops.length > 1 ? "s" : ""} · quality {plan.quality.toFixed(1)}/10
          </div>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <a
          href={links.google}
          target="_blank"
          rel="noreferrer"
          onClick={(e) => {
            e.preventDefault();
            void launchMaps("google", state.location, plan.stops.map((s) => s.store), "driving");
          }}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-3 py-2.5 text-[13px] font-semibold text-[#1a1a1a] transition hover:bg-white/90"
          title="Turn-by-turn driving directions with every stop"
        >
          <GoogleMark /> Drive · Google Maps
        </a>
        <a
          href={links.apple[0].url}
          target="_blank"
          rel="noreferrer"
          onClick={(e) => {
            e.preventDefault();
            void launchMaps("apple", state.location, plan.stops.map((s) => s.store), "driving");
          }}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-white/12 px-3 py-2.5 text-[13px] font-semibold text-white ring-1 ring-white/20 transition hover:bg-white/20"
          title={plan.stops.length > 1 ? "Apple Maps takes one stop at a time — this opens the first stop" : "Driving directions in Apple Maps"}
        >
          <AppleMark /> Drive · Apple Maps
        </a>
      </div>
      <div className="mt-2 grid grid-cols-3 gap-2">
        <button
          onClick={() => run({ tool: "savora_navigate", args: { mode: "driving" } }, "ui")}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-white/[0.07] px-3 py-2 text-[12.5px] font-medium text-white/85 ring-1 ring-white/10 hover:bg-white/12"
          title="See the route inside Savora (walk, drive or transit)"
        >
          <Route className="h-4 w-4" /> Route in app
        </button>
        <button
          onClick={() => run({ tool: "savora_shopping_list", args: { action: "add_all" } }, "ui")}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-white/[0.07] px-3 py-2 text-[12.5px] font-medium text-white/85 ring-1 ring-white/10 hover:bg-white/12"
        >
          {state.listSaved ? <Check className="h-4 w-4 text-mint" /> : <ListPlus className="h-4 w-4" />}
          {state.listSaved ? "Saved" : "Add all"}
        </button>
        <button onClick={copyList} className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-white/[0.07] px-3 py-2 text-[12.5px] font-medium text-white/85 ring-1 ring-white/10 hover:bg-white/12">
          {copied ? <Check className="h-4 w-4 text-mint" /> : <Copy className="h-4 w-4" />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
    </Section>
  );
}
