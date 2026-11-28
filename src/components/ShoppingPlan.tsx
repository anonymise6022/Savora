import { useState } from "react";
import { Car, Check, Copy, Footprints, ListPlus, Navigation, RotateCcw, Route } from "lucide-react";
import { useApp } from "../state/AppStore";
import { getIngredient } from "../core/data/ingredients";
import { Badge, money, Section } from "./ui";

export function ShoppingPlan() {
  const { state, derived, run } = useApp();
  const plan = derived.comparison.recommended;
  const [copied, setCopied] = useState(false);
  if (!state.items.length || !plan) return null;

  const directionsUrl = () => {
    const o = `${state.location.lat},${state.location.lng}`;
    const stops = plan.stops.map((s) => `${s.store.location.lat},${s.store.location.lng}`);
    const p = new URLSearchParams({ api: "1", origin: o, destination: stops[stops.length - 1], travelmode: plan.mode === "walk" ? "walking" : "driving" });
    if (stops.length > 1) p.set("waypoints", stops.slice(0, -1).join("|"));
    return `https://www.google.com/maps/dir/?${p.toString()}`;
  };

  const copyList = async () => {
    const text = [
      `${derived.recipe?.name ?? "Shopping list"} — ${money(plan.itemsTotal)} (simulated estimate)`,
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
          <button onClick={() => run({ tool: "merket_another_store", args: { reset: true } }, "ui")} className="inline-flex items-center gap-1 text-[11.5px] text-amber hover:text-amber/80">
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
        </div>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2">
        <a
          href={directionsUrl()}
          target="_blank"
          rel="noreferrer"
          className="col-span-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-mint px-3 py-2.5 text-[13px] font-semibold text-ink transition hover:brightness-110"
        >
          <Navigation className="h-4 w-4" /> Directions
        </a>
        <button
          onClick={() => run({ tool: "merket_shopping_list", args: { action: "add_all" } }, "ui")}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-white/10 px-3 py-2.5 text-[13px] font-medium text-white hover:bg-white/15"
        >
          {state.listSaved ? <Check className="h-4 w-4 text-mint" /> : <ListPlus className="h-4 w-4" />}
          {state.listSaved ? "Saved" : "Add all"}
        </button>
        <button onClick={copyList} className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-white/10 px-3 py-2.5 text-[13px] font-medium text-white hover:bg-white/15">
          {copied ? <Check className="h-4 w-4 text-mint" /> : <Copy className="h-4 w-4" />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
    </Section>
  );
}
