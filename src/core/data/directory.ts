import type { Store, StoreKind } from "../types";
import { setStoreDirectory } from "./stores";
import { resetPriceCache } from "./prices";
import { KINDS } from "./storeKinds";

/** Compact row format written by scripts/build-stores.mjs. */
type Row = [string, string, string, StoreKind, string, number, number, string, string, string];
export interface DirectoryFile {
  source: string;
  generated: string;
  fields: string[];
  stores: Row[];
}

export function storesFromFile(file: DirectoryFile): Store[] {
  return file.stores
    .filter((r) => r[3] in KINDS)
    .map(([id, name, brand, kind, cuisines, lat, lng, address, hours, color]) => ({
      id: `osm_${id}`,
      chain: brand || name,
      name,
      address: address || KINDS[kind].label,
      location: { lat, lng },
      kind,
      cuisines: cuisines ? cuisines.split("|") : undefined,
      color,
      hours: hours || "Hours not listed",
      source: id[0] === "v" ? ("overture" as const) : ("osm" as const),
      osmRef: id[0] === "v" ? undefined : `${({ n: "node", w: "way", r: "relation" } as Record<string, string>)[id[0]]}/${id.slice(1)}`,
    }));
}

/** Install a loaded directory file as the active store list. */
export function applyDirectory(file: DirectoryFile) {
  const stores = storesFromFile(file);
  setStoreDirectory(stores, {
    source: "osm",
    count: stores.length,
    label: `${stores.length.toLocaleString("en-CA")} Ontario grocery stores · OpenStreetMap + Overture Maps (${file.generated})`,
  });
  resetPriceCache();
  return stores.length;
}

/** Browser: fetch public/data/ontario-stores.json. */
export async function loadOntarioDirectory(): Promise<number> {
  const res = await fetch("/data/ontario-stores.json");
  if (!res.ok) throw new Error(`Store directory HTTP ${res.status}`);
  return applyDirectory((await res.json()) as DirectoryFile);
}
