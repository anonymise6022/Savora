import { useMemo, useState } from "react";
import clsx from "clsx";
import { Car, Footprints, Info, Scale, Store as StoreIcon, Star, BadgeDollarSign, MapPin, Gauge, Sparkles, ShoppingBag, Globe2 } from "lucide-react";
import { useApp } from "../state/AppStore";
import type { Priority, StoreKind } from "../core/types";
import { TRIP_COST } from "../core/engine/pricing";
import { KIND_ORDER, KINDS } from "../core/data/storeKinds";
import { PRICE_DATA } from "../core/data/prices";
import { DIRECTORY_META } from "../core/data/stores";
import { haversineKm } from "../core/engine/geo";
import { STORES } from "../core/data/stores";
import { Badge, money, Section } from "./ui";

const PRIORITIES: { value: Priority; label: string; hint: string; icon: typeof Star }[] = [
  { value: "price", label: "Cheapest", hint: "lowest total", icon: BadgeDollarSign },
  { value: "balanced", label: "Balanced", hint: "price + travel", icon: Gauge },
  { value: "distance", label: "Closest", hint: "least travel", icon: MapPin },
  { value: "quality", label: "Quality", hint: "freshest picks", icon: Sparkles },
  { value: "one_stop", label: "One stop", hint: "fewest stores", icon: ShoppingBag },
  { value: "authentic", label: "Authentic", hint: "specialty grocers", icon: Globe2 },
];

