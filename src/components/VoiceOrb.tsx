import clsx from "clsx";

export type OrbState = "idle" | "processing" | "offline";

/** Animated voice indicator. Purely visual — VoiceOS owns the microphone. */
export function VoiceOrb({ size = 220, state = "idle", onClick }: { size?: number; state?: OrbState; onClick?: () => void }) {
  const processing = state === "processing";
  const offline = state === "offline";
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="VoiceOS voice indicator"
      className="relative grid place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-mint/60"
      style={{ width: size, height: size }}
    >
      {/* expanding rings */}
      {!offline &&
        [0, 1, 2].map((i) => (
          <span
            key={i}
            className="ring-out absolute inset-0 rounded-full border border-mint/40"
            style={{ animationDelay: `${i * 1.05}s`, animationDuration: processing ? "1.6s" : undefined }}
          />
        ))}
      {/* glow */}
      <span
        className={clsx("orb-breathe absolute rounded-full blur-2xl", offline ? "bg-white/5" : "bg-mint/35")}
        style={{ inset: size * 0.12 }}
      />
      {/* body */}
      <span
        className="absolute rounded-full overflow-hidden"
        style={{
          inset: size * 0.2,
          background: offline
            ? "radial-gradient(circle at 35% 30%, #3a424c, #161b21 70%)"
            : "radial-gradient(circle at 32% 28%, #e6ffef 0%, #7cf29c 22%, #1f7a43 62%, #0b2a17 100%)",
          boxShadow: offline ? "none" : "0 0 60px rgba(124,242,156,.35), inset 0 -10px 30px rgba(0,0,0,.35)",
        }}
      >
        <span
          className={clsx("spin-slow absolute -inset-1/4 opacity-50", processing && "!opacity-90")}
          style={{
            background: "conic-gradient(from 0deg, transparent 0 40%, rgba(255,255,255,.55) 50%, transparent 60% 100%)",
            animationDuration: processing ? "1.4s" : undefined,
          }}
        />
      </span>
      {/* equalizer */}
      <span className="relative flex items-center gap-[3px]" style={{ height: size * 0.16 }}>
        {[0.2, 0.5, 0.8, 0.35, 0.65].map((d, i) => (
          <span
            key={i}
            className={clsx("w-[3px] rounded-full", offline ? "bg-white/30" : "bg-[#05230f]/80", (processing || !offline) && "eq-bar")}
            style={{
              height: "100%",
              animationDelay: `${d}s`,
              animationDuration: processing ? "0.55s" : "1.6s",
              animationPlayState: offline ? "paused" : "running",
              width: Math.max(3, size / 60),
            }}
          />
        ))}
      </span>
    </button>
  );
}
