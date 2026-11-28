import { useEffect, useRef } from "react";
import maplibregl from "./maplibre";
import "maplibre-gl/dist/maplibre-gl.css";
import { add3dBuildings, colorizeMap, keepBuildingsToHorizon, MAP_STYLE } from "./GroceryMap";
import type { LatLng } from "../core/types";

/** Atmospheric, slowly orbiting 3D city behind the landing screen. */
export function BackdropMap({ center }: { center: LatLng }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    const map = new maplibregl.Map({
      container: ref.current,
      style: MAP_STYLE,
      center: [center.lng, center.lat],
      zoom: 15.2,
      pitch: 62,
      bearing: -20,
      interactive: false,
      attributionControl: false,
    });
    let raf = 0;
    map.on("load", () => {
      colorizeMap(map);
      add3dBuildings(map, true);
      keepBuildingsToHorizon(map);
      const spin = () => {
        map.setBearing(map.getBearing() + 0.025);
        raf = requestAnimationFrame(spin);
      };
      raf = requestAnimationFrame(spin);
    });
    return () => {
      cancelAnimationFrame(raf);
      map.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <div ref={ref} className="h-full w-full" />;
}
