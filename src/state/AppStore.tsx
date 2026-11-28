import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { derive, executeCommand, initialState, type AppState, type Command, type CommandResult, type View } from "../core/state";
import { detectPlatform } from "../components/launchMaps";

export type CommandSource = "voiceos" | "ui" | "text-fallback";

export interface ActivityEntry {
  id: string;
  source: CommandSource;
  tool: Command["tool"];
  label: string;
  say: string;
  ok: boolean;
  at: number;
}

interface Ctx {
  state: AppState;
  derived: ReturnType<typeof derive>;
  run: (cmd: Command, source: CommandSource) => CommandResult;
  patch: (p: Partial<AppState>) => void;
  setView: (v: View) => void;
  activity: ActivityEntry[];
  lastVoice: ActivityEntry | null;
}

const AppCtx = createContext<Ctx | null>(null);

export function AppStoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(() => ({ ...initialState, platform: detectPlatform() }));
  const stateRef = useRef(state);
  stateRef.current = state;
  const [activity, setActivity] = useState<ActivityEntry[]>([]);

  const run = useCallback((cmd: Command, source: CommandSource) => {
    // Use the ref so back-to-back VoiceOS commands see the latest state.
    const { state: next, result } = executeCommand(stateRef.current, cmd);
    if (next) {
      stateRef.current = next;
      setState(next);
    }
    setActivity((a) =>
      [{ id: crypto.randomUUID(), source, tool: cmd.tool, label: result.label, say: result.say, ok: result.ok, at: Date.now() }, ...a].slice(0, 30),
    );
    return result;
  }, []);

  const patch = useCallback((p: Partial<AppState>) => {
    const next = { ...stateRef.current, ...p };
    stateRef.current = next;
    setState(next);
  }, []);

  const setView = useCallback((v: View) => patch({ view: v }), [patch]);

  const derived = useMemo(() => derive(state), [state]);
  const lastVoice = activity.find((a) => a.source !== "ui") ?? null;

  return <AppCtx.Provider value={{ state, derived, run, patch, setView, activity, lastVoice }}>{children}</AppCtx.Provider>;
}

export function useApp() {
  const c = useContext(AppCtx);
  if (!c) throw new Error("useApp outside provider");
  return c;
}
