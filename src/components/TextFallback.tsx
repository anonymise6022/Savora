import { useMemo, useState } from "react";
import clsx from "clsx";
import { CornerDownLeft, Search } from "lucide-react";
import { useApp } from "../state/AppStore";
import { parseTypedRequest } from "../voiceos/textFallback";
import { prepareCommand } from "../voiceos/prepare";
import { searchRecipes } from "../core/engine/match";

/**
 * Search box for new requests: type a dish, a store type or a place. Shows live
 * recipe suggestions; Enter runs the request through the same command pipeline
 * VoiceOS uses. (Typing is a fallback/companion — VoiceOS is still the voice path.)
 */
export function TextFallback({ className, autoFocus, onDone, placeholder }: { className?: string; autoFocus?: boolean; onDone?: () => void; placeholder?: string }) {
  const { run, state } = useApp();
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);

  const hits = useMemo(() => (text.trim().length >= 2 ? searchRecipes(text, { limit: 5 }).map((h) => h.recipe) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [text, state.libraryVersion]);

  const finish = (ok: boolean, say: string) => {
    if (!ok) setError(say);
    else {
      setError(null);
      setText("");
      onDone?.();
    }
  };

  const submit = async () => {
    const parsed = parseTypedRequest(text, state.items.length > 0);
    const cmd = parsed && (await prepareCommand(parsed));
    if (!cmd) {
      if (hits[0]) return pick(hits[0].name);
      setError("Try a dish (“pad thai”), a place (“I live in Markham”) or a change (“remove onions”).");
      return;
    }
    const r = run(cmd, "text-fallback");
    finish(r.ok, r.say);
  };

  const pick = (meal: string) => {
    const r = run({ tool: "savora_plan_meal", args: { meal } }, "text-fallback");
    finish(r.ok, r.say);
  };

  return (
    <div className={clsx("w-full", className)}>
      <div className="flex items-center gap-2 rounded-2xl glass-soft px-3 py-2 focus-within:border-white/25">
        <Search className="h-4 w-4 shrink-0 text-white/45" />
        <input
          autoFocus={autoFocus}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setError(null);
          }}
          onKeyDown={(e) => e.key === "Enter" && submit()}
          placeholder={placeholder ?? "Type a request…"}
          className="min-w-0 flex-1 bg-transparent text-sm text-white placeholder:text-white/40 outline-none"
        />
        <button onClick={submit} className="rounded-lg bg-white/10 p-1.5 text-white/70 hover:bg-white/15" aria-label="Send">
          <CornerDownLeft className="h-3.5 w-3.5" />
        </button>
      </div>
      {hits.length > 0 && (
        <ul className="mt-1.5 overflow-hidden rounded-2xl bg-black/20 ring-1 ring-white/10">
          {hits.map((r) => (
            <li key={r.id}>
              <button onClick={() => pick(r.name)} className="flex w-full items-center gap-2.5 px-3 py-2 text-left hover:bg-white/10">
                {r.image ? (
                  <img src={`${r.image}/small`} alt="" className="h-8 w-8 shrink-0 rounded-lg object-cover" />
                ) : (
                  <span className="h-8 w-8 shrink-0 rounded-lg" style={{ background: `hsla(${r.hue},70%,50%,.5)` }} />
                )}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-medium text-white">{r.name}</span>
                  <span className="block truncate text-[11px] text-white/50">
                    {r.cuisine} · {r.prepMinutes + r.cookMinutes} min
                  </span>
                </span>
                <span className="text-[11px] text-mint/80">Price it →</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-1.5 px-1 text-[11px] text-white/40">Typed search · you can also hold ⌃ control + ⌥ option and ask VoiceOS any time.</p>
      {error && <p className="mt-1 px-1 text-[12px] text-tomato">{error}</p>}
    </div>
  );
}
