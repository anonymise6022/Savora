import { useMemo, useState } from "react";
import clsx from "clsx";
import { ChevronDown, Mic, MapPin } from "lucide-react";
import { useApp } from "../state/AppStore";
import { useVoiceOS, TOOL_LABELS } from "../voiceos/VoiceOSProvider";
import { SetupSteps, Keycap } from "./VoiceStatus";
import { TextFallback } from "./TextFallback";
import { Logo } from "./Logo";
import { useGeoStatus } from "./useGeolocation";
import { BackdropMap } from "./BackdropMap";
import { STORES, DIRECTORY_META } from "../core/data/stores";
import { KINDS } from "../core/data/storeKinds";
import { PRICE_DATA } from "../core/data/prices";
import { haversineKm } from "../core/engine/geo";
import type { Store, StoreKind } from "../core/types";
import { parseTypedRequest } from "../voiceos/textFallback";
import { prepareCommand } from "../voiceos/prepare";
import { PendingRecipe } from "./PendingRecipe";

const TRY = [
  "Tomato soup, as cheap as possible",
  "Mapo tofu — where do I get doubanjiang?",
  "Jamaican jerk chicken, I live in Markham",
  "Three days of dinners for $30",
  "Pad Thai near Richmond Hill",
];

const monthLabel = (ref: string) => {
  const [y, m] = ref.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleString("en-CA", { month: "long", year: "numeric" });
};

