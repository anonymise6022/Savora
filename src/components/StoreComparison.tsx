import clsx from "clsx";
import { Car, Footprints, Info, Scale, Store as StoreIcon } from "lucide-react";
import { useApp } from "../state/AppStore";
import type { Priority } from "../core/types";
import { TRIP_COST } from "../core/engine/pricing";
import { Badge, money, Section, Segmented } from "./ui";

export function StoreComparison() {
  const { state, derived, run } = useApp();
  const { comparison } = derived;
  if (!state.items.length) return null;

  const quotes = comparison.quotes;
  const cheapest = [...quotes].filter((q) => q.complete).sort((a, b) => a.subtotal - b.subtotal)[0];
  const closest = [...quotes].sort((a, b) => a.distanceKm - b.distanceKm)[0];
  const primary = comparison.recommended?.stops.map((s) => s.store.id) ?? [];

  return (
    <Section
      title="Compare stores"
      icon={<StoreIcon className="h-3.5 w-3.5" />}
      action={
        <Segmented<Priority>
          size="sm"
          value={state.priority}
          onChange={(p) => run({ tool: "merket_set_preferences", args: { priority: p } }, "ui")}
          options={[
            { value: "price", label: "Cheapest" },
            { value: "distance", label: "Closest" },
            { value: "balanced", label: "Balanced" },
          ]}
        />
      }
    >
      {quotes.length === 0 ? (
        <p className="text-[13px] text-white/50">No stores within {state.radiusKm} km. Try a wider radius.</p>
      ) : (
        <ul className="space-y-1.5">
          {quotes.map((q) => {
            const inPlan = primary.includes(q.store.id);
            return (
              <li key={q.store.id}>
                <button
                  onClick={() => run({ tool: "merket_another_store", args: { store: q.store.id } }, "ui")}
                  className={clsx(
                    "flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition",
                    inPlan ? "bg-mint/[0.09] ring-1 ring-mint/30" : "bg-white/[0.025] hover:bg-white/[0.05]",
                  )}
                >
                  <span className="h-8 w-1.5 shrink-0 rounded-full" style={{ background: q.store.color }} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-[14px] font-semibold text-white">{q.store.name}</span>
                      {cheapest?.store.id === q.store.id && <Badge tone="good">Cheapest basket</Badge>}
                      {closest?.store.id === q.store.id && cheapest?.store.id !== q.store.id && <Badge>Closest</Badge>}
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 text-[11.5px] text-white/45">
                      <span className="tabular">{q.distanceKm.toFixed(1)} km</span>
                      <span className="inline-flex items-center gap-1">
                        {q.travel.mode === "walk" ? <Footprints className="h-3 w-3" /> : <Car className="h-3 w-3" />}
                        {q.travel.minutes} min
                      </span>
                      <span className={clsx(!q.complete && "text-amber")}>
                        {q.available}/{q.total} items
                      </span>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="tabular text-[17px] font-semibold text-white">{money(q.subtotal)}</div>
                    {!q.complete && <div className="text-[10.5px] text-amber">partial basket</div>}
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {comparison.splitVerdict && (
        <div className={clsx("mt-3 flex gap-2.5 rounded-2xl px-3 py-2.5 text-[12.5px] leading-snug", comparison.splitVerdict.worthIt ? "bg-mint/[0.07] text-mint/90" : "bg-white/[0.04] text-white/65")}>
          <Scale className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{comparison.splitVerdict.text}</span>
        </div>
      )}
      <p className="mt-2 flex items-start gap-1.5 text-[10.5px] leading-snug text-white/35">
        <Info className="mt-px h-3 w-3 shrink-0" />
        Totals compare the whole basket, not single items. Trips are valued at ${TRIP_COST.perKm.toFixed(2)}/km + ${(TRIP_COST.perMinute * 60).toFixed(0)}/h of your time. Prices are simulated estimates.
      </p>
    </Section>
  );
}
