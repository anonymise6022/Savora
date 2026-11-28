import type { Command } from "../core/state";
import { resolvePlace } from "../core/data/places";
import { searchPlaces } from "../components/useGeolocation";

/**
 * Commands are pure/synchronous, so anything that needs the network happens
 * here first: places that aren't in the built-in Ontario list (street
 * addresses, small towns) are geocoded and attached as `_resolved`.
 */
export async function prepareCommand(cmd: Command): Promise<Command> {
  const args = cmd.args as { near?: string; place?: string; _resolved?: unknown };
  const text = args.place ?? args.near;
  if (!text || args._resolved || resolvePlace(text)) return cmd;
  try {
    const hit = (await searchPlaces(text))[0];
    if (hit) return { ...cmd, args: { ...cmd.args, _resolved: hit } } as Command;
  } catch {
    /* offline — the command will report it couldn't find the place */
  }
  return cmd;
}