/** A handful of real nearby stores, one per kind, so the variety is visible. */
function useNearby(center: { lat: number; lng: number }, version: number) {
  return useMemo(() => {
    const within = STORES.map((s) => ({ s, d: haversineKm(center, s.location) }))
      .filter((x) => x.d <= 5)
      .sort((a, b) => a.d - b.d);
    const order: StoreKind[] = ["discount", "asian", "south_asian", "middle_eastern", "produce", "supermarket", "latin", "caribbean_african", "european", "premium"];
    const picked: { s: Store; d: number }[] = [];
    for (const k of order) {
      const hit = within.find((x) => x.s.kind === k);
      if (hit) picked.push(hit);
      if (picked.length === 5) break;
    }
    const count3 = within.filter((x) => x.d <= 3).length;
    return { picked, count3 };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [center.lat, center.lng, version]);
}

export function VoiceLanding() {
  const { state, run, lastVoice, patch, derived } = useApp();
  const derivedRecipeName = derived.recipe?.name;
  const { linked, processing, lastCall } = useVoiceOS();
  const geo = useGeoStatus();
  const [typing, setTyping] = useState(false);
  const [setup, setSetup] = useState(false);
  const { picked, count3 } = useNearby(state.location, state.directoryVersion);
  const failed = lastVoice && !lastVoice.ok ? lastVoice : null;
  const area = state.location.source === "gps" ? "you" : state.location.label.replace(/ \(demo location\)/, "");

  const tryIt = async (text: string) => {
    const cmd = parseTypedRequest(text, false);
    if (cmd) run(await prepareCommand(cmd), "text-fallback");
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-ink">
      {/* The real city, softly out of focus */}
      <div className="pointer-events-none absolute inset-0 opacity-90 blur-[1.5px]">
        <BackdropMap center={state.location} />
      </div>
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#1a130c]/95 via-[#1a130c]/72 to-[#1a130c]/5" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-[#1a130c]/85 to-transparent" />

      <header className="relative z-10 flex items-center justify-between px-10 py-7">
        <Logo />
        <div className="flex items-center gap-2 rounded-full glass px-3 py-1.5 text-[12px] text-white/75">
          <span className={clsx("h-2 w-2 rounded-full", processing ? "bg-amber" : linked ? "bg-mint" : "bg-white/35")} />
          {processing ? "VoiceOS is working…" : linked ? "VoiceOS connected" : "VoiceOS not connected"}
        </div>
      </header>

      <main className="relative z-10 mx-auto grid h-[calc(100%-100px)] max-w-[1320px] grid-cols-12 items-center gap-10 px-10 pb-16">
        {/* Left: the ask */}
        <section className="col-span-12 lg:col-span-7">
          <div className="rise flex items-center gap-1.5 text-[13px] font-medium text-white/60">
            <MapPin className="h-3.5 w-3.5 text-mint" />
            Groceries near {area}
          </div>

          <h1 className="rise mt-4 text-[56px] font-bold leading-[1.02] tracking-[-0.03em] text-white md:text-[68px]" style={{ animationDelay: "60ms" }}>
            {processing ? `${TOOL_LABELS[processing.tool]}…` : state.pendingRecipe ? `Making ${state.pendingRecipe.name}…` : "What are you cooking tonight?"}
          </h1>

          <p className="rise mt-5 max-w-[560px] text-[17px] leading-[1.6] text-white/70" style={{ animationDelay: "120ms" }}>
            {processing && lastCall?.args?.meal ? (
              <>Heard “{String(lastCall.args.meal)}”. Pricing it at stores near you.</>
            ) : (
              <>
                Say a dish out loud. Savora picks a simple recipe, prices every ingredient at{" "}
                <b className="font-semibold text-white">{count3.toLocaleString()} stores within 3 km</b> — from No Frills to T&T to the halal butcher down the street — and
                maps the cheapest trip.
              </>
            )}
          </p>

          {state.pendingRecipe && <PendingRecipe variant="hero" />}

          {/* Talk card */}
          <div className="rise mt-8 flex max-w-[560px] items-center gap-4 rounded-3xl glass p-4" style={{ animationDelay: "180ms" }}>
            <div className={clsx("grid h-14 w-14 shrink-0 place-items-center rounded-2xl", linked ? "bg-mint text-ink" : "bg-white/10 text-white/70")}>
              {processing ? (
                <span className="flex h-6 items-center gap-[3px]">
                  {[0.1, 0.35, 0.6, 0.25, 0.5].map((d) => (
                    <span key={d} className="eq-bar w-[3px] rounded-full bg-ink" style={{ height: "100%", animationDelay: `${d}s`, animationDuration: "0.6s" }} />
                  ))}
                </span>
              ) : (
                <Mic className="h-6 w-6" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 text-[15px] font-medium text-white">
                Hold <Keycap>⌃ control</Keycap> <Keycap>⌥ option</Keycap> and just say it.
              </div>
              <div className="mt-1 text-[12.5px] text-white/55">
                {linked ? (
                  "VoiceOS will send your request to Savora."
                ) : (
                  <button onClick={() => setSetup((s) => !s)} className="inline-flex items-center gap-1 text-white/70 underline decoration-white/25 underline-offset-2 hover:text-white">
                    Connect VoiceOS first <ChevronDown className={`h-3.5 w-3.5 transition ${setup ? "rotate-180" : ""}`} />
                  </button>
                )}
              </div>
            </div>
          </div>
          {setup && !linked && (
            <div className="fade-in mt-3 max-w-[560px] rounded-2xl glass px-5 py-4">
              <SetupSteps />
            </div>
          )}
          {failed && <p className="mt-3 max-w-[560px] text-[13.5px] text-tomato">{failed.say}</p>}

          {/* Pick up where you left off */}
          {state.items.length > 0 && derivedRecipeName && (
            <button
              onClick={() => patch({ phase: "dashboard" })}
              className="rise mt-5 inline-flex items-center gap-2 rounded-full bg-mint/15 px-4 py-2 text-[13px] font-medium text-mint ring-1 ring-mint/30 hover:bg-mint/25"
            >
              Continue with {derivedRecipeName} →
            </button>
          )}

          {/* Examples */}
          <div className="rise mt-7 max-w-[600px]" style={{ animationDelay: "240ms" }}>
            <div className="mb-2 text-[12px] text-white/45">People ask things like — tap one to try it</div>
            <div className="flex flex-wrap gap-2">
              {TRY.map((t) => (
                <button key={t} onClick={() => tryIt(t)} className="rounded-full glass-soft px-3.5 py-2 text-[13px] text-white/85 transition hover:bg-white/15">
                  “{t}”
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Right: what's actually around you */}
        <aside className="rise col-span-12 hidden lg:col-span-5 lg:block" style={{ animationDelay: "200ms" }}>
          <div className="ml-auto max-w-[400px] rounded-3xl glass p-5">
            <div className="flex items-baseline justify-between">
              <h2 className="text-[15px] font-semibold text-white">Near you right now</h2>
              <span className="text-[11.5px] text-white/45">{count3.toLocaleString()} stores · 3 km</span>
            </div>
            <ul className="mt-3 divide-y divide-white/[0.07]">
              {picked.map(({ s, d }) => (
                <li key={s.id} className="flex items-center gap-3 py-2.5">
                  <span className="h-8 w-1.5 shrink-0 rounded-full" style={{ background: s.color }} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[14px] font-medium text-white">{s.name}</div>
                    <div className="truncate text-[11.5px]" style={{ color: KINDS[s.kind].color }}>
                      {s.cuisines?.length ? s.cuisines.join(" · ") : KINDS[s.kind].label}
                    </div>
                  </div>
                  <span className="tabular shrink-0 text-[12.5px] text-white/55">{d < 1 ? `${Math.round(d * 1000)} m` : `${d.toFixed(1)} km`}</span>
                </li>
              ))}
              {!picked.length && <li className="py-3 text-[13px] text-white/50">Loading stores…</li>}
            </ul>
            <p className="mt-3 border-t border-white/[0.07] pt-3 text-[11.5px] leading-relaxed text-white/45">
              Prices are estimates built on Statistics Canada's Ontario averages ({monthLabel(PRICE_DATA.statcanRefDate)}), adjusted for each kind of store.
            </p>
          </div>
        </aside>
      </main>

      <footer className="absolute inset-x-0 bottom-0 z-10 flex items-end justify-between gap-6 px-10 pb-6">
        <p className="max-w-lg text-[11px] leading-relaxed text-white/40">
          {geo.detail ? `${geo.detail} · ` : ""}
          {DIRECTORY_META.label}
        </p>
        <div className="w-80">
          {typing ? (
            <TextFallback autoFocus placeholder="Search a dish, store or place…" />
          ) : (
            <button onClick={() => setTyping(true)} className="ml-auto block text-right text-[11.5px] text-white/45 hover:text-white/75">
              Can't talk right now? Type instead
            </button>
          )}
        </div>
      </footer>
    </div>
  );
}
