import { useState } from "react";
import clsx from "clsx";
import { Crosshair, MapPin } from "lucide-react";
import { useApp } from "../state/AppStore";
import { RADIUS_OPTIONS, type RadiusKm } from "../core/types";
import { Segmented } from "./ui";
import { LOCATION_PRESETS, requestGps, setManualLocation, useGeoStatus } from "./useGeolocation";

export function UserPreferences() {
  const { state, run, patch, derived } = useApp();
  const geo = useGeoStatus();
  const [open, setOpen] = useState(false);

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
          onChange={(r) => run({ tool: "merket_set_preferences", args: { radius_km: r } }, "ui")}
          options={RADIUS_OPTIONS.map((r) => ({ value: r, label: `${r} km` }))}
        />
        <span className="tabular px-1.5 text-[11.5px] text-white/40">{derived.comparison.quotes.length} stores</span>
      </div>

      {open && (
        <div className="fade-in w-72 rounded-2xl glass p-3">
          <p className="mb-2 text-[11.5px] leading-snug text-white/45">{geo.detail || "Locating…"}</p>
          <button
            onClick={() => {
              requestGps(patch);
              setOpen(false);
            }}
            className="mb-2 flex w-full items-center gap-2 rounded-xl bg-white/[0.06] px-3 py-2 text-[13px] text-white/85 hover:bg-white/10"
          >
            <Crosshair className="h-4 w-4 text-[#5ab0ff]" /> Use my GPS location
          </button>
          <div className="mb-1 px-1 text-[10.5px] font-semibold uppercase tracking-wider text-white/35">Or pick a neighbourhood</div>
          {LOCATION_PRESETS.map((p) => (
            <button
              key={p.label}
              onClick={() => {
                setManualLocation(patch, p);
                setOpen(false);
              }}
              className={clsx("block w-full rounded-lg px-3 py-1.5 text-left text-[13px] hover:bg-white/[0.06]", state.location.label === p.label ? "text-mint" : "text-white/70")}
            >
              {p.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
