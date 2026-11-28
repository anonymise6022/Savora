import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { derive, executeCommand, initialState, type AppState, type Command, type CommandResult, type View } from "../core/state";
import { detectPlatform } from "../components/launchMaps";
import { loadSession, saveSession } from "./session";

/** Unique id that also works on plain-http origins (crypto.randomUUID needs HTTPS). */
let seq = 0;
const uid = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now().toString(36)}-${(seq++).toString(36)}-${Math.random().toString(36).slice(2, 8)}`);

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
  /** Latest state right now (not the last render's). */
  getState: () => AppState;
  setView: (v: View) => void;
  activity: ActivityEntry[];
  lastVoice: ActivityEntry | null;
}

const AppCtx = createContext<Ctx | null>(null);

export function AppStoreProvider({ children }: { children: ReactNode }) {
  // Restore the previous session in this tab (e.g. after coming back from a maps page).
  const [state, setState] = useState<AppState>(() => ({ ...initialState, ...(loadSession() ?? {}), platform: detectPlatform() }));
  const stateRef = useRef(state);
  stateRef.current = state;
  const [activity, setActivity] = useState<ActivityEntry[]>([]);

  const run = useCallback((cmd: Command, source: CommandSource) => {
    // Use the ref so back-to-back VoiceOS commands see the latest state.
    if (source !== "voiceos" && cmd.tool === "savora_plan_meal") cmd = { ...cmd, args: { ...cmd.args, _typed: true } };
    const { state: next, result } = executeCommand(stateRef.current, cmd);
    if (next) {
      stateRef.current = next;
      setState(next);
    }
    setActivity((a) =>
      [{ id: uid(), source, tool: cmd.tool, label: result.label, say: result.say, ok: result.ok, at: Date.now() }, ...a].slice(0, 30),
    );
    return result;
  }, []);

  const patch = useCallback((p: Partial<AppState>) => {
    const next = { ...stateRef.current, ...p };
    stateRef.current = next;
    setState(next);
  }, []);

  const setView = useCallback((v: View) => patch({ view: v }), [patch]);
  const getState = useCallback(() => stateRef.current, []);

  useEffect(() => {
    const t = setTimeout(() => saveSession(state), 250);
    return () => clearTimeout(t);
  }, [state]);

  const derived = useMemo(() => derive(state), [state]);
  const lastVoice = activity.find((a) => a.source !== "ui") ?? null;

  return <AppCtx.Provider value={{ state, derived, run, patch, getState, setView, activity, lastVoice }}>{children}</AppCtx.Provider>;
}

export function useApp() {
  const c = useContext(AppCtx);
  if (!c) throw new Error("useApp outside provider");
  return c;
}
