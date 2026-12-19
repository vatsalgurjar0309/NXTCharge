import { useCallback, useEffect, useState, type FormEvent } from "react";
import { listHostEnquiries } from "../../api/enquiries";
import {
  addChargerToSpace,
  listHostSpaces,
  toggleCharger,
  updateHostSpace,
} from "../../api/spaces";
import EmptyState from "../../components/EmptyState";
import AddSpaceWizard from "../../components/host/AddSpaceWizard";
import AvailabilityModal from "../../components/host/AvailabilityModal";
import EditSpaceModal from "../../components/host/EditSpaceModal";
import SetupEnquiryModal from "../../components/host/SetupEnquiryModal";
import Charger3DModal from "../../components/map/Charger3DModal";
import Modal from "../../components/Modal";
import PageHeading from "../../components/PageHeading";
import { useToast } from "../../components/Toast";
import type { ConnectorType, SetupEnquiry, SpaceDetail } from "../../types";
import { formatInrFromPaise, SPACE_TYPE_LABELS } from "../../utils/format";

export default function HostListings() {
  const { push } = useToast();
  const [spaces, setSpaces] = useState<SpaceDetail[]>([]);
  const [enquiries, setEnquiries] = useState<SetupEnquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [wizardOpen, setWizardOpen] = useState(false);
  const [enquiryOpen, setEnquiryOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<SpaceDetail | null>(null);
  const [availTarget, setAvailTarget] = useState<SpaceDetail | null>(null);
  const [preview3DSpace, setPreview3DSpace] = useState<SpaceDetail | null>(null);

  const [addChargerSpace, setAddChargerSpace] = useState<SpaceDetail | null>(null);
  const [chgName, setChgName] = useState("");
  const [chgConn, setChgConn] = useState<ConnectorType>("Type 2");
  const [chgKw, setChgKw] = useState(7.4);
  const [chgPriceInr, setChgPriceInr] = useState(14);
  const [chgSolar, setChgSolar] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const [sp, enq] = await Promise.all([listHostSpaces(), listHostEnquiries()]);
      setSpaces(sp);
      setEnquiries(enq);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Could not load host listings.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleEnabled = async (space: SpaceDetail) => {
    try {
      const updated = await updateHostSpace(space.id, { enabled: !space.enabled });
      setSpaces((prev) => prev.map((s) => (s.id === space.id ? updated : s)));
      push(updated.enabled ? "Listing enabled." : "Listing paused.");
    } catch (err) {
      push(err instanceof Error ? err.message : "Could not update listing.");
    }
  };

  const handleToggleCharger = async (spaceId: string, chargerId: string, current: boolean) => {
    try {
      await toggleCharger(spaceId, chargerId, !current);
      push(!current ? "Charger enabled." : "Charger paused.");
      await load();
    } catch (err) {
      push(err instanceof Error ? err.message : "Could not update charger.");
    }
  };

  const handleAddCharger = async (e: FormEvent) => {
    e.preventDefault();
    if (!addChargerSpace) return;
    try {
      await addChargerToSpace(addChargerSpace.id, {
        name: chgName.trim() || `${addChargerSpace.name} · Extra Bay`,
        connector: chgConn,
        kw: chgKw,
        price: Math.round(chgPriceInr * 100),
        solar: chgSolar,
        open_hour: 6,
        close_hour: 22,
      });
      push("Charger bay added.");
      setAddChargerSpace(null);
      setChgName("");
      await load();
    } catch (err) {
      push(err instanceof Error ? err.message : "Could not add charger.");
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <PageHeading
        eyebrow="Host Onboarding"
        title="My listings & setup enquiries"
        subtitle="Onboard an existing charger or request site-assessment coordination for a new residential installation."
        actions={
          <>
            <button type="button" className="btn btn-dark" onClick={() => setEnquiryOpen(true)}>
              Request new setup
            </button>
            <button type="button" className="btn btn-primary" onClick={() => setWizardOpen(true)}>
              Add a space
            </button>
          </>
        }
      />

      {loadError && <div className="banner-err">{loadError}</div>}

      {loading ? (
        <div className="empty">Loading your spaces…</div>
      ) : spaces.length === 0 ? (
        <EmptyState
          title="No spaces listed yet"
          detail="Add your existing EV charger or submit a setup enquiry."
        />
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Space</th>
                <th>Location</th>
                <th>Chargers</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {spaces.map((s) => (
                <tr key={s.id}>
                  <td>
                    <div className="row-actions">
                      {s.photos[0] && (
                        <img
                          src={s.photos[0]}
                          alt={s.name}
                          style={{ width: 44, height: 34, objectFit: "cover", borderRadius: 6 }}
                        />
                      )}
                      <div>
                        <div style={{ fontWeight: 600 }}>{s.name}</div>
                        <div style={{ fontSize: 12, color: "var(--muted)" }}>
                          {SPACE_TYPE_LABELS[s.type]}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td>
                    {s.area}, {s.city}
                  </td>
                  <td>
                    {s.chargers.length > 0 ? (
                      <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                        {s.chargers.map((c) => (
                          <div key={c.id} className="row-actions" style={{ fontSize: 12 }}>
                            <span>
                              {c.connector} · {c.kw} kW · {formatInrFromPaise(c.price_paise)}/kWh
                            </span>
                            <button
                              type="button"
                              className="btn btn-sm"
                              style={{ padding: "2px 8px", fontSize: 11 }}
                              onClick={() => handleToggleCharger(s.id, c.id, c.enabled)}
                            >
                              {c.enabled ? "Pause bay" : "Resume bay"}
                            </button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      "7.4 kW"
                    )}
                  </td>
                  <td>
                    <span className={`status ${s.status}`}>{s.status}</span>
                    {s.review_note && (
                      <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 4 }}>
                        {s.review_note}
                      </div>
                    )}
                  </td>
                  <td>
                    <div className="row-actions">
                      <button type="button" className="btn btn-sm" onClick={() => setPreview3DSpace(s)}>
                        3D View
                      </button>
                      <button type="button" className="btn btn-sm" onClick={() => setEditTarget(s)}>
                        Edit
                      </button>
                      <button type="button" className="btn btn-sm" onClick={() => setAvailTarget(s)}>
                        Schedule
                      </button>
                      <button type="button" className="btn btn-sm" onClick={() => setAddChargerSpace(s)}>
                        + Charger
                      </button>
                      <button type="button" className="btn btn-sm" onClick={() => toggleEnabled(s)}>
                        {s.enabled ? "Pause" : "Resume"}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <section style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <div className="micro-label">New Residential Setup Enquiries (ChargeGhar Path 02)</div>
        {enquiries.length === 0 ? (
          <EmptyState
            title="No setup enquiries yet"
            detail="Need electrical assessment or an installation partner? Click Request new setup above."
          />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Property</th>
                  <th>Location</th>
                  <th>Sanctioned Load / Target</th>
                  <th>Status</th>
                  <th>Assessment &amp; Partner</th>
                </tr>
              </thead>
              <tbody>
                {enquiries.map((e) => (
                  <tr key={e.id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{e.property_type.replace("_", " ")}</div>
                      <div style={{ fontSize: 12, color: "var(--muted)" }}>{e.parking_type}</div>
                    </td>
                    <td>{e.area}, {e.city}</td>
                    <td>{e.sanctioned_load_kw} kW · {e.preferred_charger}</td>
                    <td><span className={`status ${e.status}`}>{e.status}</span></td>
                    <td style={{ fontSize: 12 }}>
                      {e.partner_name ? <div><strong>Partner:</strong> {e.partner_name}</div> : null}
                      {e.assessment_note || "Awaiting initial review"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Modal open={Boolean(addChargerSpace)} title="Add charger bay" onClose={() => setAddChargerSpace(null)}>
        <form onSubmit={handleAddCharger} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div className="field">
            <label htmlFor="add-chg-name">Bay / charger label</label>
            <input id="add-chg-name" className="input" value={chgName} onChange={(e) => setChgName(e.target.value)} placeholder="e.g. Guest Porch Type 2" />
          </div>
          <div className="grid-3">
            <div className="field">
              <label htmlFor="add-chg-conn">Connector</label>
              <select id="add-chg-conn" className="select" value={chgConn} onChange={(e) => setChgConn(e.target.value as ConnectorType)}>
                <option value="Type 2">Type 2</option>
                <option value="CCS2">CCS2</option>
                <option value="Bharat AC">Bharat AC</option>
                <option value="CHAdeMO">CHAdeMO</option>
                <option value="3-pin">3-pin</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="add-chg-kw">kW</label>
              <input id="add-chg-kw" type="number" step="0.1" className="input" value={chgKw} onChange={(e) => setChgKw(Number(e.target.value))} />
            </div>
            <div className="field">
              <label htmlFor="add-chg-price">₹/kWh</label>
              <input id="add-chg-price" type="number" className="input" value={chgPriceInr} onChange={(e) => setChgPriceInr(Number(e.target.value))} />
            </div>
          </div>
          <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <input type="checkbox" checked={chgSolar} onChange={(e) => setChgSolar(e.target.checked)} />
            <span>Solar assisted</span>
          </label>
          <button type="submit" className="btn btn-primary">Save charger bay</button>
        </form>
      </Modal>

      <AddSpaceWizard open={wizardOpen} onClose={() => setWizardOpen(false)} onCreated={() => void load()} />
      <EditSpaceModal space={editTarget} onClose={() => setEditTarget(null)} onSaved={() => void load()} />
      <AvailabilityModal space={availTarget} onClose={() => setAvailTarget(null)} onSaved={() => void load()} />
      <SetupEnquiryModal
        open={enquiryOpen}
        onClose={() => setEnquiryOpen(false)}
        onCreated={(e) => setEnquiries((prev) => [e, ...prev])}
      />
      <Charger3DModal
        target={
          preview3DSpace
            ? {
                name: preview3DSpace.name,
                area: preview3DSpace.area,
                city: preview3DSpace.city,
                lat: preview3DSpace.lat,
                lng: preview3DSpace.lng,
                kw: preview3DSpace.chargers[0]?.kw,
                solar: preview3DSpace.chargers[0]?.solar,
              }
            : null
        }
        onClose={() => setPreview3DSpace(null)}
      />
    </div>
  );
}
