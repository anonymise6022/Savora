/**
 * MapLibre with its web worker wired up for both dev and production builds.
 * MapLibre 6 normally finds its worker next to its own module, which breaks
 * once Vite bundles the library — so we have Vite bundle the worker itself
 * (with its imports) and hand MapLibre the resulting URL.
 */
import * as maplibregl from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";

maplibregl.setWorkerUrl(workerUrl);

export default maplibregl;
export * from "maplibre-gl";
