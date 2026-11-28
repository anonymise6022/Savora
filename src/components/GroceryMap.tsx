import { useEffect, useMemo, useState } from "react";
import L from "leaflet";
import { Circle, MapContainer, Marker, Polyline, Tooltip, useMap, useMapEvents } from "react-leaflet";
import { useApp } from "../state/AppStore";
import { BaseTiles } from "./BaseTiles";
import type { LatLng } from "../core/types";

const money = (n: number) => `$${n.toFixed(2)}`;

function storeIcon(opts: { name: string; color: string; price?: string; stop?: number; dim?: boolean; forced?: boolean; compact?: boolean }) {
  const cls = ["pin", opts.stop ? "stop" : "", opts.dim ? "dim" : "", opts.forced ? "forced" : ""].join(" ");
  const lead = opts.stop ? `<span class="num">${opts.stop}</span>` : `<span class="dot" style="background:${opts.color}"></span>`;
  // Zoomed out: non-stop stores collapse to dot + price to avoid label pile-ups.
  const showName = !opts.compact || !!opts.stop;
  return L.divIcon({
    className: "store-marker",
    html: `<div class="${cls}">${lead}${showName ? `<span>${opts.name}</span>` : ""}${opts.price && !opts.dim ? `<span class="price">${opts.price}</span>` : ""}</div>`,
    iconSize: [0, 0],
  });
}

function useZoom() {
  const [zoom, setZoom] = useState(14);
  useMapEvents({ zoomend: (e) => setZoom(e.target.getZoom()) });
  return zoom;
}

function Markers({ children }: { children: (zoom: number) => React.ReactNode }) {
  const zoom = useZoom();
  return <>{children(zoom)}</>;
}
const meIcon = L.divIcon({ className: "store-marker", html: `<div class="me"></div>`, iconSize: [0, 0] });

/** Street route via the public OSRM demo server; falls back to straight segments. */
function useRoute(points: LatLng[] | null) {
  const key = points?.map((p) => `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`).join(";") ?? "";
  const [route, setRoute] = useState<{ key: string; coords: [number, number][]; real: boolean } | null>(null);
  useEffect(() => {
    if (!points || points.length < 2) return;
    const straight = points.map((p) => [p.lat, p.lng] as [number, number]);
    let cancelled = false;
    const url = `https://router.project-osrm.org/route/v1/driving/${points.map((p) => `${p.lng},${p.lat}`).join(";")}?overview=full&geometries=geojson`;
    fetch(url, { signal: AbortSignal.timeout(4000) })
      .then((r) => r.json())
      .then((j) => {
        if (cancelled) return;
        const c = j?.routes?.[0]?.geometry?.coordinates as [number, number][] | undefined;
        setRoute({ key, coords: c?.length ? c.map(([lng, lat]) => [lat, lng]) : straight, real: !!c?.length });
      })
      .catch(() => !cancelled && setRoute({ key, coords: straight, real: false }));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  if (!points || points.length < 2) return null;
  if (route?.key === key) return route;
  return { key, coords: points.map((p) => [p.lat, p.lng] as [number, number]), real: false };
}

function FitView({ bounds, deps }: { bounds: L.LatLngBoundsExpression; deps: string }) {
  const map = useMap();
  useEffect(() => {
    // The sidebar floats over the map's left side — keep everything to its right.
    const sidebar = document.querySelector("aside")?.getBoundingClientRect().right ?? 0;
    map.flyToBounds(bounds, { paddingTopLeft: [sidebar + 50, 90], paddingBottomRight: [50, 130], duration: 0.9, maxZoom: 16 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deps]);
  return null;
}

export function GroceryMap() {
  const { state, derived, run } = useApp();
  const { comparison } = derived;
  const plan = comparison.recommended;
  const stopIndex = new Map(plan?.stops.map((s, i) => [s.store.id, i + 1]) ?? []);
  const route = useRoute(plan?.route ?? null);

  const bounds = useMemo(() => {
    const pts: [number, number][] = [[state.location.lat, state.location.lng]];
    comparison.quotes.forEach((q) => pts.push([q.store.location.lat, q.store.location.lng]));
    return L.latLngBounds(pts).pad(0.15);
  }, [state.location, comparison.quotes]);

  const fitKey = `${state.location.lat},${state.location.lng},${state.radiusKm},${plan?.stops.map((s) => s.store.id).join("-")}`;

  return (
    <MapContainer center={[state.location.lat, state.location.lng]} zoom={14} zoomControl={false} className="h-full w-full">
      <BaseTiles />
      <FitView bounds={bounds} deps={fitKey} />

      <Circle
        center={[state.location.lat, state.location.lng]}
        radius={state.radiusKm * 1000}
        pathOptions={{ color: "#7cf29c", weight: 1, opacity: 0.35, fillColor: "#7cf29c", fillOpacity: 0.035, dashArray: "4 6" }}
      />

      {route && (
        <>
          <Polyline positions={route.coords} pathOptions={{ color: "#7cf29c", weight: 9, opacity: 0.12 }} />
          <Polyline positions={route.coords} pathOptions={{ color: "#7cf29c", weight: 3.5, opacity: 0.9, dashArray: route.real ? undefined : "6 8" }} />
        </>
      )}

      <Marker position={[state.location.lat, state.location.lng]} icon={meIcon} zIndexOffset={1000}>
        <Tooltip direction="top" offset={[0, -12]}>{state.location.label}</Tooltip>
      </Marker>

      <Markers>
      {(zoom) => comparison.quotes.map((q) => {
        const stop = stopIndex.get(q.store.id);
        const stopData = plan?.stops.find((s) => s.store.id === q.store.id);
        return (
          <Marker
            key={q.store.id}
            position={[q.store.location.lat, q.store.location.lng]}
            zIndexOffset={stop ? 500 : 0}
            icon={storeIcon({
              name: q.store.name,
              color: q.store.color,
              price: stop && stopData ? money(stopData.subtotal) : state.items.length ? `${money(q.subtotal)}${q.complete ? "" : ` · ${q.available}/${q.total}`}` : `${q.distanceKm.toFixed(1)} km`,
              stop,
              forced: state.forcedStoreId === q.store.id,
              compact: zoom < 14,
            })}
            eventHandlers={{ click: () => state.items.length && run({ tool: "merket_another_store", args: { store: q.store.id } }, "ui") }}
          >
            <Tooltip direction="bottom" offset={[0, 16]} opacity={0.95}>
              <div className="text-[12px]">
                <b>{q.store.name}</b> · {q.distanceKm.toFixed(1)} km
                <br />
                {q.store.address}
                <br />
                {q.store.hours}
              </div>
            </Tooltip>
          </Marker>
        );
      })}
      </Markers>

      {comparison.outOfRange.slice(0, 4).map(({ store }) => (
        <Marker key={store.id} position={[store.location.lat, store.location.lng]} icon={storeIcon({ name: store.name, color: store.color, dim: true })} interactive={false} />
      ))}
    </MapContainer>
  );
}
