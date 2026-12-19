import { useEffect, useRef, useState } from "react";
import { Box, RotateCw, Zap } from "lucide-react";
import Map, { Marker, NavigationControl, type MapRef } from "react-map-gl/maplibre";
import { MAP_STYLE_URL } from "../../api/config";
import "../../styles/map.css";
import { ensure3DBuildingsLayer } from "./map3d";

export default function Charger3DView({
  lat,
  lng,
  label,
  solar = false,
  kw,
  height = 280,
}: {
  lat: number;
  lng: number;
  label: string;
  solar?: boolean;
  kw?: number;
  height?: number;
}) {
  const mapRef = useRef<MapRef | null>(null);
  const [is3D, setIs3D] = useState(true);
  const [view, setView] = useState({
    latitude: lat,
    longitude: lng,
    zoom: 16.5,
    pitch: 60,
    bearing: -25,
  });

  useEffect(() => {
    setView((prev) => ({
      ...prev,
      latitude: lat,
      longitude: lng,
    }));
  }, [lat, lng]);

  const isMockTiles = Boolean(
    typeof window !== "undefined" &&
      (window as unknown as { __NXTCHARGE_MAPS_MOCK__?: { mockTiles?: boolean } })
        .__NXTCHARGE_MAPS_MOCK__?.mockTiles,
  );

  const toggleTilt = () => {
    setIs3D((prev) => {
      const next = !prev;
      setView((v) => ({
        ...v,
        pitch: next ? 60 : 0,
        bearing: next ? -25 : 0,
      }));
      return next;
    });
  };

  const rotateView = () => {
    setView((v) => ({ ...v, bearing: (v.bearing + 45) % 360 }));
  };

  return (
    <div className="charger-3d-shell" style={{ height }}>
      <div className="map-overlay-top">
        <span className="pill" style={{ background: "var(--surface)" }}>
          3D Charger Locator · {lat.toFixed(4)}, {lng.toFixed(4)}
        </span>
        <div className="row-actions">
          <button type="button" className="btn btn-sm" onClick={rotateView} title="Rotate 3D view">
            <RotateCw size={13} />
            <span>Rotate</span>
          </button>
          <button type="button" className="btn btn-dark btn-sm" onClick={toggleTilt}>
            <Box size={13} />
            <span>{is3D ? "2D Top" : "3D View"}</span>
          </button>
        </div>
      </div>

      {isMockTiles ? (
        <div
          className="maplibregl-map"
          style={{
            height: "100%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "#e7e5dc",
          }}
        >
          <span style={{ fontSize: 13, color: "var(--muted)" }}>
            3D Charger Preview: {label}
          </span>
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
          <Marker latitude={lat} longitude={lng} anchor="bottom">
            <div className="pin-3d-beacon" title={label}>
              <div className={`pin-3d-head ${solar ? "solar" : ""}`}>
                <Zap size={14} />
                {kw ? <span>{kw} kW</span> : null}
              </div>
              <div className="pin-3d-stem" />
            </div>
          </Marker>
        </Map>
      )}
    </div>
  );
}
