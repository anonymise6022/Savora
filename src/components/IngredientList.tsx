import clsx from "clsx";
import { Check, ListChecks, Minus, Plus, Repeat, RotateCcw, ThumbsDown, X } from "lucide-react";
import { useApp } from "../state/AppStore";
import { getIngredient } from "../core/data/ingredients";
import { STORE_BY_ID } from "../core/data/stores";
import { packsFor } from "../core/engine/pricing";
import { findCheaperAlternative } from "../core/engine/planner";
import { basePriceOf } from "../core/data/prices";
import { KINDS } from "../core/data/storeKinds";
import { Badge, money, Section } from "./ui";

export function IngredientList() {
  const { state, derived, run } = useApp();
  const { comparison } = derived;
  if (!state.items.length && !state.removed.length) return null;

  const edit = (args: Parameters<typeof run>[0]["args"]) => run({ tool: "merket_edit_ingredients", args } as Parameters<typeof run>[0], "ui");
  const checked = state.items.filter((i) => i.checked).length;

  return (
    <Section
      title="Ingredients"
      icon={<ListChecks className="h-3.5 w-3.5" />}
      action={
        <span className="tabular text-[12px] text-white/45">
          {checked}/{state.items.length} checked
        </span>
      }
    >
      <ul className="space-y-1">
        {state.items.map((it) => {
          const ing = getIngredient(it.ingredientId);
          const best = comparison.cheapestByIngredient[it.ingredientId];
          const packs = packsFor(it);
          const alt = findCheaperAlternative(state.items, state.location, state.radiusKm, it.ingredientId);
          return (
            <li
              key={it.ingredientId}
              className={clsx("group flex items-center gap-3 rounded-2xl px-2 py-2 transition hover:bg-white/[0.04]", it.checked && "opacity-55", state.lastSwap?.toId === it.ingredientId && "flash")}
            >
              <button
                onClick={() => edit(it.checked ? { uncheck: [it.ingredientId] } : { check: [it.ingredientId] })}
                className={clsx("grid h-5 w-5 shrink-0 place-items-center rounded-md border transition", it.checked ? "border-mint bg-mint text-ink" : "border-white/20 hover:border-white/40")}
                aria-label={it.checked ? "Uncheck" : "Check off"}
              >
                {it.checked && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
              </button>
              <span className="text-lg leading-none">{ing.emoji}</span>
              <div className="min-w-0 flex-1">
                <div className={clsx("flex items-center gap-1.5 truncate text-[14px] font-medium text-white", it.checked && "line-through")}>
                  {ing.name}
                  {it.optional && <span className="text-[10.5px] font-normal text-white/35">optional</span>}
                  {it.substitutedFrom && <Badge tone="good">swap</Badge>}
                  {ing.niche && (
                    <span className="shrink-0 rounded-full px-1.5 py-px text-[10px] font-semibold" style={{ color: KINDS[ing.niche].color, background: `${KINDS[ing.niche].color}1f` }}>
                      {KINDS[ing.niche].short}
                    </span>
                  )}
                </div>
                <div className="truncate text-[11.5px] text-white/45">
                  {it.display} · buy {packs} × {ing.pack.label}
                </div>
              </div>
              <div className="shrink-0 text-right" title={`${basePriceOf(ing).note}. Ontario reference ${money(basePriceOf(ing).price)}/pack; store price is an estimate.`}>
                {best ? (
                  <>
                    <div className="tabular text-[14px] font-semibold text-white">{money(best.unitPrice * packs)}</div>
                    <div className="flex items-center justify-end gap-1 text-[10.5px] text-white/45">
                      {best.onSale && <span className="text-amber">sale ·</span>}
                      <span className="max-w-[110px] truncate">{STORE_BY_ID[best.storeId]?.name}</span>
                      {basePriceOf(ing).source === "statcan" && <span className="text-mint/60" title="Anchored to Statistics Canada">●</span>}
                    </div>
                  </>
                ) : (
                  <Badge tone="bad">Not nearby</Badge>
                )}
              </div>
              {/* Row actions */}
              <div className="flex w-0 shrink-0 items-center gap-0.5 overflow-hidden opacity-0 transition-all group-hover:w-[118px] group-hover:opacity-100">
                <IconBtn title="Fewer" onClick={() => edit({ quantities: [{ ingredient: it.ingredientId, packs: Math.max(1, packs - 1) }] })}>
                  <Minus className="h-3.5 w-3.5" />
                </IconBtn>
                <IconBtn title="More" onClick={() => edit({ quantities: [{ ingredient: it.ingredientId, packs: packs + 1 }] })}>
                  <Plus className="h-3.5 w-3.5" />
                </IconBtn>
                <IconBtn
                  title={alt ? `Swap for ${getIngredient(alt.toId).name} (save ${money(alt.savings)})` : "Already the cheapest option"}
                  disabled={!alt}
                  onClick={() => run({ tool: "merket_cheaper_alternative", args: { ingredient: it.ingredientId } }, "ui")}
                >
                  <Repeat className="h-3.5 w-3.5" />
                </IconBtn>
                <IconBtn title="I don't like this (exclude)" onClick={() => edit({ exclude: [it.ingredientId] })}>
                  <ThumbsDown className="h-3.5 w-3.5" />
                </IconBtn>
                <IconBtn title="Remove" onClick={() => edit({ remove: [it.ingredientId] })}>
                  <X className="h-3.5 w-3.5" />
                </IconBtn>
              </div>
            </li>
          );
        })}
      </ul>

      {(state.removed.length > 0 || state.excluded.length > 0) && (
        <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t hairline pt-3 text-[11.5px] text-white/45">
          <span>Removed:</span>
          {state.removed.map((r) => (
            <button
              key={r.ingredientId}
              onClick={() => edit({ add: [r.ingredientId] })}
              className="inline-flex items-center gap-1 rounded-full bg-white/[0.06] px-2 py-0.5 text-white/65 hover:bg-white/10"
              title="Restore"
            >
              {state.excluded.includes(r.ingredientId) && <ThumbsDown className="h-3 w-3 text-tomato/80" />}
              <span className="line-through decoration-white/30">{getIngredient(r.ingredientId).name}</span>
              <RotateCcw className="h-3 w-3" />
            </button>
          ))}
        </div>
      )}
    </Section>
  );
}

function IconBtn({ children, title, onClick, disabled }: { children: React.ReactNode; title: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      title={title}
      aria-label={title}
      disabled={disabled}
      onClick={onClick}
      className="grid h-6 w-6 place-items-center rounded-lg text-white/55 transition hover:bg-white/10 hover:text-white disabled:opacity-25 disabled:hover:bg-transparent"
    >
      {children}
    </button>
  );
}
