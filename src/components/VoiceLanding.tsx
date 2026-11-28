import { useState } from "react";
import { MapContainer } from "react-leaflet";
import { BaseTiles } from "./BaseTiles";
import { ChevronDown, MapPin } from "lucide-react";
import { useApp } from "../state/AppStore";
import { useVoiceOS, TOOL_LABELS } from "../voiceos/VoiceOSProvider";
import { VoiceOrb } from "./VoiceOrb";
import { SetupSteps, TalkHint, VoiceStatusChip } from "./VoiceStatus";
import { TextFallback } from "./TextFallback";
import { Logo } from "./Logo";
import { useGeoStatus } from "./useGeolocation";

export function VoiceLanding() {
  const { state, lastVoice } = useApp();
  const { linked, processing, lastCall } = useVoiceOS();
  const geo = useGeoStatus();
  const [hint, setHint] = useState(false);
  const [typing, setTyping] = useState(false);
  const [setup, setSetup] = useState(false);
  const failed = lastVoice && !lastVoice.ok ? lastVoice : null;

  return (
    <div className="relative h-full w-full overflow-hidden bg-ink">
      {/* Atmosphere: the city map, heavily blurred */}
      <div className="pointer-events-none absolute inset-0 scale-110 opacity-70 blur-[14px]">
        <MapContainer
          center={[state.location.lat, state.location.lng]}
          zoom={14}
          zoomControl={false}
          attributionControl={false}
          dragging={false}
          scrollWheelZoom={false}
          doubleClickZoom={false}
          keyboard={false}
          className="h-full w-full"
        >
          <BaseTiles />
        </MapContainer>
      </div>
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(60% 50% at 20% 10%, rgba(255,106,77,.20), transparent 60%), radial-gradient(50% 45% at 85% 90%, rgba(124,242,156,.16), transparent 60%), radial-gradient(90% 70% at 50% 50%, rgba(7,9,12,.35), rgba(7,9,12,.92))",
        }}
      />

      {/* Top bar */}
      <header className="relative z-10 flex items-center justify-between px-8 py-6">
        <Logo />
        <div className="flex items-center gap-3">
          <span className="hidden items-center gap-1.5 text-xs text-white/45 md:inline-flex">
            <MapPin className="h-3.5 w-3.5" />
            {state.location.source === "gps" ? "Using your location" : state.location.label}
          </span>
          <VoiceStatusChip />
        </div>
      </header>

      {/* Center stage */}
      <main className="relative z-10 flex h-[calc(100%-88px)] flex-col items-center justify-center px-6 pb-16 text-center">
        <div className="rise">
          <VoiceOrb size={230} state={processing ? "processing" : linked ? "idle" : "offline"} onClick={() => setHint(true)} />
        </div>

        <h1 className="rise mt-10 text-5xl font-semibold tracking-tight text-white md:text-6xl" style={{ animationDelay: "80ms" }}>
          {processing ? (
            <span className="font-serif italic font-normal">{TOOL_LABELS[processing.tool]}…</span>
          ) : (
            <>
              Tell us what you're <span className="font-serif italic font-normal text-mint">craving.</span>
            </>
          )}
        </h1>

        <p className="rise mt-5 max-w-xl text-[17px] leading-relaxed text-white/55" style={{ animationDelay: "160ms" }}>
          {processing && lastCall?.args?.meal ? (
            <>Heard: “{String(lastCall.args.meal)}”</>
          ) : (
            <>“I want to make tomato soup, but I'm on a budget. Where can I find the ingredients nearby?”</>
          )}
        </p>

        <div className="rise mt-8 flex flex-col items-center gap-4" style={{ animationDelay: "240ms" }}>
          <div className={hint ? "rounded-full bg-mint/10 px-4 py-2 ring-1 ring-mint/30 transition" : "px-4 py-2"}>
            <TalkHint />
          </div>
          {failed && <p className="max-w-md text-sm text-tomato/90">{failed.say}</p>}
          {!linked && (
            <div className="flex flex-col items-center">
              <button onClick={() => setSetup((s) => !s)} className="inline-flex items-center gap-1 text-xs text-white/40 hover:text-white/70">
                Connect the Merket VoiceOS integration <ChevronDown className={`h-3.5 w-3.5 transition ${setup ? "rotate-180" : ""}`} />
              </button>
              {setup && (
                <div className="fade-in mt-3 rounded-2xl glass px-5 py-4">
                  <SetupSteps />
                </div>
              )}
            </div>
          )}
        </div>
      </main>

      {/* Footer: honest fallback + geo note */}
      <footer className="absolute inset-x-0 bottom-0 z-10 flex items-end justify-between gap-6 px-8 pb-6">
        <p className="max-w-sm text-[11px] leading-relaxed text-white/30">
          {geo.detail || "Requesting location…"} Prices shown are simulated demo estimates.
        </p>
        <div className="w-80">
          {typing ? (
            <TextFallback autoFocus />
          ) : (
            <button onClick={() => setTyping(true)} className="ml-auto block text-right text-[11px] text-white/30 hover:text-white/60">
              Can't talk right now? Type instead (fallback)
            </button>
          )}
        </div>
      </footer>
    </div>
  );
}
