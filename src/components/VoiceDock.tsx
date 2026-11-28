import { useEffect, useState } from "react";
import clsx from "clsx";
import { Home, Keyboard, X } from "lucide-react";
import { useApp } from "../state/AppStore";
import { useVoiceOS, TOOL_LABELS } from "../voiceos/VoiceOSProvider";
import { VoiceOrb } from "./VoiceOrb";
import { TalkHint } from "./VoiceStatus";
import { TextFallback } from "./TextFallback";

const EXAMPLES = [
  "“I hate onions. Remove them.”",
  "“Only show stores within 1 kilometre.”",
  "“Find me another cheap meal using these ingredients.”",
  "“Show me a cheaper alternative.”",
  "“Actually, I'd rather spend less time driving.”",
  "“Make me a meal plan for 3 days under $30.”",
  "“Show me how to make this.”",
];

/** Persistent voice control: VoiceOS is always one key-hold away. */
export function VoiceDock() {
  const { lastVoice, run } = useApp();
  const { linked, processing } = useVoiceOS();
  const [typing, setTyping] = useState(false);
  const [ex, setEx] = useState(0);
  const [fresh, setFresh] = useState(false);

  useEffect(() => {
    const t = setInterval(() => setEx((e) => (e + 1) % EXAMPLES.length), 4200);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (!lastVoice) return;
    setFresh(true);
    const t = setTimeout(() => setFresh(false), 9000);
    return () => clearTimeout(t);
  }, [lastVoice?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const showReply = fresh && lastVoice && !processing;

  return (
    <div className="relative">
      {typing && (
        <div className="fade-in absolute bottom-full mb-3 w-full rounded-2xl glass p-3">
          <div className="mb-2 flex items-center justify-between px-1">
            <span className="text-[11px] font-medium uppercase tracking-wider text-white/50">Search something new</span>
            <button onClick={() => setTyping(false)} className="text-white/40 hover:text-white/80" aria-label="Close">
              <X className="h-4 w-4" />
            </button>
          </div>
          <TextFallback autoFocus placeholder="A dish, a store type, or a place — e.g. “biryani near Brampton”" onDone={() => setTyping(false)} />
        </div>
      )}
      <div className={clsx("flex items-center gap-3 rounded-full glass py-2 pl-2 pr-3 transition", processing && "ring-1 ring-mint/40")}>
        {/* Tap the voice control to search for something new */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => setTyping((t) => !t)}
          onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && setTyping((t) => !t)}
          className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-full text-left outline-none"
          title="Search for something new (or hold ⌃ control + ⌥ option to talk to VoiceOS)"
        >
        <VoiceOrb size={52} state={processing ? "processing" : linked ? "idle" : "offline"} />
        <div className="min-w-0 flex-1">
          {processing ? (
            <>
              <div className="text-[11px] font-medium uppercase tracking-wider text-mint/80">VoiceOS</div>
              <div className="truncate text-[15px] font-medium text-white">{TOOL_LABELS[processing.tool]}…</div>
            </>
          ) : showReply ? (
            <div key={lastVoice.id} className="fade-in">
              <div className={clsx("text-[11px] font-medium uppercase tracking-wider", lastVoice.ok ? "text-mint/80" : "text-tomato/90")}>
                {lastVoice.source === "voiceos" ? "VoiceOS" : "Typed"} · {lastVoice.label}
              </div>
              <div className="line-clamp-2 text-[13px] leading-snug text-white/80">{lastVoice.say}</div>
            </div>
          ) : (
            <>
              <div className="text-[11px] font-medium uppercase tracking-wider text-white/40">{linked ? "Ask VoiceOS · or tap to search" : "Tap to search · VoiceOS not linked"}</div>
              <div key={ex} className="fade-in truncate text-[14px] text-white/75">{EXAMPLES[ex]}</div>
            </>
          )}
        </div>
        </div>
        <div className="hidden shrink-0 lg:block">
          <TalkHint compact />
        </div>
        <button
          onClick={() => run({ tool: "merket_go_home", args: {} }, "ui")}
          className="shrink-0 rounded-full p-2 text-white/50 transition hover:bg-white/10 hover:text-white"
          title="Home — start a new search"
        >
          <Home className="h-4 w-4" />
        </button>
        <button
          onClick={() => setTyping((t) => !t)}
          className={clsx("shrink-0 rounded-full p-2 transition", typing ? "bg-white/15 text-white" : "text-white/40 hover:bg-white/10 hover:text-white/80")}
          title="Search / type a request"
        >
          <Keyboard className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
