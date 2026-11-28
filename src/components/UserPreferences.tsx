import { useState } from "react";
import clsx from "clsx";
import { Crosshair, Loader2, MapPin, Search } from "lucide-react";
import { useApp } from "../state/AppStore";
import { RADIUS_OPTIONS, type RadiusKm } from "../core/types";
import { DIRECTORY_META } from "../core/data/stores";
import { Segmented } from "./ui";
import { LOCATION_PRESETS, requestGps, searchPlaces, setManualLocation, useGeoStatus } from "./useGeolocation";

export function UserPreferences() {
  const { state, run, patch, derived } = useApp();
  const geo = useGeoStatus();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [results, setResults] = useState<{ label: string; lat: number; lng: number }[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const search = async () => {
    if (!q.trim()) return;
    setBusy(true);
    setErr(null);
    try {
      const r = await searchPlaces(q);
      setResults(r);
      if (!r.length) setErr("No places in Ontario matched that.");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Search failed");
    } finally {
      setBusy(false);
    }
  };
  const choose = (p: { label: string; lat: number; lng: number }) => {
    setManualLocation(patch, p);
    setOpen(false);
    setResults(null);
    setQ("");
  };

  return (
    <div className="flex flex-col items-end gap-2">
      <div className="flex items-center gap-2 rounded-2xl glass p-1.5">
        <button
          onClick={() => setOpen((o) => !o)}
          className="flex max-w-[220px] items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[12.5px] text-white/75 hover:bg-white/[0.06]"
          title={geo.detail}
        >
          <MapPin className={clsx("h-3.5 w-3.5 shrink-0", state.location.source === "gps" ? "text-[#5ab0ff]" : "text-white/45")} />
          <span className="truncate">{state.location.label}</span>
        </button>
        <span className="h-5 w-px bg-white/10" />
        <span className="pl-1 text-[11.5px] text-white/40">Within</span>
        <Segmented<RadiusKm>
          size="sm"
          value={state.radiusKm}
          onChange={(r) => run({ tool: "savora_set_preferences", args: { radius_km: r } }, "ui")}
          options={RADIUS_OPTIONS.map((r) => ({ value: r, label: `${r} km` }))}
        />
        <span className="tabular px-1.5 text-[11.5px] text-white/40" title={DIRECTORY_META.label}>
          {derived.comparison.quotes.length.toLocaleString()} stores
        </span>
      </div>

      {open && (
        <div className="fade-in w-80 rounded-2xl glass p-3">
          <div className="flex items-center gap-2 rounded-xl bg-white/[0.06] px-3 py-2">
            <Search className="h-4 w-4 text-white/40" />
            <input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && search()}
              placeholder="Search any Ontario address or city"
              className="min-w-0 flex-1 bg-transparent text-[13px] text-white placeholder:text-white/35 outline-none"
            />
            {busy && <Loader2 className="h-4 w-4 animate-spin text-white/50" />}
          </div>
          {err && <p className="mt-1.5 px-1 text-[11.5px] text-tomato">{err}</p>}
          {results?.map((p) => (
            <button key={`${p.lat},${p.lng}`} onClick={() => choose(p)} className="mt-1 block w-full truncate rounded-lg px-3 py-1.5 text-left text-[13px] text-white/80 hover:bg-white/[0.06]">
              {p.label}
            </button>
          ))}
          <button
            onClick={() => {
              requestGps(patch);
              setOpen(false);
            }}
            className="mt-2 flex w-full items-center gap-2 rounded-xl bg-white/[0.06] px-3 py-2 text-[13px] text-white/85 hover:bg-white/10"
          >
            <Crosshair className="h-4 w-4 text-[#5ab0ff]" /> Use my GPS location
          </button>
          <p className="mt-2 px-1 text-[11px] leading-snug text-white/40">{geo.detail}</p>
          <div className="mb-1 mt-2 px-1 text-[10.5px] font-semibold uppercase tracking-wider text-white/35">Popular spots</div>
          <div className="grid grid-cols-2 gap-0.5">
            {LOCATION_PRESETS.map((p) => (
              <button
                key={p.label}
                onClick={() => choose(p)}
                className={clsx("truncate rounded-lg px-2.5 py-1.5 text-left text-[12px] hover:bg-white/[0.06]", state.location.label === p.label ? "text-mint" : "text-white/65")}
              >
                {p.label}
              </button>
            ))}
          </div>
          <p className="mt-2 px-1 text-[10.5px] text-white/30">{DIRECTORY_META.label}. Search by OpenStreetMap Nominatim.</p>
        </div>
      )}
    </div>
  );
}
