/**
 * Runs Savora commands on the server when no browser tab is connected (tab
 * asleep, laptop closed, server just restarted). Same pure engine the browser
 * uses, same data files — so VoiceOS always gets a real answer, and the tab
 * catches up when it reconnects.
 */
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { executeCommand, initialState, type AppState, type Command } from "../src/core/state";
import { applyDirectory, type DirectoryFile } from "../src/core/data/directory";
import { applyLibrary, type LibraryFile } from "../src/core/data/library";
import { extractPlacePhrase, resolvePlace } from "../src/core/data/places";
import { applySnapshot, makeSnapshot, type Snapshot } from "../src/core/snapshot";

let ready = false;
function dataFile(name: string) {
  for (const dir of ["../public/data/", "../dist/data/"]) {
    const p = fileURLToPath(new URL(dir + name, import.meta.url));
    if (existsSync(p)) return p;
  }
  throw new Error(`missing data file ${name}`);
}
function ensureData() {
  if (ready) return;
  applyDirectory(JSON.parse(readFileSync(dataFile("ontario-stores.json"), "utf8")) as DirectoryFile);
  applyLibrary(JSON.parse(readFileSync(dataFile("recipes.json"), "utf8")) as LibraryFile);
  ready = true;
}

type Place = { label: string; lat: number; lng: number };
const HEADERS = { "User-Agent": "Savora/1.0 (grocery planner)", "Accept-Language": "en-CA" };
async function geocode(q: string): Promise<Place | null> {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=ca&viewbox=-95.2,57,-74.3,41.6&bounded=1&q=${encodeURIComponent(q)}`,
      { headers: HEADERS, signal: AbortSignal.timeout(5000) },
    );
    if (res.ok) {
      const r = ((await res.json()) as { display_name: string; lat: string; lon: string }[])[0];
      if (r) return { label: r.display_name.split(", ").slice(0, 3).join(", "), lat: Number(r.lat), lng: Number(r.lon) };
    }
  } catch {
    /* fall through to Photon */
  }
  try {
    const res = await fetch(`https://photon.komoot.io/api/?limit=1&lang=en&bbox=-95.2,41.6,-74.3,57&q=${encodeURIComponent(q)}`, { headers: HEADERS, signal: AbortSignal.timeout(5000) });
    const f = ((await res.json()) as { features: { geometry: { coordinates: [number, number] }; properties: Record<string, string> }[] }).features[0];
    if (f) return { label: [f.properties.name, f.properties.city].filter(Boolean).join(", ") || q, lat: f.geometry.coordinates[1], lng: f.geometry.coordinates[0] };
  } catch {
    /* offline */
  }
  return null;
}
const labelFor = (said: string, found: string) => (/^\d/.test(said.trim()) ? said.trim().replace(/\b\w/g, (c) => c.toUpperCase()) : found);

/** Server version of the browser's prepareCommand: geocode places that aren't built in. */
async function prepare(cmd: Command): Promise<Command> {
  const args = cmd.args as { near?: string; place?: string; meal?: string; _resolved?: unknown };
  if (args._resolved) return cmd;
  if (!args.near && !args.place && args.meal && (cmd.tool === "savora_plan_meal" || cmd.tool === "savora_meal_plan")) {
    const ex = extractPlacePhrase(args.meal);
    if (ex?.strong && (!resolvePlace(ex.phrase) || /^\d/.test(ex.phrase.trim()))) {
      const hit = await geocode(ex.phrase);
      if (hit) return { ...cmd, args: { ...cmd.args, meal: ex.cleaned || args.meal, near: ex.phrase, _resolved: { ...hit, label: labelFor(ex.phrase, hit.label) } } } as Command;
    }
    return cmd;
  }
  const text = args.place ?? args.near;
  if (!text || (resolvePlace(text) && !/^\d/.test(text.trim()))) return cmd;
  const hit = await geocode(text);
  return hit ? ({ ...cmd, args: { ...cmd.args, _resolved: { ...hit, label: labelFor(text, hit.label) } } } as Command) : cmd;
}

export type ServerReply =
  | { ok: true; say: string; data: Record<string, unknown>; glance: Record<string, unknown>[] }
  | { ok: false; error: string; data?: Record<string, unknown> };

/** Execute one command against a session snapshot. Returns the reply and the new snapshot (if state changed). */
export async function runOnServer(snap: Snapshot | undefined, tool: string, args: Record<string, unknown>): Promise<{ reply: ServerReply; snapshot?: Snapshot }> {
  ensureData();
  const state: AppState = snap ? applySnapshot(snap) : { ...initialState };
  const cmd = await prepare({ tool, args } as Command);
  const { state: next, result } = executeCommand(state, cmd);
  const note = "The Savora tab isn't open right now, so this ran on the server. Open Savora to see it on the map — it's saved.";
  const reply: ServerReply = result.ok
    ? { ok: true, say: result.say, data: { ...result.data, savora_tab: "closed", note }, glance: result.glance }
    : { ok: false, error: result.say, data: result.data };
  return { reply, snapshot: next ? makeSnapshot(next) : undefined };
}
