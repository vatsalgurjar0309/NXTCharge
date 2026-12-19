import { useState } from "react";
import { Upload, X } from "lucide-react";
import { INDIAN_CITIES } from "../../api/maps";
import { addChargerToSpace, createHostSpace } from "../../api/spaces";
import { uploadImage } from "../../api/uploads";
import { spaceStep1Schema, spaceStep2Schema, spaceStep3Schema } from "../../schemas/host";
import type { AvailabilitySchedule, ConnectorType, SpaceDetail, SpaceType } from "../../types";
import { SPACE_TYPE_LABELS } from "../../utils/format";
import Modal from "../Modal";
import { useToast } from "../Toast";
import SpaceLocationFields, { type SpaceLocationValue } from "./SpaceLocationFields";

interface DraftCharger {
  connector: ConnectorType;
  kw: number;
  priceInr: number;
  solar: boolean;
}

const DEFAULT_WEEKLY: AvailabilitySchedule["weekly"] = {
  mon: { enabled: true, open: "06:00", close: "22:00" },
  tue: { enabled: true, open: "06:00", close: "22:00" },
  wed: { enabled: true, open: "06:00", close: "22:00" },
  thu: { enabled: true, open: "06:00", close: "22:00" },
  fri: { enabled: true, open: "06:00", close: "22:00" },
  sat: { enabled: true, open: "07:00", close: "21:00" },
  sun: { enabled: true, open: "07:00", close: "21:00" },
};

const BLR_DEFAULT = INDIAN_CITIES[1];

