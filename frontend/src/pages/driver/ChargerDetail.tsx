import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { createBooking } from "../../api/bookings";
import { listSpaceReviews } from "../../api/reviews";
import { getPublicSpace, getSpaceSlots, listPublicSpaces } from "../../api/spaces";
import { listVehicles } from "../../api/vehicles";
import PageHeading from "../../components/PageHeading";
import Charger3DView from "../../components/map/Charger3DView";
import { useToast } from "../../components/Toast";
import type { Charger, Review, SpaceDetail, Vehicle } from "../../types";
import { formatInrFromPaise, formatIstDateTime, istInputToUtcIso, SPACE_TYPE_LABELS, utcToIstInput } from "../../utils/format";

export default function ChargerDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { push } = useToast();

  const [space, setSpace] = useState<SpaceDetail | null>(null);
  const [charger, setCharger] = useState<Charger | null>(null);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [slots, setSlots] = useState<Array<{ start_at: string; end_at: string }>>([]);
  const [loading, setLoading] = useState(true);

  const [vehicleId, setVehicleId] = useState("");
  const [startIst, setStartIst] = useState(() =>
    utcToIstInput(new Date(Date.now() + 24 * 3600_000)),
  );
  const [endIst, setEndIst] = useState(() =>
    utcToIstInput(new Date(Date.now() + 26 * 3600_000)),
  );
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const [allSpaces, myVehicles] = await Promise.all([
          listPublicSpaces(),
          listVehicles(),
        ]);
        let foundSpace: SpaceDetail | null = null;
        let foundCharger: Charger | null = null;
        for (const s of allSpaces) {
          const m = s.chargers.find((c) => c.id === id);
          if (m) {
            foundSpace = s;
            foundCharger = m;
            break;
          }
        }
        if (foundSpace) {
          const [detail, revList, slotList] = await Promise.all([
            getPublicSpace(foundSpace.id),
            listSpaceReviews(foundSpace.id, foundCharger?.id),
            getSpaceSlots(foundSpace.id, foundCharger?.id),
          ]);
          if (!active) return;
          setSpace(detail);
          setCharger(detail.chargers.find((c) => c.id === id) ?? foundCharger);
          setReviews(revList);
          setSlots(slotList);
        }
        if (!active) return;
        setVehicles(myVehicles);
        const compatible = foundCharger
          ? myVehicles.find((v) => v.connector === foundCharger.connector)
          : undefined;
        setVehicleId((compatible ?? myVehicles[0])?.id || "");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [id]);

  const compatibleVehicles = useMemo(
    () =>
      charger ? vehicles.filter((v) => v.connector === charger.connector) : vehicles,
    [vehicles, charger],
  );

  const applyDurationHours = (hours: number) => {
    const startUtc = istInputToUtcIso(startIst);
    if (!startUtc) return;
    const endDate = new Date(Date.parse(startUtc) + hours * 3600_000);
    setEndIst(utcToIstInput(endDate));
  };

  const estimatedCost = useMemo(() => {
    if (!charger) return null;
    const s = Date.parse(istInputToUtcIso(startIst));
    const e = Date.parse(istInputToUtcIso(endIst));
    if (!Number.isFinite(s) || !Number.isFinite(e) || e <= s) return null;
    const hrs = (e - s) / 3600_000;
    const estKwh = Math.round(Math.min(hrs * charger.kw, 60) * 10) / 10;
    const estPaise = Math.round(estKwh * charger.price_paise);
    return { hrs: Math.round(hrs * 10) / 10, estKwh, estPaise };
  }, [charger, startIst, endIst]);

  const handleBook = async (e: FormEvent) => {
    e.preventDefault();
    if (!charger) return;
    const startUtc = istInputToUtcIso(startIst);
    const endUtc = istInputToUtcIso(endIst);
    if (!startUtc || !endUtc) {
      setError("Select valid arrival and departure times.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await createBooking({
        charger_id: charger.id,
        vehicle_id: vehicleId,
        start_at: startUtc,
        end_at: endUtc,
        note: note.trim() || undefined,
      });
      push("Booking submitted.");
      navigate("/driver/bookings");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Booking failed.");
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <div className="empty">Loading charger details…</div>;
  if (!space || !charger) return <div className="empty">Charger not found.</div>;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <PageHeading
        eyebrow={`${SPACE_TYPE_LABELS[space.type]} · ${space.city}`}
        title={charger.name}
        subtitle={`${space.area}, ${space.city} · ${charger.connector} · ${charger.kw} kW · ${formatInrFromPaise(charger.price_paise)}/kWh`}
      />

      <div className="banner-warn">
        The exact address and access details are shared after the host approves.
      </div>

      {space.photos.length > 0 && (
        <div className="row-actions">
          {space.photos.map((url, idx) => (
            <img
              key={url + idx}
              src={url}
              alt={`${space.name} photo ${idx + 1}`}
              style={{
                width: 150,
                height: 100,
                objectFit: "cover",
                borderRadius: "var(--radius-inner)",
                border: "1px solid var(--line-strong)",
              }}
            />
          ))}
        </div>
      )}

      <div className="grid-2">
        <form onSubmit={handleBook} className="card" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div className="micro-label">Request a charging window</div>

          {vehicles.length === 0 ? (
            <div className="banner-warn">
              Add a vehicle in <Link to="/driver/garage">My garage</Link> first.
            </div>
          ) : (
            <div className="field">
              <label htmlFor="bk-veh">Vehicle</label>
              <select
                id="bk-veh"
                className="select"
                value={vehicleId}
                onChange={(e) => setVehicleId(e.target.value)}
              >
                {(compatibleVehicles.length ? compatibleVehicles : vehicles).map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name} ({v.connector})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="row-actions" style={{ fontSize: 12 }}>
            <span className="micro-label">Quick duration:</span>
            {[1, 2, 3, 4].map((h) => (
              <button
                key={h}
                type="button"
                className="chip-btn"
                onClick={() => applyDurationHours(h)}
              >
                {h} hr{h > 1 ? "s" : ""}
              </button>
            ))}
          </div>

          <div className="field">
            <label htmlFor="bk-start">Arrival · India Standard Time</label>
            <input
              id="bk-start"
              type="datetime-local"
              className="input"
              value={startIst}
              onChange={(e) => setStartIst(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="bk-end">Departure · India Standard Time</label>
            <input
              id="bk-end"
              type="datetime-local"
              className="input"
              value={endIst}
              onChange={(e) => setEndIst(e.target.value)}
            />
          </div>

          {estimatedCost && (
            <div className="card-soft row-actions" style={{ justifyContent: "space-between", fontSize: 13 }}>
              <span>{estimatedCost.hrs} hr slot · up to ~{estimatedCost.estKwh} kWh</span>
              <strong>Est. {formatInrFromPaise(estimatedCost.estPaise)}</strong>
            </div>
          )}

          <div className="field">
            <label htmlFor="bk-note">Note for host (optional)</label>
            <input
              id="bk-note"
              className="input"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Estimated SoC or arrival note"
            />
          </div>

          {error && <div className="banner-err">{error}</div>}

          <button type="submit" className="btn btn-primary" disabled={busy || !vehicleId}>
            Request booking
          </button>
        </form>

        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div className="card" style={{ padding: 12 }}>
            <div className="micro-label" style={{ marginBottom: 8 }}>
              3D Location Preview {space.type === "home" ? "(Approx. neighborhood until approved)" : ""}
            </div>
            <Charger3DView
              lat={space.lat}
              lng={space.lng}
              label={charger.name}
              solar={charger.solar}
              kw={charger.kw}
              height={250}
            />
          </div>

          <div className="card">
            <div className="micro-label">Facility amenities &amp; terms</div>
            <div className="row-actions" style={{ marginTop: 8 }}>
              {charger.solar && <span className="pill pill-solar">Solar assisted</span>}
              {space.instant_book && <span className="pill">Instant book</span>}
              {space.amenities.map((a) => (
                <span key={a} className="pill">{a}</span>
              ))}
            </div>
            <p style={{ margin: "10px 0 0", fontSize: 13, color: "var(--muted)" }}>
              Hours: {charger.open_hour}:00 – {charger.close_hour}:00 IST. Demo platform fee (10%) disclosed at checkout.
            </p>
          </div>

          <div className="card">
            <div className="micro-label">Reserved windows</div>
            {slots.length === 0 ? (
              <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 6 }}>No upcoming conflicts.</div>
            ) : (
              <ul style={{ margin: "8px 0 0", paddingLeft: 18, fontSize: 13 }}>
                {slots.map((s, i) => (
                  <li key={i}>
                    {formatIstDateTime(s.start_at)} – {formatIstDateTime(s.end_at)}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="card">
            <div className="micro-label">Driver reviews ({reviews.length})</div>
            {reviews.length === 0 ? (
              <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 6 }}>No reviews yet.</div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 8 }}>
                {reviews.map((r) => (
                  <div key={r.id} className="card-soft">
                    <div className="row-actions" style={{ justifyContent: "space-between" }}>
                      <strong>{"★".repeat(r.rating)}</strong>
                      <span style={{ fontSize: 11, color: "var(--muted)" }}>
                        {formatIstDateTime(r.created_at)}
                      </span>
                    </div>
                    <p style={{ margin: "6px 0 0", fontSize: 13 }}>{r.comment}</p>
                    {r.host_reply && (
                      <div style={{ marginTop: 6, fontSize: 12, color: "var(--muted)" }}>
                        Host reply: {r.host_reply}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
