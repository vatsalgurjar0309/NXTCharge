import { useState, type FormEvent } from "react";
import { createSetupEnquiry } from "../../api/enquiries";
import { INDIAN_CITIES } from "../../api/maps";
import { setupEnquiryFormSchema } from "../../schemas/host";
import type { SetupEnquiry } from "../../types";
import Modal from "../Modal";
import { useToast } from "../Toast";

export default function SetupEnquiryModal({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (enquiry: SetupEnquiry) => void;
}) {
  const { push } = useToast();
  const [propertyType, setPropertyType] = useState<SetupEnquiry["property_type"]>("independent_home");
  const [city, setCity] = useState("Indore");
  const [area, setArea] = useState("");
  const [parkingType, setParkingType] = useState("Covered residential porch");
  const [sanctionedLoadKw, setSanctionedLoadKw] = useState(7.5);
  const [preferredCharger, setPreferredCharger] = useState<SetupEnquiry["preferred_charger"]>("7.4kW Type 2");
  const [contactPhone, setContactPhone] = useState("+919826012345");
  const [permissionConfirmed, setPermissionConfirmed] = useState(false);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = setupEnquiryFormSchema.safeParse({
      property_type: propertyType,
      city,
      area,
      parking_type: parkingType,
      sanctioned_load_kw: sanctionedLoadKw,
      preferred_charger: preferredCharger,
      permission_confirmed: permissionConfirmed,
      contact_phone: contactPhone,
      notes,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || "Check enquiry fields.");
      return;
    }

    setBusy(true);
    setError("");
    try {
      const created = await createSetupEnquiry(parsed.data);
      push("Setup enquiry submitted for assessment.");
      onCreated(created);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit enquiry.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} title="Request new residential charger setup" onClose={onClose}>
      <div className="banner-warn">
        NXTCharge is a coordination platform and does not carry out electrical installation. Qualified installation partners handle site inspection and wiring.
      </div>
      <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <div className="grid-2">
          <div className="field">
            <label htmlFor="enq-prop">Property type</label>
            <select
              id="enq-prop"
              className="select"
              value={propertyType}
              onChange={(e) => setPropertyType(e.target.value as SetupEnquiry["property_type"])}
            >
              <option value="independent_home">Independent home / villa</option>
              <option value="apartment_society">Apartment / housing society</option>
              <option value="commercial_parking">Commercial parking bay</option>
              <option value="office_campus">Office campus</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="enq-city">City</label>
            <select id="enq-city" className="select" value={city} onChange={(e) => setCity(e.target.value)}>
              {INDIAN_CITIES.map((c) => (
                <option key={c.city} value={c.city}>{c.city}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid-2">
          <div className="field">
            <label htmlFor="enq-area">Neighborhood / area</label>
            <input id="enq-area" className="input" value={area} onChange={(e) => setArea(e.target.value)} placeholder="e.g. Vijay Nagar" />
          </div>
          <div className="field">
            <label htmlFor="enq-phone">Contact phone</label>
            <input id="enq-phone" className="input" value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} />
          </div>
        </div>

        <div className="grid-2">
          <div className="field">
            <label htmlFor="enq-load">Sanctioned electrical load (kW)</label>
            <input
              id="enq-load"
              type="number"
              step="0.5"
              className="input"
              value={sanctionedLoadKw}
              onChange={(e) => setSanctionedLoadKw(Number(e.target.value))}
            />
          </div>
          <div className="field">
            <label htmlFor="enq-chg">Preferred charger capacity</label>
            <select
              id="enq-chg"
              className="select"
              value={preferredCharger}
              onChange={(e) => setPreferredCharger(e.target.value as SetupEnquiry["preferred_charger"])}
            >
              <option value="3.3kW AC">3.3kW AC</option>
              <option value="7.4kW Type 2">7.4kW Type 2</option>
              <option value="22kW Type 2">22kW Type 2</option>
              <option value="30kW+ DC">30kW+ DC</option>
            </select>
          </div>
        </div>

        <div className="field">
          <label htmlFor="enq-park">Parking &amp; meter location</label>
          <input id="enq-park" className="input" value={parkingType} onChange={(e) => setParkingType(e.target.value)} />
        </div>

        <div className="field">
          <label htmlFor="enq-notes">Additional property notes</label>
          <textarea id="enq-notes" className="textarea" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Solar availability, meter room distance, society timing rules..." />
        </div>

        <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <input
            type="checkbox"
            checked={permissionConfirmed}
            onChange={(e) => setPermissionConfirmed(e.target.checked)}
          />
          <span>I confirm property ownership / landlord or housing-society permission.</span>
        </label>

        {error && <div className="banner-err">{error}</div>}

        <div className="row-actions" style={{ justifyContent: "flex-end" }}>
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={busy}>Submit setup enquiry</button>
        </div>
      </form>
    </Modal>
  );
}
