import { useEffect, useMemo, useState } from "react";
import { Box, Filter, LocateFixed, MapPin, Zap } from "lucide-react";
import { findCityCoord, haversineKm } from "../api/maps";
import { flattenSpacesToChargers, listPublicSpaces } from "../api/spaces";
import type { ChargerListItem, ConnectorType, SpaceType } from "../types";
import { formatInrFromPaise, SPACE_TYPE_LABELS } from "../utils/format";
import EmptyState from "./EmptyState";
import Charger3DModal from "./map/Charger3DModal";
import IndiaMap from "./map/IndiaMap";

const POPULAR_CITIES = ["Indore", "Bengaluru", "Mumbai", "Delhi", "Pune"];

export default function ChargerExplorerView({
  initialQuery = "",
  showHero = false,
  onRequestBooking,
}: {
  initialQuery?: string;
  showHero?: boolean;
  onRequestBooking: (charger: ChargerListItem) => void;
}) {
  const [chargers, setChargers] = useState<ChargerListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState(initialQuery);
  const [type, setType] = useState<SpaceType | "">("");
  const [connector, setConnector] = useState<ConnectorType | "">("");
  const [solarOnly, setSolarOnly] = useState(false);
  const [instantOnly, setInstantOnly] = useState(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [focusLoc, setFocusLoc] = useState<{ lat: number; lng: number; zoom?: number } | null>(null);
  const [driverCoords, setDriverCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locHint, setLocHint] = useState("");
  const [preview3D, setPreview3D] = useState<ChargerListItem | null>(null);

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    listPublicSpaces()
      .then((spaces) => {
        if (active) setChargers(flattenSpacesToChargers(spaces));
      })
      .catch(() => {
        if (active) setChargers([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matched = chargers
      .filter((c) => {
        if (type && c.type !== type) return false;
        if (connector && c.connector !== connector) return false;
        if (solarOnly && !c.solar) return false;
        if (instantOnly && !c.instant_book) return false;
        if (q && !`${c.name} ${c.space_name} ${c.city} ${c.area}`.toLowerCase().includes(q)) {
          return false;
        }
        return true;
      })
      .map((c) => ({
        charger: c,
        distanceKm: driverCoords
          ? haversineKm(driverCoords.lat, driverCoords.lng, c.lat, c.lng)
          : null,
      }));

    if (driverCoords) {
      matched.sort((a, b) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0));
    }
    return matched;
  }, [chargers, query, type, connector, solarOnly, instantOnly, driverCoords]);

  const solarCount = useMemo(() => chargers.filter((c) => c.solar).length, [chargers]);
  const instantCount = useMemo(() => chargers.filter((c) => c.instant_book).length, [chargers]);
  const cityCount = useMemo(() => new Set(chargers.map((c) => c.city)).size, [chargers]);

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      setLocHint("Location not supported by browser.");
      return;
    }
    setLocHint("Detecting high-accuracy GPS…");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setDriverCoords(coords);
        setFocusLoc({ ...coords, zoom: 12.5 });
        setQuery("");
        setLocHint("Sorted nearest first (home bays show ~1 km privacy radius until approved).");
      },
      () => setLocHint("Location permission denied; pick a city below."),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
    );
  };

  const pickCity = (city: string) => {
    setQuery(city);
    const coord = findCityCoord(city);
    if (coord) setFocusLoc({ lat: coord.lat, lng: coord.lng, zoom: 11 });
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {showHero && (
        <section className="discover-hero">
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <span className="pill" style={{ alignSelf: "flex-start" }}>
              Pan-India Residential &amp; Community Network
            </span>
            <h1>
              Where do you want to <span style={{ color: "var(--orange)" }}>charge?</span>
            </h1>
            <div className="row-actions">
              <button
                type="button"
                className={`tab-btn ${type === "" ? "active" : ""}`}
                onClick={() => setType("")}
              >
                All stations
              </button>
              <button
                type="button"
                className={`tab-btn ${type === "home" ? "active" : ""}`}
                onClick={() => setType("home")}
              >
                Home hosts
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={handleUseCurrentLocation}
              >
                <LocateFixed size={14} />
                <span>Current location</span>
              </button>
            </div>
            <div className="row-actions" style={{ fontSize: 12 }}>
              <span style={{ color: "var(--muted)", display: "inline-flex", alignItems: "center", gap: 4 }}>
                <MapPin size={13} /> Popular:
              </span>
              {POPULAR_CITIES.map((city) => (
                <button
                  key={city}
                  type="button"
                  className="chip-btn"
                  onClick={() => pickCity(city)}
                >
                  {city}
                </button>
              ))}
              {(query || driverCoords) && (
                <button
                  type="button"
                  className="chip-btn"
                  onClick={() => {
                    setQuery("");
                    setDriverCoords(null);
                    setLocHint("");
                  }}
                >
                  Clear
                </button>
              )}
            </div>
            {locHint && <div style={{ fontSize: 12, color: "var(--muted)" }}>{locHint}</div>}
          </div>

          <div className="grid-2">
            <div className="stat-card">
              <div className="micro-label">Approved hubs</div>
              <div className="stat-value">{chargers.length}</div>
            </div>
            <div className="stat-card">
              <div className="micro-label">Cities live</div>
              <div className="stat-value">{cityCount}</div>
            </div>
            <div className="stat-card">
              <div className="micro-label">Solar assisted</div>
              <div className="stat-value">{solarCount}</div>
            </div>
            <div className="stat-card">
              <div className="micro-label">Instant book</div>
              <div className="stat-value">{instantCount}</div>
            </div>
          </div>
        </section>
      )}

      <IndiaMap
        chargers={filtered.map((item) => item.charger)}
        focusLocation={focusLoc}
        userLocation={driverCoords}
        onSelectCharger={onRequestBooking}
        onOpen3D={setPreview3D}
      />

      <div className="card" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <div className="row-actions" style={{ justifyContent: "space-between" }}>
          <span className="micro-label">Filter residential &amp; community chargers</span>
          <button
            type="button"
            className="btn btn-sm mobile-filter-toggle"
            onClick={() => setMobileFiltersOpen((v) => !v)}
          >
            <Filter size={14} />
            <span>Filters</span>
          </button>
        </div>

        <div className={`filter-bar ${mobileFiltersOpen ? "" : "collapsed-mobile"}`}>
          <div className="field">
            <label htmlFor="exp-search">City or search</label>
            <input
              id="exp-search"
              className="input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Indore, Indiranagar, Bandra..."
            />
          </div>

          <div className="field">
            <label htmlFor="exp-type">Space type</label>
            <select
              id="exp-type"
              className="select"
              value={type}
              onChange={(e) => setType(e.target.value as SpaceType | "")}
            >
              <option value="">All types</option>
              {(Object.keys(SPACE_TYPE_LABELS) as SpaceType[]).map((t) => (
                <option key={t} value={t}>
                  {SPACE_TYPE_LABELS[t]}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="exp-connector">Connector</label>
            <select
              id="exp-connector"
              className="select"
              value={connector}
              onChange={(e) => setConnector(e.target.value as ConnectorType | "")}
            >
              <option value="">All connectors</option>
              <option value="Type 2">Type 2</option>
              <option value="CCS2">CCS2</option>
              <option value="Bharat AC">Bharat AC</option>
              <option value="CHAdeMO">CHAdeMO</option>
              <option value="3-pin">3-pin</option>
            </select>
          </div>

          <label style={{ display: "flex", alignItems: "center", gap: 8, paddingBottom: 8 }}>
            <input
              type="checkbox"
              checked={solarOnly}
              onChange={(e) => setSolarOnly(e.target.checked)}
            />
            <span>Solar only</span>
          </label>

          <label style={{ display: "flex", alignItems: "center", gap: 8, paddingBottom: 8 }}>
            <input
              type="checkbox"
              checked={instantOnly}
              onChange={(e) => setInstantOnly(e.target.checked)}
            />
            <span>Instant book</span>
          </label>
        </div>
      </div>

      {loading ? (
        <div className="empty">Loading charging hubs…</div>
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No matching chargers"
          detail="Try clearing one of your filters or searching another city."
        />
      ) : (
        <div className="grid-3">
          {filtered.map(({ charger: c, distanceKm }) => (
            <article key={c.id} className="charger-card">
              {c.photos[0] && (
                <img src={c.photos[0]} alt={c.name} className="charger-thumb" />
              )}

              <div className="row-actions" style={{ justifyContent: "space-between" }}>
                <span className="pill">{SPACE_TYPE_LABELS[c.type]}</span>
                <div className="row-actions">
                  {distanceKm !== null && (
                    <span className="pill" style={{ background: "var(--soft)" }}>
                      {distanceKm < 10 ? distanceKm.toFixed(1) : Math.round(distanceKm)} km away
                    </span>
                  )}
                  {c.solar && <span className="pill pill-solar">Solar</span>}
                </div>
              </div>

              <div>
                <h3 style={{ margin: 0, fontSize: 16 }}>{c.name}</h3>
                <div style={{ fontSize: 13, color: "var(--muted)" }}>
                  {c.area}, {c.city}
                </div>
              </div>

              <div className="row-actions">
                <span className="pill">
                  <Zap size={11} /> {c.connector}
                </span>
                <span className="pill">{c.kw} kW</span>
                <span className="pill">{formatInrFromPaise(c.price_paise)}/kWh</span>
                {c.instant_book && <span className="pill">Instant book</span>}
              </div>

              <div className="charger-card-footer row-actions">
                <button
                  type="button"
                  className="btn btn-dark"
                  onClick={() => setPreview3D(c)}
                >
                  <Box size={14} />
                  <span>3D View</span>
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ flex: 1 }}
                  onClick={() => onRequestBooking(c)}
                >
                  Request booking
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      <Charger3DModal
        target={preview3D}
        onClose={() => setPreview3D(null)}
        onAction={
          preview3D
            ? () => {
                const chosen = preview3D;
                setPreview3D(null);
                onRequestBooking(chosen);
              }
            : undefined
        }
      />
    </div>
  );
}
