import { useEffect, useRef } from "react";
import { ArrowLeft, Car, ExternalLink, Footprints, TrainFront } from "lucide-react";
import { useApp } from "../state/AppStore";
import { STORE_BY_ID } from "../core/data/stores";
import { directionsFor, type NavMode } from "../core/engine/navigation";
import { haversineKm } from "../core/engine/geo";
import { detectPlatform, launchMaps } from "./launchMaps";

const ll = (p: { lat: number; lng: number }) => `${p.lat.toFixed(6)},${p.lng.toFixed(6)}`;

/** Google's keyless embed of a directions route (no API key needed). */
function embedUrl(origin: { lat: number; lng: number }, stops: { location: { lat: number; lng: number } }[], mode: NavMode) {
  const flag = mode === "walking" ? "w" : mode === "transit" ? "r" : "d";
  const daddr = stops.map((s) => ll(s.location)).join("+to:");
  return `https://maps.google.com/maps?saddr=${ll(origin)}&daddr=${daddr}&dirflg=${flag}&output=embed`;
}

/**
 * Directions INSIDE Savora, so this tab (and the VoiceOS connection) stays put.
 * "Back" returns to the map; the Google/Apple buttons open the real maps app
 * in a new tab or the native app.
 */
export function NavigateSheet() {
  const { state, patch, run } = useApp();
  const req = state.navRequest;
  const tried = useRef<number | null>(null);
  const stops = (req?.storeIds ?? []).map((id) => STORE_BY_ID[id]).filter(Boolean);
  const mode = req?.mode ?? "driving";

  // Only auto-launch when it can't take this tab away: Apple Maps opens the native app on Mac/iOS.
  useEffect(() => {
    if (!req || !stops.length || tried.current === req.at || req.app !== "apple") return;
    tried.current = req.at;
    const p = detectPlatform();
    if (p === "mac" || p === "ios") void launchMaps("apple", state.location, stops, mode);
  }, [req, stops, state.location, mode]);

  if (!req || !stops.length) return null;
  const links = directionsFor(state.location, stops, mode);
  const back = () => patch({ navRequest: null });
  const setMode = (m: NavMode) => run({ tool: "savora_navigate", args: { mode: m, store: stops.length === 1 ? stops[0].id : undefined } }, "ui");
  const open = (app: "google" | "apple") => (e: React.MouseEvent) => {
    e.preventDefault();
    void launchMaps(app, state.location, stops, mode);
  };

  return (
    <div className="fade-in pointer-events-auto absolute inset-x-4 bottom-28 top-20 z-[600] flex flex-col overflow-hidden rounded-3xl glass">
      <div className="flex items-center gap-3 px-4 py-3">
        <button onClick={back} className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-2 text-[13px] font-semibold text-white ring-1 ring-white/15 hover:bg-white/20">
          <ArrowLeft className="h-4 w-4" /> Back to map
        </button>
        <div className="min-w-0 flex-1">
          <div className="truncate text-[15px] font-semibold text-white">Route to {stops.map((s) => s.name).join(" → ")}</div>
          <div className="truncate text-[11.5px] text-white/55">From {state.location.label.replace(/ \(demo location\)/, "")} · say “go back” to close</div>
        </div>
        <div className="inline-flex rounded-xl bg-white/[0.06] p-0.5">
          {([
            ["driving", "Drive", Car],
            ["walking", "Walk", Footprints],
            ["transit", "Transit", TrainFront],
          ] as const).map(([m, label, Icon]) => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={`flex items-center gap-1.5 rounded-[10px] px-2.5 py-1.5 text-[12px] font-medium ${mode === m ? "bg-white/15 text-white" : "text-white/55 hover:text-white"}`}
            >
              <Icon className="h-3.5 w-3.5" /> {label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex min-h-0 flex-1 gap-3 px-4 pb-4">
        <iframe
          key={`${mode}-${req.at}`}
          title="Route preview"
          src={embedUrl(state.location, stops, mode)}
          className="h-full min-w-0 flex-1 rounded-2xl bg-[#d4ba9d] ring-1 ring-white/15"
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
        />
        <div className="flex w-64 shrink-0 flex-col gap-2">
          <ol className="space-y-1.5">
            {stops.map((s, i) => (
              <li key={s.id} className="rounded-2xl bg-white/[0.06] p-3 ring-1 ring-white/[0.08]">
                <div className="flex items-center gap-2">
                  <span className="grid h-6 w-6 place-items-center rounded-full bg-mint text-[12px] font-bold text-ink">{i + 1}</span>
                  <span className="truncate text-[13.5px] font-semibold text-white">{s.name}</span>
                </div>
                <div className="mt-1 truncate pl-8 text-[11.5px] text-white/55">{s.address}</div>
                <div className="pl-8 text-[11.5px] text-white/45">{haversineKm(i === 0 ? state.location : stops[i - 1].location, s.location).toFixed(1)} km</div>
              </li>
            ))}
          </ol>
          <div className="mt-auto space-y-2">
            <a href={links.google} target="_blank" rel="noreferrer" onClick={open("google")} className="flex items-center justify-center gap-2 rounded-2xl bg-white px-3 py-2.5 text-[13px] font-semibold text-[#1a1a1a] hover:bg-white/90">
              <GoogleMark /> Open Google Maps <ExternalLink className="h-3.5 w-3.5 opacity-60" />
            </a>
            <a href={links.apple[0].url} target="_blank" rel="noreferrer" onClick={open("apple")} className="flex items-center justify-center gap-2 rounded-2xl bg-white/12 px-3 py-2.5 text-[13px] font-semibold text-white ring-1 ring-white/20 hover:bg-white/20">
              <AppleMark /> Open Apple Maps <ExternalLink className="h-3.5 w-3.5 opacity-60" />
            </a>
            <p className="text-[10.5px] leading-snug text-white/45">Opens the app if you have it, otherwise a new tab — Savora stays open here so VoiceOS keeps working.</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden>
      <path fill="#34A853" d="M12 22s7-7.2 7-12.2A7 7 0 0 0 5 9.8C5 14.8 12 22 12 22z" />
      <path fill="#4285F4" d="M12 2a7 7 0 0 1 7 7.8c0 1.4-.6 3-1.4 4.6L12 9.8z" />
      <path fill="#FBBC04" d="M6.4 14.4C5.6 12.8 5 11.2 5 9.8A7 7 0 0 1 8 4.1l4 5.7z" />
      <path fill="#EA4335" d="M8 4.1A7 7 0 0 1 12 2v7.8z" />
      <circle cx="12" cy="9.5" r="2.6" fill="#fff" />
    </svg>
  );
}

export function AppleMark() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden>
      <rect width="24" height="24" rx="6" fill="#4cd964" />
      <path d="M4 18 20 6" stroke="#fff" strokeWidth="2.4" />
      <path d="M13 4v16" stroke="#ffd60a" strokeWidth="2" />
      <path d="m15.5 15.5 3 3-1.5-4.5-4.5-1.5z" fill="#0a84ff" />
    </svg>
  );
}
