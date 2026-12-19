import { useEffect, useRef, useState } from "react";
import { LocateFixed } from "lucide-react";
import {
  findCityCoord,
  INDIAN_CITIES,
  reverseGeocodeCoords,
  searchAddressSuggestions,
  type AddressSuggestion,
} from "../../api/maps";
import LocationPickerMap from "../map/LocationPickerMap";

export interface SpaceLocationValue {
  city: string;
  area: string;
  address: string;
  lat: number;
  lng: number;
  instructions: string;
}

export default function SpaceLocationFields({
  value,
  onChange,
}: {
  value: SpaceLocationValue;
  onChange: (next: SpaceLocationValue) => void;
}) {
  const [suggestions, setSuggestions] = useState<AddressSuggestion[]>([]);
  const [geoStatus, setGeoStatus] = useState("");
  const skipSearchRef = useRef(false);

  useEffect(() => {
    if (skipSearchRef.current) {
      skipSearchRef.current = false;
      return;
    }
    const q = value.address.trim();
    if (q.length < 3) {
      setSuggestions([]);
      return;
    }
    const timer = window.setTimeout(() => {
      searchAddressSuggestions(q)
        .then((res) => setSuggestions(res.suggestions))
        .catch(() => setSuggestions([]));
    }, 350);
    return () => window.clearTimeout(timer);
  }, [value.address]);

  const applyReverse = async (lat: number, lng: number) => {
    setGeoStatus("Fetching address for pin location…");
    try {
      const res = await reverseGeocodeCoords(lat, lng);
      skipSearchRef.current = true;
      onChange({
        ...value,
        lat,
        lng,
        city: res.city || value.city,
        area: res.area || value.area,
        address: res.address || value.address,
      });
      setSuggestions([]);
      setGeoStatus("Location updated from map pin.");
    } catch {
      onChange({ ...value, lat, lng });
      setGeoStatus("Pin updated.");
    }
  };

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      setGeoStatus("Geolocation is not supported in this browser.");
      return;
    }
    setGeoStatus("Detecting high-accuracy GPS location…");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        void applyReverse(pos.coords.latitude, pos.coords.longitude);
      },
      () => {
        setGeoStatus("Location permission denied. Search an address or drag the map pin.");
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
    );
  };

  const handleSelectSuggestion = (s: AddressSuggestion) => {
    skipSearchRef.current = true;
    setSuggestions([]);
    onChange({
      ...value,
      city: s.city,
      area: s.area,
      address: s.address,
      lat: s.lat,
      lng: s.lng,
    });
    setGeoStatus("Address & map pin updated.");
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <div className="row-actions" style={{ justifyContent: "space-between" }}>
        <button
          type="button"
          className="btn btn-dark btn-sm"
          onClick={handleUseCurrentLocation}
        >
          <LocateFixed size={14} />
          <span>Use current location</span>
        </button>
        {geoStatus && (
          <span style={{ fontSize: 12, color: "var(--muted)" }}>{geoStatus}</span>
        )}
      </div>

      <div className="grid-2">
        <div className="field">
          <label htmlFor="wiz-city">City</label>
          <input
            id="wiz-city"
            list="indian-city-list"
            className="input"
            value={value.city}
            onChange={(e) => {
              const nextCity = e.target.value;
              const matched = findCityCoord(nextCity);
              onChange({
                ...value,
                city: nextCity,
                ...(matched ? { lat: matched.lat, lng: matched.lng } : {}),
              });
            }}
          />
          <datalist id="indian-city-list">
            {INDIAN_CITIES.map((c) => (
              <option key={c.city} value={c.city} />
            ))}
          </datalist>
        </div>

        <div className="field">
          <label htmlFor="wiz-area">Neighborhood / area</label>
          <input
            id="wiz-area"
            className="input"
            value={value.area}
            onChange={(e) => onChange({ ...value, area: e.target.value })}
            placeholder="e.g. HSR Layout"
          />
        </div>
      </div>

      <div className="field">
        <label htmlFor="wiz-addr">Private street address</label>
        <textarea
          id="wiz-addr"
          className="textarea"
          style={{ minHeight: 70 }}
          value={value.address}
          onChange={(e) => onChange({ ...value, address: e.target.value })}
          placeholder="Start typing address for suggestions (hidden until booking is approved)"
        />
        {suggestions.length > 0 && (
          <div className="geo-suggestions" role="listbox" aria-label="Address suggestions">
            {suggestions.map((s, idx) => (
              <button
                key={idx}
                type="button"
                className="geo-suggestion-btn"
                onClick={() => handleSelectSuggestion(s)}
              >
                {s.label}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="field">
        <span className="micro-label">
          Shift pin on map in real time (drag marker or click map)
        </span>
        <LocationPickerMap
          lat={value.lat}
          lng={value.lng}
          onPick={(newLat, newLng) => void applyReverse(newLat, newLng)}
        />
      </div>

      <div className="field">
        <label htmlFor="wiz-inst">Access instructions (optional)</label>
        <input
          id="wiz-inst"
          className="input"
          value={value.instructions}
          onChange={(e) => onChange({ ...value, instructions: e.target.value })}
          placeholder="Gate bell or parking bay instructions"
        />
      </div>
    </div>
  );
}
