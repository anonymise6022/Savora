import { useState } from "react";
import clsx from "clsx";
import { useVoiceOS } from "../voiceos/VoiceOSProvider";
import { mcpUrl } from "../voiceos/pairing";

export function VoiceStatusChip({ className }: { className?: string }) {
  const { linked, bridge, processing } = useVoiceOS();
  const label = processing ? "VoiceOS · working" : linked ? "VoiceOS linked" : bridge === "offline" ? "App bridge offline" : "VoiceOS not linked";
  const tone = processing ? "bg-amber" : linked ? "bg-mint" : "bg-white/30";
  return (
    <span className={clsx("inline-flex items-center gap-2 rounded-full glass-soft px-3 py-1.5 text-xs font-medium text-white/80", className)}>
      <span className="relative flex h-2 w-2">
        {(linked || processing) && <span className={clsx("absolute inset-0 rounded-full opacity-60 ring-out", tone)} />}
        <span className={clsx("relative h-2 w-2 rounded-full", tone)} />
      </span>
      {label}
    </span>
  );
}

export function Keycap({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="inline-flex min-w-7 items-center justify-center rounded-md border border-white/15 border-b-white/25 bg-white/[0.06] px-1.5 py-0.5 font-sans text-[11px] font-semibold text-white/85 shadow-[inset_0_-1px_0_rgba(255,255,255,0.08)]">
      {children}
    </kbd>
  );
}

export function TalkHint({ compact = false }: { compact?: boolean }) {
  return (
    <span className={clsx("inline-flex items-center gap-1.5 text-white/55", compact ? "text-[11px]" : "text-sm")}>
      Hold <Keycap>⌃ control</Keycap>
      <Keycap>⌥ option</Keycap>
      {compact ? "to talk" : "(your VoiceOS Agent key) and speak"}
    </span>
  );
}

export function SetupSteps() {
  const [copied, setCopied] = useState(false);
  const url = mcpUrl();
  const copy = async () => {
    await navigator.clipboard.writeText(url).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };
  return (
    <ol className="space-y-2 text-left text-[13px] leading-relaxed text-white/70">
      <li>
        <span className="text-white/90">1.</span> In VoiceOS open <b className="text-white/90">Apps → Custom → Create</b>.
      </li>
      <li>
        <span className="text-white/90">2.</span> Paste your Merket link and press <b className="text-white/90">Generate</b>:
        <div className="mt-1.5 flex items-center gap-2 rounded-xl bg-black/25 px-3 py-2 ring-1 ring-white/10">
          <code className="min-w-0 flex-1 truncate text-[12px] text-mint">{url}</code>
          <button onClick={copy} className="shrink-0 rounded-lg bg-white/10 px-2 py-1 text-[11.5px] font-semibold text-white hover:bg-white/20">
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
        <div className="mt-1 text-[11px] text-white/40">This link is yours — it only controls Merket in this browser.</div>
      </li>
      <li>
        <span className="text-white/90">3.</span> Keep this tab open, hold <b className="text-white/90">⌃ control + ⌥ option</b> and say what you want to cook.
      </li>
    </ol>
  );
}
