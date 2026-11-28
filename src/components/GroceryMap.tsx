import { useEffect, useMemo, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import type { GeoJSONSource, Map as MLMap } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import clsx from "clsx";
import { Box, Compass, LocateFixed, Map as MapIcon, Minus, Plus } from "lucide-react";
import { useApp } from "../state/AppStore";
import type { LatLng, Store } from "../core/types";
import { KINDS } from "../core/data/storeKinds";
import type { StoreQuote } from "../core/engine/pricing";
import { appleDirectionsUrl, googleDirectionsUrl } from "../core/engine/navigation";

/** Latest user location, read by popup HTML builders. */
const originRef: { current: LatLng } = { current: { lat: 43.6596, lng: -79.3977 } };

/** Free vector tiles (OpenMapTiles schema) — no API key. */
export const MAP_STYLE = "https://tiles.openfreemap.org/styles/dark";
const money = (n: number) => `$${n.toFixed(2)}`;

/**
 * Colourful "night navigation" palette over the dark base style: deep-blue
 * water, green parks, warm main roads, orange highways, readable labels.
 */
const PALETTE: [string, string, unknown][] = [
  ["background", "background-color", "#18202c"],
  ["landuse_residential", "fill-color", "#1d2634"],
  ["landcover_wood", "fill-color", "#1d4630"],
  ["landuse_park", "fill-color", "#22583a"],
  ["landcover_glacier", "fill-color", "#22303f"],
  ["water", "fill-color", "#173f6b"],
  ["waterway", "line-color", "#2563a3"],
  ["water_name", "text-color", "#8fc4ff"],
  ["water_name", "text-halo-color", "#0d1b2c"],
  ["building", "fill-color", "#273244"],
  ["building", "fill-outline-color", "#33415a"],
  ["aeroway-area", "fill-color", "#232c3a"],
  ["aeroway-runway", "line-color", "#3a4658"],
  ["road_area_pier", "fill-color", "#2a3444"],
  ["road_pier", "line-color", "#2a3444"],
  ["highway_path", "line-color", "#3b4a5e"],
  ["highway_minor", "line-color", "#3a475b"],
  ["highway_major_casing", "line-color", "#151b24"],
  ["highway_major_inner", "line-color", "#a8936a"],
  ["highway_major_subtle", "line-color", "#6e6250"],
  ["highway_motorway_casing", "line-color", "#5a3313"],
  ["highway_motorway_inner", "line-color", "#e8913f"],
  ["highway_motorway_subtle", "line-color", "#a5642c"],
  ["railway_transit", "line-color", "#7d6aa8"],
  ["railway_minor", "line-color", "#5a5f78"],
  ["railway", "line-color", "#6b6f8c"],
  ["highway_name_other", "text-color", "#c4cdd8"],
  ["highway_name_other", "text-halo-color", "#141a23"],
  ["highway_name_motorway", "text-color", "#ffd9b0"],
  ["boundary_state", "line-color", "#5d6b85"],
  ["place_other", "text-color", "#d6dee8"],
  ["place_suburb", "text-color", "#c9d5e3"],
  ["place_village", "text-color", "#d6dee8"],
  ["place_town", "text-color", "#e6edf5"],
  ["place_city", "text-color", "#f2f6fa"],
  ["place_city_large", "text-color", "#ffffff"],
  ["place_suburb", "text-halo-color", "#141a23"],
  ["place_city", "text-halo-color", "#141a23"],
];

export function colorizeMap(map: MLMap) {
  for (const [layer, prop, value] of PALETTE) {
    if (!map.getLayer(layer)) continue;
    try {
      map.setPaintProperty(layer, prop as never, value as never);
    } catch {
      /* property not on this layer type */
    }
  }
}

/** Extruded 3D buildings from the OpenMapTiles `building` layer. */
export function add3dBuildings(map: MLMap, visible: boolean) {
  if (map.getLayer("merket-3d-buildings")) return;
  const firstLabel = map.getStyle().layers?.find((l) => l.type === "symbol")?.id;
  map.addLayer(
    {
      id: "merket-3d-buildings",
      source: "openmaptiles",
      "source-layer": "building",
      type: "fill-extrusion",
      minzoom: 12.5,
      layout: { visibility: visible ? "visible" : "none" },
      paint: {
        "fill-extrusion-color": ["interpolate", ["linear"], ["coalesce", ["get", "render_height"], 8], 0, "#2a3650", 25, "#36456a", 80, "#4a5a8e", 180, "#6a73b8", 300, "#8f8ad6"],
        "fill-extrusion-height": ["interpolate", ["linear"], ["zoom"], 12.5, 0, 14, ["coalesce", ["get", "render_height"], 8]],
        "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], 0],
        "fill-extrusion-opacity": 0.9,
      },
    },
    firstLabel,
  );
}

function circlePolygon(center: LatLng, km: number, steps = 96) {
  const coords: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const dLat = (km / 111.32) * Math.sin(a);
    const dLng = (km / (111.32 * Math.cos((center.lat * Math.PI) / 180))) * Math.cos(a);
    coords.push([center.lng + dLng, center.lat + dLat]);
  }
  return { type: "Feature" as const, properties: {}, geometry: { type: "Polygon" as const, coordinates: [coords] } };
}

