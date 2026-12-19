import type { MapRef } from "react-map-gl/maplibre";

const LAYER_ID = "nxtcharge-3d-buildings";

/**
 * Attaches an OpenFreeMap 3D building extrusion layer to a MapLibre map instance.
 */
export function ensure3DBuildingsLayer(mapRef: MapRef | null): void {
  const map = mapRef?.getMap();
  if (!map || map.getLayer(LAYER_ID)) return;

  try {
    const style = map.getStyle();
    const sources = style?.sources ?? {};
    const vectorSource = sources.openmaptiles
      ? "openmaptiles"
      : Object.keys(sources).find((k) => sources[k]?.type === "vector");
    if (!vectorSource) return;

    map.addLayer({
      id: LAYER_ID,
      source: vectorSource,
      "source-layer": "building",
      type: "fill-extrusion",
      minzoom: 13.5,
      paint: {
        "fill-extrusion-color": "#dcd8cc",
        "fill-extrusion-height": [
          "coalesce",
          ["get", "render_height"],
          ["get", "height"],
          10,
        ],
        "fill-extrusion-base": [
          "coalesce",
          ["get", "render_min_height"],
          ["get", "min_height"],
          0,
        ],
        "fill-extrusion-opacity": 0.85,
      },
    });
  } catch {
    // Style may not contain a building vector layer
  }
}