export default function AddSpaceWizard({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (space: SpaceDetail) => void;
}) {
  const { push } = useToast();
  const [step, setStep] = useState(1);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const [name, setName] = useState("");
  const [type, setType] = useState<SpaceType>("home");
  const [photos, setPhotos] = useState<string[]>([]);
  const [amenitiesText, setAmenitiesText] = useState("Covered bay, CCTV");

  const [locationVal, setLocationVal] = useState<SpaceLocationValue>({
    city: BLR_DEFAULT.city,
    area: "",
    address: "",
    lat: BLR_DEFAULT.lat,
    lng: BLR_DEFAULT.lng,
    instructions: "",
  });

  const [chargers, setChargers] = useState<DraftCharger[]>([
    { connector: "Type 2", kw: 7.4, priceInr: 14, solar: true },
  ]);
  const [instantBook, setInstantBook] = useState(false);

  const reset = () => {
    setStep(1);
    setError("");
    setName("");
    setType("home");
    setPhotos([]);
    setLocationVal({
      city: BLR_DEFAULT.city,
      area: "",
      address: "",
      lat: BLR_DEFAULT.lat,
      lng: BLR_DEFAULT.lng,
      instructions: "",
    });
    setChargers([{ connector: "Type 2", kw: 7.4, priceInr: 14, solar: true }]);
    setInstantBook(false);
  };

  const handlePhotoUpload = async (file: File | undefined) => {
    if (!file || photos.length >= 5) return;
    setBusy(true);
    try {
      const res = await uploadImage(file, "space_photo");
      setPhotos((prev) => [...prev, res.url].slice(0, 5));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Photo upload failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleNext = () => {
    setError("");
    if (step === 1) {
      const amenities = amenitiesText.split(",").map((s) => s.trim()).filter(Boolean);
      const parsed = spaceStep1Schema.safeParse({ name, type, amenities, photos });
      if (!parsed.success) {
        setError(parsed.error.issues[0]?.message || "Enter space name.");
        return;
      }
      setStep(2);
    } else if (step === 2) {
      const parsed = spaceStep2Schema.safeParse(locationVal);
      if (!parsed.success) {
        setError(parsed.error.issues[0]?.message || "Enter area and private address.");
        return;
      }
      setStep(3);
    } else if (step === 3) {
      for (const c of chargers) {
        const parsed = spaceStep3Schema.safeParse(c);
        if (!parsed.success) {
          setError(parsed.error.issues[0]?.message || "Check charger details.");
          return;
        }
      }
      setStep(4);
    } else if (step === 4) {
      setStep(5);
    }
  };

  const handleSubmit = async () => {
    setBusy(true);
    setError("");
    try {
      const amenities = amenitiesText.split(",").map((s) => s.trim()).filter(Boolean);
      const created = await createHostSpace({
        name: name.trim(),
        type,
        city: locationVal.city.trim(),
        area: locationVal.area.trim(),
        address: locationVal.address.trim(),
        lat: locationVal.lat,
        lng: locationVal.lng,
        amenities,
        photos,
        instructions: locationVal.instructions.trim(),
        availability: {
          timezone: "Asia/Kolkata",
          instantBook,
          blackoutDates: [],
          weekly: DEFAULT_WEEKLY,
        },
      });
      for (let i = 0; i < chargers.length; i++) {
        const c = chargers[i];
        await addChargerToSpace(created.id, {
          name: chargers.length > 1 ? `${created.name} · Bay ${i + 1}` : created.name,
          connector: c.connector,
          kw: c.kw,
          price: Math.round(c.priceInr * 100),
          solar: c.solar,
          open_hour: 6,
          close_hour: 22,
        });
      }
      push("Space submitted for admin review.");
      reset();
      onCreated(created);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit space.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} title="Add a space" onClose={onClose}>
      <div className="stepper" aria-label="Wizard steps">
        {["Space", "Location", "Chargers", "Schedule", "Review"].map((label, idx) => {
          const n = idx + 1;
          return (
            <span
              key={label}
              className={`step-pill ${n < step ? "done" : n === step ? "current" : ""}`}
            >
              {n}. {label}
            </span>
          );
        })}
      </div>

      {step === 1 && (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div className="field">
            <label htmlFor="wiz-name">Space name</label>
            <input
              id="wiz-name"
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Indiranagar Solar Porch"
            />
          </div>
          <div className="field">
            <label htmlFor="wiz-type">Property type</label>
            <select
              id="wiz-type"
              className="select"
              value={type}
              onChange={(e) => setType(e.target.value as SpaceType)}
            >
              {(Object.keys(SPACE_TYPE_LABELS) as SpaceType[]).map((t) => (
                <option key={t} value={t}>{SPACE_TYPE_LABELS[t]}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="wiz-amenities">Amenities (comma-separated)</label>
            <input id="wiz-amenities" className="input" value={amenitiesText} onChange={(e) => setAmenitiesText(e.target.value)} />
          </div>
          <div className="upload-dropzone">
            <label
              htmlFor="wiz-photos"
              style={{ display: "inline-flex", alignItems: "center", gap: 8, fontWeight: 600, fontSize: 14, cursor: "pointer" }}
            >
              <Upload size={16} />
              <span>Add photos ({photos.length}/5)</span>
            </label>
            <div style={{ fontSize: 12, color: "var(--muted)" }}>
              Upload clear landscape photos of your parking bay &amp; charger (JPG, PNG, or WebP, max 5 MB).
            </div>
            <input id="wiz-photos" type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => handlePhotoUpload(e.target.files?.[0])} />
            {photos.length > 0 && (
              <div className="row-actions" style={{ marginTop: 6 }}>
                {photos.map((url, idx) => (
                  <div key={url + idx} style={{ position: "relative" }}>
                    <img
                      src={url}
                      alt={`Uploaded bay ${idx + 1}`}
                      style={{ width: 96, height: 64, objectFit: "cover", borderRadius: 8, border: "1px solid var(--line-strong)", display: "block" }}
                    />
                    <button
                      type="button"
                      aria-label={`Remove photo ${idx + 1}`}
                      onClick={() => setPhotos((prev) => prev.filter((_, i) => i !== idx))}
                      style={{ position: "absolute", top: -6, right: -6, width: 20, height: 20, borderRadius: "50%", border: "none", background: "var(--ink)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}
                    >
                      <X size={12} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {step === 2 && <SpaceLocationFields value={locationVal} onChange={setLocationVal} />}

      {step === 3 && (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {chargers.map((c, idx) => (
            <div key={idx} className="card-soft" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <div className="micro-label">Charger #{idx + 1}</div>
              <div className="grid-3">
                <div className="field">
                  <label>Connector</label>
                  <select
                    className="select"
                    value={c.connector}
                    onChange={(e) => {
                      const next = [...chargers];
                      next[idx] = { ...c, connector: e.target.value as ConnectorType };
                      setChargers(next);
                    }}
                  >
                    <option value="Type 2">Type 2</option>
                    <option value="CCS2">CCS2</option>
                    <option value="Bharat AC">Bharat AC</option>
                    <option value="CHAdeMO">CHAdeMO</option>
                    <option value="3-pin">3-pin</option>
                  </select>
                </div>
                <div className="field">
                  <label>Rated kW</label>
                  <input type="number" step="0.1" className="input" value={c.kw} onChange={(e) => { const next = [...chargers]; next[idx] = { ...c, kw: Number(e.target.value) }; setChargers(next); }} />
                </div>
                <div className="field">
                  <label>Price (₹/kWh)</label>
                  <input type="number" className="input" value={c.priceInr} onChange={(e) => { const next = [...chargers]; next[idx] = { ...c, priceInr: Number(e.target.value) }; setChargers(next); }} />
                </div>
              </div>
              <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <input type="checkbox" checked={c.solar} onChange={(e) => { const next = [...chargers]; next[idx] = { ...c, solar: e.target.checked }; setChargers(next); }} />
                <span>Rooftop solar assisted</span>
              </label>
            </div>
          ))}
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setChargers((prev) => [...prev, { connector: "Type 2", kw: 7.4, priceInr: 14, solar: false }])}
          >
            Add another charger
          </button>
        </div>
      )}

      {step === 4 && (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <input type="checkbox" checked={instantBook} onChange={(e) => setInstantBook(e.target.checked)} />
            <span>Enable Instant Book (automatically approve matching requests)</span>
          </label>
          <div style={{ fontSize: 13, color: "var(--muted)" }}>
            Default schedule: 06:00–22:00 IST (adjustable anytime under Schedule).
          </div>
        </div>
      )}

      {step === 5 && (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div className="card-soft" style={{ fontSize: 13 }}>
            <strong>{name}</strong> · {locationVal.area}, {locationVal.city} ({locationVal.lat.toFixed(4)}, {locationVal.lng.toFixed(4)}) · {chargers.length} charger bay(s)
          </div>
          <div className="banner-warn">
            Software listing approval is not an electrical safety certification. Ensure compliant earthing, RCCB protection, and property/society permission before hosting.
          </div>
        </div>
      )}

      {error && <div className="banner-err">{error}</div>}

      <div className="row-actions" style={{ justifyContent: "space-between" }}>
        {step > 1 ? (
          <button type="button" className="btn" onClick={() => setStep((s) => s - 1)}>Back</button>
        ) : <span />}
        {step < 5 ? (
          <button type="button" className="btn btn-primary" disabled={busy} onClick={handleNext}>Next</button>
        ) : (
          <button type="button" className="btn btn-primary" disabled={busy} onClick={handleSubmit}>Submit space</button>
        )}
      </div>
    </Modal>
  );
}
