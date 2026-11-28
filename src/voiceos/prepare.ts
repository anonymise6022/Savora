import type { Command } from "../core/state";
import { extractPlacePhrase, resolvePlace } from "../core/data/places";
import { searchPlaces } from "../components/useGeolocation";

/**
 * Commands are pure/synchronous, so anything that needs the network happens
 * here first: places that aren't in the built-in Ontario list (street
 * addresses, small towns) are geocoded and attached as `_resolved`.
 */
/** Street addresses keep the user's own words as the label (the geocoder may name a nearby landmark). */
const labelFor = (said: string, found: string) => (/^\d/.test(said.trim()) ? said.trim().replace(/\b\w/g, (c) => c.toUpperCase()) : found);

export async function prepareCommand(cmd: Command): Promise<Command> {
  const args = cmd.args as { near?: string; place?: string; meal?: string; _resolved?: unknown };
  // A place named inside the dish text ("pad thai near Port Credit") that isn't in the built-in list.
  if (!args.near && !args.place && args.meal && (cmd.tool === "savora_plan_meal" || cmd.tool === "savora_meal_plan")) {
    const ex = extractPlacePhrase(args.meal);
    // Look it up unless it's a known place — street addresses ("100 Queen St W, Toronto") always get looked up.
    if (ex?.strong && (!resolvePlace(ex.phrase) || /^\d/.test(ex.phrase.trim()))) {
      try {
        const hit = (await searchPlaces(ex.phrase))[0];
        if (hit) return { ...cmd, args: { ...cmd.args, meal: ex.cleaned || args.meal, near: ex.phrase, _resolved: { ...hit, label: labelFor(ex.phrase, hit.label) } } } as Command;
      } catch {
        /* offline: keep the current area */
      }
    }
    return cmd;
  }
  const text = args.place ?? args.near;
  if (!text || args._resolved || (resolvePlace(text) && !/^\d/.test(text.trim()))) return cmd;
  try {
    const hit = (await searchPlaces(text))[0];
    if (hit) return { ...cmd, args: { ...cmd.args, _resolved: { ...hit, label: labelFor(text, hit.label) } } } as Command;
  } catch {
    /* offline — the command will report it couldn't find the place */
  }
  return cmd;
}
