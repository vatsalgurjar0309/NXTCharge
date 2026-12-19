import { useEffect, useMemo, useRef, useState } from "react";
import { Box, Navigation } from "lucide-react";
import Map, {
  Layer,
  Marker,
  NavigationControl,
  Source,
  type MapRef,
} from "react-map-gl/maplibre";
import { MAP_STYLE_URL } from "../../api/config";
import { INDIA_CENTER } from "../../api/maps";
import indiaOutlineRaw from "../../assets/geo/india-outline.geojson?raw";
import indiaStatesRaw from "../../assets/geo/india-states.geojson?raw";
import "../../styles/map.css";
import type { ChargerListItem } from "../../types";
import { formatInrFromPaise, SPACE_TYPE_LABELS } from "../../utils/format";
import { ensure3DBuildingsLayer } from "./map3d";

export default function IndiaMap({
  chargers,
  focusLocation,
  userLocation,
  onSelectCharger,
  onOpen3D,
}: {
  chargers: ChargerListItem[];
  focusLocation?: { lat: number; lng: number; zoom?: number } | null;
  userLocation?: { lat: number; lng: number } | null;
  onSelectCharger?: (charger: ChargerListItem) => void;
  onOpen3D?: (charger: ChargerListItem) => void;
}) {
  const mapRef = useRef<MapRef | null>(null);
  const [is3D, setIs3D] = useState(false);
  const [selected, setSelected] = useState<ChargerListItem | null>(null);
  const [view, setView] = useState({
    latitude: INDIA_CENTER.lat,
    longitude: INDIA_CENTER.lng,
    zoom: INDIA_CENTER.zoom,
    pitch: 0,
    bearing: 0,
  });

  useEffect(() => {
    if (focusLocation) {
      setView((prev) => ({
        ...prev,
        latitude: focusLocation.lat,
        longitude: focusLocation.lng,
        zoom: focusLocation.zoom ?? 12.5,
      }));
    }
  }, [focusLocation]);

  const outlineGeo = useMemo(() => JSON.parse(indiaOutlineRaw), []);
  const statesGeo = useMemo(() => JSON.parse(indiaStatesRaw), []);
  const isMockTiles = Boolean(
    typeof window !== "undefined" &&
      (window as unknown as { __NXTCHARGE_MAPS_MOCK__?: { mockTiles?: boolean } })
        .__NXTCHARGE_MAPS_MOCK__?.mockTiles,
  );

  const resetView = () => {
    setIs3D(false);
    setSelected(null);
    setView({
      latitude: INDIA_CENTER.lat,
      longitude: INDIA_CENTER.lng,
      zoom: INDIA_CENTER.zoom,
      pitch: 0,
      bearing: 0,
    });
  };

  const toggle3D = () => {
    setIs3D((prev) => {
      const next = !prev;
      const target = selected ?? chargers[0];
      setView((v) => ({
        ...v,
        ...(next && target && v.zoom < 12
          ? { latitude: target.lat, longitude: target.lng, zoom: 15.2 }
          : {}),
        pitch: next ? 58 : 0,
        bearing: next ? -20 : 0,
      }));
      return next;
    });
  };

  return (
    <div className="india-map-shell">
      <div className="map-overlay-top">
        <span className="pill" style={{ background: "var(--surface)" }}>
          {chargers.length} hubs shown
        </span>
        <div className="row-actions">
          <button type="button" className="btn btn-dark btn-sm" onClick={toggle3D}>
            <Box size={13} />
            <span>{is3D ? "2D Map" : "3D View"}</span>
          </button>
          <button type="button" className="btn btn-sm" onClick={resetView}>
            Reset to India
          </button>
        </div>
      </div>

      {selected && (
        <div className="map-popup-card">
          <div style={{ minWidth: 0 }}>
            <div className="micro-label">{SPACE_TYPE_LABELS[selected.type]}</div>
            <div style={{ fontWeight: 700, fontSize: 14 }}>{selected.name}</div>
            <div style={{ fontSize: 12, color: "var(--muted)" }}>
              {selected.area}, {selected.city} · {selected.connector} · {selected.kw} kW ·{" "}
              {formatInrFromPaise(selected.price_paise)}/kWh
            </div>
          </div>
          <div className="row-actions">
            {onOpen3D && (
              <button
                type="button"
                className="btn btn-dark btn-sm"
                onClick={() => onOpen3D(selected)}
              >
                <Box size={13} />
                <span>3D</span>
              </button>
            )}
            {onSelectCharger && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => onSelectCharger(selected)}
              >
                <Navigation size={13} />
                <span>Book</span>
              </button>
            )}
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setSelected(null)}
            >
              ×
            </button>
          </div>
        </div>
      )}

      {isMockTiles ? (
        <div
          className="maplibregl-map"
          style={{
            position: "relative",
            background: "#e7e5dc",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <div style={{ fontSize: 13, color: "var(--muted)" }}>
            India EV Charging Map · {chargers.length} pins
          </div>
          <div className="maplibregl-ctrl-attrib map-fallback-attrib">
            OpenFreeMap © OpenMapTiles Data from OpenStreetMap
          </div>
        </div>
      ) : (
        <Map
          ref={mapRef}
          {...view}
          maxPitch={75}
          onLoad={() => ensure3DBuildingsLayer(mapRef.current)}
          onMove={(evt) => setView(evt.viewState)}
          mapStyle={MAP_STYLE_URL}
          attributionControl={{ compact: true }}
        >
          <NavigationControl position="bottom-right" />
          <Source id="india-outline" type="geojson" data={outlineGeo}>
            <Layer
              id="india-outline-line"
              type="line"
              paint={{ "line-color": "#2456F0", "line-width": 1.2, "line-opacity": 0.45 }}
            />
          </Source>
          <Source id="india-states" type="geojson" data={statesGeo}>
            <Layer
              id="india-corridors"
              type="line"
              paint={{
                "line-color": "#8E6CFF",
                "line-width": 1,
                "line-dasharray": [2, 2],
                "line-opacity": 0.35,
              }}
            />
          </Source>
          {userLocation && (
            <Marker latitude={userLocation.lat} longitude={userLocation.lng} anchor="center">
              <div className="user-loc-pin" title="Your current location" />
            </Marker>
          )}
          {chargers.map((c) => (
            <Marker key={c.id} latitude={c.lat} longitude={c.lng} anchor="center">
              <button
                type="button"
                className={`map-pin ${c.solar ? "solar" : ""} ${selected?.id === c.id ? "selected" : ""}`}
                title={`${c.name} (${c.city})`}
                aria-label={`Select ${c.name}`}
                onClick={(e) => {
                  e.stopPropagation();
                  setSelected(c);
                  setView((v) => ({
                    ...v,
                    latitude: c.lat,
                    longitude: c.lng,
                    zoom: Math.max(v.zoom, 13.5),
                  }));
                }}
              >
                {Math.round(c.kw)}
              </button>
            </Marker>
          ))}
        </Map>
      )}
    </div>
  );
}
