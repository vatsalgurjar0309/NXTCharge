import { useEffect, useRef, useState } from "react";
import { Box, MapPin } from "lucide-react";
import Map, { Marker, NavigationControl, type MapRef } from "react-map-gl/maplibre";
import { MAP_STYLE_URL } from "../../api/config";
import "../../styles/map.css";
import { ensure3DBuildingsLayer } from "./map3d";

export default function LocationPickerMap({
  lat,
  lng,
  onPick,
}: {
  lat: number;
  lng: number;
  onPick: (lat: number, lng: number) => void;
}) {
  const mapRef = useRef<MapRef | null>(null);
  const [is3D, setIs3D] = useState(true);
  const [view, setView] = useState({
    latitude: lat,
    longitude: lng,
    zoom: 15.5,
    pitch: 50,
    bearing: -15,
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

  const toggle3D = () => {
    setIs3D((prev) => {
      const next = !prev;
      setView((v) => ({ ...v, pitch: next ? 50 : 0, bearing: next ? -15 : 0 }));
      return next;
    });
  };

  return (
    <div className="picker-map-shell">
      <div className="map-overlay-top">
        <span className="pill" style={{ background: "var(--surface)" }}>
          Pin: {lat.toFixed(4)}, {lng.toFixed(4)}
        </span>
        <button type="button" className="btn btn-dark btn-sm" onClick={toggle3D}>
          <Box size={13} />
          <span>{is3D ? "2D" : "3D"}</span>
        </button>
      </div>

      {isMockTiles ? (
        <div
          className="maplibregl-map"
          onClick={() => onPick(lat + 0.001, lng + 0.001)}
          style={{
            height: "100%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "crosshair",
            background: "#e7e5dc",
          }}
        >
          <span style={{ fontSize: 12, color: "var(--muted)" }}>
            Click or drag pin ({lat.toFixed(4)}, {lng.toFixed(4)})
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
          onClick={(evt) => onPick(evt.lngLat.lat, evt.lngLat.lng)}
          mapStyle={MAP_STYLE_URL}
          attributionControl={{ compact: true }}
        >
          <NavigationControl position="bottom-right" />
          <Marker
            latitude={lat}
            longitude={lng}
            anchor="bottom"
            draggable
            onDragEnd={(evt) => onPick(evt.lngLat.lat, evt.lngLat.lng)}
          >
            <div
              title="Drag pin to adjust charger location"
              style={{
                width: 34,
                height: 34,
                borderRadius: "50%",
                background: "var(--orange)",
                color: "#fff",
                border: "3px solid var(--ink)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "grab",
              }}
            >
              <MapPin size={18} />
            </div>
          </Marker>
        </Map>
      )}
    </div>
  );
}
