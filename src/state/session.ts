/**
 * Keeps the current session (meal, list, location, preferences) in
 * sessionStorage, so if this tab is reloaded or navigated away and back, Savora
 * picks up exactly where you were — and VoiceOS can keep driving it.
 */
import { initialState, type AppState } from "../core/state";
import { applySnapshot, makeSnapshot, type Snapshot } from "../core/snapshot";

const KEY = "merket:session:v1";

export function loadSession(): Partial<AppState> | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const st = applySnapshot(JSON.parse(raw) as Snapshot);
    return {
      ...st,
      // Transient things don't survive a reload.
      navRequest: null,
      forcedStoreId: null,
      gpsRequestAt: null,
      pendingRecipe: null,
      directoryVersion: 0,
      libraryVersion: 0,
    };
  } catch {
    return null;
  }
}

export function saveSession(state: AppState) {
  try {
    if (state.phase === "landing" && !state.items.length) {
      sessionStorage.removeItem(KEY);
      return;
    }
    sessionStorage.setItem(KEY, JSON.stringify(makeSnapshot(state)));
  } catch {
    /* storage full / disabled — non-critical */
  }
}

export const sessionDefaults = initialState;

/** "Start over": forget this tab's session. */
export function clearSession() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
