/**
 * VoiceOS client for the web app.
 *
 * The real VoiceOS integration lives in /voiceos-integration (an MCP server the
 * VoiceOS desktop app runs). VoiceOS does the listening, speech recognition and
 * intent routing, then calls one of our tools. The server relays that call to
 * the Vite bridge, which streams it here over SSE. We apply it to the app state
 * and post the result back so VoiceOS can narrate it and show a notch card.
 */
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useApp } from "../state/AppStore";
import type { Command, ToolName } from "../core/state";
import { prepareCommand } from "./prepare";
import { sessionQuery } from "./pairing";
import { applySnapshot, makeSnapshot, type Snapshot } from "../core/snapshot";

const TOOLS: ToolName[] = [
  "savora_plan_meal",
  "savora_edit_ingredients",
  "savora_set_preferences",
  "savora_cheaper_alternative",
  "savora_another_store",
  "savora_suggest_meal",
  "savora_meal_plan",
  "savora_show_recipe",
  "savora_shopping_list",
  "savora_get_status",
  "savora_navigate",
  "savora_set_location",
  "savora_find_recipes",
  "savora_go_home",
];

export type BridgeStatus = "connecting" | "offline" | "ready";

interface VoiceCtx {
  bridge: BridgeStatus;
  /** True while the VoiceOS integration server is running and heartbeating. */
  linked: boolean;
  /** A VoiceOS command is being applied right now. */
  processing: { tool: ToolName; at: number } | null;
  /** Most recent VoiceOS tool call (for the "heard" caption). */
  lastCall: { tool: ToolName; args: Record<string, unknown>; at: number } | null;
}

const Ctx = createContext<VoiceCtx>({ bridge: "connecting", linked: false, processing: null, lastCall: null });

export function VoiceOSProvider({ children }: { children: ReactNode }) {
  const { run, patch, getState, state: appState } = useApp();
  const patchRef = useRef(patch);
  patchRef.current = patch;
  const getStateRef = useRef(getState);
  getStateRef.current = getState;
  const lastRev = useRef(0);
  const runRef = useRef(run);
  runRef.current = run;
  const [bridge, setBridge] = useState<BridgeStatus>("connecting");
  const [linked, setLinked] = useState(false);
  const [processing, setProcessing] = useState<VoiceCtx["processing"]>(null);
  const [lastCall, setLastCall] = useState<VoiceCtx["lastCall"]>(null);

  useEffect(() => {
    let es: EventSource | null = null;
    let retry: ReturnType<typeof setTimeout> | null = null;
    let disposed = false;
    // (Re)connect to the bridge. Called again if the stream drops, the tab comes
    // back from the back/forward cache, or the tab becomes visible with a dead stream.
    const connect = () => {
    if (disposed) return;
    es?.close();
    es = new EventSource(`/api/voiceos/events?${sessionQuery()}`);
    es.onopen = () => setBridge("ready");
    es.onerror = () => {
      setBridge("offline");
      if (es?.readyState === EventSource.CLOSED && !retry) retry = setTimeout(() => ((retry = null), connect()), 2000);
    };
    // The server ran commands while this tab was away (asleep/closed): adopt that state.
    es.addEventListener("state", (e) => {
      try {
        const { rev, snapshot } = JSON.parse((e as MessageEvent).data) as { rev: number; snapshot: Snapshot };
        if (rev <= lastRev.current) return;
        lastRev.current = rev;
        const local = getStateRef.current();
        const adopted = applySnapshot(snapshot);
        patchRef.current({ ...adopted, platform: local.platform, directoryVersion: local.directoryVersion, libraryVersion: local.libraryVersion, navRequest: null });
      } catch {
        /* ignore malformed state */
      }
    });
    es.addEventListener("status", (e) => {
      const s = JSON.parse((e as MessageEvent).data);
      setLinked(!!s.integrationLinked);
    });
    es.addEventListener("command", async (e) => {
      const { id, tool, args } = JSON.parse((e as MessageEvent).data) as { id: string; tool: ToolName; args: Record<string, unknown> };
      setLinked(true);
      let payload: unknown;
      if (!TOOLS.includes(tool)) {
        payload = { ok: false, error: `Unknown Savora tool ${tool}.` };
      } else {
        setProcessing({ tool, at: Date.now() });
        setLastCall({ tool, args, at: Date.now() });
        // Small beat so the "processing" state is visible before the UI updates.
        await new Promise((r) => setTimeout(r, 350));
        try {
          const prepared = await prepareCommand({ tool, args } as Command);
          const result = runRef.current(prepared, "voiceos");
          payload = result.ok
            ? { ok: true, say: result.say, data: result.data, glance: result.glance }
            : { ok: false, error: result.say, data: result.data };
        } catch (err) {
          payload = { ok: false, error: err instanceof Error ? err.message : String(err) };
        } finally {
          setProcessing(null);
        }
      }
      // Send the result plus our new state, so the server can carry on if this tab goes to sleep.
      await fetch(`/api/voiceos/result?${sessionQuery()}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, payload, snapshot: makeSnapshot(getStateRef.current()) }),
      })
        .then((r) => r.json())
        .then((j: { rev?: number }) => {
          if (j.rev) lastRev.current = j.rev;
        })
        .catch(() => {});
    });

    };
    connect();
    const onShow = (e: PageTransitionEvent) => {
      if (e.persisted) connect(); // restored from back/forward cache: stream was closed
    };
    const onVisible = () => {
      if (document.visibilityState === "visible" && (!es || es.readyState === EventSource.CLOSED)) connect();
    };
    window.addEventListener("pageshow", onShow);
    document.addEventListener("visibilitychange", onVisible);

    // Heartbeats only broadcast on link; poll to notice when VoiceOS stops the server.
    const poll = setInterval(async () => {
      try {
        const s = await (await fetch(`/api/voiceos/status?${sessionQuery()}`)).json();
        setLinked(!!s.integrationLinked);
      } catch {
        /* dev server restarting */
      }
    }, 5000);
    return () => {
      disposed = true;
      if (retry) clearTimeout(retry);
      es?.close();
      clearInterval(poll);
      window.removeEventListener("pageshow", onShow);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  useEffect(() => {
    if (bridge !== "ready") return;
    const t = setTimeout(() => {
      fetch(`/api/voiceos/sync?${sessionQuery()}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ snapshot: makeSnapshot(getStateRef.current()) }),
      })
        .then((r) => r.json())
        .then((j: { rev?: number }) => {
          if (j.rev) lastRev.current = j.rev;
        })
        .catch(() => {});
    }, 1200);
    return () => clearTimeout(t);
  }, [appState, bridge]);

  return <Ctx.Provider value={{ bridge, linked, processing, lastCall }}>{children}</Ctx.Provider>;
}

export const useVoiceOS = () => useContext(Ctx);

export const TOOL_LABELS: Record<ToolName, string> = {
  savora_plan_meal: "Planning your meal",
  savora_edit_ingredients: "Updating ingredients",
  savora_set_preferences: "Updating preferences",
  savora_cheaper_alternative: "Finding a cheaper swap",
  savora_another_store: "Switching store",
  savora_suggest_meal: "Finding another meal",
  savora_meal_plan: "Building your meal plan",
  savora_show_recipe: "Opening the recipe",
  savora_shopping_list: "Shopping list",
  savora_get_status: "Checking your plan",
  savora_navigate: "Getting directions",
  savora_set_location: "Moving to your area",
  savora_find_recipes: "Searching recipes",
  savora_go_home: "Going home",
};