/** Street route via the public OSRM demo server; falls back to straight segments. */
function useRoute(points: LatLng[] | null) {
  const key = points?.map((p) => `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`).join(";") ?? "";
  const [route, setRoute] = useState<{ key: string; coords: [number, number][]; real: boolean } | null>(null);
  useEffect(() => {
    if (!points || points.length < 2) return;
    const straight = points.map((p) => [p.lng, p.lat] as [number, number]);
    let cancelled = false;
    const url = `https://router.project-osrm.org/route/v1/driving/${points.map((p) => `${p.lng},${p.lat}`).join(";")}?overview=full&geometries=geojson`;
    fetch(url, { signal: AbortSignal.timeout(4000) })
      .then((r) => r.json())
      .then((j) => {
        if (cancelled) return;
        const c = j?.routes?.[0]?.geometry?.coordinates as [number, number][] | undefined;
        setRoute({ key, coords: c?.length ? c : straight, real: !!c?.length });
      })
      .catch(() => !cancelled && setRoute({ key, coords: straight, real: false }));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  if (!points || points.length < 2) return null;
  if (route?.key === key) return route;
  return { key, coords: points.map((p) => [p.lng, p.lat] as [number, number]), real: false };
}

export const googleMapsUrl = (s: Store) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${s.name} ${s.address}`)}&query_place_id=&center=${s.location.lat},${s.location.lng}`;
export const streetViewUrl = (s: Store) => `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${s.location.lat},${s.location.lng}`;

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

function popupHtml(q: StoreQuote, hasItems: boolean) {
  const k = KINDS[q.store.kind];
  const cuis = q.store.cuisines?.length ? ` · ${q.store.cuisines.join(", ")}` : "";
  return `<div class="mpop">
    <div class="mpop-kind" style="color:${k.color}">${escapeHtml(k.label)}${escapeHtml(cuis)}</div>
    <div class="mpop-name">${escapeHtml(q.store.name)}</div>
    <div class="mpop-sub">${escapeHtml(q.store.address)} · ${q.distanceKm.toFixed(1)} km</div>
    ${hasItems ? `<div class="mpop-price">${money(q.subtotal)} <span>est. · ${q.available}/${q.total} items</span></div>` : ""}
    <div class="mpop-actions">
      ${hasItems ? `<button data-act="shop" data-id="${q.store.id}">Shop here</button>` : ""}
      <a href="${googleDirectionsUrl(originRef.current, [q.store], "driving")}" target="_blank" rel="noreferrer">Drive · Google</a>
      <a href="${appleDirectionsUrl(originRef.current, q.store, "driving")}" target="_blank" rel="noreferrer">Drive · Apple</a>
      <a href="${googleMapsUrl(q.store)}" target="_blank" rel="noreferrer">Info</a>
      <a href="${streetViewUrl(q.store)}" target="_blank" rel="noreferrer">Street View</a>
    </div>
  </div>`;
}

export function GroceryMap() {
  const { state, derived, run } = useApp();
  const { comparison } = derived;
  const plan = comparison.recommended;
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MLMap | null>(null);
  const markers = useRef<maplibregl.Marker[]>([]);
  const meMarker = useRef<maplibregl.Marker | null>(null);
  const runRef = useRef(run);
  runRef.current = run;
  const [ready, setReady] = useState(false);
  const [mode3d, setMode3d] = useState(true);
  const [bearing, setBearing] = useState(0);
  const route = useRoute(plan?.route ?? null);
  const hasItems = state.items.length > 0;
  originRef.current = state.location;

  // --- Init once ---------------------------------------------------------
  useEffect(() => {
    if (!container.current) return;
    const map = new maplibregl.Map({
      container: container.current,
      style: MAP_STYLE,
      center: [state.location.lng, state.location.lat],
      zoom: 14,
      pitch: 55,
      bearing: -18,
      maxPitch: 75,
      attributionControl: { compact: true },
    });
    mapRef.current = map;
    map.on("rotate", () => setBearing(map.getBearing()));
    map.on("load", () => {
      colorizeMap(map);
      add3dBuildings(map, true);
      map.addSource("radius", { type: "geojson", data: circlePolygon(state.location, state.radiusKm) });
      map.addLayer({ id: "radius-fill", type: "fill", source: "radius", paint: { "fill-color": "#7cf29c", "fill-opacity": 0.04 } });
      map.addLayer({ id: "radius-line", type: "line", source: "radius", paint: { "line-color": "#7cf29c", "line-opacity": 0.45, "line-width": 1.2, "line-dasharray": [2, 3] } });
      map.addSource("route", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
      map.addLayer({ id: "route-glow", type: "line", source: "route", layout: { "line-join": "round", "line-cap": "round" }, paint: { "line-color": "#7cf29c", "line-width": 12, "line-opacity": 0.14 } });
      map.addLayer({ id: "route-line", type: "line", source: "route", layout: { "line-join": "round", "line-cap": "round" }, paint: { "line-color": "#7cf29c", "line-width": 4, "line-opacity": 0.95 } });
      map.addSource("stores", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
      map.addLayer({
        id: "stores-dot",
        type: "circle",
        source: "stores",
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 9, 2.5, 13, 5, 16, 8],
          "circle-color": ["get", "color"],
          "circle-opacity": ["case", ["get", "dim"], 0.35, 0.95],
          "circle-stroke-color": "#0b0e12",
          "circle-stroke-width": 1.5,
        },
      });
      map.addLayer({
        id: "stores-label",
        type: "symbol",
        source: "stores",
        minzoom: 15,
        layout: { "text-field": ["get", "name"], "text-font": ["Noto Sans Regular"], "text-size": 11, "text-offset": [0, 1.2], "text-anchor": "top", "text-optional": true },
        paint: { "text-color": "#c8d0d8", "text-halo-color": "#0b0e12", "text-halo-width": 1.4 },
      });
      const popup = new maplibregl.Popup({ closeButton: false, offset: 12, className: "merket-popup", maxWidth: "280px" });
      map.on("mouseenter", "stores-dot", () => (map.getCanvas().style.cursor = "pointer"));
      map.on("mouseleave", "stores-dot", () => (map.getCanvas().style.cursor = ""));
      map.on("click", "stores-dot", (e) => {
        const f = e.features?.[0];
        if (!f) return;
        const q = quotesRef.current.find((x) => x.store.id === f.properties?.id);
        if (!q) return;
        popup.setLngLat([q.store.location.lng, q.store.location.lat]).setHTML(popupHtml(q, hasItemsRef.current)).addTo(map);
      });
      map.getContainer().addEventListener("click", (ev) => {
        const btn = (ev.target as HTMLElement).closest("[data-act='shop']") as HTMLElement | null;
        if (btn?.dataset.id) {
          runRef.current({ tool: "merket_another_store", args: { store: btn.dataset.id } }, "ui");
          popup.remove();
        }
      });
      setReady(true);
    });
    return () => {
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const quotesRef = useRef<StoreQuote[]>([]);
  quotesRef.current = comparison.quotes;
  const hasItemsRef = useRef(hasItems);
  hasItemsRef.current = hasItems;

  // --- Radius ring -------------------------------------------------------
  useEffect(() => {
    if (!ready) return;
    (mapRef.current!.getSource("radius") as GeoJSONSource).setData(circlePolygon(state.location, state.radiusKm));
  }, [ready, state.location, state.radiusKm]);

  // --- Route -------------------------------------------------------------
  useEffect(() => {
    if (!ready) return;
    (mapRef.current!.getSource("route") as GeoJSONSource).setData(
      route ? { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: route.coords } } : { type: "FeatureCollection", features: [] },
    );
    mapRef.current!.setPaintProperty("route-line", "line-dasharray", route && !route.real ? [1.5, 2] : [1, 0]);
  }, [ready, route]);

  // --- Stores: dots for everything in range, rich pins for the best few --
  const stopIds = useMemo(() => new Map(plan?.stops.map((s, i) => [s.store.id, i + 1]) ?? []), [plan]);
  const pinned = useMemo(() => {
    const ranked = hasItems ? comparison.quotes.slice(0, 6) : [...comparison.quotes].sort((a, b) => a.distanceKm - b.distanceKm).slice(0, 6);
    const ids = new Set([...stopIds.keys(), ...ranked.map((q) => q.store.id)]);
    return comparison.quotes.filter((q) => ids.has(q.store.id));
  }, [comparison.quotes, stopIds, hasItems]);

  useEffect(() => {
    if (!ready) return;
    const map = mapRef.current!;
    (map.getSource("stores") as GeoJSONSource).setData({
      type: "FeatureCollection",
      features: comparison.quotes.map((q) => ({
        type: "Feature",
        properties: { id: q.store.id, name: q.store.name, color: q.store.color, dim: hasItems && !q.complete && q.available < q.total / 2 },
        geometry: { type: "Point", coordinates: [q.store.location.lng, q.store.location.lat] },
      })),
    });
    markers.current.forEach((m) => m.remove());
    markers.current = pinned.map((q) => {
      const stop = stopIds.get(q.store.id);
      const stopData = plan?.stops.find((s) => s.store.id === q.store.id);
      const el = document.createElement("div");
      el.className = clsx("mpin", stop && "stop", state.forcedStoreId === q.store.id && "forced");
      const lead = stop ? `<span class="num">${stop}</span>` : `<span class="dot" style="background:${q.store.color}"></span>`;
      const price = stop && stopData ? money(stopData.subtotal) : hasItems ? `${money(q.subtotal)}${q.complete ? "" : ` · ${q.available}/${q.total}`}` : `${q.distanceKm.toFixed(1)} km`;
      el.innerHTML = `${lead}<span>${escapeHtml(q.store.name)}</span><span class="price">${price}</span>`;
      el.title = `${q.store.name} — ${KINDS[q.store.kind].label}${q.store.cuisines?.length ? ` (${q.store.cuisines.join(", ")})` : ""}`;
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        new maplibregl.Popup({ closeButton: false, offset: 18, className: "merket-popup", maxWidth: "280px" })
          .setLngLat([q.store.location.lng, q.store.location.lat])
          .setHTML(popupHtml(q, hasItems))
          .addTo(map);
      });
      return new maplibregl.Marker({ element: el, anchor: "bottom", offset: [0, -6] }).setLngLat([q.store.location.lng, q.store.location.lat]).addTo(map);
    });
  }, [ready, comparison.quotes, pinned, stopIds, plan, hasItems, state.forcedStoreId]);

  // --- You are here --------------------------------------------------------
  useEffect(() => {
    if (!ready) return;
    meMarker.current?.remove();
    const el = document.createElement("div");
    el.className = "me2";
    el.title = state.location.label;
    meMarker.current = new maplibregl.Marker({ element: el }).setLngLat([state.location.lng, state.location.lat]).addTo(mapRef.current!);
  }, [ready, state.location]);

  // --- Frame the trip ------------------------------------------------------
  const fitKey = `${state.location.lat},${state.location.lng},${state.radiusKm},${plan?.stops.map((s) => s.store.id).join("-")},${pinned.length}`;
  const frame = () => {
    const map = mapRef.current;
    if (!map) return;
    const pts: [number, number][] = [[state.location.lng, state.location.lat]];
    (plan?.stops.length ? plan.stops.map((s) => s.store) : pinned.map((q) => q.store)).forEach((s) => pts.push([s.location.lng, s.location.lat]));
    if (pts.length === 1) {
      map.flyTo({ center: pts[0], zoom: 14 });
      return;
    }
    const b = pts.reduce((bb, p) => bb.extend(p), new maplibregl.LngLatBounds(pts[0], pts[0]));
    const sidebar = document.querySelector("aside")?.getBoundingClientRect().right ?? 0;
    map.fitBounds(b, { padding: { top: 120, bottom: 150, left: sidebar + 60, right: 80 }, maxZoom: 15.5, duration: 1100, pitch: mode3d ? 55 : 0, bearing: mode3d ? map.getBearing() || -18 : 0 });
  };
  useEffect(() => {
    if (ready) frame();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, fitKey]);

  // --- 2D / 3D -------------------------------------------------------------
  const setMode = (three: boolean) => {
    const map = mapRef.current;
    setMode3d(three);
    if (!map) return;
    map.setLayoutProperty("merket-3d-buildings", "visibility", three ? "visible" : "none");
    map.easeTo({ pitch: three ? 58 : 0, bearing: three ? -20 : 0, duration: 900 });
  };

  return (
    <div className="relative h-full w-full">
      <div ref={container} className="h-full w-full" />
      {/* Map controls */}
      <div className="absolute bottom-28 right-4 z-10 flex flex-col items-end gap-2">
        <div className="flex rounded-xl glass p-1">
          {[
            { three: false, label: "2D", icon: MapIcon },
            { three: true, label: "3D", icon: Box },
          ].map((m) => (
            <button
              key={m.label}
              onClick={() => setMode(m.three)}
              className={clsx("flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12.5px] font-semibold transition", mode3d === m.three ? "bg-white/15 text-white" : "text-white/55 hover:text-white")}
            >
              <m.icon className="h-3.5 w-3.5" />
              {m.label}
            </button>
          ))}
        </div>
        <div className="flex flex-col overflow-hidden rounded-xl glass">
          <CtlBtn title="Zoom in" onClick={() => mapRef.current?.zoomIn()}>
            <Plus className="h-4 w-4" />
          </CtlBtn>
          <CtlBtn title="Zoom out" onClick={() => mapRef.current?.zoomOut()}>
            <Minus className="h-4 w-4" />
          </CtlBtn>
          <CtlBtn title="Reset north" onClick={() => mapRef.current?.easeTo({ bearing: 0, duration: 600 })}>
            <Compass className="h-4 w-4 transition" style={{ transform: `rotate(${-bearing}deg)` }} />
          </CtlBtn>
          <CtlBtn title="Back to my trip" onClick={frame}>
            <LocateFixed className="h-4 w-4" />
          </CtlBtn>
        </div>
      </div>
    </div>
  );
}

function CtlBtn({ children, title, onClick }: { children: React.ReactNode; title: string; onClick: () => void }) {
  return (
    <button title={title} aria-label={title} onClick={onClick} className="grid h-9 w-9 place-items-center text-white/70 transition hover:bg-white/10 hover:text-white">
      {children}
    </button>
  );
}
