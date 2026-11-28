import { useEffect, useRef } from "react";
import { Car, Footprints, Navigation, TrainFront, X } from "lucide-react";
import { useApp } from "../state/AppStore";
import { STORE_BY_ID } from "../core/data/stores";
import { directionsFor, type NavMode } from "../core/engine/navigation";
import { launchMaps } from "./launchMaps";

/**
 * Shown after "take me there". If a maps app was named we try to open it right
 * away; browsers block pop-ups that aren't from a click, so the sheet always
 * offers one-tap buttons too.
 */
export function NavigateSheet() {
  const { state, patch, run } = useApp();
  const req = state.navRequest;
  const tried = useRef<number | null>(null);
  const stops = (req?.storeIds ?? []).map((id) => STORE_BY_ID[id]).filter(Boolean);
  const links = stops.length ? directionsFor(state.location, stops, req?.mode ?? "driving") : null;

  // A voice request isn't a click, so browsers may block launching the app;
  // try once, and keep the sheet up with one-tap buttons either way.
  useEffect(() => {
    if (!req || !stops.length || tried.current === req.at || !req.app) return;
    tried.current = req.at;
    void launchMaps(req.app, state.location, stops, req.mode);
  }, [req, stops, state.location]);

  const open = (app: "google" | "apple") => (e: React.MouseEvent) => {
    e.preventDefault();
    void launchMaps(app, state.location, stops, req?.mode ?? "driving").then(() => patch({ navRequest: null }));
  };

  if (!req || !links) return null;
  const close = () => patch({ navRequest: null });
  const setMode = (mode: NavMode) => run({ tool: "merket_navigate", args: { mode, app: undefined } }, "ui");

  return (
    <div className="fade-in pointer-events-auto absolute inset-x-0 bottom-28 z-[600] mx-auto w-[min(520px,92%)] rounded-3xl glass p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-mint/80">Let's go</div>
          <div className="mt-0.5 text-[17px] font-semibold text-white">{stops.map((s) => s.name).join(" → ")}</div>
          <div className="text-[12px] text-white/50">{stops.length > 1 ? `${stops.length} stops · ` : ""}{stops[0].address}</div>
        </div>
        <button onClick={close} className="rounded-full p-1.5 text-white/50 hover:bg-white/10 hover:text-white" aria-label="Close">
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-3 inline-flex rounded-xl bg-white/[0.06] p-0.5">
        {([
          ["driving", "Drive", Car],
          ["walking", "Walk", Footprints],
          ["transit", "Transit", TrainFront],
        ] as const).map(([m, label, Icon]) => (
          <button
            key={m}
            onClick={() => setMode(m)}
            className={`flex items-center gap-1.5 rounded-[10px] px-3 py-1.5 text-[12.5px] font-medium ${req.mode === m ? "bg-white/15 text-white" : "text-white/55 hover:text-white"}`}
          >
            <Icon className="h-3.5 w-3.5" /> {label}
          </button>
        ))}
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <a href={links.google} target="_blank" rel="noreferrer" onClick={open("google")} className="flex items-center justify-center gap-2 rounded-2xl bg-white px-4 py-3 text-[14px] font-semibold text-[#1a1a1a] hover:bg-white/90">
          <GoogleMark /> Google Maps
        </a>
        <a href={links.apple[0].url} target="_blank" rel="noreferrer" onClick={open("apple")} className="flex items-center justify-center gap-2 rounded-2xl bg-white/12 px-4 py-3 text-[14px] font-semibold text-white ring-1 ring-white/20 hover:bg-white/20">
          <AppleMark /> Apple Maps
        </a>
      </div>
      {links.apple.length > 1 && (
        <div className="mt-2 text-[11.5px] text-white/50">
          Apple Maps takes one stop at a time:{" "}
          {links.apple.map((a, i) => (
            <a key={a.store} href={a.url} target="_blank" rel="noreferrer" className="mr-2 text-white/80 underline decoration-white/30 hover:text-white">
              {i + 1}. {a.store}
            </a>
          ))}
        </div>
      )}
      <p className="mt-2 flex items-center gap-1.5 text-[11px] text-white/40">
        <Navigation className="h-3 w-3" /> Opens the Maps app if you have it, otherwise the website — directions from {state.location.label.replace(/ \(demo location\)/, "")}.
      </p>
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