export function StoreComparison() {
  const { state, derived, run } = useApp();
  const { comparison } = derived;
  const [limit, setLimit] = useState(8);

  // Which store types exist nearby (ignoring the current type filter), for the chips.
  const nearbyKinds = useMemo(() => {
    const counts = new Map<StoreKind, number>();
    for (const s of STORES) {
      if (haversineKm(state.location, s.location) <= state.radiusKm) counts.set(s.kind, (counts.get(s.kind) ?? 0) + 1);
    }
    return KIND_ORDER.filter((k) => counts.get(k) && k !== "seafood").map((k) => ({ kind: k, n: counts.get(k)! }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.location, state.radiusKm, state.directoryVersion]);

  if (!state.items.length) return null;

  const quotes = comparison.quotes;
  const cheapest = [...quotes].filter((q) => q.complete).sort((a, b) => a.subtotal - b.subtotal)[0];
  const closest = quotes.reduce<(typeof quotes)[number] | undefined>((m, q) => (!m || q.distanceKm < m.distanceKm ? q : m), undefined);
  const primary = comparison.recommended?.stops.map((s) => s.store.id) ?? [];
  const active = new Set(state.storeKinds ?? []);
  const toggleKind = (k: StoreKind | null) => {
    if (!k) return run({ tool: "savora_set_preferences", args: { any_store_type: true } }, "ui");
    const next = new Set(active);
    if (next.has(k)) next.delete(k);
    else next.add(k);
    run({ tool: "savora_set_preferences", args: next.size ? { store_types: [...next] } : { any_store_type: true } }, "ui");
  };
  const visible = quotes.slice(0, limit);

  return (
    <Section
      title="Compare stores"
      icon={<StoreIcon className="h-3.5 w-3.5" />}
    >
      {/* What to optimise for */}
      <div className="mb-3 grid grid-cols-3 gap-1.5">
        {PRIORITIES.map((p) => (
          <button
            key={p.value}
            onClick={() => run({ tool: "savora_set_preferences", args: { priority: p.value } }, "ui")}
            title={p.hint}
            className={clsx(
              "flex flex-col items-start rounded-xl px-2.5 py-2 text-left transition ring-1",
              state.priority === p.value ? "bg-white/[0.16] text-white ring-white/30" : "bg-white/[0.04] text-white/65 ring-white/[0.06] hover:bg-white/[0.08]",
            )}
          >
            <span className="flex items-center gap-1.5 text-[12.5px] font-semibold">
              <p.icon className="h-3.5 w-3.5" /> {p.label}
            </span>
            <span className="text-[10.5px] text-white/45">{p.hint}</span>
          </button>
        ))}
      </div>

      {/* Store-type filter */}
      <div className="-mx-1 mb-3 flex gap-1.5 overflow-x-auto px-1 pb-1 scroll-thin">
        <Chip on={!active.size} onClick={() => toggleKind(null)}>
          All
        </Chip>
        {nearbyKinds.map(({ kind, n }) => (
          <Chip key={kind} on={active.has(kind)} onClick={() => toggleKind(kind)} color={KINDS[kind].color}>
            {KINDS[kind].short} <span className="text-white/35">{n}</span>
          </Chip>
        ))}
      </div>

      {quotes.length === 0 ? (
        <p className="text-[13px] text-white/50">No matching stores within {state.radiusKm} km. Try a wider radius or another store type.</p>
      ) : (
        <ul className="space-y-1.5">
          {visible.map((q) => {
            const inPlan = primary.includes(q.store.id);
            const k = KINDS[q.store.kind];
            return (
              <li key={q.store.id}>
                <button
                  onClick={() => run({ tool: "savora_another_store", args: { store: q.store.id } }, "ui")}
                  className={clsx(
                    "flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition",
                    inPlan ? "bg-mint/[0.09] ring-1 ring-mint/30" : "bg-white/[0.025] hover:bg-white/[0.05]",
                  )}
                >
                  <span className="h-9 w-1.5 shrink-0 rounded-full" style={{ background: q.store.color }} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-[14px] font-semibold text-white">{q.store.name}</span>
                      {cheapest?.store.id === q.store.id && <Badge tone="good">Cheapest basket</Badge>}
                      {closest?.store.id === q.store.id && cheapest?.store.id !== q.store.id && <Badge>Closest</Badge>}
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 text-[11.5px] text-white/45">
                      <span className="truncate font-medium" style={{ color: k.color }}>
                        {q.store.cuisines?.length ? q.store.cuisines.slice(0, 2).join(" · ") : k.short}
                      </span>
                      <span className="tabular shrink-0">{q.distanceKm.toFixed(1)} km</span>
                      <span className="inline-flex shrink-0 items-center gap-1">
                        {q.travel.mode === "walk" ? <Footprints className="h-3 w-3" /> : <Car className="h-3 w-3" />}
                        {q.travel.minutes} min
                      </span>
                      <span className={clsx("shrink-0", !q.complete && "text-amber")}>
                        {q.available}/{q.total}
                      </span>
                      <span className="inline-flex shrink-0 items-center gap-0.5" title="Estimated quality / freshness (by store type)">
                        <Star className="h-3 w-3" />
                        {q.quality.toFixed(1)}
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
      {quotes.length > limit && (
        <button onClick={() => setLimit((l) => l + 12)} className="mt-2 w-full rounded-xl py-2 text-[12.5px] text-white/55 hover:bg-white/[0.04] hover:text-white/80">
          Show more ({quotes.length - limit} more stores)
        </button>
      )}

      {comparison.splitVerdict && (
        <div className={clsx("mt-3 flex gap-2.5 rounded-2xl px-3 py-2.5 text-[12.5px] leading-snug", comparison.splitVerdict.worthIt ? "bg-mint/[0.07] text-mint/90" : "bg-white/[0.04] text-white/65")}>
          <Scale className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{comparison.splitVerdict.text}</span>
        </div>
      )}
      <p className="mt-2 flex items-start gap-1.5 text-[10.5px] leading-snug text-white/35">
        <Info className="mt-px h-3 w-3 shrink-0" />
        <span>
          Compares whole baskets, not single items. Prices are <b className="text-white/50">estimates</b>: official{" "}
          <a href={PRICE_DATA.statcanUrl} target="_blank" rel="noreferrer" className="underline decoration-white/20 hover:text-white/60">
            Statistics Canada Ontario averages
          </a>{" "}
          adjusted for each store type — not live shelf prices. Stores: {DIRECTORY_META.label}. Trips valued at ${TRIP_COST.perKm.toFixed(2)}/km + $
          {(TRIP_COST.perMinute * 60).toFixed(0)}/h.
        </span>
      </p>
    </Section>
  );
}

function Chip({ children, on, onClick, color }: { children: React.ReactNode; on: boolean; onClick: () => void; color?: string }) {
  return (
    <button
      onClick={onClick}
      className={clsx(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-medium transition",
        on ? "bg-white/15 text-white ring-1 ring-white/25" : "bg-white/[0.04] text-white/60 hover:bg-white/[0.08]",
      )}
    >
      {color && <span className="h-2 w-2 rounded-full" style={{ background: color }} />}
      {children}
    </button>
  );
}
