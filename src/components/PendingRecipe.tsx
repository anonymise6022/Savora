import { useEffect, useState } from "react";
import { Sparkles, X } from "lucide-react";
import { useApp } from "../state/AppStore";
import { useVoiceOS } from "../voiceos/VoiceOSProvider";

/**
 * Shown while VoiceOS writes a recipe for a dish that isn't in the library,
 * so the app visibly keeps working instead of looking stuck. If no recipe
 * arrives quickly (or the request was typed), offer close dishes to tap.
 */
export function PendingRecipe({ variant = "card" }: { variant?: "card" | "hero" }) {
  const { state, run, patch } = useApp();
  const { linked } = useVoiceOS();
  const p = state.pendingRecipe;
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!p) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [p]);
  if (!p) return null;

  const age = now - p.at;
  const showIdeas = p.typed || !linked || age > 9000;
  const bars = (
    <span className="flex h-5 items-center gap-[3px]">
      {[0.1, 0.35, 0.6, 0.25, 0.5].map((d) => (
        <span key={d} className="eq-bar w-[3px] rounded-full bg-mint" style={{ height: "100%", animationDelay: `${d}s`, animationDuration: "0.7s" }} />
      ))}
    </span>
  );

  return (
    <div className={variant === "hero" ? "fade-in mt-6 max-w-[560px]" : "fade-in rounded-3xl glass-soft p-4"}>
      <div className="flex items-start gap-3">
        <div className="mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-mint/15 ring-1 ring-mint/30">{bars}</div>
        <div className="min-w-0 flex-1">
          <div className="text-[15px] font-semibold text-white">Putting together a recipe for {p.name}…</div>
          <div className="mt-0.5 text-[12.5px] leading-snug text-white/60">
            {p.typed || !linked
              ? "Ask VoiceOS for it to get a recipe written and priced — or start with a dish below."
              : "VoiceOS is writing a simple version. Savora will price every ingredient at stores near you."}
          </div>
        </div>
        <button onClick={() => patch({ pendingRecipe: null })} className="rounded-full p-1 text-white/40 hover:bg-white/10 hover:text-white" aria-label="Dismiss">
          <X className="h-4 w-4" />
        </button>
      </div>
      {showIdeas && p.ideas.length > 0 && (
        <div className="fade-in mt-3 pl-[52px]">
          <div className="mb-1.5 flex items-center gap-1 text-[11.5px] text-white/50">
            <Sparkles className="h-3 w-3" /> Close to what you asked for
          </div>
          <div className="flex flex-wrap gap-1.5">
            {p.ideas.map((idea) => (
              <button
                key={idea}
                onClick={() => run({ tool: "savora_plan_meal", args: { meal: idea } }, "ui")}
                className="rounded-full bg-white/[0.08] px-3 py-1.5 text-[12.5px] text-white/85 ring-1 ring-white/10 hover:bg-white/15"
              >
                {idea}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
