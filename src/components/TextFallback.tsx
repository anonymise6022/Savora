import { useState } from "react";
import clsx from "clsx";
import { Keyboard, CornerDownLeft } from "lucide-react";
import { useApp } from "../state/AppStore";
import { parseTypedRequest } from "../voiceos/textFallback";

/**
 * Typed input that is explicitly NOT VoiceOS. Labelled as a fallback in the UI.
 * It feeds the same command pipeline the VoiceOS integration uses.
 */
export function TextFallback({ className, autoFocus, onDone }: { className?: string; autoFocus?: boolean; onDone?: () => void }) {
  const { run, state } = useApp();
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    const cmd = parseTypedRequest(text, state.items.length > 0);
    if (!cmd) {
      setError("Couldn't map that to an action. Try “make tomato soup” or “remove onions”.");
      return;
    }
    const r = run(cmd, "text-fallback");
    if (!r.ok) setError(r.say);
    else {
      setError(null);
      setText("");
      onDone?.();
    }
  };

  return (
    <div className={clsx("w-full", className)}>
      <div className="flex items-center gap-2 rounded-2xl glass-soft px-3 py-2 focus-within:border-white/20">
        <Keyboard className="h-4 w-4 shrink-0 text-white/40" />
        <input
          autoFocus={autoFocus}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && submit()}
          placeholder="Type a request…"
          className="min-w-0 flex-1 bg-transparent text-sm text-white placeholder:text-white/35 outline-none"
        />
        <button onClick={submit} className="rounded-lg bg-white/10 p-1.5 text-white/70 hover:bg-white/15" aria-label="Send">
          <CornerDownLeft className="h-3.5 w-3.5" />
        </button>
      </div>
      <p className="mt-1.5 px-1 text-[11px] text-white/35">
        Text fallback · not VoiceOS. Uses a simple keyword parser for testing without voice.
      </p>
      {error && <p className="mt-1 px-1 text-[12px] text-tomato">{error}</p>}
    </div>
  );
}
