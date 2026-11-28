import { useState } from "react";
import { TileLayer } from "react-leaflet";

/**
 * Dark basemap. Stadia "Alidade Smooth Dark" works without a key on localhost;
 * if tiles fail (e.g. on an unregistered domain) we fall back to Esri Dark Gray.
 */
const PROVIDERS = [
  {
    id: "stadia",
    url: "https://tiles.stadiamaps.com/tiles/alidade_smooth_dark/{z}/{x}/{y}{r}.png",
    attribution:
      '&copy; <a href="https://stadiamaps.com/">Stadia Maps</a> &copy; <a href="https://openmaptiles.org/">OpenMapTiles</a> &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  },
  {
    id: "esri",
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}",
    attribution: "Tiles &copy; Esri &mdash; Esri, HERE, Garmin, &copy; OpenStreetMap contributors",
  },
];

let preferred = 0;

export function BaseTiles() {
  const [idx, setIdx] = useState(preferred);
  const p = PROVIDERS[idx];
  return (
    <TileLayer
      key={p.id}
      url={p.url}
      attribution={p.attribution}
      maxZoom={19}
      eventHandlers={{
        tileerror: () => {
          if (idx < PROVIDERS.length - 1) {
            preferred = idx + 1;
            setIdx(idx + 1);
          }
        },
      }}
    />
  );
}
